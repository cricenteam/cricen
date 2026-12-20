import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { deleteImage } from 'src/lib/database/cloudinary';
import { fetchAwardsCache, invalidateAwardsCache } from 'src/lib/redis/redisClient';

const AWARD_MODULES = ['website-builder', 'awards', 'awards-list', 'awards-create'];

async function verifyStaffAccess(request: any, context: any, action: any = 'view') {
    return verifyStaffModuleAccess(request, context, AWARD_MODULES, action);
}

function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const rawAwardId = searchParams.get('award_id');
        const parsedAwardId = rawAwardId ? parsePositiveInt(rawAwardId) : null;
        if (rawAwardId && !parsedAwardId) {
            return NextResponse.json({ success: false, error: 'Valid numeric award_id is required.' }, { status: 400 });
        }
        const data = await fetchAwardsCache(auth.website.id, `images:${parsedAwardId || 'all'}`, async () => {
            let query = `
          SELECT 
            ai.id, ai.award_id, ai.image_url, ai.image_id, ai.caption, ai.created_at, ai.updated_at,
            a.title as award_title, a.slug as award_slug, a.year as award_year, a.issuer as award_issuer
          FROM website_award_images ai
          JOIN website_awards a ON a.id = ai.award_id AND a.website_id = ai.website_id
          WHERE ai.website_id = $1
        `;
            const params: any[] = [auth.website.id];
            if (parsedAwardId) {
                params.push(parsedAwardId);
                query += ` AND ai.award_id = $${params.length}`;
            }
            query += ` ORDER BY a.year DESC NULLS LAST, a.id DESC`;
            const result = await queryDb(query, params);
            return { images: result.rows, total: result.rowCount };
        }, 90);
        return NextResponse.json({ success: true, ...data });
    }
    catch (error: any) {
        console.error('Error fetching award images:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'create');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json().catch(() => ({}));
        const { award_id, image_url, image_id, caption } = body;
        const parsedAwardId = parsePositiveInt(award_id);
        if (!parsedAwardId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Award ID is required.' }, { status: 400 });
        }
        if (!image_url || !String(image_url).trim()) {
            return NextResponse.json({ success: false, error: 'Image URL is required.' }, { status: 400 });
        }
        const awardCheck = await queryDb(`SELECT id, title FROM website_awards WHERE id = $1 AND website_id = $2`, [parsedAwardId, auth.website.id]);
        if (awardCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Award not found or unauthorized.' }, { status: 404 });
        }
        const upsertResult = await queryDb(`INSERT INTO website_award_images 
        (website_id, award_id, image_url, image_id, caption)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (award_id) DO UPDATE SET
         image_url = EXCLUDED.image_url,
         image_id = EXCLUDED.image_id,
         caption = EXCLUDED.caption,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`, [
            auth.website.id,
            parsedAwardId,
            String(image_url).trim(),
            image_id || null,
            caption || null
        ]);
        await invalidateAwardsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: `Image for award "${awardCheck.rows[0].title}" saved successfully.`,
            image: upsertResult.rows[0]
        });
    }
    catch (error: any) {
        console.error('Error saving award image:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'edit');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json().catch(() => ({}));
        const parsedId = parsePositiveInt(body.id);
        const parsedAwardId = parsePositiveInt(body.award_id);
        if (!parsedId && !parsedAwardId) {
            return NextResponse.json({ success: false, error: 'Valid Image ID or Award ID is required.' }, { status: 400 });
        }
        const res = parsedId
            ? await queryDb(`UPDATE website_award_images SET caption = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3 RETURNING *`, [body.caption ? String(body.caption).trim() : null, parsedId, auth.website.id])
            : await queryDb(`UPDATE website_award_images SET caption = $1, updated_at = CURRENT_TIMESTAMP WHERE award_id = $2 AND website_id = $3 RETURNING *`, [body.caption ? String(body.caption).trim() : null, parsedAwardId, auth.website.id]);
        if (res.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Award image not found.' }, { status: 404 });
        }
        await invalidateAwardsCache(auth.website.id);
        return NextResponse.json({ success: true, message: 'Award image caption updated.', image: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'delete');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const awardId = searchParams.get('award_id');
        const imageId = searchParams.get('id');
        const body = await request.json().catch(() => ({}));
        const rawAwardId = awardId || body.award_id;
        const rawImageId = imageId || body.id;
        const targetAwardId = rawAwardId ? parsePositiveInt(rawAwardId) : null;
        const targetImageId = rawImageId ? parsePositiveInt(rawImageId) : null;
        if (!targetAwardId && !targetImageId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Award ID or Image ID required for deletion.' }, { status: 400 });
        }
        let deleteResult;
        if (targetAwardId) {
            deleteResult = await queryDb(`DELETE FROM website_award_images WHERE award_id = $1 AND website_id = $2 RETURNING id, image_id`, [targetAwardId, auth.website.id]);
        }
        else {
            deleteResult = await queryDb(`DELETE FROM website_award_images WHERE id = $1 AND website_id = $2 RETURNING id, image_id`, [targetImageId, auth.website.id]);
        }
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Award image not found.' }, { status: 404 });
        }
        const deletedRecord = deleteResult.rows[0];
        if (deletedRecord.image_id) {
            await deleteImage(deletedRecord.image_id).catch(() => { });
        }
        await invalidateAwardsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Award image removed successfully.'
        });
    }
    catch (error: any) {
        console.error('Error deleting award image:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
