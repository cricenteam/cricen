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
    const classId = searchParams.get('class_id');
    const sectionId = searchParams.get('section_id');

    const conditions = ['s.website_id = $1', 'COALESCE(i.is_active, FALSE) = TRUE'];
    const params: any[] = [website.id];
    let idx = 2;

    if (classId) {
      conditions.push(`s.class_id = $${idx++}`);
      params.push(Number(classId));
    }
    if (sectionId && sectionId !== 'null') {
      conditions.push(`s.section_id = $${idx++}`);
      params.push(Number(sectionId));
    }

    const res = await queryDb(
      `SELECT s.id,
              s.registration_no AS registration_number,
              s.roll_no,
              COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
              s.class_id,
              s.section_id,
              s.session_id
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY s.roll_no ASC NULLS LAST, s.id ASC
       LIMIT 300`,
      params
    );

    const students = res.rows || [];
    return NextResponse.json({
      success: true,
      students,
      paylod: { students },
      payload: { students },
    });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/students-list:', error);
    return NextResponse.json({ success: false, error: 'Failed to load students.' }, { status: 500 });
  }
}
