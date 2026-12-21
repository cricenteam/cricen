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
        const { searchParams } = new URL(request.url);
        const rawType = searchParams.get('type')?.trim() || '';
        const type = rawType === 'board-members' ? 'board_members' : rawType === 'campus-data' ? 'campus_data' : rawType;
        const cacheKey = `public:institutional:${type || 'all'}`;

        const resultPayload = await fetchInstitutionCache(website.id, cacheKey, async () => {
            const payload: Record<string, any[]> = {};
            const queries: Promise<void>[] = [];

            if (!type || type === 'abouts' || type === 'about') {
                queries.push(
                    queryDb(
                        `SELECT id, title, subtitle, description, image, image_id, order_no, created_at, updated_at
                         FROM website_abouts WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.abouts = res.rows; })
                );
            }
            if (!type || type === 'missions') {
                queries.push(
                    queryDb(
                        `SELECT id, title, description, order_no, icon, created_at, updated_at
                         FROM website_missions WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.missions = res.rows; })
                );
            }
            if (!type || type === 'visions') {
                queries.push(
                    queryDb(
                        `SELECT id, title, description, order_no, icon, created_at, updated_at
                         FROM website_visions WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.visions = res.rows; })
                );
            }
            if (!type || type === 'milestones') {
                queries.push(
                    queryDb(
                        `SELECT id, year, title, description, image, image_id, order_no, created_at, updated_at
                         FROM website_milestons WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, year ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.milestones = res.rows; })
                );
            }
            if (!type || type === 'histories') {
                queries.push(
                    queryDb(
                        `SELECT id, title, date, year, description, infor, image, image_id, order_no, created_at, updated_at
                         FROM website_histories WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, COALESCE(date, '1900-01-01'::date) DESC, id DESC`,
                        [website.id]
                    ).then((res) => { payload.histories = res.rows; })
                );
            }
            if (!type || type === 'infrastructure') {
                queries.push(
                    queryDb(
                        `SELECT id, title, subtitle, description, facility_type, image, image_id, order_no, created_at, updated_at
                         FROM website_insfrastructure WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.infrastructure = res.rows; })
                );
            }
            if (!type || type === 'campus_data') {
                queries.push(
                    queryDb(
                        `SELECT id, title, subtitle, description, location, map_url, image, image_id, order_no, created_at, updated_at
                         FROM website_campus_data WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.campus_data = res.rows; })
                );
            }
            if (!type || type === 'facilities') {
                queries.push(
                    queryDb(
                        `SELECT id, title, facility_type, description, image, image_id, icon, order_no, created_at, updated_at
                         FROM website_facilities WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.facilities = res.rows; })
                );
            }
            if (!type || type === 'board_members') {
                queries.push(
                    queryDb(
                        `SELECT id, name, title, designation, image, image_id, bio, order_no, created_at, updated_at
                         FROM website_board_members WHERE website_id = $1 AND is_active = true ORDER BY order_no ASC, id ASC`,
                        [website.id]
                    ).then((res) => { payload.board_members = res.rows; })
                );
            }

            await Promise.all(queries);
            return payload;
        });

        return NextResponse.json({
            success: true,
            ...resultPayload,
            payload: resultPayload,
        });
    } catch (error: any) {
        console.error('Error in institutional API:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch institutional data.' }, { status: 500 });
    }
}
