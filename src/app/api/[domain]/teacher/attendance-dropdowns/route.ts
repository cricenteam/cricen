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

    const { searchParams } = new URL(request.url);
    const dateParam = (searchParams.get('date') || '').trim();
    let dayNameFilter: string | null = null;
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const [y, m, d] = dateParam.split('-').map(Number);
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      dayNameFilter = dayNames[new Date(y, m - 1, d).getDay()] || null;
    }

    const [assignRes, periodRes] = await Promise.all([
      queryDb(
        `SELECT DISTINCT
                wta.academic_subject_id,
                wta.department_id,
                wdp.name AS department_name,
                wta.session_id,
                wses.name AS session_name,
                wta.semester_id,
                wsem.name AS semester_name,
                wta.class_id,
                wc.name AS class_name,
                wta.section_id,
                wsec.name AS section_name,
                wta.subject_id,
                ws.name AS subject_name,
                ws.code AS subject_code
         FROM website_teacher_academics wta
         LEFT JOIN website_departments wdp ON wdp.id = wta.department_id
         LEFT JOIN website_sessions wses ON wses.id = wta.session_id
         LEFT JOIN website_semesters wsem ON wsem.id = wta.semester_id
         LEFT JOIN website_classes wc ON wc.id = wta.class_id
         LEFT JOIN website_sections wsec ON wsec.id = wta.section_id
         LEFT JOIN website_subjects ws ON ws.id = wta.subject_id
         WHERE wta.website_id = $1 AND wta.teacher_id = $2
         ORDER BY wc.name ASC NULLS LAST, ws.name ASC NULLS LAST`,
        [website.id, session.id]
      ),
      dayNameFilter
        ? queryDb(
            `SELECT p.id, p.day_id, d.name AS day_name, p.name, p.start_time, p.end_time, p.is_break
             FROM website_periods p
             JOIN website_days d ON d.id = p.day_id AND d.website_id = p.website_id
             WHERE p.website_id = $1
               AND COALESCE(p.is_break, FALSE) = FALSE
               AND LOWER(d.name) = LOWER($2)
               AND d.status = 'on'
             ORDER BY p.start_time ASC NULLS LAST, p.id ASC`,
            [website.id, dayNameFilter]
          )
        : queryDb(
            `SELECT p.id, p.day_id, d.name AS day_name, p.name, p.start_time, p.end_time, p.is_break
             FROM website_periods p
             LEFT JOIN website_days d ON d.id = p.day_id
             WHERE p.website_id = $1 AND COALESCE(p.is_break, FALSE) = FALSE
             ORDER BY d.day_order ASC NULLS LAST, p.start_time ASC NULLS LAST, p.id ASC`,
            [website.id]
          ),
    ]);

    let periods = periodRes.rows || [];
    if (dayNameFilter && periods.length === 0) {
      const fallbackPeriods = await queryDb(
        `SELECT p.id, p.day_id, d.name AS day_name, p.name, p.start_time, p.end_time, p.is_break
         FROM website_periods p
         LEFT JOIN website_days d ON d.id = p.day_id
         WHERE p.website_id = $1 AND COALESCE(p.is_break, FALSE) = FALSE
         ORDER BY d.day_order ASC NULLS LAST, p.start_time ASC NULLS LAST, p.id ASC`,
        [website.id]
      );
      periods = fallbackPeriods.rows || [];
    }

    const assignments = assignRes.rows || [];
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
