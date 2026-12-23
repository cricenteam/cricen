import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';

const VALID_STATUS = new Set(['present', 'absent', 'late', 'leave', 'holiday']);

function normalizeStatus(raw: any): string {
  const s = String(raw || 'present').trim().toLowerCase();
  if (s === 'p' || s === 'present') return 'present';
  if (s === 'a' || s === 'absent') return 'absent';
  if (s === 'l' || s === 'late') return 'late';
  if (s === 'v' || s === 'leave' || s === 'on leave') return 'leave';
  return VALID_STATUS.has(s) ? s : 'present';
}

function formatStatusLabel(raw: string): string {
  const s = String(raw || '').toLowerCase();
  if (s === 'leave') return 'On Leave';
  if (s === 'present') return 'Present';
  if (s === 'absent') return 'Absent';
  if (s === 'late') return 'Late';
  if (s === 'holiday') return 'Holiday';
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Present';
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
    const periodId = searchParams.get('period_id');
    const subjectId = searchParams.get('subject_id');

    const conditions = [
      'a.website_id = $1',
      `(a.teacher_id = $2 OR EXISTS (
        SELECT 1 FROM website_teacher_academics wta
        WHERE wta.website_id = a.website_id AND wta.teacher_id = $2
          AND (wta.class_id IS NULL OR a.class_id IS NULL OR wta.class_id = a.class_id)
      ))`,
    ];
    const params: any[] = [website.id, session.id];
    let idx = 3;

    if (date) {
      conditions.push(`a.date = $${idx++}::date`);
      params.push(date.trim());
    }
    if (classId) {
      conditions.push(`a.class_id = $${idx++}`);
      params.push(Number(classId));
    }
    if (periodId) {
      conditions.push(`a.period_id = $${idx++}`);
      params.push(Number(periodId));
    }
    if (subjectId) {
      conditions.push(`was.subject_id = $${idx++}`);
      params.push(Number(subjectId));
    }

    const res = await queryDb(
      `SELECT a.id,
              a.date,
              a.status AS raw_status,
              a.remark AS remarks,
              a.teacher_id,
              a.period_id,
              a.routine_id,
              a.academic_subject_id,
              s.registration_no AS registration_number,
              s.roll_no,
              COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
              c.name AS class_name,
              sec.name AS section_name,
              COALESCE(ws.name, 'General') AS subject_name,
              COALESCE(p.name || ' (' || p.start_time || ' - ' || p.end_time || ')', 'Daily') AS period_name
       FROM website_student_attendances a
       JOIN website_students s ON s.id = a.student_id AND s.website_id = a.website_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes c ON c.id = a.class_id
       LEFT JOIN website_sections sec ON sec.id = a.section_id
       LEFT JOIN website_periods p ON p.id = a.period_id
       LEFT JOIN website_academic_subject was ON was.id = a.academic_subject_id
       LEFT JOIN website_subjects ws ON ws.id = was.subject_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.date DESC, a.period_id ASC NULLS LAST, s.roll_no ASC NULLS LAST
       LIMIT 300`,
      params
    );

    const records = (res.rows || []).map((row: any) => ({
      ...row,
      status: formatStatusLabel(row.raw_status),
    }));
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
    const subjectId = body.subject_id ? Number(body.subject_id) : null;
    const academicSubjectIdParam = body.academic_subject_id ? Number(body.academic_subject_id) : null;
    const periodId = body.period_id ? Number(body.period_id) : null;
    const records = Array.isArray(body.records) ? body.records : [];

    if (!date || !periodId || records.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Date, period_id, and attendance records are required.' },
        { status: 400 }
      );
    }

    // Validate period belongs to this website
    const periodChk = await queryDb(
      `SELECT id, day_id FROM website_periods WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [periodId, website.id]
    );
    if (periodChk.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Selected period not found in this institution.' }, { status: 404 });
    }

    // Verify teacher assignment to this class/subject
    const assignChk = await queryDb(
      `SELECT academic_subject_id FROM website_teacher_academics
       WHERE website_id = $1 AND teacher_id = $2
         AND ($3::bigint IS NULL OR class_id IS NULL OR class_id = $3)
         AND ($4::bigint IS NULL OR section_id IS NULL OR section_id = $4)
         AND ($5::bigint IS NULL OR subject_id IS NULL OR subject_id = $5)
       ORDER BY (academic_subject_id IS NOT NULL) DESC, id ASC
       LIMIT 1`,
      [website.id, session.id, classId, sectionId, subjectId]
    );
    if (assignChk.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You are not assigned to take attendance for this class.' },
        { status: 403 }
      );
    }

    let resolvedAcademicSubjectId = academicSubjectIdParam || assignChk.rows[0]?.academic_subject_id || null;
    if (!resolvedAcademicSubjectId && subjectId && classId) {
      const asRes = await queryDb(
        `SELECT id FROM website_academic_subject
         WHERE website_id = $1 AND subject_id = $2 AND (class_id IS NULL OR class_id = $3)
         ORDER BY id ASC LIMIT 1`,
        [website.id, subjectId, classId]
      );
      resolvedAcademicSubjectId = asRes.rows[0]?.id || null;
    }

    let resolvedRoutineId: number | null = null;
    if (resolvedAcademicSubjectId) {
      const rRes = await queryDb(
        `SELECT id FROM website_routines
         WHERE website_id = $1 AND period_id = $2 AND academic_subject_id = $3
         LIMIT 1`,
        [website.id, periodId, resolvedAcademicSubjectId]
      );
      resolvedRoutineId = rRes.rows[0]?.id || null;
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
      const remark = r.remark || r.remarks || null;
      await queryDb(
        `INSERT INTO website_student_attendances
           (website_id, student_id, teacher_id, period_id, routine_id, academic_subject_id,
            department_id, class_id, section_id, session_id, semester_id, date, status, remark)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::date, $13, $14)
         ON CONFLICT (website_id, student_id, date, COALESCE(period_id, 0)) DO UPDATE SET
           status = EXCLUDED.status,
           teacher_id = EXCLUDED.teacher_id,
           routine_id = COALESCE(EXCLUDED.routine_id, website_student_attendances.routine_id),
           academic_subject_id = COALESCE(EXCLUDED.academic_subject_id, website_student_attendances.academic_subject_id),
           remark = COALESCE(EXCLUDED.remark, website_student_attendances.remark),
           class_id = COALESCE(EXCLUDED.class_id, website_student_attendances.class_id),
           section_id = COALESCE(EXCLUDED.section_id, website_student_attendances.section_id),
           updated_at = CURRENT_TIMESTAMP`,
        [
          website.id,
          st.id,
          session.id,
          periodId,
          resolvedRoutineId,
          resolvedAcademicSubjectId,
          st.department_id || null,
          classId || st.class_id || null,
          sectionId || st.section_id || null,
          st.session_id || null,
          st.semester_id || null,
          date,
          status,
          remark,
        ]
      );
      successCount++;
    }

    const attendedIds = Array.from(
      new Set(records.map((r: any) => Number(r.student_id)).filter((id: number) => Number.isFinite(id) && id > 0))
    );
    if (attendedIds.length > 0) {
      queryDb(
        `SELECT s.id, COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                COALESCE(i.email, i.data->>'email') AS email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS phone
         FROM website_students s
         LEFT JOIN website_student_info i ON i.student_id = s.id
         WHERE s.website_id = $1 AND s.id = ANY($2::bigint[])`,
        [website.id, attendedIds]
      )
        .then((stuRes) => {
          const byId = new Map((stuRes.rows || []).map((row: any) => [Number(row.id), row]));
          return Promise.all(
            records.map((rec: any) => {
              const stu = byId.get(Number(rec.student_id));
              if (!stu) return Promise.resolve();
              const stStatus = normalizeStatus(rec.status);
              const purpose = stStatus === 'absent' ? 'absent_report' : 'attendance_report';
              return dispatchCommunicationByPurpose({
                websiteId: Number(website.id),
                purpose,
                recipientType: 'student',
                recipientId: Number(stu.id),
                recipientName: stu.name || 'Student',
                email: stu.email || null,
                phone: stu.phone || null,
                subject: stStatus === 'absent' ? `Absence Alert (${date})` : `Attendance Report (${date})`,
                message: `Class attendance on ${date}: ${formatStatusLabel(stStatus)}${rec.remark ? ` (${rec.remark})` : ''}.`,
              }).catch(() => {});
            })
          );
        })
        .catch(() => {});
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
