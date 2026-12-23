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
    const departmentId = searchParams.get('department_id');
    const sessionId = searchParams.get('session_id');
    const semesterId = searchParams.get('semester_id');
    const dateParam = (searchParams.get('date') || '').trim();
    const periodId = searchParams.get('period_id');

    const parsedClassId = classId && classId !== 'null' ? Number(classId) : null;
    const parsedSectionId = sectionId && sectionId !== 'null' ? Number(sectionId) : null;

    // Verify teacher assignment to this class/scope
    const assignCheck = await queryDb(
      `SELECT 1 FROM website_teacher_academics wta
       WHERE wta.website_id = $1 AND wta.teacher_id = $2
         AND ($3::bigint IS NULL OR wta.class_id IS NULL OR wta.class_id = $3)
         AND ($4::bigint IS NULL OR wta.section_id IS NULL OR wta.section_id = $4)
       LIMIT 1`,
      [website.id, session.id, parsedClassId, parsedSectionId]
    );
    if (assignCheck.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You are not assigned to this class roster.' },
        { status: 403 }
      );
    }

    const conditions = ['s.website_id = $1', 'COALESCE(i.is_active, FALSE) = TRUE'];
    const params: any[] = [website.id];
    let idx = 2;

    if (parsedClassId) {
      conditions.push(`s.class_id = $${idx++}`);
      params.push(parsedClassId);
    }
    if (parsedSectionId) {
      conditions.push(`s.section_id = $${idx++}`);
      params.push(parsedSectionId);
    }
    if (departmentId && departmentId !== 'null') {
      conditions.push(`s.department_id = $${idx++}`);
      params.push(Number(departmentId));
    }
    if (sessionId && sessionId !== 'null') {
      conditions.push(`s.session_id = $${idx++}`);
      params.push(Number(sessionId));
    }
    if (semesterId && semesterId !== 'null') {
      conditions.push(`s.semester_id = $${idx++}`);
      params.push(Number(semesterId));
    }

    let joinAttClause = 'LEFT JOIN website_student_attendances att ON FALSE';
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      params.push(dateParam);
      const dateIdx = idx++;
      const parsedPeriodId = periodId && periodId !== 'null' ? Number(periodId) : null;
      if (parsedPeriodId) {
        params.push(parsedPeriodId);
        const perIdx = idx++;
        joinAttClause = `LEFT JOIN website_student_attendances att ON att.student_id = s.id AND att.website_id = s.website_id AND att.date = $${dateIdx}::date AND att.period_id = $${perIdx}`;
      } else {
        joinAttClause = `LEFT JOIN website_student_attendances att ON att.student_id = s.id AND att.website_id = s.website_id AND att.date = $${dateIdx}::date AND att.period_id IS NULL`;
      }
    }

    const res = await queryDb(
      `SELECT s.id,
              s.registration_no AS registration_number,
              s.roll_no,
              COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
              s.department_id,
              s.session_id,
              s.semester_id,
              s.class_id,
              s.section_id,
              att.status AS existing_status,
              att.remark AS existing_remark
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       ${joinAttClause}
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
