import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const [assignRes, periodRes] = await Promise.all([
      queryDb(
        `SELECT DISTINCT
                wta.class_id,
                wc.name AS class_name,
                wta.section_id,
                wsec.name AS section_name,
                wta.subject_id,
                ws.name AS subject_name,
                ws.code AS subject_code
         FROM website_teacher_academics wta
         LEFT JOIN website_classes wc ON wc.id = wta.class_id
         LEFT JOIN website_sections wsec ON wsec.id = wta.section_id
         LEFT JOIN website_subjects ws ON ws.id = wta.subject_id
         WHERE wta.website_id = $1 AND wta.teacher_id = $2
         ORDER BY wc.name ASC NULLS LAST, ws.name ASC NULLS LAST`,
        [website.id, session.id]
      ),
      queryDb(
        `SELECT id, name, start_time, end_time, is_break
         FROM website_periods
         WHERE website_id = $1 AND COALESCE(is_break, FALSE) = FALSE
         ORDER BY start_time ASC NULLS LAST, id ASC`,
        [website.id]
      ),
    ]);

    const assignments = assignRes.rows || [];
    const periods = periodRes.rows || [];
    return NextResponse.json({
      success: true,
      assignments,
      periods,
      paylod: { assignments, periods },
      payload: { assignments, periods },
    });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/attendance-dropdowns:', error);
    return NextResponse.json({ success: false, error: 'Failed to load attendance options.' }, { status: 500 });
  }
}
