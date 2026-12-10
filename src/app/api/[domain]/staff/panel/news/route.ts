import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { deleteImage } from 'src/lib/database/cloudinary';
import { fetchNewsCache, invalidateNewsCache } from 'src/lib/redis/redisClient';

const NEWS_MODULES = ['website-builder', 'news', 'news-list', 'news-create'];

async function verifyStaffAccess(request: any, context: any, action: string = 'view') {
    return verifyStaffModuleAccess(request, context, NEWS_MODULES, action);
}

function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}

function parseValidDateString(val: any): string | null | undefined {
    if (val === undefined) return undefined;
    if (val === null || String(val).trim() === '') return null;
    const str = String(val).trim();
    const d = new Date(str);
    return isNaN(d.getTime()) ? ('INVALID' as any) : str;
}

async function resolveUniqueNewsSlug(websiteId: number | string, baseSlug: string, excludeId?: number) {
    let candidate = baseSlug;
    for (let i = 0; i < 6; i++) {
        const res = excludeId
            ? await queryDb(`SELECT id FROM website_news WHERE website_id = $1 AND slug = $2 AND id != $3 LIMIT 1`, [websiteId, candidate, excludeId])
            : await queryDb(`SELECT id FROM website_news WHERE website_id = $1 AND slug = $2 LIMIT 1`, [websiteId, candidate]);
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
    return base || `news-${Date.now()}`;
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const slug = searchParams.get('slug')?.trim() || '';
        const search = searchParams.get('search')?.trim() || '';
        const category = searchParams.get('category') || '';
        const status = searchParams.get('status') || '';
        if (slug) {
            const cachedSingle = await fetchNewsCache(auth.website.id, `staff:slug:${slug}`, async () => {
                const singleRes = await queryDb(`SELECT 
              n.id, n.website_id, n.title, n.slug, n.summary, n.content,
              n.category, n.published_date, n.is_published, n.created_at, n.updated_at,
              COALESCE(
                (SELECT json_agg(
                  json_build_object('id', ni.id, 'image_url', ni.image_url, 'image_id', ni.image_id, 'caption', ni.caption, 'is_cover', ni.is_cover, 'display_order', ni.display_order)
                  ORDER BY ni.is_cover DESC, ni.display_order ASC, ni.id ASC
                ) FROM website_news_images ni WHERE ni.news_id = n.id),
                '[]'::json
              ) as images
            FROM website_news n
            WHERE n.website_id = $1 AND n.slug = $2
            LIMIT 1`, [auth.website.id, slug]);
                return singleRes.rows[0] || null;
            }, 90);
            if (!cachedSingle) {
                return NextResponse.json({ success: false, error: 'News article not found' }, { status: 404 });
            }
            return NextResponse.json({ success: true, news: cachedSingle });
        }
        const cacheKey = `staff:list:${status}:${category}:${search}`;
        const listData = await fetchNewsCache(auth.website.id, cacheKey, async () => {
            let query = `
          SELECT 
            n.id, n.website_id, n.title, n.slug, n.summary, n.content,
            n.category, n.published_date, n.is_published, n.created_at, n.updated_at,
            COALESCE(
              (SELECT json_agg(
                json_build_object('id', ni.id, 'image_url', ni.image_url, 'image_id', ni.image_id, 'caption', ni.caption, 'is_cover', ni.is_cover, 'display_order', ni.display_order)
                ORDER BY ni.is_cover DESC, ni.display_order ASC, ni.id ASC
              ) FROM website_news_images ni WHERE ni.news_id = n.id),
              '[]'::json
            ) as images
          FROM website_news n
          WHERE n.website_id = $1
        `;
            const params: any[] = [auth.website.id];
            if (status === 'published') {
                params.push(true);
                query += ` AND n.is_published = $${params.length}`;
            } else if (status === 'draft') {
                params.push(false);
                query += ` AND n.is_published = $${params.length}`;
            }
            if (category && category !== 'all') {
                params.push(category);
                query += ` AND n.category = $${params.length}`;
            }
            if (search) {
                params.push(`%${search}%`);
                query += ` AND (n.title ILIKE $${params.length} OR n.summary ILIKE $${params.length} OR n.content ILIKE $${params.length})`;
            }
            query += ` ORDER BY n.published_date DESC, n.id DESC`;
            const result = await queryDb(query, params);
            return { news: result.rows, total: result.rowCount };
        }, 90);
        return NextResponse.json({ success: true, ...listData });
    }
    catch (error: any) {
        console.error('Error fetching news:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'create');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json().catch(() => ({}));
        const isDemo = Boolean(body.is_demo);
        const title = body.title ? String(body.title).trim() : (isDemo ? 'New Campus Bulletin & Notice' : '');
        if (!title) {
            return NextResponse.json({ success: false, error: 'News headline title is required.' }, { status: 400 });
        }
        const parsedDate = parseValidDateString(body.published_date);
        if (parsedDate === 'INVALID') {
            return NextResponse.json({ success: false, error: 'Invalid published_date format.' }, { status: 400 });
        }
        const baseSlug = slugify(title);
        const finalSlug = await resolveUniqueNewsSlug(auth.website.id, isDemo ? `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}` : baseSlug);
        const summary = body.summary || (isDemo ? '<p>Summary lead paragraph for this news announcement.</p>' : '');
        const content = body.content || (isDemo ? '<p>Full comprehensive story article, event highlights and quotes.</p>' : '');
        const category = body.category ? String(body.category).trim() : 'General';
        const isPublished = body.is_published !== undefined ? Boolean(body.is_published) : (isDemo ? false : true);
        const newsResult = await queryDb(`INSERT INTO website_news 
        (website_id, title, slug, summary, content, category, published_date, is_published)
       VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::DATE, CURRENT_DATE), $8)
       RETURNING *`, [
            auth.website.id,
            title,
            finalSlug,
            summary,
            content,
            category,
            parsedDate || null,
            isPublished,
        ]);
        const createdNews = newsResult.rows[0];
        const savedImages: any[] = [];
        if (Array.isArray(body.images) && body.images.length > 0) {
            let coverAssigned = false;
            const explicitCoverIdx = body.images.findIndex((img: any) => img?.is_cover === true || img?.is_cover === 'true');
            for (let i = 0; i < body.images.length; i++) {
                const img = body.images[i];
                if (img && (img.image_url || img.url)) {
                    const imgUrl = img.image_url || img.url;
                    const isCover = explicitCoverIdx >= 0 ? (i === explicitCoverIdx) : (!coverAssigned && i === 0);
                    if (isCover) coverAssigned = true;
                    const ordParsed = Number(img.display_order);
                    const imgRes = await queryDb(`INSERT INTO website_news_images 
              (website_id, news_id, image_url, image_id, caption, is_cover, display_order)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`, [
                        auth.website.id,
                        createdNews.id,
                        String(imgUrl).trim(),
                        img.image_id || img.publicId || null,
                        img.caption || null,
                        isCover,
                        Number.isInteger(ordParsed) ? ordParsed : i,
                    ]);
                    savedImages.push(imgRes.rows[0]);
                }
            }
        }
        await invalidateNewsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: isDemo ? 'Demo news article created.' : 'News article created successfully.',
            news: {
                ...createdNews,
                images: savedImages,
            },
        });
    }
    catch (error: any) {
        console.error('Error creating news:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'edit');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json().catch(() => ({}));
        const { id, current_slug, title, summary, content, category, published_date, is_published, images } = body;
        let targetNews = null;
        if (id !== undefined && id !== null && id !== '') {
            const parsedId = parsePositiveInt(id);
            if (!parsedId) {
                return NextResponse.json({ success: false, error: 'Valid News ID is required.' }, { status: 400 });
            }
            const existing = await queryDb(`SELECT * FROM website_news WHERE id = $1 AND website_id = $2`, [parsedId, auth.website.id]);
            if ((existing.rowCount ?? 0) > 0)
                targetNews = existing.rows[0];
        }
        else if (current_slug) {
            const existing = await queryDb(`SELECT * FROM website_news WHERE slug = $1 AND website_id = $2`, [current_slug, auth.website.id]);
            if ((existing.rowCount ?? 0) > 0)
                targetNews = existing.rows[0];
        }
        if (!targetNews) {
            return NextResponse.json({ success: false, error: 'News article not found or unauthorized.' }, { status: 404 });
        }
        const parsedDate = parseValidDateString(published_date);
        if (parsedDate === 'INVALID') {
            return NextResponse.json({ success: false, error: 'Invalid published_date format.' }, { status: 400 });
        }
        const newsId = targetNews.id;
        let finalSlug = targetNews.slug;
        if (title && String(title).trim() !== targetNews.title) {
            finalSlug = await resolveUniqueNewsSlug(auth.website.id, slugify(title), newsId);
        }
        await queryDb(`UPDATE website_news
       SET title = COALESCE($1, title),
           slug = $2,
           summary = COALESCE($3, summary),
           content = COALESCE($4, content),
           category = COALESCE($5, category),
           published_date = COALESCE($6::DATE, published_date),
           is_published = COALESCE($7, is_published),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 AND website_id = $9`, [
            title ? String(title).trim() : null,
            finalSlug,
            summary !== undefined ? summary : null,
            content !== undefined ? content : null,
            category !== undefined ? (category ? String(category).trim() : 'General') : null,
            parsedDate || null,
            is_published !== undefined ? Boolean(is_published) : null,
            newsId,
            auth.website.id,
        ]);
        if (Array.isArray(images) && images.length > 0) {
            for (let i = 0; i < images.length; i++) {
                const img = images[i];
                if (img && (img.image_url || img.url) && !img.id) {
                    const isCover = Boolean(img.is_cover);
                    if (isCover) {
                        await queryDb(`UPDATE website_news_images SET is_cover = FALSE WHERE news_id = $1 AND website_id = $2`, [newsId, auth.website.id]);
                    }
                    const ordParsed = Number(img.display_order);
                    await queryDb(`INSERT INTO website_news_images 
              (website_id, news_id, image_url, image_id, caption, is_cover, display_order)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`, [
                        auth.website.id,
                        newsId,
                        String(img.image_url || img.url).trim(),
                        img.image_id || img.publicId || null,
                        img.caption || null,
                        isCover,
                        Number.isInteger(ordParsed) ? ordParsed : i,
                    ]);
                }
            }
        }
        await invalidateNewsCache(auth.website.id);
        const fullNews = await queryDb(`SELECT 
        n.id, n.website_id, n.title, n.slug, n.summary, n.content, n.category, n.published_date, n.is_published, n.created_at, n.updated_at,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', ni.id,
                'image_url', ni.image_url,
                'image_id', ni.image_id,
                'caption', ni.caption,
                'is_cover', ni.is_cover,
                'display_order', ni.display_order
              ) ORDER BY ni.is_cover DESC, ni.display_order ASC, ni.id ASC
            )
            FROM website_news_images ni
            WHERE ni.news_id = n.id
          ),
          '[]'::json
        ) as images
       FROM website_news n
       WHERE n.id = $1 AND n.website_id = $2`, [newsId, auth.website.id]);
        return NextResponse.json({
            success: true,
            message: 'News article updated successfully.',
            news: fullNews.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error updating news:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'delete');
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
            return NextResponse.json({ success: false, error: 'Valid numeric News ID required.' }, { status: 400 });
        }
        if (!parsedId && !slug) {
            return NextResponse.json({ success: false, error: 'News article ID or slug required for deletion.' }, { status: 400 });
        }
        let imageRecords: any[] = [];
        if (parsedId) {
            const imgRes = await queryDb(`SELECT image_id FROM website_news_images WHERE news_id = $1 AND website_id = $2`, [parsedId, auth.website.id]);
            imageRecords = imgRes.rows;
        }
        else {
            const imgRes = await queryDb(`SELECT ni.image_id FROM website_news_images ni
         JOIN website_news n ON n.id = ni.news_id
         WHERE n.slug = $1 AND n.website_id = $2`, [slug, auth.website.id]);
            imageRecords = imgRes.rows;
        }
        let deleteResult;
        if (parsedId) {
            deleteResult = await queryDb(`DELETE FROM website_news WHERE id = $1 AND website_id = $2 RETURNING id, title`, [parsedId, auth.website.id]);
        }
        else {
            deleteResult = await queryDb(`DELETE FROM website_news WHERE slug = $1 AND website_id = $2 RETURNING id, title`, [slug, auth.website.id]);
        }
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'News article not found or already deleted.' }, { status: 404 });
        }
        for (const record of imageRecords) {
            if (record.image_id) {
                await deleteImage(record.image_id).catch(() => { });
            }
        }
        await invalidateNewsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: `News article "${deleteResult.rows[0].title}" deleted successfully.`,
        });
    }
    catch (error: any) {
        console.error('Error deleting news:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
