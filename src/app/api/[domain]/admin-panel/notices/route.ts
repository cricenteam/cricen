import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getAdminSession, getAdminModuleActionPermissions, hasAdminModulePermission } from 'src/lib/middleware/admin';
import { getOfficerSession, hasOfficerModulePermission } from 'src/lib/middleware/officer';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { uploadPdf, deletePdf, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import { fetchNoticesCache, invalidateNoticesCache } from 'src/lib/redis/redisClient';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';

function parseNullableId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'all' || val === 'none' || val === 'null') {
    return null;
  }
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function verifyNoticeControlAccess(request: any, context: any, action: string = 'view') {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const hasAllowance = await hasTenantModuleAllowance(website, 'notices');
  if (!hasAllowance) {
    return {
      error: "The 'notices' module is not included in this institution's subscription plan.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
      website,
    };
  }

  try {
    const creatorSession = await getCreatorSession(request);
    if (creatorSession) {
      const creatorId = creatorSession.creator?.id || creatorSession.id || creatorSession.creatorId;
      if ((creatorId && String(creatorId) === String(website.creator_id)) || creatorSession.isDeveloper) {
        return {
          allowed: true,
          isCreator: true,
          website,
          userType: 'creator',
          user: creatorSession.creator || creatorSession,
          adminId: null,
          officerId: null,
        };
      }
    }
  } catch (err: any) {
    console.warn('[Notices Guard] Creator check note:', err?.message);
  }

  try {
    const adminSession = await getAdminSession(request);
    if (adminSession) {
      const adminWebsiteId =
        adminSession?.website_id ||
        adminSession?.websiteId ||
        adminSession?.admin?.websiteId ||
        adminSession?.admin?.website_id;
      if (!adminWebsiteId || String(adminWebsiteId) === String(website.id)) {
        const hasPerm = hasAdminModulePermission(adminSession, 'notices', action);
        if (!hasPerm) {
          return {
            error: `Forbidden: You do not have permission to ${action} notices.`,
            status: 403,
            code: 'PERMISSION_DENIED',
            website,
          };
        }
        return {
          allowed: true,
          website,
          adminSession,
          userType: 'admin',
          user: adminSession.admin || adminSession.user,
          adminId: adminSession.admin_id || adminSession.adminId || adminSession.admin?.id || null,
          officerId: null,
        };
      }
    }
  } catch (err: any) {
    console.warn('[Notices Guard] Admin check note:', err?.message);
  }

  try {
    const officerSession = await getOfficerSession(request);
    if (officerSession) {
      const officerWebsiteId =
        officerSession?.website_id ||
        officerSession?.websiteId ||
        officerSession?.officer?.websiteId ||
        officerSession?.officer?.website_id;
      if (!officerWebsiteId || String(officerWebsiteId) === String(website.id)) {
        const hasPerm = hasOfficerModulePermission(officerSession, 'notices', action);
        if (!hasPerm) {
          return {
            error: `Forbidden: Officer role does not have permission to ${action} notices.`,
            status: 403,
            code: 'PERMISSION_DENIED',
            website,
          };
        }
        const officerObj = officerSession.officer || officerSession.user || officerSession;
        return {
          allowed: true,
          website,
          officerSession,
          userType: 'officer',
          user: officerObj,
          adminId: null,
          officerId: officerObj?.id || officerSession?.id || null,
        };
      }
    }
  } catch (err: any) {
    console.warn('[Notices Guard] Officer check note:', err?.message);
  }

  return {
    error: 'Unauthorized: Valid admin, officer, or administrator session required.',
    status: 401,
    code: 'UNAUTHORIZED',
  };
}

function slugify(text: any) {
  const base = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `notice-${Date.now()}`;
}

async function parseNoticeRequest(request: any) {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const data: any = {};
    for (const [key, value] of formData.entries()) {
      if (key === 'pdf' || key === 'file' || key === 'document' || key === 'pdfFile') {
        data.pdfFile = value;
      } else {
        data[key] = value;
      }
    }
    return data;
  }
  return await request.json().catch(() => ({}));
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyNoticeControlAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || '';
    const status = searchParams.get('status') || 'all';
    const audience = searchParams.get('audience')?.trim() || 'all';
    const departmentId = searchParams.get('department_id') || '';
    const classId = searchParams.get('class_id') || '';
    const sessionId = searchParams.get('session_id') || '';
    const semesterId = searchParams.get('semester_id') || '';

    const academicConfig = await getWebsiteAcademicConfig(websiteId);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);

    let permissions = { canView: true, canCreate: false, canEdit: false, canDelete: false };
    if (auth.isCreator) {
      permissions = { canView: true, canCreate: true, canEdit: true, canDelete: true };
    } else if (auth.adminSession) {
      permissions = getAdminModuleActionPermissions(auth, 'notices');
    } else if (auth.officerSession) {
      permissions = {
        canView: hasOfficerModulePermission(auth.officerSession, 'notices', 'view'),
        canCreate: hasOfficerModulePermission(auth.officerSession, 'notices', 'create'),
        canEdit: hasOfficerModulePermission(auth.officerSession, 'notices', 'edit'),
        canDelete: hasOfficerModulePermission(auth.officerSession, 'notices', 'delete'),
      };
    }

    const cacheKey = `admin:st=${status}:aud=${audience.toLowerCase()}:d=${departmentId || 'all'}:c=${classId || 'all'}:s=${sessionId || 'all'}:sem=${semesterId || 'all'}:q=${search.toLowerCase()}`;
    const data = await fetchNoticesCache(websiteId, cacheKey, async () => {
      const conditions = ['n.website_id = $1'];
      const params: any[] = [websiteId];

      if (status === 'active') {
        params.push(true);
        conditions.push(`n.is_active = $${params.length}`);
      } else if (status === 'inactive') {
        params.push(false);
        conditions.push(`n.is_active = $${params.length}`);
      }

      if (audience && audience.toLowerCase() !== 'all') {
        params.push(audience);
        conditions.push(`LOWER(n.target_audience) = LOWER($${params.length})`);
      }

      if (departmentId && departmentId !== 'all') {
        params.push(departmentId);
        conditions.push(`n.department_id = $${params.length}`);
      }
      if (classId && classId !== 'all') {
        params.push(classId);
        conditions.push(`n.class_id = $${params.length}`);
      }
      if (sessionId && sessionId !== 'all') {
        params.push(sessionId);
        conditions.push(`n.session_id = $${params.length}`);
      }
      if (semesterId && semesterId !== 'all') {
        params.push(semesterId);
        conditions.push(`n.semester_id = $${params.length}`);
      }

      if (search) {
        params.push(`%${search}%`);
        conditions.push(`(n.title ILIKE $${params.length} OR n.slug ILIKE $${params.length} OR COALESCE(n.description, '') ILIKE $${params.length})`);
      }

      const [noticesRes, deptsRes, sessRes, clsRes, secRes, semRes] = await Promise.all([
        queryDb(
          `SELECT n.*,
                  COALESCE(n.pdf_url, n.drive_url) AS file_url,
                  wd.name AS department_name,
                  wses.name AS session_name,
                  wsem.name AS semester_name,
                  wc.name AS class_name,
                  wsec.name AS section_name,
                  COALESCE(ws.name, wo.name) AS author_name
           FROM website_notices n
           LEFT JOIN website_departments wd ON wd.id = n.department_id
           LEFT JOIN website_sessions wses ON wses.id = n.session_id
           LEFT JOIN website_semesters wsem ON wsem.id = n.semester_id
           LEFT JOIN website_classes wc ON wc.id = n.class_id
           LEFT JOIN website_sections wsec ON wsec.id = n.section_id
           LEFT JOIN website_admins ws ON ws.id = n.created_by_admin_id
           LEFT JOIN website_officers wo ON wo.id = n.created_by_officer_id
           WHERE ${conditions.join(' AND ')}
           ORDER BY n.is_pinned DESC, n.published_date DESC, n.id DESC`,
          params
        ),
        queryDb(`SELECT id, name FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY order_no ASC, name ASC`, [websiteId]),
        queryDb(`SELECT id, name, (status = 'active') AS is_current FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, id DESC`, [websiteId]),
        queryDb(`SELECT id, name FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
        queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
        queryDb(`SELECT id, name, code FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC, id DESC`, [websiteId]),
      ]);

      return {
        notices: noticesRes.rows,
        total: noticesRes.rowCount || 0,
        meta: {
          departments: deptsRes.rows,
          sessions: sessRes.rows,
          classes: clsRes.rows,
          sections: secRes.rows,
          semesters: semRes.rows,
        },
      };
    });

    return NextResponse.json({
      success: true,
      academicConfig,
      enabledDimensions,
      permissions,
      ...data,
    });
  } catch (error: any) {
    console.error('[Control Notices GET Error]:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyNoticeControlAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const config = await getWebsiteAcademicConfig(websiteId);
    const payload = await parseNoticeRequest(request);
    const {
      title,
      description = '',
      target_audience = 'All',
      published_date,
      expiry_date,
      drive_url = '',
      pdf_url: directPdfUrl = '',
      is_pinned = false,
      is_active = true,
      pdfFile,
    } = payload;

    if (!title || !String(title).trim()) {
      return NextResponse.json({ success: false, error: 'Notice title is required.' }, { status: 400 });
    }

    const departmentId = config.use_department ? parseNullableId(payload.department_id) : null;
    const sessionId = config.use_session ? parseNullableId(payload.session_id) : null;
    const semesterId = config.use_semester ? parseNullableId(payload.semester_id) : null;
    const classId = config.use_class ? parseNullableId(payload.class_id) : null;
    const sectionId = config.use_section ? parseNullableId(payload.section_id) : null;

    let finalPdfUrl = directPdfUrl ? String(directPdfUrl).trim() : null;
    let finalPdfId: string | null = null;
    let finalFileName: string | null = null;
    let finalFileSize = 0;
    const finalDriveUrl = drive_url ? String(drive_url).trim() : null;

    if (pdfFile && typeof pdfFile === 'object' && pdfFile.size > 0) {
      const MAX_SIZE = 25 * 1024 * 1024;
      if (pdfFile.size > MAX_SIZE) {
        return NextResponse.json({ success: false, error: 'PDF file size must not exceed 25MB.' }, { status: 400 });
      }
      try {
        const folder = CLOUDINARY_FOLDERS.website(websiteId).pdfs.notices;
        const uploadResult = await uploadPdf(pdfFile, folder);
        if (uploadResult?.secure_url) {
          finalPdfUrl = uploadResult.secure_url;
          finalPdfId = uploadResult.publicId || null;
          finalFileName = pdfFile.name || uploadResult.original_filename || 'document.pdf';
          finalFileSize = uploadResult.bytes || pdfFile.size || 0;
        }
      } catch (uploadErr: any) {
        console.error('[Cloudinary Notice PDF Upload Error]:', uploadErr);
        return NextResponse.json(
          { success: false, error: `Cloudinary PDF upload failed: ${uploadErr.message || uploadErr}` },
          { status: 500 }
        );
      }
    }

    let finalSlug = slugify(title);
    const slugExists = await queryDb(`SELECT id FROM website_notices WHERE website_id = $1 AND slug = $2 LIMIT 1`, [websiteId, finalSlug]);
    if ((slugExists.rowCount ?? 0) > 0) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
    }

    const insertResult = await queryDb(
      `INSERT INTO website_notices (
         website_id, title, slug, pdf_url, pdf_id, file_name, file_size, drive_url,
         description, target_audience, is_pinned, department_id, session_id, semester_id, class_id, section_id,
         published_date, expiry_date, is_active, created_by_admin_id, created_by_officer_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, COALESCE($17::DATE, CURRENT_DATE), $18::DATE, $19, $20, $21)
       RETURNING *`,
      [
        websiteId,
        String(title).trim(),
        finalSlug,
        finalPdfUrl,
        finalPdfId,
        finalFileName,
        finalFileSize,
        finalDriveUrl,
        description || '',
        target_audience ? String(target_audience).trim() : 'All',
        Boolean(is_pinned === true || is_pinned === 'true' || is_pinned === 1 || is_pinned === '1'),
        departmentId,
        sessionId,
        semesterId,
        classId,
        sectionId,
        published_date || null,
        expiry_date || null,
        Boolean(is_active === true || is_active === 'true' || is_active === 1 || is_active === '1'),
        auth.adminId || null,
        auth.officerId || null,
      ]
    );

    await invalidateNoticesCache(websiteId);
    const createdNotice = insertResult.rows[0];
    if (createdNotice?.is_active) {
      queryDb(
        `SELECT s.id, COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                COALESCE(i.email, i.data->>'email') AS email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS phone
         FROM website_students s
         LEFT JOIN website_student_info i ON i.student_id = s.id
         WHERE s.website_id = $1
           AND ($2::bigint IS NULL OR s.department_id = $2)
           AND ($3::bigint IS NULL OR s.class_id = $3)
           AND ($4::bigint IS NULL OR s.section_id = $4)
           AND ($5::bigint IS NULL OR s.session_id = $5)
           AND ($6::bigint IS NULL OR s.semester_id = $6)
         LIMIT 250`,
        [websiteId, departmentId, classId, sectionId, sessionId, semesterId]
      )
        .then((stuRes) =>
          Promise.all(
            (stuRes.rows || []).map((stu: any) =>
              dispatchCommunicationByPurpose({
                websiteId: Number(websiteId),
                purpose: 'notice',
                recipientType: 'student',
                recipientId: Number(stu.id),
                recipientName: stu.name || 'Student',
                email: stu.email || null,
                phone: stu.phone || null,
                subject: `Notice: ${createdNotice.title}`,
                message: `${createdNotice.title}${createdNotice.description ? ` — ${String(createdNotice.description).slice(0, 220)}` : ''}`,
              }).catch(() => {})
            )
          )
        )
        .catch(() => {});
    }
    return NextResponse.json({
      success: true,
      message: 'Notice published successfully.',
      notice: createdNotice,
    });
  } catch (error: any) {
    console.error('[Control Notices POST Error]:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyNoticeControlAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const config = await getWebsiteAcademicConfig(websiteId);
    const payload = await parseNoticeRequest(request);
    const {
      id,
      title,
      description,
      target_audience,
      published_date,
      expiry_date,
      drive_url,
      pdf_url: directPdfUrl,
      is_pinned,
      is_active,
      remove_pdf,
      pdfFile,
    } = payload;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Notice ID is required for update.' }, { status: 400 });
    }

    const existingRes = await queryDb(`SELECT * FROM website_notices WHERE id = $1 AND website_id = $2`, [id, websiteId]);
    if (existingRes.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Notice not found or unauthorized.' }, { status: 404 });
    }

    const existingNotice = existingRes.rows[0];
    let finalPdfUrl = existingNotice.pdf_url;
    let finalPdfId = existingNotice.pdf_id;
    let finalFileName = existingNotice.file_name;
    let finalFileSize = existingNotice.file_size;
    const finalDriveUrl =
      drive_url !== undefined ? (drive_url ? String(drive_url).trim() : null) : existingNotice.drive_url;

    if (remove_pdf === true || remove_pdf === 'true') {
      if (existingNotice.pdf_id) {
        await deletePdf(existingNotice.pdf_id).catch((err: any) => console.warn('[Cloudinary Delete Old PDF Note]:', err?.message));
      }
      finalPdfUrl = null;
      finalPdfId = null;
      finalFileName = null;
      finalFileSize = 0;
    }

    if (pdfFile && typeof pdfFile === 'object' && pdfFile.size > 0) {
      const MAX_SIZE = 25 * 1024 * 1024;
      if (pdfFile.size > MAX_SIZE) {
        return NextResponse.json({ success: false, error: 'PDF file size must not exceed 25MB.' }, { status: 400 });
      }
      try {
        const folder = CLOUDINARY_FOLDERS.website(websiteId).pdfs.notices;
        const uploadResult = await uploadPdf(pdfFile, folder);
        if (existingNotice.pdf_id && existingNotice.pdf_id !== uploadResult.publicId) {
          await deletePdf(existingNotice.pdf_id).catch((err: any) => console.warn('[Cloudinary Delete Old PDF Note]:', err?.message));
        }
        finalPdfUrl = uploadResult.secure_url;
        finalPdfId = uploadResult.publicId || null;
        finalFileName = pdfFile.name || uploadResult.original_filename || 'document.pdf';
        finalFileSize = uploadResult.bytes || pdfFile.size || 0;
      } catch (uploadErr: any) {
        console.error('[Cloudinary Notice PDF Upload Error]:', uploadErr);
        return NextResponse.json(
          { success: false, error: `Cloudinary PDF upload failed: ${uploadErr.message || uploadErr}` },
          { status: 500 }
        );
      }
    } else if (directPdfUrl !== undefined && directPdfUrl !== existingNotice.pdf_url) {
      finalPdfUrl = directPdfUrl ? String(directPdfUrl).trim() : null;
    }

    const hasExpiryField = Object.prototype.hasOwnProperty.call(payload, 'expiry_date');
    const resolvedExpiryDate = hasExpiryField ? expiry_date || null : existingNotice.expiry_date || null;

    const resolvedDepartmentId = Object.prototype.hasOwnProperty.call(payload, 'department_id')
      ? config.use_department
        ? parseNullableId(payload.department_id)
        : null
      : existingNotice.department_id;
    const resolvedSessionId = Object.prototype.hasOwnProperty.call(payload, 'session_id')
      ? config.use_session
        ? parseNullableId(payload.session_id)
        : null
      : existingNotice.session_id;
    const resolvedSemesterId = Object.prototype.hasOwnProperty.call(payload, 'semester_id')
      ? config.use_semester
        ? parseNullableId(payload.semester_id)
        : null
      : existingNotice.semester_id;
    const resolvedClassId = Object.prototype.hasOwnProperty.call(payload, 'class_id')
      ? config.use_class
        ? parseNullableId(payload.class_id)
        : null
      : existingNotice.class_id;
    const resolvedSectionId = Object.prototype.hasOwnProperty.call(payload, 'section_id')
      ? config.use_section
        ? parseNullableId(payload.section_id)
        : null
      : existingNotice.section_id;

    let finalSlug = existingNotice.slug;
    if (title && String(title).trim() && String(title).trim() !== existingNotice.title) {
      const generatedSlug = slugify(title);
      if (generatedSlug !== existingNotice.slug) {
        finalSlug = generatedSlug;
        const slugCollision = await queryDb(
          `SELECT id FROM website_notices WHERE website_id = $1 AND slug = $2 AND id != $3`,
          [websiteId, finalSlug, id]
        );
        if ((slugCollision.rowCount ?? 0) > 0) {
          finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
        }
      }
    }

    const updateResult = await queryDb(
      `UPDATE website_notices
       SET title = COALESCE($1, title),
           slug = $2,
           pdf_url = $3,
           pdf_id = $4,
           file_name = $5,
           file_size = $6,
           drive_url = $7,
           description = COALESCE($8, description),
           target_audience = COALESCE($9, target_audience),
           is_pinned = COALESCE($10, is_pinned),
           published_date = COALESCE($11::DATE, published_date),
           expiry_date = $12::DATE,
           is_active = COALESCE($13, is_active),
           department_id = $14,
           session_id = $15,
           semester_id = $16,
           class_id = $17,
           section_id = $18,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $19 AND website_id = $20
       RETURNING *`,
      [
        title ? String(title).trim() : null,
        finalSlug,
        finalPdfUrl,
        finalPdfId,
        finalFileName,
        finalFileSize,
        finalDriveUrl,
        description !== undefined ? description : null,
        target_audience ? String(target_audience).trim() : null,
        is_pinned !== undefined ? Boolean(is_pinned === true || is_pinned === 'true' || is_pinned === 1 || is_pinned === '1') : null,
        published_date || null,
        resolvedExpiryDate,
        is_active !== undefined ? Boolean(is_active === true || is_active === 'true' || is_active === 1 || is_active === '1') : null,
        resolvedDepartmentId,
        resolvedSessionId,
        resolvedSemesterId,
        resolvedClassId,
        resolvedSectionId,
        id,
        websiteId,
      ]
    );

    await invalidateNoticesCache(websiteId);
    return NextResponse.json({
      success: true,
      message: 'Notice updated successfully.',
      notice: updateResult.rows[0],
    });
  } catch (error: any) {
    console.error('[Control Notices PUT Error]:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyNoticeControlAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const queryId = searchParams.get('id');
    const body = await request.json().catch(() => ({}));
    const id = queryId || body.id;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Notice ID is required for deletion.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT id, title, pdf_id FROM website_notices WHERE id = $1 AND website_id = $2`,
      [id, auth.website.id]
    );
    if (existingRes.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Notice not found or already deleted.' }, { status: 404 });
    }

    const existingNotice = existingRes.rows[0];
    if (existingNotice.pdf_id) {
      await deletePdf(existingNotice.pdf_id).catch((err: any) =>
        console.warn('[Cloudinary PDF Cleanup on Delete Note]:', err?.message)
      );
    }

    await queryDb(`DELETE FROM website_notices WHERE id = $1 AND website_id = $2`, [id, auth.website.id]);
    await invalidateNoticesCache(auth.website.id);

    return NextResponse.json({
      success: true,
      message: `Notice "${existingNotice.title}" deleted successfully.`,
    });
  } catch (error: any) {
    console.error('[Control Notices DELETE Error]:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
