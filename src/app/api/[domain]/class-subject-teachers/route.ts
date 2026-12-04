import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        const result = await queryDb(`SELECT DISTINCT
              wta.subject_id,
              wta.department_id,
              wta.session_id,
              wta.class_id,
              wta.section_id,
              t.id AS teacher_id,
              t.name AS teacher_name,
              t.email AS teacher_email,
              t.photo_url,
              t.photo_url AS image,
              des.title AS designation_title,
              des.title AS designation,
              COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
       FROM website_teacher_academics wta
       JOIN website_teachers t ON t.id = wta.teacher_id AND t.website_id = wta.website_id
       LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
       WHERE wta.website_id = $1 AND wta.subject_id IS NOT NULL AND t.is_active = true
       ORDER BY t.name ASC`, [website.id]);
        return NextResponse.json({
            success: true,
            assignments: result.rows,
            payload: { assignments: result.rows },
            paylod: { assignments: result.rows },
        });
    }
    catch (error: any) {
        console.error('Error fetching class subject teachers:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
