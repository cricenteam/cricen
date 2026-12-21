import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  requireAcademicHeadScope,
  resolveAuthorizedScopeIds,
} from 'src/lib/academic/academicHeadScope';

export async function GET(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const { searchParams } = new URL(request.url);
    const reqScopeId = searchParams.get(scope.scopeColumn) || searchParams.get('scope_id');
    const resolved = resolveAuthorizedScopeIds(scope, reqScopeId);
    if (!resolved.ok) {
      return NextResponse.json({ success: false, error: resolved.error }, { status: resolved.status });
    }

    const scopeCol = scope.scopeColumn;
    const scopeIds = resolved.scopeIds;
    const category = (searchParams.get('category') || 'all').toLowerCase();

    const admissionScopeSql =
      scopeCol !== 'section_id'
        ? `adm.${scopeCol} = ANY($2::bigint[])`
        : `EXISTS (
             SELECT 1 FROM website_admission_applicants waa
             JOIN website_students ws ON ws.id = waa.enrolled_student_id AND ws.website_id = waa.website_id
             WHERE waa.admission_id = afp.admission_id AND ws.section_id = ANY($2::bigint[])
           )`;

    const [eduRes, examRes, invRes, admRes, otherRes] = await Promise.all([
      category === 'all' || category === 'education'
        ? queryDb(
            `SELECT efp.id, efp.invoice_no, efp.title, efp.fee_type, efp.month_name,
                    efp.amount, efp.fine_amount, efp.paid_amount, efp.currency, efp.payment_status,
                    efp.payment_method, efp.collection_channel, efp.paid_date, efp.created_at,
                    ws.registration_no, COALESCE(si.name, ws.registration_no) AS student_name
             FROM website_education_fee_payments efp
             LEFT JOIN website_students ws ON ws.id = efp.student_id AND ws.website_id = efp.website_id
             LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
             WHERE efp.website_id = $1 AND COALESCE(efp.${scopeCol}, ws.${scopeCol}) = ANY($2::bigint[])
             ORDER BY efp.id DESC LIMIT 150`,
            [website.id, scopeIds]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),

      category === 'all' || category === 'exam'
        ? queryDb(
            `SELECT exfp.id, exfp.invoice_no, we.name AS title, exfp.amount, exfp.fine_amount, exfp.paid_amount,
                    exfp.currency, exfp.payment_status, exfp.payment_method, exfp.collection_channel,
                    exfp.paid_date, exfp.created_at,
                    ws.registration_no, COALESCE(si.name, ws.registration_no) AS student_name
             FROM website_exam_fee_payments exfp
             JOIN website_students ws ON ws.id = exfp.student_id AND ws.website_id = exfp.website_id
             LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
             LEFT JOIN website_exams we ON we.id = exfp.exam_id AND we.website_id = exfp.website_id
             WHERE exfp.website_id = $1 AND COALESCE(we.${scopeCol}, ws.${scopeCol}) = ANY($2::bigint[])
             ORDER BY exfp.id DESC LIMIT 150`,
            [website.id, scopeIds]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),

      category === 'all' || category === 'invoices'
        ? queryDb(
            `SELECT inv.id, inv.invoice_no, inv.month, inv.total_amount AS amount, inv.paid_amount, inv.due_amount,
                    inv.status AS payment_status, inv.due_date, inv.created_at,
                    ws.registration_no, COALESCE(si.name, ws.registration_no) AS student_name
             FROM website_student_invoices inv
             JOIN website_students ws ON ws.id = inv.student_id AND ws.website_id = inv.website_id
             LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
             WHERE inv.website_id = $1 AND ${
               scopeCol === 'section_id'
                 ? `ws.section_id = ANY($2::bigint[])`
                 : `COALESCE(inv.${scopeCol}, ws.${scopeCol}) = ANY($2::bigint[])`
             }
             ORDER BY inv.id DESC LIMIT 150`,
            [website.id, scopeIds]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),

      category === 'all' || category === 'admission'
        ? queryDb(
            `SELECT afp.id, afp.invoice_no, adm.title, afp.amount, afp.paid_amount, afp.currency,
                    afp.payment_status, afp.collection_channel, afp.paid_date, afp.created_at,
                    app.application_no AS registration_no,
                    COALESCE(app.applicant_name, app.name) AS student_name
             FROM website_admission_fee_payments afp
             JOIN website_admissions adm ON adm.id = afp.admission_id AND adm.website_id = afp.website_id
             LEFT JOIN website_admission_applicants app ON app.id = afp.applicant_id AND app.website_id = afp.website_id
             WHERE afp.website_id = $1 AND ${admissionScopeSql}
             ORDER BY afp.id DESC LIMIT 150`,
            [website.id, scopeIds]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),

      category === 'all' || category === 'other'
        ? queryDb(
            `SELECT ofp.id, ofp.invoice_no, ofp.title, ofp.amount, ofp.fine_amount, ofp.paid_amount, ofp.currency,
                    ofp.payment_status, ofp.payment_method, ofp.collection_channel, ofp.paid_date, ofp.created_at,
                    ws.registration_no, COALESCE(si.name, ofp.payer_name, ws.registration_no) AS student_name
             FROM website_other_fee_payments ofp
             JOIN website_students ws ON ws.id = ofp.student_id AND ws.website_id = ofp.website_id
             LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
             WHERE ofp.website_id = $1 AND ws.${scopeCol} = ANY($2::bigint[])
             ORDER BY ofp.id DESC LIMIT 150`,
            [website.id, scopeIds]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),
    ]);

    return NextResponse.json({
      success: true,
      scope,
      educationPayments: eduRes.rows || [],
      examPayments: examRes.rows || [],
      studentInvoices: invRes.rows || [],
      admissionPayments: admRes.rows || [],
      otherPayments: otherRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head fee payments.' },
      { status: 500 }
    );
  }
}
