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

    const [appFeeRes, stuAdmFeeRes, gwRes] = await Promise.all([
      queryDb(
        `SELECT p.*,
                ap.application_no, ap.applicant_name, ap.status AS applicant_status,
                a.title AS circular_title,
                COALESCE(af.fee_title, 'Admission Application Fee') AS fee_title
         FROM website_admission_fee_payments p
         JOIN website_admission_applicants ap ON ap.id = p.applicant_id
         JOIN website_admissions a ON a.id = p.admission_id
         LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
         WHERE p.website_id = $1
           AND (ap.applicant_account_id = $2 OR LOWER(TRIM(ap.email)) = LOWER($3))
         ORDER BY p.created_at DESC`,
        [websiteId, auth.applicant.id, auth.applicant.email]
      ),
      queryDb(
        `SELECT ef.*, st.registration_no,
                COALESCE(si.name, si.data->>'name', ap.applicant_name) AS student_name,
                st.admission_fee_paid
         FROM website_education_fee_payments ef
         JOIN website_students st ON st.id = ef.student_id AND st.website_id = ef.website_id
         LEFT JOIN website_student_info si ON si.student_id = st.id
         JOIN website_admission_applicants ap ON ap.enrolled_student_id = st.id AND ap.website_id = st.website_id
         WHERE ef.website_id = $1
           AND LOWER(COALESCE(ef.fee_type, '')) = 'admission'
           AND (ap.applicant_account_id = $2 OR LOWER(TRIM(ap.email)) = LOWER($3))
         ORDER BY ef.created_at DESC`,
        [websiteId, auth.applicant.id, auth.applicant.email]
      ).catch(() => ({ rows: [] })),
      queryDb(
        `SELECT id, gateway_code, account_name, environment, currency, is_default,
                COALESCE(assigned_purposes, '[]'::jsonb) AS assigned_purposes
         FROM (
           SELECT ga.id, ga.gateway_code, ga.account_name, ga.environment, ga.currency, ga.is_default,
                  (SELECT jsonb_agg(pga.purpose) FROM website_payment_purpose_assignments pga
                   WHERE pga.gateway_account_id = ga.id AND pga.website_id = ga.website_id AND pga.is_active = TRUE) AS assigned_purposes
           FROM website_payment_gateway_accounts ga
           WHERE ga.website_id = $1 AND ga.is_active = TRUE
         ) t`,
        [websiteId]
      ).catch(() => ({ rows: [] })),
    ]);

    const gateways = gwRes.rows || [];
    const filterPurpose = (purpose: string) => {
      const assigned = gateways.filter((g: any) => Array.isArray(g.assigned_purposes) && g.assigned_purposes.includes(purpose));
      return assigned.length > 0 ? assigned : [];
    };

    const admissionAppGateways = filterPurpose('admission_fees');
    const enrollmentFeeGateways = filterPurpose('education_fees');

    return NextResponse.json({
      success: true,
      application_fee_invoices: appFeeRes.rows,
      student_admission_fee_invoices: stuAdmFeeRes.rows,
      gateways: {
        admission_fees: admissionAppGateways,
        education_fees: enrollmentFeeGateways.length > 0 ? enrollmentFeeGateways : admissionAppGateways,
      },
      contact_campus: {
        name: auth.website.name,
        phone: auth.website.contact_phone || auth.website.phone || null,
        email: auth.website.contact_email || auth.website.email || null,
      },
    });
  } catch (err: any) {
    console.error('GET /applicant/payments error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
