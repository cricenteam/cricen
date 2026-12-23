import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

const VALID_STATUS = new Set(['present', 'absent', 'late', 'leave', 'holiday']);

function normalizeStatus(raw: any): string {
  const s = String(raw || 'present').trim().toLowerCase();
  if (s === 'p' || s === 'present') return 'present';
  if (s === 'a' || s === 'absent') return 'absent';
  if (s === 'l' || s === 'late') return 'late';
  if (s === 'v' || s === 'leave') return 'leave';
  return VALID_STATUS.has(s) ? s : 'present';
}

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
    const date = searchParams.get('date');
    const classId = searchParams.get('class_id');

    const conditions = ['a.website_id = $1'];
    const params: any[] = [website.id];
    let idx = 2;

    if (date) {
      conditions.push(`a.date = $${idx++}`);
      params.push(date.trim());
    }
    if (classId) {
      conditions.push(`a.class_id = $${idx++}`);
      params.push(Number(classId));
    }

    const res = await queryDb(
      `SELECT a.id,
              a.date,
              INITCAP(a.status) AS status,
              a.remark,
              s.registration_no AS registration_number,
              s.roll_no,
              COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
              c.name AS class_name,
              sec.name AS section_name
       FROM website_student_attendances a
       JOIN website_students s ON s.id = a.student_id AND s.website_id = a.website_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes c ON c.id = a.class_id
       LEFT JOIN website_sections sec ON sec.id = a.section_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.date DESC, s.roll_no ASC NULLS LAST
       LIMIT 300`,
      params
    );

    const records = res.rows || [];
    return NextResponse.json({
      success: true,
      records,
      paylod: { records },
      payload: { records },
    });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/attendance:', error);
    return NextResponse.json({ success: false, error: 'Failed to load attendance records.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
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

    const body = await request.json().catch(() => ({}));
    const date = String(body.date || '').trim();
    const classId = body.class_id ? Number(body.class_id) : null;
    const sectionId = body.section_id ? Number(body.section_id) : null;
    const records = Array.isArray(body.records) ? body.records : [];

    if (!date || records.length === 0) {
      return NextResponse.json({ success: false, error: 'Date and attendance records are required.' }, { status: 400 });
    }

    const regNos = records.map((r: any) => String(r.registration_number || '').trim()).filter(Boolean);
    const studRes = await queryDb(
      `SELECT id, registration_no, department_id, class_id, section_id, session_id, semester_id
       FROM website_students
       WHERE website_id = $1 AND registration_no = ANY($2::text[])`,
      [website.id, regNos]
    );
    const byReg = new Map<string, any>();
    for (const row of studRes.rows) {
      byReg.set(String(row.registration_no), row);
    }

    let successCount = 0;
    for (const r of records) {
      const st = byReg.get(String(r.registration_number || '').trim());
      if (!st) continue;
      const status = normalizeStatus(r.status);
      await queryDb(
        `INSERT INTO website_student_attendances
           (website_id, student_id, department_id, class_id, section_id, session_id, semester_id, date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (student_id, date) DO UPDATE SET
           status = EXCLUDED.status,
           class_id = COALESCE(EXCLUDED.class_id, website_student_attendances.class_id),
           section_id = COALESCE(EXCLUDED.section_id, website_student_attendances.section_id),
           updated_at = CURRENT_TIMESTAMP`,
        [
          website.id,
          st.id,
          st.department_id || null,
          classId || st.class_id || null,
          sectionId || st.section_id || null,
          st.session_id || null,
          st.semester_id || null,
          date,
          status,
        ]
      );
      successCount++;
    }

    return NextResponse.json({
      success: true,
      successCount,
      paylod: { successCount },
      payload: { successCount },
    });
  } catch (error: any) {
    console.error('Error in POST /api/[domain]/teacher/attendance:', error);
    return NextResponse.json({ success: false, error: 'Failed to save attendance.' }, { status: 500 });
  }
}
