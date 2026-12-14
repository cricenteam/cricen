import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { requireApplicant } from 'src/lib/middleware/applicant';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await requireApplicant(request, context);
    if (auth.error || !auth.applicant) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const domain = auth.website.subdomain || auth.website.slug || '';

    const resultsRes = await queryDb(
      `SELECT r.*,
              ap.application_no, ap.status AS applicant_status, ap.enrolled_student_id,
              a.title AS circular_title, a.selection_method,
              d.name AS department_name, c.name AS class_name, s.name AS session_name, sem.name AS semester_name,
              st.registration_no, st.roll_no AS student_roll_no,
              st.admission_fee_required, st.admission_fee_amount, st.admission_fee_paid,
              si.is_registered AS student_registered,
              ef.invoice_no AS admission_fee_invoice_no
       FROM website_admission_results r
       JOIN website_admission_applicants ap ON ap.id = r.applicant_id AND ap.website_id = r.website_id
       JOIN website_admissions a ON a.id = r.admission_id
       LEFT JOIN website_departments d ON d.id = a.department_id
       LEFT JOIN website_classes c ON c.id = a.class_id
       LEFT JOIN website_sessions s ON s.id = a.session_id
       LEFT JOIN website_semesters sem ON sem.id = a.semester_id
       LEFT JOIN website_students st ON st.id = ap.enrolled_student_id AND st.website_id = ap.website_id
       LEFT JOIN website_student_info si ON si.student_id = st.id
       LEFT JOIN website_education_fee_payments ef ON ef.id = st.admission_fee_payment_id
       WHERE r.website_id = $1
         AND r.is_published = TRUE
         AND (ap.applicant_account_id = $2 OR LOWER(TRIM(ap.email)) = LOWER($3))
       ORDER BY r.published_at DESC NULLS LAST, r.id DESC`,
      [websiteId, auth.applicant.id, auth.applicant.email]
    );

    const marksRes = await queryDb(
      `SELECT m.applicant_id, m.admission_id, m.marks_obtained, m.remarks,
              sub.title AS subject_title, sub.mark AS max_marks
       FROM website_admission_exam_marks m
       JOIN website_admission_exam_subjects sub ON sub.id = m.subject_id
       JOIN website_admission_results r ON r.applicant_id = m.applicant_id AND r.admission_id = m.admission_id AND r.is_published = TRUE
       JOIN website_admission_applicants ap ON ap.id = m.applicant_id
       WHERE m.website_id = $1
         AND (ap.applicant_account_id = $2 OR LOWER(TRIM(ap.email)) = LOWER($3))
       ORDER BY sub.id ASC`,
      [websiteId, auth.applicant.id, auth.applicant.email]
    );

    const marksMap: Record<string, any[]> = {};
    for (const m of marksRes.rows) {
      const k = `${m.admission_id}:${m.applicant_id}`;
      if (!marksMap[k]) marksMap[k] = [];
      marksMap[k].push(m);
    }

    const enriched = resultsRes.rows.map((row: any) => ({
      ...row,
      subject_marks: marksMap[`${row.admission_id}:${row.applicant_id}`] || [],
      student_setup_url: domain ? `/${domain}/auth/student/setup` : '/auth/student/setup',
    }));

    return NextResponse.json({ success: true, results: enriched });
  } catch (err: any) {
    console.error('GET /applicant/results error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
