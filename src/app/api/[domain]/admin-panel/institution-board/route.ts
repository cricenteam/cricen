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
  parseOrderNo,
  parsePositiveInt,
  cleanNullableString,
} from 'src/lib/institution/institutionHelper';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

const BoardMemberSchema = z
  .object({
    teacher_id: z.coerce.number().int().positive().nullable().optional(),
    full_name: z.string().trim().max(255).nullable().optional(),
    designation: z.string().trim().min(1, 'Designation is required').max(255),
    email: z.string().trim().email('Invalid email').max(255).nullable().optional(),
    phone: z.string().trim().max(50).nullable().optional(),
    bio: z.string().trim().max(8000).nullable().optional(),
    organization: z.string().trim().max(255).nullable().optional(),
    photo_url: z.string().trim().max(2000).nullable().optional(),
    sort_order: z.coerce.number().int().min(0).max(99999).default(0),
    is_active: z.boolean().default(true),
  })
  .refine((v) => Boolean(v.teacher_id) || Boolean(v.full_name && v.full_name.trim().length > 0), {
    message: 'Full name is required when not linking a teacher.',
  });

const ReorderSchema = z.object({
  action: z.literal('reorder'),
  items: z.array(
    z.object({
      id: z.coerce.number().int().positive(),
      sort_order: z.coerce.number().int().min(0).max(99999),
    })
  ).min(1),
});

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyInstitutionAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const status = (searchParams.get('status') || '').trim();

    const data = await fetchInstitutionCache(
      websiteId,
      `admin:institution_board:${status}:${search.toLowerCase()}`,
      async () => {
        const params: any[] = [websiteId];
        let whereSql = `WHERE b.website_id = $1`;
        if (status === 'active') {
          params.push(true);
          whereSql += ` AND b.is_active = $${params.length}`;
        } else if (status === 'inactive') {
          params.push(false);
          whereSql += ` AND b.is_active = $${params.length}`;
        }
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (COALESCE(b.full_name, t.name, '') ILIKE $${params.length} OR b.designation ILIKE $${params.length} OR COALESCE(b.organization, '') ILIKE $${params.length})`;
        }

        const [boardRes, teachersRes] = await Promise.all([
          queryDb(
            `SELECT b.*,
                    COALESCE(NULLIF(b.full_name, ''), t.name) AS display_name,
                    COALESCE(NULLIF(b.photo_url, ''), t.photo_url) AS effective_photo_url,
                    COALESCE(NULLIF(b.email, ''), t.email) AS effective_email,
                    COALESCE(NULLIF(b.phone, ''), t.phone, t.number) AS effective_phone,
                    t.name AS linked_teacher_name,
                    COALESCE(NULLIF(t.username, ''), split_part(t.email, '@', 1), t.id::text) AS linked_teacher_username
             FROM website_institution_board b
             LEFT JOIN website_teachers t ON t.id = b.teacher_id AND t.website_id = b.website_id
             ${whereSql}
             ORDER BY b.sort_order ASC, b.id ASC`,
            params
          ),
          queryDb(
            `SELECT t.id, t.name, t.email, COALESCE(t.phone, t.number) AS phone, t.photo_url,
                    COALESCE(des.title, 'Faculty') AS designation
             FROM website_teachers t
             LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
             WHERE t.website_id = $1 AND t.is_active = TRUE
             ORDER BY t.name ASC`,
            [websiteId]
          ),
        ]);
        return {
          members: boardRes.rows || [],
          teachers: teachersRes.rows || [],
        };
      },
      120
    );

    return NextResponse.json({
      success: true,
      members: data.members,
      teachers: data.teachers,
      total: data.members.length,
    });
  } catch (err) {
    console.error('GET /admin-panel/institution-board error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load institution board.' }, { status: 500 });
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

    const parsed = BoardMemberSchema.safeParse({
      teacher_id: body.teacher_id ? Number(body.teacher_id) : null,
      full_name: cleanNullableString(body.full_name) ?? null,
      designation: cleanNullableString(body.designation) ?? '',
      email: cleanNullableString(body.email) ?? null,
      phone: cleanNullableString(body.phone) ?? null,
      bio: cleanNullableString(body.bio) ?? null,
      organization: cleanNullableString(body.organization) ?? null,
      photo_url: cleanNullableString(body.photo_url) ?? null,
      sort_order: parseOrderNo(body.sort_order, 0) ?? 0,
      is_active: parseBoolFlag(body.is_active, true) ?? true,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid board member payload.' },
        { status: 400 }
      );
    }
    const input = parsed.data;

    if (input.teacher_id) {
      const tCheck = await queryDb(
        `SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [input.teacher_id, websiteId]
      );
      if (tCheck.rowCount === 0) {
        return NextResponse.json(
          { success: false, error: 'Linked teacher does not belong to this institution.' },
          { status: 400 }
        );
      }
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

    const res = await queryDb(
      `INSERT INTO website_institution_board (
         website_id, teacher_id, full_name, designation, email, phone, bio,
         photo_url, photo_id, organization, sort_order, is_active, created_by_admin_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        websiteId,
        input.teacher_id ?? null,
        input.full_name ?? null,
        input.designation,
        input.email ?? null,
        input.phone ?? null,
        input.bio ?? null,
        photoUrl,
        photoId,
        input.organization ?? null,
        input.sort_order,
        input.is_active,
        auth.adminId,
      ]
    );

    await invalidateInstitutionCache(websiteId);
    safeRevalidateWebsiteTags(websiteId);

    return NextResponse.json({
      success: true,
      message: 'Board member added successfully.',
      member: res.rows[0],
    }, { status: 201 });
  } catch (err: any) {
    console.error('POST /admin-panel/institution-board error:', err);
    const status = err?.statusCode === 400 ? 400 : 500;
    return NextResponse.json(
      { success: false, error: status === 400 ? err.message : 'Failed to create board member.' },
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

    if (body.action === 'reorder') {
      const reorderParsed = ReorderSchema.safeParse(body);
      if (!reorderParsed.success) {
        return NextResponse.json({ success: false, error: 'Invalid reorder payload.' }, { status: 400 });
      }
      await withTransaction(async (client: any) => {
        for (const item of reorderParsed.data.items) {
          await client.query(
            `UPDATE website_institution_board SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
            [item.sort_order, item.id, websiteId]
          );
        }
      });
      await invalidateInstitutionCache(websiteId);
      safeRevalidateWebsiteTags(websiteId);
      return NextResponse.json({ success: true, message: 'Board member order updated.' });
    }

    const id = parsePositiveInt(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Valid board member ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_institution_board WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [id, websiteId]
    );
    if (existingRes.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Board member not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    const parsed = BoardMemberSchema.safeParse({
      teacher_id: body.teacher_id !== undefined ? (body.teacher_id ? Number(body.teacher_id) : null) : existing.teacher_id,
      full_name: body.full_name !== undefined ? cleanNullableString(body.full_name) : existing.full_name,
      designation: body.designation !== undefined ? cleanNullableString(body.designation) : existing.designation,
      email: body.email !== undefined ? cleanNullableString(body.email) : existing.email,
      phone: body.phone !== undefined ? cleanNullableString(body.phone) : existing.phone,
      bio: body.bio !== undefined ? cleanNullableString(body.bio) : existing.bio,
      organization: body.organization !== undefined ? cleanNullableString(body.organization) : existing.organization,
      photo_url: body.photo_url !== undefined ? cleanNullableString(body.photo_url) : existing.photo_url,
      sort_order: body.sort_order !== undefined ? parseOrderNo(body.sort_order, existing.sort_order) : existing.sort_order,
      is_active: body.is_active !== undefined ? parseBoolFlag(body.is_active, existing.is_active) : existing.is_active,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid board member payload.' },
        { status: 400 }
      );
    }
    const input = parsed.data;

    if (input.teacher_id) {
      const tCheck = await queryDb(
        `SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [input.teacher_id, websiteId]
      );
      if (tCheck.rowCount === 0) {
        return NextResponse.json(
          { success: false, error: 'Linked teacher does not belong to this institution.' },
          { status: 400 }
        );
      }
    }

    let nextPhotoUrl: string | null = existing.photo_url || null;
    let nextPhotoId: string | null = existing.photo_id || null;
    if (imageFile) {
      const up = await uploadProfilePhoto300x300(imageFile, CLOUDINARY_FOLDERS.website(websiteId).images.board);
      nextPhotoUrl = up.secure_url || up.url || null;
      nextPhotoId = up.publicId || up.id || null;
    } else if (typeof input.photo_url === 'string' && input.photo_url.startsWith('data:image')) {
      const up = await uploadProfilePhoto300x300(input.photo_url, CLOUDINARY_FOLDERS.website(websiteId).images.board);
      nextPhotoUrl = up.secure_url || up.url || null;
      nextPhotoId = up.publicId || up.id || null;
    } else if (body.photo_url !== undefined) {
      nextPhotoUrl = input.photo_url ? sanitizeSafeUrl(input.photo_url, '', { allowDataImage: true }) || null : null;
      if (!nextPhotoUrl) nextPhotoId = null;
    }

    const updated = await queryDb(
      `UPDATE website_institution_board
       SET teacher_id = $1,
           full_name = $2,
           designation = $3,
           email = $4,
           phone = $5,
           bio = $6,
           photo_url = $7,
           photo_id = $8,
           organization = $9,
           sort_order = $10,
           is_active = $11,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $12 AND website_id = $13
       RETURNING *`,
      [
        input.teacher_id ?? null,
        input.full_name ?? null,
        input.designation,
        input.email ?? null,
        input.phone ?? null,
        input.bio ?? null,
        nextPhotoUrl,
        nextPhotoId,
        input.organization ?? null,
        input.sort_order,
        input.is_active,
        id,
        websiteId,
      ]
    );

    await cleanupReplacedCloudinaryAsset(existing.photo_id, nextPhotoId);
    await invalidateInstitutionCache(websiteId);
    safeRevalidateWebsiteTags(websiteId);

    return NextResponse.json({
      success: true,
      message: 'Board member updated successfully.',
      member: updated.rows[0],
    });
  } catch (err: any) {
    console.error('PUT /admin-panel/institution-board error:', err);
    const status = err?.statusCode === 400 ? 400 : 500;
    return NextResponse.json(
      { success: false, error: status === 400 ? err.message : 'Failed to update board member.' },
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
      return NextResponse.json({ success: false, error: 'Valid board member ID is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_institution_board WHERE id = $1 AND website_id = $2 RETURNING id, photo_id`,
      [id, websiteId]
    );
    if (delRes.rowCount === 0) {
      return NextResponse.json({ success: false, error: 'Board member not found.' }, { status: 404 });
    }

    await cleanupReplacedCloudinaryAsset(delRes.rows[0]?.photo_id);
    await invalidateInstitutionCache(websiteId);
    safeRevalidateWebsiteTags(websiteId);

    return NextResponse.json({ success: true, message: 'Board member deleted.' });
  } catch (err) {
    console.error('DELETE /admin-panel/institution-board error:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete board member.' }, { status: 500 });
  }
}
