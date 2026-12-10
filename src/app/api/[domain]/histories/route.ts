import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { fetchInstitutionCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const rows = await fetchInstitutionCache(website.id, 'public:histories', async () => {
            const result = await queryDb(
                `SELECT id, title, date, year, description, infor, image, image_id, order_no, created_at, updated_at
                 FROM website_histories
                 WHERE website_id = $1 AND is_active = true
                 ORDER BY order_no ASC, COALESCE(date, '1900-01-01'::date) DESC, id DESC`,
                [website.id]
            );
            return result.rows;
        });
        return NextResponse.json({
            success: true,
            histories: rows,
            payload: { histories: rows },
        });
    } catch (error: any) {
        console.error('Error fetching public histories:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch histories.' }, { status: 500 });
    }
}
