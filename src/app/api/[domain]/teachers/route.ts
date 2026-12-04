import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const result = await queryDb(`SELECT t.id,
              t.website_id,
              t.name,
              t.email,
              t.number,
              t.gender,
              t.blood_group,
              t.joining_date,
              t.photo_url,
              t.photo_url AS image,
              t.designation_id,
              des.title AS designation_title,
              des.title AS designation,
              des.display_order,
              COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
       FROM website_teachers t
       LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
       WHERE t.website_id = $1 AND t.is_active = true
       ORDER BY des.display_order ASC NULLS LAST, t.name ASC`, [website.id]);
        return NextResponse.json({
            success: true,
            teachers: result.rows,
            payload: { teachers: result.rows },
            paylod: { teachers: result.rows },
            total: result.rowCount,
        });
    }
    catch (error: any) {
        console.error('Error fetching teachers in home/teachers:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
