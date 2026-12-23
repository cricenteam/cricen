import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb, withTransaction } from 'src/lib/database/db';
import {
  uploadProfilePhoto300x300,
  cleanupReplacedCloudinaryAsset,
  CLOUDINARY_FOLDERS,
} from 'src/lib/database/cloudinary';
import {
  fetchInstitutionCache,
  invalidateInstitutionCache,
  safeRevalidateWebsiteTags,
} from 'src/lib/redis/redisClient';
import {
  verifyInstitutionAdminAccess,
  parseInstitutionRequest,
  parseBoolFlag,
  parsePositiveInt,
  cleanNullableString,
} from 'src/lib/institution/institutionHelper';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

const InstitutionHeadPayloadSchema = z.object({
  teacher_id: z.coerce.number().int().positive('Please select a valid teacher.'),
  title: z.string().trim().min(1, 'Title is required').max(255).default('Principal'),
  message: z.string().trim().max(10000).nullable().optional(),
  start_date: z.string().trim().max(32).nullable().optional(),
  end_date: z.string().trim().max(32).nullable().optional(),
  is_active: z.boolean().default(true),
  photo_url: z.string().trim().max(2000).nullable().optional(),
  clear_photo_override: z.boolean().optional(),
});

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyInstitutionAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;

    const payload = await fetchInstitutionCache(websiteId, 'admin:institution_heads', async () => {
      const [headsRes, teachersRes] = await Promise.all([
        queryDb(
          `SELECT h.*,
                  t.name AS teacher_name,
                  t.email AS teacher_email,
                  COALESCE(t.phone, t.number) AS teacher_phone,
                  t.photo_url AS teacher_photo_url,
                  COALESCE(NULLIF(h.photo_url, ''), t.photo_url) AS effective_photo_url,
                  des.title AS teacher_designation,
                  COALESCE(NULLIF(t.username, ''), split_part(t.email, '@', 1), t.id::text) AS teacher_username
           FROM website_institution_heads h
           JOIN website_teachers t ON t.id = h.teacher_id AND t.website_id = h.website_id
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           WHERE h.website_id = $1
           ORDER BY h.is_active DESC, h.start_date DESC NULLS LAST, h.id DESC`,
          [websiteId]
        ),
        queryDb(
          `SELECT t.id, t.name, t.email, t.photo_url,
                  COALESCE(des.title, 'Faculty') AS designation,
                  COALESCE(NULLIF(t.username, ''), split_part(t.email, '@', 1), t.id::text) AS username
           FROM website_teachers t
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           WHERE t.website_id = $1
           ORDER BY t.is_active DESC, t.name ASC`,
          [websiteId]
        ),
      ]);
      const heads = headsRes.rows || [];
      return {
        heads,
        activeHead: heads.find((r: any) => r.is_active) || null,
        teachers: teachersRes.rows || [],
      };
    }, 120);

    return NextResponse.json({
      success: true,
      head: payload.activeHead,
      heads: payload.heads,
      teachers: payload.teachers,
    });
  } catch (err) {
    console.error('GET /admin-panel/institution-head error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load institution heads.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyInstitutionAdminAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const { body, imageFile } = await parseInstitutionRequest(request);

    const parsed = InstitutionHeadPayloadSchema.safeParse({
      teacher_id: body.teacher_id,
      title: body.title || 'Principal',
      message: cleanNullableString(body.message) ?? null,
      start_date: cleanNullableString(body.start_date) ?? null,
      end_date: cleanNullableString(body.end_date) ?? null,
      is_active: parseBoolFlag(body.is_active, true) ?? true,
      photo_url: cleanNullableString(body.photo_url) ?? null,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid institution head input.' },
        { status: 400 }
      );
    }
    const input = parsed.data;

    const teacherCheck = await queryDb(
      `SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [input.teacher_id, websiteId]
    );
    if (teacherCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: 'Selected teacher does not belong to this institution.' },
        { status: 400 }
      );
    }

    let photoUrl: string | null = input.photo_url ? sanitizeSafeUrl(input.photo_url, '', { allowDataImage: true }) || null : null;
    let photoId: string | null = null;
    if (imageFile) {
      const up = await uploadProfilePhoto300x300(imageFile, CLOUDINARY_FOLDERS.website(websiteId).images.board);
      photoUrl = up.secure_url || up.url || null;
      photoId = up.publicId || up.id || null;
    } else if (photoUrl && photoUrl.startsWith('data:image')) {
      const up = await uploadProfilePhoto300x300(photoUrl, CLOUDINARY_FOLDERS.website(websiteId).images.board);
      photoUrl = up.secure_url || up.url || null;
      photoId = up.publicId || up.id || null;
    }

    const inserted = await withTransaction(async (client: any) => {
      if (input.is_active) {
        await client.query(
          `UPDATE website_institution_heads SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE website_id = $1 AND is_active = TRUE`,
          [websiteId]
        );
      }
      const res = await client.query(
        `INSERT INTO website_institution_heads (
           website_id, teacher_id, title, message, photo_url, photo_id,
           start_date, end_date, is_active, created_by_admin_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          websiteId,
          input.teacher_id,
          input.title,
          input.message ?? null,
          photoUrl,
          photoId,
          input.start_date || null,
          input.end_date || null,
          input.is_active,
          auth.adminId,
        ]
      );
      return res.rows[0];
    });

    await invalidateInstitutionCache(websiteId);
    safeRevalidateWebsiteTags(websiteId);

    return NextResponse.json({
      success: true,
      message: 'Institution head assigned successfully.',
      head: inserted,
    }, { status: 201 });
  } catch (err: any) {
    console.error('POST /admin-panel/institution-head error:', err);
    const status = err?.statusCode === 400 ? 400 : 500;
    return NextResponse.json(
      { success: false, error: status === 400 ? err.message : 'Failed to create institution head.' },
      { status }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyInstitutionAdminAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const { body, imageFile } = await parseInstitutionRequest(request);
    const id = parsePositiveInt(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Valid record ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_institution_heads WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [id, websiteId]
    );
    if (existingRes.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Institution head record not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    const parsed = InstitutionHeadPayloadSchema.partial().safeParse({
      teacher_id: body.teacher_id !== undefined ? body.teacher_id : existing.teacher_id,
      title: body.title !== undefined ? body.title : existing.title,
      message: body.message !== undefined ? cleanNullableString(body.message) : existing.message,
      start_date: body.start_date !== undefined ? cleanNullableString(body.start_date) : existing.start_date,
      end_date: body.end_date !== undefined ? cleanNullableString(body.end_date) : existing.end_date,
      is_active: body.is_active !== undefined ? parseBoolFlag(body.is_active, existing.is_active) : existing.is_active,
      photo_url: body.photo_url !== undefined ? cleanNullableString(body.photo_url) : undefined,
      clear_photo_override: parseBoolFlag(body.clear_photo_override, false),
    });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid update data.' },
        { status: 400 }
      );
    }
    const input = parsed.data;

    if (input.teacher_id) {
      const teacherCheck = await queryDb(
        `SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [input.teacher_id, websiteId]
      );
      if (teacherCheck.rowCount === 0) {
        return NextResponse.json(
          { success: false, error: 'Selected teacher does not belong to this institution.' },
          { status: 400 }
        );
      }
    }

    let nextPhotoUrl: string | null = existing.photo_url || null;
    let nextPhotoId: string | null = existing.photo_id || null;

    if (input.clear_photo_override) {
      nextPhotoUrl = null;
      nextPhotoId = null;
    } else if (imageFile) {
      const up = await uploadProfilePhoto300x300(imageFile, CLOUDINARY_FOLDERS.website(websiteId).images.board);
      nextPhotoUrl = up.secure_url || up.url || null;
      nextPhotoId = up.publicId || up.id || null;
    } else if (typeof input.photo_url === 'string' && input.photo_url.startsWith('data:image')) {
      const up = await uploadProfilePhoto300x300(input.photo_url, CLOUDINARY_FOLDERS.website(websiteId).images.board);
      nextPhotoUrl = up.secure_url || up.url || null;
      nextPhotoId = up.publicId || up.id || null;
    } else if (input.photo_url !== undefined) {
      nextPhotoUrl = input.photo_url ? sanitizeSafeUrl(input.photo_url, '', { allowDataImage: true }) || null : null;
      if (!nextPhotoUrl) nextPhotoId = null;
    }

    const updated = await withTransaction(async (client: any) => {
      if (input.is_active) {
        await client.query(
          `UPDATE website_institution_heads SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE website_id = $1 AND id <> $2 AND is_active = TRUE`,
          [websiteId, id]
        );
      }
      const res = await client.query(
        `UPDATE website_institution_heads
         SET teacher_id = COALESCE($1, teacher_id),
             title = COALESCE($2, title),
             message = $3,
             photo_url = $4,
             photo_id = $5,
             start_date = $6,
             end_date = $7,
             is_active = COALESCE($8, is_active),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $9 AND website_id = $10
         RETURNING *`,
        [
          input.teacher_id ?? existing.teacher_id,
          input.title ?? existing.title,
          input.message ?? null,
          nextPhotoUrl,
          nextPhotoId,
          input.start_date || null,
          input.end_date || null,
          input.is_active ?? existing.is_active,
          id,
          websiteId,
        ]
      );
      return res.rows[0];
    });

    await cleanupReplacedCloudinaryAsset(existing.photo_id, nextPhotoId);
    await invalidateInstitutionCache(websiteId);
    safeRevalidateWebsiteTags(websiteId);

    return NextResponse.json({
      success: true,
      message: 'Institution head updated successfully.',
      head: updated,
    });
  } catch (err: any) {
    console.error('PUT /admin-panel/institution-head error:', err);
    const status = err?.statusCode === 400 ? 400 : 500;
    return NextResponse.json(
      { success: false, error: status === 400 ? err.message : 'Failed to update institution head.' },
      { status }
    );
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyInstitutionAdminAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    const id = parsePositiveInt(searchParams.get('id') || body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Valid record ID is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_institution_heads WHERE id = $1 AND website_id = $2 RETURNING id, photo_id`,
      [id, websiteId]
    );
    if (delRes.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Institution head record not found.' }, { status: 404 });
    }

    await cleanupReplacedCloudinaryAsset(delRes.rows[0]?.photo_id);
    await invalidateInstitutionCache(websiteId);
    safeRevalidateWebsiteTags(websiteId);

    return NextResponse.json({ success: true, message: 'Institution head removed.' });
  } catch (err) {
    console.error('DELETE /admin-panel/institution-head error:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete institution head.' }, { status: 500 });
  }
}
