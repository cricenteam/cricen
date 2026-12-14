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
    const { searchParams } = new URL(request.url);
    const applicationId = searchParams.get('application_id');

    const params: any[] = [websiteId, auth.applicant.id, auth.applicant.email];
    let filterSql = '';
    if (applicationId) {
      params.push(Number(applicationId));
      filterSql = ` AND ap.id = $${params.length}`;
    }

    const res = await queryDb(
      `SELECT ap.id, ap.admission_id, ap.application_no, ap.roll_no, ap.exam_roll,
              ap.applicant_name, ap.gender, ap.date_of_birth, ap.status,
              ap.is_admit_card_issued, ap.admit_card_issued_at,
              a.title AS circular_title, a.selection_method,
              d.name AS department_name, c.name AS class_name, s.name AS session_name, sem.name AS semester_name,
              COALESCE(af.amount, 0) AS fee_amount,
              p.payment_status, p.invoice_no, p.paid_date,
              ex.exam_date, ex.admit_publish_date, ex.venue, ex.instructions,
              COALESCE(i.data->>'photo_url', '') AS photo_url,
              COALESCE(i.data->>'signature_url', '') AS signature_url,
              COALESCE(g.data->>'father_name', '') AS father_name,
              COALESCE(g.data->>'mother_name', '') AS mother_name
       FROM website_admission_applicants ap
       JOIN website_admissions a ON a.id = ap.admission_id
       LEFT JOIN website_departments d ON d.id = a.department_id
       LEFT JOIN website_classes c ON c.id = a.class_id
       LEFT JOIN website_sessions s ON s.id = a.session_id
       LEFT JOIN website_semesters sem ON sem.id = a.semester_id
       LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
       LEFT JOIN website_admission_fee_payments p ON p.applicant_id = ap.id AND p.website_id = ap.website_id
       LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
       LEFT JOIN website_admission_applicant_info i ON i.applicant_id = ap.id
       LEFT JOIN website_admission_applicant_guardians g ON g.applicant_id = ap.id
       WHERE ap.website_id = $1
         AND (ap.applicant_account_id = $2 OR LOWER(TRIM(ap.email)) = LOWER($3))
         ${filterSql}
       ORDER BY ap.created_at DESC`,
      params
    );

    const subjRes = await queryDb(
      `SELECT id, admission_id, title, mark, time
       FROM website_admission_exam_subjects WHERE website_id = $1 ORDER BY id ASC`,
      [websiteId]
    );
    const subjMap: Record<string, any[]> = {};
    for (const row of subjRes.rows) {
      const k = String(row.admission_id);
      if (!subjMap[k]) subjMap[k] = [];
      subjMap[k].push(row);
    }

    const admitCards = res.rows.map((row: any) => {
      const feeRequired = Number(row.fee_amount || 0) > 0;
      const isPaid = ['paid', 'completed'].includes(String(row.payment_status || '').toLowerCase());
      const eligible = (!feeRequired || isPaid) && (Boolean(row.is_admit_card_issued) || ['approved', 'verified', 'selected', 'admitted', 'enrolled'].includes(String(row.status || '').toLowerCase()));
      return {
        ...row,
        eligible,
        fee_cleared: !feeRequired || isPaid,
        exam_subjects: subjMap[String(row.admission_id)] || [],
      };
    });

    return NextResponse.json({
      success: true,
      admit_cards: admitCards,
      institution: {
        name: auth.website.name,
        logo: auth.website.logo,
        address: auth.website.address || null,
        phone: auth.website.contact_phone || auth.website.phone || null,
        email: auth.website.contact_email || auth.website.email || null,
      },
    });
  } catch (err: any) {
    console.error('GET /applicant/admit-card error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
