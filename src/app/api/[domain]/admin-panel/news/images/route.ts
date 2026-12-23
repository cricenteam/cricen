import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import { uploadImage, deleteImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { fetchNewsCache, invalidateNewsCache } from 'src/lib/redis/redisClient';

const NEWS_MODULES = ['website-builder', 'news', 'news-list', 'news-create'];

async function verifyAdminAccess(request: any, context: any, action: string = 'view') {
    return verifyAdminModuleAccess(request, context, NEWS_MODULES, action);
}

function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}
async function parseNewsImageRequest(request: any) {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        const data: any = {};
        for (const [key, value] of formData.entries()) {
            if (key === 'file' || key === 'image') {
                data.file = value;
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
        const rawNewsId = searchParams.get('news_id');
        const parsedNewsId = rawNewsId ? parsePositiveInt(rawNewsId) : null;
        if (rawNewsId && !parsedNewsId) {
            return NextResponse.json({ success: false, error: 'Valid numeric news_id is required.' }, { status: 400 });
        }
        const data = await fetchNewsCache(auth.website.id, `images:${parsedNewsId || 'all'}`, async () => {
            let query = `
          SELECT 
            ni.id, ni.news_id, ni.image_url, ni.image_id, ni.caption, ni.is_cover,
            ni.display_order, ni.created_at, ni.updated_at,
            n.title as news_title, n.slug as news_slug, n.category as news_category
          FROM website_news_images ni
          JOIN website_news n ON n.id = ni.news_id AND n.website_id = ni.website_id
          WHERE ni.website_id = $1
        `;
            const params: any[] = [auth.website.id];
            if (parsedNewsId) {
                params.push(parsedNewsId);
                query += ` AND ni.news_id = $${params.length}`;
            }
            query += ` ORDER BY ni.news_id DESC, ni.is_cover DESC, ni.display_order ASC, ni.id ASC`;
            const result = await queryDb(query, params);
            return { images: result.rows, total: result.rowCount };
        }, 90);
        return NextResponse.json({ success: true, ...data });
    }
    catch (error: any) {
        console.error('Error fetching news images:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'create');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await parseNewsImageRequest(request);
        const { news_id, image_url, image_id, caption, is_cover, display_order, file } = body;
        const parsedNewsId = parsePositiveInt(news_id);
        if (!parsedNewsId) {
            return NextResponse.json({ success: false, error: 'Valid numeric News article ID is required.' }, { status: 400 });
        }
        const newsCheck = await queryDb(`SELECT id, title FROM website_news WHERE id = $1 AND website_id = $2`, [parsedNewsId, auth.website.id]);
        if (newsCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'News article not found or unauthorized.' }, { status: 404 });
        }
        let finalImageUrl = image_url;
        let finalImageId = image_id || null;
        if (file && typeof file === 'object' && file.name) {
            try {
                const uploadRes = await uploadImage(file, CLOUDINARY_FOLDERS.website(auth.website.id).images.news);
                finalImageUrl = uploadRes.url;
                finalImageId = uploadRes.publicId;
            }
            catch (uploadErr: any) {
                console.error('Cloudinary upload error:', uploadErr);
                return NextResponse.json({ success: false, error: 'Failed to upload photo to Cloudinary.' }, { status: 500 });
            }
        }
        if (!finalImageUrl || !String(finalImageUrl).trim()) {
            return NextResponse.json({ success: false, error: 'Image file or image URL is required.' }, { status: 400 });
        }
        const isCoverBool = is_cover === 'true' || is_cover === true;
        if (isCoverBool) {
            await queryDb(`UPDATE website_news_images SET is_cover = FALSE WHERE news_id = $1 AND website_id = $2`, [news_id, auth.website.id]);
        }
        const insertResult = await queryDb(`INSERT INTO website_news_images 
        (website_id, news_id, image_url, image_id, caption, is_cover, display_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`, [
            auth.website.id,
            news_id,
            String(finalImageUrl).trim(),
            finalImageId,
            caption || null,
            isCoverBool,
            parseInt(display_order, 10) || 0
        ]);
        await invalidateNewsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: `Image added to "${newsCheck.rows[0].title}".`,
            image: insertResult.rows[0]
        });
    }
    catch (error: any) {
        console.error('Error adding news image:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'edit');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await parseNewsImageRequest(request);
        const { id, caption, is_cover, display_order } = body;
        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Image ID is required for update.' }, { status: 400 });
        }
        const imgCheck = await queryDb(`SELECT * FROM website_news_images WHERE id = $1 AND website_id = $2`, [parsedId, auth.website.id]);
        if (imgCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'News image not found.' }, { status: 404 });
        }
        const currentImg = imgCheck.rows[0];
        const isCoverBool = is_cover !== undefined ? (is_cover === 'true' || is_cover === true) : undefined;
        if (isCoverBool === true) {
            await queryDb(`UPDATE website_news_images SET is_cover = FALSE WHERE news_id = $1 AND website_id = $2`, [currentImg.news_id, auth.website.id]);
        }
        const ordParsed = display_order !== undefined && display_order !== '' ? Number(display_order) : null;
        const updateResult = await queryDb(`UPDATE website_news_images
       SET caption = COALESCE($1, caption),
           is_cover = COALESCE($2, is_cover),
           display_order = COALESCE($3, display_order),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5
       RETURNING *`, [
            caption !== undefined ? caption : null,
            isCoverBool !== undefined ? isCoverBool : null,
            ordParsed !== null && Number.isInteger(ordParsed) ? ordParsed : null,
            parsedId,
            auth.website.id
        ]);
        await invalidateNewsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'News image updated successfully.',
            image: updateResult.rows[0]
        });
    }
    catch (error: any) {
        console.error('Error updating news image:', error);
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
        const body = await request.json().catch(() => ({}));
        const parsedId = parsePositiveInt(queryId || body.id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Image ID is required for deletion.' }, { status: 400 });
        }
        const deleteResult = await queryDb(`DELETE FROM website_news_images WHERE id = $1 AND website_id = $2 RETURNING id, news_id, image_id, is_cover`, [parsedId, auth.website.id]);
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'News image not found or already deleted.' }, { status: 404 });
        }
        const deletedRecord = deleteResult.rows[0];
        if (deletedRecord.is_cover) {
            await queryDb(
                `UPDATE website_news_images
                 SET is_cover = TRUE
                 WHERE id = (
                   SELECT id FROM website_news_images
                   WHERE news_id = $1 AND website_id = $2
                   ORDER BY display_order ASC, id ASC
                   LIMIT 1
                 )`,
                [deletedRecord.news_id, auth.website.id]
            );
        }
        if (deletedRecord.image_id) {
            await deleteImage(deletedRecord.image_id).catch(() => { });
        }
        await invalidateNewsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'News image deleted successfully.'
        });
    }
    catch (error: any) {
        console.error('Error deleting news image:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
