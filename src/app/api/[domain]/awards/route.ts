import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAwardsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const year = searchParams.get('year')?.trim() || '';
        const cached = await fetchAwardsCache(website.id, `public:list:${year}:${search}`, async () => {
            let query = `
          SELECT a.id, a.title, a.slug, a.description, a.year, a.issuer,
                 a.is_active, a.created_at, a.updated_at,
                 COALESCE(ai.image_url, null) AS image,
                 COALESCE(ai.image_url, null) AS image_url,
                 ai.caption
          FROM website_awards a
          LEFT JOIN website_award_images ai ON ai.award_id = a.id AND ai.website_id = a.website_id
          WHERE a.website_id = $1 AND a.is_active = true
        `;
            const params: any[] = [website.id];
            if (year && year !== 'all') {
                const yearInt = parseInt(year, 10);
                if (!isNaN(yearInt)) {
                    params.push(yearInt);
                    query += ` AND a.year = $${params.length}`;
                }
            }
            if (search) {
                params.push(`%${search}%`);
                query += ` AND (a.title ILIKE $${params.length} OR a.issuer ILIKE $${params.length} OR a.description ILIKE $${params.length})`;
            }
            query += ` ORDER BY a.year DESC NULLS LAST, a.id DESC`;
            const result = await queryDb(query, params);
            return { awards: result.rows, total: result.rowCount };
        }, 120);
        return NextResponse.json({
            success: true,
            awards: cached.awards,
            recognitions: cached.awards,
            payload: { awards: cached.awards, recognitions: cached.awards },
            total: cached.total,
        });
    }
    catch (error: any) {
        console.error('Error fetching public awards:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
