import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { buildStudentScopeSql } from 'src/lib/exams/examHelpers';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Active verified student session required.' },
        { status: 401 }
      );
    }

    const academicConfig = await getWebsiteAcademicConfig(website);
    const studentRes = await queryDb(
      `SELECT s.id, s.website_id, s.registration_no, s.roll_no,
              s.department_id, s.session_id, s.class_id, s.section_id,
              d.name AS department_name,
              ses.name AS session_name,
              c.name AS class_name, c.code AS class_code,
              sec.name AS section_name
       FROM website_students s
       LEFT JOIN website_departments d ON s.department_id = d.id AND d.website_id = s.website_id
       LEFT JOIN website_sessions ses ON s.session_id = ses.id AND ses.website_id = s.website_id
       LEFT JOIN website_classes c ON s.class_id = c.id AND c.website_id = s.website_id
       LEFT JOIN website_sections sec ON s.section_id = sec.id AND sec.website_id = s.website_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`,
      [session.id, website.id]
    );
    if (studentRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
    }
    const student = studentRes.rows[0];

    const examParams: any[] = [student.id, website.id];
    const examScopeSql = buildStudentScopeSql('e', student, academicConfig, examParams);

    const examsRes = await queryDb(
      `SELECT e.*,
              d.name AS department_name,
              ses.name AS session_name,
              c.name AS class_name,
              sec.name AS section_name,
              cand.id AS candidate_id,
              cand.candidate_status,
              cand.admit_card_number,
              cand.applied_date,
              cand.remarks AS candidate_remarks,
              COALESCE(fee.total_fee_amount, 0)::numeric AS exam_fee_amount,
              COALESCE(pay.paid_amount, 0)::numeric AS fee_paid_amount,
              COALESCE(pay.payment_status, 'unpaid') AS payment_status,
              pay.invoice_no,
              pay.transaction_id,
              pay.id AS payment_id
       FROM website_exams e
       LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
       LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
       LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
       LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
       LEFT JOIN website_exam_candidates cand ON cand.exam_id = e.id AND cand.student_id = $1 AND cand.website_id = e.website_id
       LEFT JOIN (
         SELECT exam_id, SUM(amount)::numeric AS total_fee_amount
         FROM website_exam_fees
         WHERE website_id = $2 AND status = 'active'
         GROUP BY exam_id
       ) fee ON fee.exam_id = e.id
       LEFT JOIN LATERAL (
         SELECT id, paid_amount, payment_status, invoice_no, transaction_id
         FROM website_exam_fee_payments
         WHERE website_id = $2 AND student_id = $1 AND exam_id = e.id
         ORDER BY id DESC
         LIMIT 1
       ) pay ON TRUE
       WHERE e.website_id = $2
         AND e.is_published = TRUE
         ${examScopeSql}
       ORDER BY e.start_date ASC, e.id DESC`,
      examParams
    );

    const exams = examsRes.rows || [];
    const examIds = exams.map((e: any) => e.id);
    let routines: any[] = [];
    if (examIds.length > 0) {
      const rtRes = await queryDb(
        `SELECT r.*, e.name AS exam_name, e.term AS exam_term, e.exam_category,
                sub.name AS subject_name, sub.code AS subject_code
         FROM website_exam_routines r
         JOIN website_exams e ON e.id = r.exam_id
         JOIN website_subjects sub ON sub.id = r.subject_id
         WHERE r.website_id = $1 AND r.exam_id = ANY($2::bigint[])
         ORDER BY r.exam_date ASC, r.start_time ASC`,
        [website.id, examIds]
      );
      routines = rtRes.rows || [];
    }

    // Only PUBLIC online exam papers are visible on Student Portal
    const paperParams: any[] = [student.id, website.id];
    const paperScopeSql = buildStudentScopeSql('ep', student, academicConfig, paperParams);
    const papersRes = await queryDb(
      `SELECT ep.id, ep.title, ep.description, ep.instructions, ep.exam_id,
              ep.subject_id, ep.exam_category, ep.visibility, ep.duration_minutes,
              ep.total_marks, ep.pass_marks, ep.proctoring_enabled,
              ep.start_time, ep.end_time, ep.status,
              e.name AS exam_name, e.term AS exam_term,
              sub.name AS subject_name, sub.code AS subject_code,
              t.name AS teacher_name,
              (SELECT COUNT(*)::int FROM website_questions q WHERE q.paper_id = ep.id) AS question_count,
              ea.id AS attempt_id,
              ea.status AS attempt_status,
              ea.score_obtained,
              ea.total_correct,
              ea.total_wrong,
              ea.total_unanswered,
              ea.is_evaluated,
              ea.submitted_at
       FROM website_exam_papers ep
       LEFT JOIN website_exams e ON e.id = ep.exam_id
       LEFT JOIN website_subjects sub ON sub.id = ep.subject_id
       LEFT JOIN website_teachers t ON t.id = ep.teacher_id
       LEFT JOIN LATERAL (
         SELECT *
         FROM website_exam_attempts a
         WHERE a.paper_id = ep.id AND a.student_id = $1 AND a.website_id = $2
         ORDER BY a.id DESC
         LIMIT 1
       ) ea ON TRUE
       WHERE ep.website_id = $2
         AND ep.visibility = 'public'
         AND ep.exam_category = 'online'
         AND ep.status IN ('published', 'scheduled', 'ongoing', 'completed')
         ${paperScopeSql}
       ORDER BY ep.start_time ASC NULLS LAST, ep.id DESC`,
      paperParams
    );

    return NextResponse.json({
      success: true,
      academic_config: academicConfig,
      student,
      exams,
      routines,
      online_papers: papersRes.rows || [],
      examSchedules: routines.map((rt: any) => ({
        id: rt.id,
        exam_id: rt.exam_id,
        exam_name: rt.exam_name,
        exam_term: rt.exam_term,
        exam_date: rt.exam_date,
        subject_name: rt.subject_name,
        subject_code: rt.subject_code,
        start_time: rt.start_time,
        end_time: rt.end_time,
        room_number: rt.room_number || 'Exam Hall',
        full_marks: rt.full_marks,
        pass_marks: rt.pass_marks,
      })),
    });
  } catch (error: any) {
    console.error('Error fetching student exams:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch exam schedules and registration status.' },
      { status: 500 }
    );
  }
}
