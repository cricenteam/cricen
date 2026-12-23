import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import { uploadImage, deleteImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { fetchAwardsCache, invalidateAwardsCache } from 'src/lib/redis/redisClient';

const AWARD_MODULES = ['website-builder', 'awards', 'awards-list', 'awards-create'];

async function verifyAdminAccess(request: any, context: any, action: any = 'view') {
    return verifyAdminModuleAccess(request, context, AWARD_MODULES, action);
}

function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}

function parseOptionalInt(val: any): number | null | 'INVALID' {
    if (val === undefined || val === null || String(val).trim() === '') return null;
    const n = Number(val);
    return Number.isInteger(n) ? n : 'INVALID';
}

async function resolveUniqueAwardSlug(websiteId: number | string, baseSlug: string, excludeId?: number) {
    let candidate = baseSlug;
    for (let i = 0; i < 6; i++) {
        const res = excludeId
            ? await queryDb(`SELECT id FROM website_awards WHERE website_id = $1 AND slug = $2 AND id != $3 LIMIT 1`, [websiteId, candidate, excludeId])
            : await queryDb(`SELECT id FROM website_awards WHERE website_id = $1 AND slug = $2 LIMIT 1`, [websiteId, candidate]);
        if ((res.rowCount ?? 0) === 0) return candidate;
        candidate = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    return `${baseSlug}-${Date.now()}`;
}
function slugify(text: any) {
    const base = String(text || '')
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return base || `award-${Date.now()}`;
}
async function parseAwardRequest(request: any) {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        const data: any = {};
        for (const [key, value] of formData.entries()) {
            if (key === 'image' || key === 'file') {
                data.imageFile = value;
            }
            else {
                data[key] = value;
            }
        }
        return data;
    }
    return await request.json().catch(() => ({}));
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'view');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const slug = searchParams.get('slug')?.trim() || '';
        const search = searchParams.get('search')?.trim() || '';
        const yearParam = searchParams.get('year')?.trim() || '';
        const status = searchParams.get('status') || '';
        if (slug) {
            const single = await fetchAwardsCache(auth.website.id, `admin:slug:${slug}`, async () => {
                const singleRes = await queryDb(`SELECT 
              a.id, a.website_id, a.title, a.slug, a.description, a.year, a.issuer,
              a.is_active, a.created_at, a.updated_at,
              ai.id as image_record_id, ai.image_url, ai.image_id, ai.caption as image_caption
            FROM website_awards a
            LEFT JOIN website_award_images ai ON ai.award_id = a.id
            WHERE a.website_id = $1 AND a.slug = $2
            LIMIT 1`, [auth.website.id, slug]);
                return singleRes.rows[0] || null;
            }, 90);
            if (!single) {
                return NextResponse.json({ success: false, error: 'Award not found' }, { status: 404 });
            }
            return NextResponse.json({ success: true, award: single });
        }
        const parsedYear = yearParam && yearParam !== 'all' ? parseOptionalInt(yearParam) : null;
        if (parsedYear === 'INVALID') {
            return NextResponse.json({ success: false, error: 'Invalid numeric year filter.' }, { status: 400 });
        }
        const listData = await fetchAwardsCache(auth.website.id, `admin:list:${status}:${parsedYear || ''}:${search}`, async () => {
            let query = `
          SELECT 
            a.id, a.website_id, a.title, a.slug, a.description, a.year, a.issuer,
            a.is_active, a.created_at, a.updated_at,
            ai.id as image_record_id, ai.image_url, ai.image_id, ai.caption as image_caption
          FROM website_awards a
          LEFT JOIN website_award_images ai ON ai.award_id = a.id
          WHERE a.website_id = $1
        `;
            const params: any[] = [auth.website.id];
            if (status === 'active') {
                params.push(true);
                query += ` AND a.is_active = $${params.length}`;
            } else if (status === 'inactive') {
                params.push(false);
                query += ` AND a.is_active = $${params.length}`;
            }
            if (parsedYear !== null) {
                params.push(parsedYear);
                query += ` AND a.year = $${params.length}`;
            }
            if (search) {
                params.push(`%${search}%`);
                query += ` AND (a.title ILIKE $${params.length} OR a.issuer ILIKE $${params.length} OR a.description ILIKE $${params.length})`;
            }
            query += ` ORDER BY a.year DESC NULLS LAST, a.id DESC`;
            const result = await queryDb(query, params);
            return { awards: result.rows, total: result.rowCount };
        }, 90);
        return NextResponse.json({ success: true, ...listData });
    }
    catch (error: any) {
        console.error('Error fetching awards:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'create');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await parseAwardRequest(request);
        const isDemo = Boolean(body.is_demo);
        const title = body.title ? String(body.title).trim() : (isDemo ? 'New Institutional Recognition' : '');
        if (!title) {
            return NextResponse.json({ success: false, error: 'Award title is required.' }, { status: 400 });
        }
        const baseSlug = slugify(title);
        const finalSlug = await resolveUniqueAwardSlug(
            auth.website.id,
            isDemo ? `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}` : baseSlug
        );
        const currentYear = new Date().getFullYear();
        const yearParsed = body.year !== undefined ? parseOptionalInt(body.year) : (isDemo ? currentYear : null);
        if (yearParsed === 'INVALID') {
            return NextResponse.json({ success: false, error: 'Invalid numeric year.' }, { status: 400 });
        }
        const year = yearParsed;
        const issuer = body.issuer ? String(body.issuer).trim() : (isDemo ? 'Educational Board / Accrediting Council' : null);
        const description = body.description || (isDemo ? '<p>Details and recognition citations for this achievement.</p>' : '');
        const isActive = body.is_active !== undefined ? (body.is_active === 'true' || body.is_active === true) : (isDemo ? false : true);
        const awardResult = await queryDb(`INSERT INTO website_awards 
        (website_id, title, slug, description, year, issuer, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`, [auth.website.id, title, finalSlug, description, year, issuer, isActive]);
        const createdAward = awardResult.rows[0];
        let savedImage = null;
        const hasImageFile = body.imageFile && typeof body.imageFile === 'object' && body.imageFile.name;
        if (hasImageFile) {
            try {
                const uploadRes = await uploadImage(body.imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.awards);
                const imgResult = await queryDb(`INSERT INTO website_award_images 
            (website_id, award_id, image_url, image_id, caption)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (award_id) DO UPDATE SET
             image_url = EXCLUDED.image_url,
             image_id = EXCLUDED.image_id,
             caption = EXCLUDED.caption,
             updated_at = CURRENT_TIMESTAMP
           RETURNING *`, [
                    auth.website.id,
                    createdAward.id,
                    uploadRes.url,
                    uploadRes.publicId,
                    body.caption || null,
                ]);
                savedImage = imgResult.rows[0];
            }
            catch (uploadErr: any) {
                console.error('Failed to upload award photo:', uploadErr);
                await invalidateAwardsCache(auth.website.id);
                return NextResponse.json({ success: false, error: uploadErr?.message || 'Award photo upload failed.' }, { status: 500 });
            }
        }
        else if (body.image && body.image.image_url) {
            const imgResult = await queryDb(`INSERT INTO website_award_images 
          (website_id, award_id, image_url, image_id, caption)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (award_id) DO UPDATE SET
           image_url = EXCLUDED.image_url,
           image_id = EXCLUDED.image_id,
           caption = EXCLUDED.caption,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`, [
                auth.website.id,
                createdAward.id,
                String(body.image.image_url).trim(),
                body.image.image_id || body.image.publicId || null,
                body.image.caption || null,
            ]);
            savedImage = imgResult.rows[0];
        }
        await invalidateAwardsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: isDemo ? 'Demo award created.' : 'Award created successfully.',
            award: {
                ...createdAward,
                image_record_id: savedImage?.id || null,
                image_url: savedImage?.image_url || null,
                image_id: savedImage?.image_id || null,
                image_caption: savedImage?.caption || null,
            },
        });
    }
    catch (error: any) {
        console.error('Error creating award:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'edit');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await parseAwardRequest(request);
        const { id, current_slug, title, description, year, issuer, is_active, remove_image } = body;
        let targetAward = null;
        if (id !== undefined && id !== null && id !== '') {
            const parsedId = parsePositiveInt(id);
            if (!parsedId) {
                return NextResponse.json({ success: false, error: 'Valid numeric Award ID is required.' }, { status: 400 });
            }
            const existing = await queryDb(`SELECT * FROM website_awards WHERE id = $1 AND website_id = $2`, [parsedId, auth.website.id]);
            if ((existing.rowCount ?? 0) > 0)
                targetAward = existing.rows[0];
        }
        else if (current_slug) {
            const existing = await queryDb(`SELECT * FROM website_awards WHERE slug = $1 AND website_id = $2`, [current_slug, auth.website.id]);
            if ((existing.rowCount ?? 0) > 0)
                targetAward = existing.rows[0];
        }
        if (!targetAward) {
            return NextResponse.json({ success: false, error: 'Award not found or unauthorized.' }, { status: 404 });
        }
        const yearParsed = year !== undefined ? parseOptionalInt(year) : targetAward.year;
        if (yearParsed === 'INVALID') {
            return NextResponse.json({ success: false, error: 'Invalid numeric year.' }, { status: 400 });
        }
        const awardId = targetAward.id;
        let finalSlug = targetAward.slug;
        if (title && String(title).trim() !== targetAward.title) {
            finalSlug = await resolveUniqueAwardSlug(auth.website.id, slugify(title), awardId);
        }
        const isActiveVal = is_active !== undefined ? (is_active === 'true' || is_active === true) : null;
        const resolvedIssuer = issuer !== undefined ? (String(issuer).trim() || null) : targetAward.issuer;
        await queryDb(`UPDATE website_awards
       SET title = COALESCE($1, title),
           slug = $2,
           description = COALESCE($3, description),
           year = $4,
           issuer = $5,
           is_active = COALESCE($6, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 AND website_id = $8`, [
            title ? String(title).trim() : null,
            finalSlug,
            description !== undefined ? description : null,
            yearParsed,
            resolvedIssuer,
            isActiveVal,
            awardId,
            auth.website.id,
        ]);
        const existingImgRes = await queryDb(`SELECT * FROM website_award_images WHERE award_id = $1 AND website_id = $2`, [awardId, auth.website.id]);
        const existingImg = existingImgRes.rows[0] || null;
        const shouldRemoveImage = remove_image === 'true' || remove_image === true;
        const hasNewImageFile = body.imageFile && typeof body.imageFile === 'object' && body.imageFile.name;
        if (shouldRemoveImage) {
            if (existingImg?.image_id) {
                await deleteImage(existingImg.image_id).catch(() => { });
            }
            await queryDb(`DELETE FROM website_award_images WHERE award_id = $1 AND website_id = $2`, [awardId, auth.website.id]);
        }
        else if (hasNewImageFile) {
            try {
                const uploadRes = await uploadImage(body.imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.awards);
                const resolvedCaption = body.caption !== undefined ? (String(body.caption).trim() || null) : (existingImg?.caption || null);
                await queryDb(`INSERT INTO website_award_images 
            (website_id, award_id, image_url, image_id, caption)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (award_id) DO UPDATE SET
             image_url = EXCLUDED.image_url,
             image_id = EXCLUDED.image_id,
             caption = EXCLUDED.caption,
             updated_at = CURRENT_TIMESTAMP`, [
                    auth.website.id,
                    awardId,
                    uploadRes.url,
                    uploadRes.publicId,
                    resolvedCaption,
                ]);
                if (existingImg?.image_id && existingImg.image_id !== uploadRes.publicId) {
                    await deleteImage(existingImg.image_id).catch(() => { });
                }
            }
            catch (uploadErr: any) {
                console.error('Failed to upload new award image:', uploadErr);
                await invalidateAwardsCache(auth.website.id);
                return NextResponse.json({ success: false, error: uploadErr?.message || 'Award photo upload failed.' }, { status: 500 });
            }
        }
        else if (body.image && body.image.image_url) {
            await queryDb(`INSERT INTO website_award_images 
          (website_id, award_id, image_url, image_id, caption)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (award_id) DO UPDATE SET
           image_url = EXCLUDED.image_url,
           image_id = EXCLUDED.image_id,
           caption = EXCLUDED.caption,
           updated_at = CURRENT_TIMESTAMP`, [
                auth.website.id,
                awardId,
                String(body.image.image_url).trim(),
                body.image.image_id || body.image.publicId || null,
                body.image.caption || null,
            ]);
        }
        else if (body.caption !== undefined && existingImg) {
            await queryDb(`UPDATE website_award_images SET caption = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`, [body.caption || null, existingImg.id, auth.website.id]);
        }
        const fullAward = await queryDb(`SELECT 
        a.id, a.website_id, a.title, a.slug, a.description, a.year, a.issuer, a.is_active, a.created_at, a.updated_at,
        ai.id as image_record_id, ai.image_url, ai.image_id, ai.caption as image_caption
       FROM website_awards a
       LEFT JOIN website_award_images ai ON ai.award_id = a.id
       WHERE a.id = $1 AND a.website_id = $2`, [awardId, auth.website.id]);
        await invalidateAwardsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Award updated successfully.',
            award: fullAward.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error updating award:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'delete');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const queryId = searchParams.get('id');
        const querySlug = searchParams.get('slug');
        const body = await request.json().catch(() => ({}));
        const rawId = queryId || body.id;
        const slug = querySlug || body.slug;
        const parsedId = rawId ? parsePositiveInt(rawId) : null;
        if (rawId && !parsedId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Award ID is required.' }, { status: 400 });
        }
        if (!parsedId && !slug) {
            return NextResponse.json({ success: false, error: 'Award ID or slug is required for deletion.' }, { status: 400 });
        }
        let existingImgId = null;
        if (parsedId) {
            const imgRes = await queryDb(`SELECT ai.image_id FROM website_award_images ai WHERE ai.award_id = $1 AND ai.website_id = $2`, [parsedId, auth.website.id]);
            existingImgId = imgRes.rows[0]?.image_id;
        }
        else {
            const imgRes = await queryDb(`SELECT ai.image_id FROM website_award_images ai 
         JOIN website_awards a ON a.id = ai.award_id
         WHERE a.slug = $1 AND a.website_id = $2`, [slug, auth.website.id]);
            existingImgId = imgRes.rows[0]?.image_id;
        }
        let deleteResult;
        if (parsedId) {
            deleteResult = await queryDb(`DELETE FROM website_awards WHERE id = $1 AND website_id = $2 RETURNING id, title`, [parsedId, auth.website.id]);
        }
        else {
            deleteResult = await queryDb(`DELETE FROM website_awards WHERE slug = $1 AND website_id = $2 RETURNING id, title`, [slug, auth.website.id]);
        }
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Award not found or already deleted.' }, { status: 404 });
        }
        if (existingImgId) {
            await deleteImage(existingImgId).catch(() => { });
        }
        await invalidateAwardsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: `Award "${deleteResult.rows[0].title}" deleted successfully.`,
        });
    }
    catch (error: any) {
        console.error('Error deleting award:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
