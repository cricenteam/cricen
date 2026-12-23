import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getAdminSession, getAdminModuleActionPermissions, hasAdminModulePermission } from 'src/lib/middleware/admin';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { uploadImage, deleteImage, validateProfilePhotoInput, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { invalidateNoticesCache } from 'src/lib/redis/redisClient';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

function sanitizeAnnouncementStyleConfig(raw: any): Record<string, any> {
  let obj: Record<string, any> = {};
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw;
  }
  const clean: Record<string, any> = {};
  if (obj.backgroundColor) clean.backgroundColor = String(obj.backgroundColor).slice(0, 60);
  if (obj.textColor) clean.textColor = String(obj.textColor).slice(0, 60);
  if (obj.accentColor) clean.accentColor = String(obj.accentColor).slice(0, 60);
  if (obj.borderRadius) clean.borderRadius = String(obj.borderRadius).slice(0, 30);
  if (obj.maxWidth) clean.maxWidth = String(obj.maxWidth).slice(0, 30);
  if (obj.padding) clean.padding = String(obj.padding).slice(0, 30);
  if (obj.buttonLabel !== undefined) clean.buttonLabel = String(obj.buttonLabel || '').trim().slice(0, 80);
  if (obj.buttonUrl !== undefined) {
    const trimmedUrl = String(obj.buttonUrl || '').trim();
    clean.buttonUrl = trimmedUrl ? sanitizeSafeUrl(trimmedUrl, '') : '';
  }
  return clean;
}

function parseBool(val: any, fallback: boolean): boolean {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  const str = String(val).trim().toLowerCase();
  if (str === 'true' || str === '1') return true;
  if (str === 'false' || str === '0') return false;
  return fallback;
}

async function parseAnnouncementPayload(request: any) {
  const ct = request.headers.get('content-type') || '';
  if (ct.includes('multipart/form-data')) {
    const fd = await request.formData();
    const out: Record<string, any> = {};
    for (const [k, v] of fd.entries()) {
      if (k === 'imageFile' || k === 'file' || k === 'image') {
        if (typeof v !== 'string') out.imageFile = v;
        else out[k] = v;
      } else {
        out[k] = v;
      }
    }
    return out;
  }
  return await request.json().catch(() => ({}));
}

async function verifyAdminAnnouncementAccess(request: any, context: any, action: string) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const hasAllowance =
    (await hasTenantModuleAllowance(website, 'announcements').catch(() => false)) ||
    (await hasTenantModuleAllowance(website, 'notices').catch(() => false));
  if (!hasAllowance) {
    return { error: "Announcements module is not included in this institution's plan.", status: 403 };
  }

  const creatorSession = await getCreatorSession(request).catch(() => null);
  if (creatorSession) {
    const creatorId = creatorSession.creator?.id || creatorSession.id || creatorSession.creatorId;
    if ((creatorId && String(creatorId) === String(website.creator_id)) || creatorSession.isDeveloper) {
      return {
        website,
        isCreator: true,
        adminId: null,
        permissions: { canView: true, canCreate: true, canEdit: true, canDelete: true },
      };
    }
  }

  const adminSession = await getAdminSession(request).catch(() => null);
  if (!adminSession) {
    return { error: 'Unauthorized: Admin access required.', status: 401 };
  }

  const adminWebsiteId =
    adminSession?.website_id ||
    adminSession?.websiteId ||
    adminSession?.admin?.websiteId ||
    adminSession?.admin?.website_id;
  if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
  }

  const allowed =
    hasAdminModulePermission(adminSession, 'announcements', action) ||
    hasAdminModulePermission(adminSession, 'notices', action);
  if (!allowed) {
    return { error: `Forbidden: Missing permission to ${action} announcements.`, status: 403 };
  }

  const permsNotice = getAdminModuleActionPermissions({ adminSession }, 'notices');
  const permsAnn = getAdminModuleActionPermissions({ adminSession }, 'announcements');
  return {
    website,
    isCreator: false,
    adminId: adminSession.admin_id || adminSession.adminId || adminSession.admin?.id || null,
    permissions: {
      canView: Boolean(permsNotice.canView || permsAnn.canView),
      canCreate: Boolean(permsNotice.canCreate || permsAnn.canCreate),
      canEdit: Boolean(permsNotice.canEdit || permsAnn.canEdit),
      canDelete: Boolean(permsNotice.canDelete || permsAnn.canDelete),
    },
  };
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminAnnouncementAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const status = (searchParams.get('status') || 'all').trim().toLowerCase();

    const params: any[] = [websiteId];
    let whereSql = `WHERE website_id = $1`;
    if (status === 'active') {
      whereSql += ` AND is_active = TRUE AND (expire_date IS NULL OR expire_date > CURRENT_TIMESTAMP)`;
    } else if (status === 'inactive') {
      whereSql += ` AND is_active = FALSE`;
    } else if (status === 'expired') {
      whereSql += ` AND expire_date IS NOT NULL AND expire_date <= CURRENT_TIMESTAMP`;
    }
    if (search) {
      params.push(`%${search}%`);
      whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
    }

    const [rowsRes, themeCardRes] = await Promise.all([
      queryDb(
        `SELECT id, website_id, title, expire_date, description, image, image_id,
                style_config, show_title, show_description, created_by, created_by_role,
                scope_column, scope_id, is_active, created_at, updated_at
         FROM website_announcements
         ${whereSql}
         ORDER BY created_at DESC, id DESC`,
        params
      ),
      queryDb(
        `SELECT COALESCE(
            (SELECT announcement_card FROM website_theme_announcement_cards WHERE website_id = $1 LIMIT 1),
            (SELECT announcement_card FROM custom_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1),
            '{}'::jsonb
         ) AS announcement_card`,
        [websiteId]
      ).catch(() => ({ rows: [{ announcement_card: {} }] })),
    ]);

    return NextResponse.json({
      success: true,
      announcements: rowsRes.rows || [],
      theme_announcement_card: themeCardRes.rows[0]?.announcement_card || {},
      permissions: auth.permissions,
    });
  } catch (error: any) {
    console.error('Admin announcements GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load announcements.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyAdminAnnouncementAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const body = await parseAnnouncementPayload(request);
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ success: false, error: 'Announcement title is required.' }, { status: 400 });
    }

    const description = body.description !== undefined && body.description !== null && String(body.description).trim()
      ? String(body.description).trim()
      : null;
    const expireDate = body.expire_date ? new Date(body.expire_date) : null;
    if (expireDate && Number.isNaN(expireDate.getTime())) {
      return NextResponse.json({ success: false, error: 'Invalid expire date.' }, { status: 400 });
    }

    const showTitle = parseBool(body.show_title, true);
    const showDescription = parseBool(body.show_description, true);
    const isActive = parseBool(body.is_active, true);
    const styleConfig = sanitizeAnnouncementStyleConfig(body.style_config);

    let imageUrl: string | null = null;
    let imageId: string | null = null;
    const fileCandidate = body.imageFile || (typeof body.image_data_uri === 'string' && body.image_data_uri.startsWith('data:') ? body.image_data_uri : null);
    if (fileCandidate) {
      const check = validateProfilePhotoInput(fileCandidate);
      if (!check.valid) {
        return NextResponse.json({ success: false, error: check.error || 'Invalid image file.' }, { status: 400 });
      }
      const uploaded = await uploadImage(fileCandidate, CLOUDINARY_FOLDERS.website(websiteId).images.announcements);
      imageUrl = uploaded?.secure_url || uploaded?.url || null;
      imageId = uploaded?.publicId || null;
    }

    const insertRes = await queryDb(
      `INSERT INTO website_announcements (
         website_id, title, expire_date, description, image, image_id,
         style_config, show_title, show_description,
         created_by, created_by_role, is_active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, 'admin', $11)
       RETURNING *`,
      [
        websiteId,
        title,
        expireDate ? expireDate.toISOString() : null,
        description,
        imageUrl,
        imageId,
        JSON.stringify(styleConfig),
        showTitle,
        showDescription,
        auth.adminId ? Number(auth.adminId) : null,
        isActive,
      ]
    );

    await invalidateNoticesCache(websiteId).catch(() => {});
    return NextResponse.json({ success: true, announcement: insertRes.rows[0] }, { status: 201 });
  } catch (error: any) {
    console.error('Admin announcements POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create announcement.' }, { status: 500 });
  }
}

export async function PATCH(request: any, context: any) {
  try {
    const auth = await verifyAdminAnnouncementAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const body = await parseAnnouncementPayload(request);
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid announcement id is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_announcements WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [id, websiteId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Announcement not found.' }, { status: 404 });
    }

    let nextImage = existing.image;
    let nextImageId = existing.image_id;
    const removeImage = parseBool(body.remove_image, false);
    const fileCandidate = body.imageFile || (typeof body.image_data_uri === 'string' && body.image_data_uri.startsWith('data:') ? body.image_data_uri : null);

    if (fileCandidate) {
      const check = validateProfilePhotoInput(fileCandidate);
      if (!check.valid) {
        return NextResponse.json({ success: false, error: check.error || 'Invalid image file.' }, { status: 400 });
      }
      if (existing.image_id) {
        await deleteImage(existing.image_id).catch(() => {});
      }
      const uploaded = await uploadImage(fileCandidate, CLOUDINARY_FOLDERS.website(websiteId).images.announcements);
      nextImage = uploaded?.secure_url || uploaded?.url || null;
      nextImageId = uploaded?.publicId || null;
    } else if (removeImage) {
      if (existing.image_id) {
        await deleteImage(existing.image_id).catch(() => {});
      }
      nextImage = null;
      nextImageId = null;
    }

    const nextTitle = body.title !== undefined ? String(body.title).trim() : existing.title;
    if (!nextTitle) {
      return NextResponse.json({ success: false, error: 'Announcement title cannot be empty.' }, { status: 400 });
    }

    let nextExpire = existing.expire_date;
    if (body.expire_date !== undefined) {
      if (!body.expire_date) {
        nextExpire = null;
      } else {
        const dt = new Date(body.expire_date);
        if (Number.isNaN(dt.getTime())) {
          return NextResponse.json({ success: false, error: 'Invalid expire date.' }, { status: 400 });
        }
        nextExpire = dt.toISOString();
      }
    }

    const nextDescription =
      body.description !== undefined
        ? body.description && String(body.description).trim()
          ? String(body.description).trim()
          : null
        : existing.description;

    const nextStyleConfig =
      body.style_config !== undefined
        ? sanitizeAnnouncementStyleConfig(body.style_config)
        : existing.style_config || {};

    const updateRes = await queryDb(
      `UPDATE website_announcements
       SET title = $1,
           expire_date = $2,
           description = $3,
           image = $4,
           image_id = $5,
           style_config = $6::jsonb,
           show_title = $7,
           show_description = $8,
           is_active = $9,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10 AND website_id = $11
       RETURNING *`,
      [
        nextTitle,
        nextExpire,
        nextDescription,
        nextImage,
        nextImageId,
        JSON.stringify(nextStyleConfig),
        body.show_title !== undefined ? parseBool(body.show_title, true) : existing.show_title,
        body.show_description !== undefined ? parseBool(body.show_description, true) : existing.show_description,
        body.is_active !== undefined ? parseBool(body.is_active, true) : existing.is_active,
        id,
        websiteId,
      ]
    );

    await invalidateNoticesCache(websiteId).catch(() => {});
    return NextResponse.json({ success: true, announcement: updateRes.rows[0] });
  } catch (error: any) {
    console.error('Admin announcements PATCH error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update announcement.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  return PATCH(request, context);
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyAdminAnnouncementAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid announcement id is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_announcements WHERE id = $1 AND website_id = $2 RETURNING id, image_id`,
      [id, websiteId]
    );
    if (!delRes.rows[0]) {
      return NextResponse.json({ success: false, error: 'Announcement not found.' }, { status: 404 });
    }
    if (delRes.rows[0].image_id) {
      await deleteImage(delRes.rows[0].image_id).catch(() => {});
    }

    await invalidateNoticesCache(websiteId).catch(() => {});
    return NextResponse.json({ success: true, message: 'Announcement deleted successfully.' });
  } catch (error: any) {
    console.error('Admin announcements DELETE error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete announcement.' }, { status: 500 });
  }
}
