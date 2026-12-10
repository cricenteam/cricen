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
        const rows = await fetchInstitutionCache(website.id, 'public:missions', async () => {
            const result = await queryDb(
                `SELECT id, title, description, order_no, icon, created_at, updated_at
                 FROM website_missions
                 WHERE website_id = $1 AND is_active = true
                 ORDER BY order_no ASC, id ASC`,
                [website.id]
            );
            return result.rows;
        });
        return NextResponse.json({
            success: true,
            missions: rows,
            payload: { missions: rows },
        });
    } catch (error: any) {
        console.error('Error in home/missions API:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch missions.' }, { status: 500 });
    }
}
