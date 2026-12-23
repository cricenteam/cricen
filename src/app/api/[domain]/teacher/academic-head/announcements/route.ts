import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { requireAcademicHeadScope, resolveAuthorizedScopeIds } from 'src/lib/academic/academicHeadScope';
import { uploadImage, deleteImage, validateProfilePhotoInput, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { invalidateNoticesCache } from 'src/lib/redis/redisClient';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

function sanitizeStyleConfig(raw: any): Record<string, any> {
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

async function parsePayload(request: any) {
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

export async function GET(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const { searchParams } = new URL(request.url);
    const reqScopeId = searchParams.get(scope.scopeColumn) || searchParams.get('scope_id');
    const resolved = resolveAuthorizedScopeIds(scope, reqScopeId);
    if (!resolved.ok) {
      return NextResponse.json({ success: false, error: resolved.error }, { status: resolved.status });
    }

    const [rowsRes, themeCardRes] = await Promise.all([
      queryDb(
        `SELECT id, website_id, title, expire_date, description, image, image_id,
                style_config, show_title, show_description, created_by, created_by_role,
                scope_column, scope_id, is_active, created_at, updated_at
         FROM website_announcements
         WHERE website_id = $1
           AND created_by_role = 'academic_head'
           AND scope_column = $2
           AND scope_id = ANY($3::bigint[])
         ORDER BY created_at DESC, id DESC`,
        [website.id, scope.scopeColumn, resolved.scopeIds]
      ),
      queryDb(
        `SELECT COALESCE(
            (SELECT announcement_card FROM website_theme_announcement_cards WHERE website_id = $1 LIMIT 1),
            (SELECT announcement_card FROM custom_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1),
            '{}'::jsonb
         ) AS announcement_card`,
        [website.id]
      ).catch(() => ({ rows: [{ announcement_card: {} }] })),
    ]);

    return NextResponse.json({
      success: true,
      scope,
      announcements: rowsRes.rows || [],
      theme_announcement_card: themeCardRes.rows[0]?.announcement_card || {},
    });
  } catch (error: any) {
    console.error('Academic head announcements GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load Academic Head announcements.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const body = await parsePayload(request);
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ success: false, error: 'Announcement title is required.' }, { status: 400 });
    }

    const requestedScopeId = body.scope_id || body[scope.scopeColumn] || scope.primaryScopeId;
    const resolved = resolveAuthorizedScopeIds(scope, requestedScopeId);
    if (!resolved.ok || resolved.scopeIds.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden: Scope outside your Academic Head jurisdiction.' }, { status: 403 });
    }
    const targetScopeId = resolved.scopeIds[0];

    const expireDate = body.expire_date ? new Date(body.expire_date) : null;
    if (expireDate && Number.isNaN(expireDate.getTime())) {
      return NextResponse.json({ success: false, error: 'Invalid expire date.' }, { status: 400 });
    }

    const description = body.description !== undefined && body.description !== null && String(body.description).trim()
      ? String(body.description).trim()
      : null;

    let imageUrl: string | null = null;
    let imageId: string | null = null;
    const fileCandidate = body.imageFile || (typeof body.image_data_uri === 'string' && body.image_data_uri.startsWith('data:') ? body.image_data_uri : null);
    if (fileCandidate) {
      const check = validateProfilePhotoInput(fileCandidate);
      if (!check.valid) {
        return NextResponse.json({ success: false, error: check.error || 'Invalid image file.' }, { status: 400 });
      }
      const uploaded = await uploadImage(fileCandidate, CLOUDINARY_FOLDERS.website(website.id).images.announcements);
      imageUrl = uploaded?.secure_url || uploaded?.url || null;
      imageId = uploaded?.publicId || null;
    }

    const insertRes = await queryDb(
      `INSERT INTO website_announcements (
         website_id, title, expire_date, description, image, image_id,
         style_config, show_title, show_description,
         created_by, created_by_role, scope_column, scope_id, is_active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, 'academic_head', $11, $12, $13)
       RETURNING *`,
      [
        website.id,
        title,
        expireDate ? expireDate.toISOString() : null,
        description,
        imageUrl,
        imageId,
        JSON.stringify(sanitizeStyleConfig(body.style_config)),
        parseBool(body.show_title, true),
        parseBool(body.show_description, true),
        scope.teacherId,
        scope.scopeColumn,
        targetScopeId,
        parseBool(body.is_active, true),
      ]
    );

    await invalidateNoticesCache(website.id).catch(() => {});
    return NextResponse.json({ success: true, announcement: insertRes.rows[0] }, { status: 201 });
  } catch (error: any) {
    console.error('Academic head announcements POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create Academic Head announcement.' }, { status: 500 });
  }
}

export async function PATCH(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const body = await parsePayload(request);
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid announcement id is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_announcements
       WHERE id = $1
         AND website_id = $2
         AND created_by_role = 'academic_head'
         AND scope_column = $3
         AND scope_id = ANY($4::bigint[])
       LIMIT 1`,
      [id, website.id, scope.scopeColumn, scope.primaryScopeIds]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Announcement not found in your scope.' }, { status: 404 });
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
      const uploaded = await uploadImage(fileCandidate, CLOUDINARY_FOLDERS.website(website.id).images.announcements);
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
        ? sanitizeStyleConfig(body.style_config)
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
        website.id,
      ]
    );

    await invalidateNoticesCache(website.id).catch(() => {});
    return NextResponse.json({ success: true, announcement: updateRes.rows[0] });
  } catch (error: any) {
    console.error('Academic head announcements PATCH error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update Academic Head announcement.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  return PATCH(request, context);
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid announcement id is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_announcements
       WHERE id = $1
         AND website_id = $2
         AND created_by_role = 'academic_head'
         AND scope_column = $3
         AND scope_id = ANY($4::bigint[])
       RETURNING id, image_id`,
      [id, website.id, scope.scopeColumn, scope.primaryScopeIds]
    );
    if (!delRes.rows[0]) {
      return NextResponse.json({ success: false, error: 'Announcement not found in your scope.' }, { status: 404 });
    }
    if (delRes.rows[0].image_id) {
      await deleteImage(delRes.rows[0].image_id).catch(() => {});
    }

    await invalidateNoticesCache(website.id).catch(() => {});
    return NextResponse.json({ success: true, message: 'Announcement deleted successfully.' });
  } catch (error: any) {
    console.error('Academic head announcements DELETE error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete Academic Head announcement.' }, { status: 500 });
  }
}
