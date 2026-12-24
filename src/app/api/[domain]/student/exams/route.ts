import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { buildStudentScopeSql } from 'src/lib/exams/examHelpers';
import { loadExamScopesMap, isStudentEligibleForExam, computeExamFeeBreakdown } from 'src/lib/exams/examEngine';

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
              s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
              COALESCE(s.student_type, 'regular') AS student_type,
              d.name AS department_name,
              ses.name AS session_name,
              sem.name AS semester_name,
              c.name AS class_name, c.code AS class_code,
              sec.name AS section_name
       FROM website_students s
       LEFT JOIN website_departments d ON s.department_id = d.id AND d.website_id = s.website_id
       LEFT JOIN website_sessions ses ON s.session_id = ses.id AND ses.website_id = s.website_id
       LEFT JOIN website_semesters sem ON s.semester_id = sem.id AND sem.website_id = s.website_id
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

    const examsRes = await queryDb(
      `SELECT e.*,
              d.name AS department_name,
              ses.name AS session_name,
              sem.name AS semester_name,
              c.name AS class_name,
              sec.name AS section_name,
              cand.id AS candidate_id,
              cand.candidate_status,
              cand.admit_card_number,
              cand.applied_date,
              cand.remarks AS candidate_remarks,
              cand.fee_breakdown,
              COALESCE(pay.billed_amount, NULL)::numeric AS billed_amount,
              COALESCE(pay.paid_amount, 0)::numeric AS fee_paid_amount,
              COALESCE(pay.payment_status, 'unpaid') AS payment_status,
              pay.invoice_no,
              pay.transaction_id,
              pay.id AS payment_id
       FROM website_exams e
       LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
       LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
       LEFT JOIN website_semesters sem ON sem.id = e.semester_id AND sem.website_id = e.website_id
       LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
       LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
       LEFT JOIN website_exam_candidates cand ON cand.exam_id = e.id AND cand.student_id = $1 AND cand.website_id = e.website_id
       LEFT JOIN LATERAL (
         SELECT id, amount AS billed_amount, paid_amount, payment_status, invoice_no, transaction_id
         FROM website_exam_fee_payments
         WHERE website_id = $2 AND student_id = $1 AND exam_id = e.id
         ORDER BY id DESC
         LIMIT 1
       ) pay ON TRUE
       WHERE e.website_id = $2
         AND e.is_published = TRUE
       ORDER BY e.start_date ASC, e.id DESC`,
      [student.id, website.id]
    );

    const allPublishedExams = examsRes.rows || [];
    const scopesMap = await loadExamScopesMap(website.id, allPublishedExams.map((r: any) => r.id));
    const rawExams = allPublishedExams.filter((e: any) =>
      Boolean(e.candidate_id) || isStudentEligibleForExam(e, scopesMap[String(e.id)] || [], student, academicConfig)
    );
    const examIds = rawExams.map((e: any) => e.id);
    let routines: any[] = [];
    const subjectsByExam: Record<string, any[]> = {};
    const selectedSubjectsByExam: Record<string, number[]> = {};
    if (examIds.length > 0) {
      const [rtRes, exSubRes, candSubRes] = await Promise.all([
        queryDb(
          `SELECT r.*, e.name AS exam_name, e.term AS exam_term, e.exam_category,
                  sub.name AS subject_name, sub.code AS subject_code,
                  COALESCE(wt_inv.name, r.invigilator_name) AS invigilator_name
           FROM website_exam_routines r
           JOIN website_exams e ON e.id = r.exam_id
           JOIN website_subjects sub ON sub.id = r.subject_id
           LEFT JOIN website_teachers wt_inv ON wt_inv.id = r.invigilator_teacher_id AND wt_inv.website_id = r.website_id
           WHERE r.website_id = $1 AND r.exam_id = ANY($2::bigint[])
           ORDER BY r.exam_date ASC, r.start_time ASC`,
          [website.id, examIds]
        ),
        queryDb(
          `SELECT wes.id, wes.exam_id, wes.academic_subject_id, wes.subject_id,
                  wes.full_marks, wes.pass_marks, wes.is_optional,
                  ws.name AS subject_name, ws.code AS subject_code
           FROM website_exam_subjects wes
           JOIN website_subjects ws ON ws.id = wes.subject_id AND ws.website_id = wes.website_id
           WHERE wes.website_id = $1 AND wes.exam_id = ANY($2::bigint[])
           ORDER BY ws.name ASC`,
          [website.id, examIds]
        ),
        queryDb(
          `SELECT exam_id, academic_subject_id, subject_id
           FROM website_exam_candidate_subjects
           WHERE website_id = $1 AND student_id = $2 AND exam_id = ANY($3::bigint[])`,
          [website.id, student.id, examIds]
        ),
      ]);
      routines = rtRes.rows || [];
      for (const row of exSubRes.rows || []) {
        const key = String(row.exam_id);
        if (!subjectsByExam[key]) subjectsByExam[key] = [];
        subjectsByExam[key].push(row);
      }
      for (const row of candSubRes.rows || []) {
        const key = String(row.exam_id);
        if (!selectedSubjectsByExam[key]) selectedSubjectsByExam[key] = [];
        selectedSubjectsByExam[key].push(Number(row.academic_subject_id || row.subject_id));
      }
    }
    const exams = await Promise.all(
      rawExams.map(async (e: any) => {
        const exSubs = subjectsByExam[String(e.id)] || [];
        const selIds = selectedSubjectsByExam[String(e.id)] || [];
        const feeRule = await computeExamFeeBreakdown(website.id, e, selIds.length || exSubs.length);
        return {
          ...e,
          scopes: scopesMap[String(e.id)] || [],
          base_fee_amount: feeRule.base_fee_amount,
          per_subject_fee_amount: feeRule.per_subject_fee_amount,
          currency: feeRule.currency,
          exam_fee_amount: e.billed_amount !== null && e.billed_amount !== undefined ? Number(e.billed_amount) : feeRule.base_fee_amount,
          exam_subjects: exSubs,
          selected_subject_ids: selIds,
        };
      })
    );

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
