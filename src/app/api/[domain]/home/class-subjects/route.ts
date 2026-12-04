import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        const result = await queryDb(`SELECT was.id,
              was.class_id,
              was.department_id,
              was.session_id,
              was.section_id,
              was.subject_id,
              c.name AS class_name,
              c.code AS class_code,
              d.name AS department_name,
              ses.name AS session_name,
              sec.name AS section_name,
              s.name AS subject_name,
              s.code AS subject_code
       FROM website_academic_subjects was
       JOIN website_subjects s ON s.id = was.subject_id AND s.website_id = was.website_id
       LEFT JOIN website_classes c ON c.id = was.class_id AND c.website_id = was.website_id
       LEFT JOIN website_departments d ON d.id = was.department_id AND d.website_id = was.website_id
       LEFT JOIN website_sessions ses ON ses.id = was.session_id AND ses.website_id = was.website_id
       LEFT JOIN website_sections sec ON sec.id = was.section_id AND sec.website_id = was.website_id
       WHERE was.website_id = $1
       ORDER BY c.name ASC NULLS FIRST, ses.name DESC NULLS FIRST, s.name ASC`, [website.id]);
        return NextResponse.json({
            success: true,
            assignments: result.rows,
            payload: { assignments: result.rows },
            paylod: { assignments: result.rows },
        });
    }
    catch (error: any) {
        console.error('Error fetching class subjects:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
