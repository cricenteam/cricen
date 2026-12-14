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

    const [circRes, subjRes, myAppsRes] = await Promise.all([
      queryDb(
        `SELECT a.*,
                d.name AS department_name,
                c.name AS class_name,
                s.name AS session_name,
                sem.name AS semester_name,
                af.id AS fee_id,
                af.fee_title,
                COALESCE(af.amount, 0) AS fee_amount,
                COALESCE(af.currency, 'BDT') AS fee_currency,
                COALESCE(af.late_fee, 0) AS late_fee,
                ex.exam_date AS admission_exam_date,
                ex.admit_publish_date AS admission_admit_publish_date,
                ex.venue AS exam_venue,
                ex.instructions AS exam_instructions
         FROM website_admissions a
         LEFT JOIN website_departments d ON d.id = a.department_id
         LEFT JOIN website_classes c ON c.id = a.class_id
         LEFT JOIN website_sessions s ON s.id = a.session_id
         LEFT JOIN website_semesters sem ON sem.id = a.semester_id
         LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
         LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
         WHERE a.website_id = $1 AND a.is_published = TRUE AND a.status IN ('open', 'upcoming')
         ORDER BY a.created_at DESC`,
        [websiteId]
      ),
      queryDb(
        `SELECT id, admission_id, admission_exam_id, title, mark, time
         FROM website_admission_exam_subjects
         WHERE website_id = $1
         ORDER BY id ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT ap.id, ap.admission_id, ap.application_no, ap.roll_no, ap.status,
                ap.is_admit_card_issued, ap.enrolled_student_id,
                p.payment_status, p.invoice_no, p.amount AS payment_amount
         FROM website_admission_applicants ap
         LEFT JOIN website_admission_fee_payments p ON p.applicant_id = ap.id AND p.website_id = ap.website_id
         WHERE ap.website_id = $1 AND (ap.applicant_account_id = $2 OR LOWER(TRIM(ap.email)) = LOWER($3))`,
        [websiteId, auth.applicant.id, auth.applicant.email]
      ),
    ]);

    const subjectsMap: Record<string, any[]> = {};
    for (const s of subjRes.rows) {
      const k = String(s.admission_id);
      if (!subjectsMap[k]) subjectsMap[k] = [];
      subjectsMap[k].push(s);
    }
    const myAppMap: Record<string, any> = {};
    for (const app of myAppsRes.rows) {
      myAppMap[String(app.admission_id)] = app;
    }

    const circulars = circRes.rows.map((c: any) => ({
      ...c,
      fee_amount: Number(c.fee_amount ?? 0),
      late_fee: Number(c.late_fee ?? 0),
      exam_subjects: subjectsMap[String(c.id)] || [],
      my_application: myAppMap[String(c.id)] || null,
    }));

    return NextResponse.json({ success: true, circulars });
  } catch (err: any) {
    console.error('GET /applicant/circulars error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
