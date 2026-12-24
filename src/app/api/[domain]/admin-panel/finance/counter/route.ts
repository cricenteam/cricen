import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess, resolveCashCounterAccount, getWebsiteFinanceBalances } from 'src/lib/database/paymentGateways';
import { creditWebsiteFundTx } from 'src/lib/database/funds';
import { finalizeCourseEnrollmentSettlement, dispatchCourseSettlementNotifications } from 'src/lib/courses/settlement';
import { invalidateAdmissionsCache, invalidateHostelsCache, invalidateExamsCache } from 'src/lib/redis/redisClient';
import { confirmPendingAllocationInTx } from 'src/lib/hostels/hostelEngine';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'finance-counter', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || searchParams.get('search') || '').trim();
    const categoryFilter = searchParams.get('category') || 'all';

    let dues: any[] = [];
    if (q) {
      const like = `%${q}%`;
      const [eduRes, examRes, admRes, hallRes, crsRes, othRes] = await Promise.all([
        categoryFilter === 'all' || categoryFilter === 'education_fees'
          ? queryDb(
              `SELECT p.id, 'education_fees' AS category, 'Education Fee' AS category_label,
                      p.invoice_no, p.title, (p.amount + COALESCE(p.fine_amount, 0) - COALESCE(p.paid_amount, 0)) AS net_due,
                      p.currency, p.payment_status, p.student_id,
                      COALESCE(i.name, i.data->>'name', 'Student') AS payer_name,
                      COALESCE(i.email, i.data->>'email') AS payer_email,
                      COALESCE(i.phone, i.number, i.data->>'phone') AS payer_phone,
                      s.registration_no, s.roll_no
               FROM website_education_fee_payments p
               JOIN website_students s ON s.id = p.student_id AND s.website_id = p.website_id
               LEFT JOIN website_student_info i ON i.student_id = s.id
               WHERE p.website_id = $1 AND p.payment_status IN ('unpaid', 'partially_paid')
                 AND (p.invoice_no ILIKE $2 OR COALESCE(i.name, i.data->>'name', '') ILIKE $2 OR s.registration_no ILIKE $2 OR s.roll_no ILIKE $2 OR COALESCE(i.phone, '') ILIKE $2)
               ORDER BY p.id DESC LIMIT 25`,
              [websiteId, like]
            )
          : Promise.resolve({ rows: [] }),
        categoryFilter === 'all' || categoryFilter === 'exam_fees'
          ? queryDb(
              `SELECT p.id, 'exam_fees' AS category, 'Exam Fee' AS category_label,
                      p.invoice_no, p.title, (p.amount + COALESCE(p.fine_amount, 0) - COALESCE(p.paid_amount, 0)) AS net_due,
                      p.currency, p.payment_status, p.student_id,
                      COALESCE(i.name, i.data->>'name', 'Student') AS payer_name,
                      COALESCE(i.email, i.data->>'email') AS payer_email,
                      COALESCE(i.phone, i.number, i.data->>'phone') AS payer_phone,
                      s.registration_no, s.roll_no
               FROM website_exam_fee_payments p
               JOIN website_students s ON s.id = p.student_id AND s.website_id = p.website_id
               LEFT JOIN website_student_info i ON i.student_id = s.id
               WHERE p.website_id = $1 AND p.payment_status IN ('pending', 'partially_paid', 'unpaid')
                 AND (p.invoice_no ILIKE $2 OR COALESCE(i.name, i.data->>'name', '') ILIKE $2 OR s.registration_no ILIKE $2 OR s.roll_no ILIKE $2 OR COALESCE(i.phone, '') ILIKE $2)
               ORDER BY p.id DESC LIMIT 25`,
              [websiteId, like]
            )
          : Promise.resolve({ rows: [] }),
        categoryFilter === 'all' || categoryFilter === 'admission_fees'
          ? queryDb(
              `SELECT COALESCE(p.id, a.id) AS id, a.id AS applicant_id, p.id AS payment_id,
                      'admission_fees' AS category, 'Admission Fee' AS category_label,
                      COALESCE(p.invoice_no, 'INV-ADM-' || a.application_no) AS invoice_no,
                      ('Admission — ' || adm.title) AS title,
                      COALESCE(p.amount, af.amount, 500.00) AS net_due,
                      COALESCE(p.currency, af.currency, 'BDT') AS currency,
                      COALESCE(p.payment_status, 'pending') AS payment_status,
                      a.applicant_name AS payer_name, a.email AS payer_email, a.phone AS payer_phone,
                      a.application_no AS registration_no
               FROM website_admission_applicants a
               JOIN website_admissions adm ON adm.id = a.admission_id
               LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
               LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id AND p.website_id = a.website_id
               WHERE a.website_id = $1 AND a.status != 'paid' AND (p.payment_status IS NULL OR p.payment_status != 'paid')
                 AND (a.application_no ILIKE $2 OR a.applicant_name ILIKE $2 OR a.phone ILIKE $2 OR a.email ILIKE $2 OR COALESCE(p.invoice_no, '') ILIKE $2)
               ORDER BY a.id DESC LIMIT 25`,
              [websiteId, like]
            )
          : Promise.resolve({ rows: [] }),
        categoryFilter === 'all' || categoryFilter === 'hostel_fees' || categoryFilter === 'residential_fees'
          ? queryDb(
              `SELECT p.id, 'hostel_fees' AS category, 'Hostel Fee' AS category_label,
                      p.invoice_no, p.title, (p.amount + COALESCE(p.fine_amount, 0) - COALESCE(p.paid_amount, 0)) AS net_due,
                      p.currency, p.payment_status, p.student_id,
                      COALESCE(i.name, i.data->>'name', 'Student') AS payer_name,
                      COALESCE(i.email, i.data->>'email') AS payer_email,
                      COALESCE(i.phone, i.number, i.data->>'phone') AS payer_phone,
                      s.registration_no, s.roll_no
               FROM website_hostel_fee_payments p
               JOIN website_students s ON s.id = p.student_id AND s.website_id = p.website_id
               LEFT JOIN website_student_info i ON i.student_id = s.id
               WHERE p.website_id = $1 AND p.payment_status IN ('unpaid', 'partially_paid')
                 AND (p.invoice_no ILIKE $2 OR COALESCE(i.name, i.data->>'name', '') ILIKE $2 OR s.registration_no ILIKE $2 OR s.roll_no ILIKE $2)
               ORDER BY p.id DESC LIMIT 25`,
              [websiteId, like]
            )
          : Promise.resolve({ rows: [] }),
        categoryFilter === 'all' || categoryFilter === 'course_fees'
          ? queryDb(
              `SELECT cp.id, 'course_fees' AS category, 'Course Fee' AS category_label,
                      cp.invoice_no, c.title, (cp.net_amount - COALESCE(cp.paid_amount, 0)) AS net_due,
                      cp.currency_code AS currency, cp.payment_status,
                      COALESCE(l.name, 'Learner') AS payer_name, l.email AS payer_email, l.phone AS payer_phone,
                      ce.enrollment_code AS registration_no
               FROM website_course_payments cp
               JOIN website_courses c ON c.id = cp.course_id
               JOIN website_course_enrollments ce ON ce.id = cp.enrollment_id
               JOIN website_course_learners l ON l.id = cp.learner_id
               WHERE cp.website_id = $1 AND cp.payment_status IN ('unpaid', 'pending', 'partially_paid')
                 AND (cp.invoice_no ILIKE $2 OR c.title ILIKE $2 OR l.name ILIKE $2 OR l.email ILIKE $2 OR ce.enrollment_code ILIKE $2)
               ORDER BY cp.id DESC LIMIT 25`,
              [websiteId, like]
            )
          : Promise.resolve({ rows: [] }),
        categoryFilter === 'all' || categoryFilter === 'other_fees'
          ? queryDb(
              `SELECT p.id, 'other_fees' AS category, 'Other Fee' AS category_label,
                      p.invoice_no, p.title, (p.amount + COALESCE(p.fine_amount, 0) - COALESCE(p.paid_amount, 0)) AS net_due,
                      p.currency, p.payment_status, p.student_id,
                      COALESCE(p.payer_name, i.name, i.data->>'name', 'Payer') AS payer_name,
                      COALESCE(p.payer_email, i.email) AS payer_email,
                      COALESCE(p.payer_phone, i.phone) AS payer_phone,
                      s.registration_no
               FROM website_other_fee_payments p
               LEFT JOIN website_students s ON s.id = p.student_id
               LEFT JOIN website_student_info i ON i.student_id = s.id
               WHERE p.website_id = $1 AND p.payment_status IN ('unpaid', 'partially_paid')
                 AND (p.invoice_no ILIKE $2 OR p.title ILIKE $2 OR COALESCE(p.payer_name, i.name, i.data->>'name', '') ILIKE $2 OR COALESCE(s.registration_no, '') ILIKE $2)
               ORDER BY p.id DESC LIMIT 25`,
              [websiteId, like]
            )
          : Promise.resolve({ rows: [] }),
      ]);

      dues = [
        ...eduRes.rows,
        ...examRes.rows,
        ...admRes.rows,
        ...hallRes.rows,
        ...crsRes.rows,
        ...othRes.rows,
      ];
    }

    const [recentCounterRes, balanceOverview] = await Promise.all([
      queryDb(
        `SELECT id, purpose, invoice_ref, payer_name, payer_email, payer_phone,
                gross_amount, amount, currency, gateway_code, gateway_account_id, transaction_id,
                collected_by_type, collected_by_id, collected_by_name,
                collection_channel, counter_receipt_no, paid_at, created_at, notes
         FROM website_payment_transactions
         WHERE website_id = $1
           AND (collection_channel LIKE 'counter_%' OR collected_by_type IS NOT NULL)
         ORDER BY COALESCE(paid_at, created_at) DESC
         LIMIT 60`,
        [websiteId]
      ),
      getWebsiteFinanceBalances(websiteId, null, auth.website.currency || 'BDT'),
    ]);

    return NextResponse.json({
      success: true,
      actor: auth.actor,
      dues,
      recentCollections: recentCounterRes.rows,
      accounts: balanceOverview.accounts,
      balancesByCurrency: balanceOverview.balancesByCurrency,
      websiteCurrency: auth.website.currency || 'BDT',
    });
  } catch (error: any) {
    console.error('GET /api/finance/counter error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'finance-counter', 'edit');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }

  const websiteId = auth.website.id;
  const actor = auth.actor || { type: 'admin', id: null, name: 'Authorized Collector' };

  let courseSettlement: any = null;
  const client = await pool.connect();

  try {
    const body = await request.json().catch(() => ({}));
    const {
      category,
      invoice_id,
      applicant_id,
      gateway_account_id = null,
      fund_id = null,
      payment_method = 'cash',
      reference_no = '',
      notes = '',
    } = body;

    if (!category || (!invoice_id && !applicant_id)) {
      return NextResponse.json({ success: false, error: 'category and invoice_id (or applicant_id) are required.' }, { status: 400 });
    }

    const method = String(payment_method).toLowerCase().trim();
    const channel =
      method === 'bank_deposit'
        ? 'counter_bank'
        : method === 'manual_mfs'
        ? 'counter_mfs'
        : method === 'cheque'
        ? 'counter_cheque'
        : 'counter_cash';
    const txnId = reference_no?.trim() || `CTR-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const receiptNo = `RCPT-${Date.now().toString(36).toUpperCase()}`;

    await client.query('BEGIN');

    let payerName = 'Student / Payer';
    let payerEmail: string | null = null;
    let payerPhone: string | null = null;
    let studentId: number | null = null;
    let invoiceRef = '';
    let settledAmount = 0;
    let currency = auth.website.currency || 'BDT';

    if (category === 'education_fees') {
      const r = await client.query(
        `SELECT p.*, COALESCE(i.name, i.data->>'name', 'Student') AS payer_name,
                COALESCE(i.email, i.data->>'email') AS payer_email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS payer_phone
         FROM website_education_fee_payments p
         JOIN website_students s ON s.id = p.student_id
         LEFT JOIN website_student_info i ON i.student_id = s.id
         WHERE p.id = $1 AND p.website_id = $2 FOR UPDATE OF p`,
        [Number(invoice_id), websiteId]
      );
      if (r.rows.length === 0) throw new Error('Education fee invoice not found.');
      const inv = r.rows[0];
      if (inv.payment_status === 'paid') throw new Error('Invoice already paid.');
      settledAmount = Math.max(0, Number(inv.amount || 0) + Number(inv.fine_amount || 0) - Number(inv.paid_amount || 0));
      currency = inv.currency || currency;
      invoiceRef = inv.invoice_no;
      studentId = inv.student_id;
      payerName = inv.payer_name;
      payerEmail = inv.payer_email;
      payerPhone = inv.payer_phone;

      await client.query(
        `UPDATE website_education_fee_payments
         SET payment_status = 'paid', paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
             payment_method = $1, collection_channel = $2, transaction_id = $3, paid_date = NOW(),
             collected_by_type = $4, collected_by_id = $5, collected_by_name = $6,
             counter_receipt_no = $7, notes = $8, updated_at = NOW()
         WHERE id = $9`,
        [method, channel, txnId, actor.type, actor.id, actor.name, receiptNo, notes || `Collected by ${actor.name}`, inv.id]
      );
      await client.query(
        `UPDATE website_students
         SET admission_fee_paid = TRUE, updated_at = NOW()
         WHERE website_id = $1 AND (admission_fee_payment_id = $2 OR (id = $3 AND LOWER(COALESCE($4, '')) = 'admission'))`,
        [websiteId, inv.id, inv.student_id || null, inv.fee_type || '']
      ).catch(() => {});
    } else if (category === 'exam_fees') {
      const r = await client.query(
        `SELECT p.*, COALESCE(i.name, i.data->>'name', 'Student') AS payer_name,
                COALESCE(i.email, i.data->>'email') AS payer_email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS payer_phone
         FROM website_exam_fee_payments p
         JOIN website_students s ON s.id = p.student_id
         LEFT JOIN website_student_info i ON i.student_id = s.id
         WHERE p.id = $1 AND p.website_id = $2 FOR UPDATE OF p`,
        [Number(invoice_id), websiteId]
      );
      if (r.rows.length === 0) throw new Error('Exam fee invoice not found.');
      const inv = r.rows[0];
      if (inv.payment_status === 'paid') throw new Error('Exam fee already paid.');
      settledAmount = Math.max(0, Number(inv.amount || 0) + Number(inv.fine_amount || 0) - Number(inv.paid_amount || 0));
      currency = inv.currency || currency;
      invoiceRef = inv.invoice_no;
      studentId = inv.student_id;
      payerName = inv.payer_name;
      payerEmail = inv.payer_email;
      payerPhone = inv.payer_phone;

      await client.query(
        `UPDATE website_exam_fee_payments
         SET payment_status = 'paid', paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
             payment_method = $1, gateway_code = $1, collection_channel = $2, transaction_id = $3, paid_date = NOW(),
             collected_by_type = $4, collected_by_id = $5, collected_by_name = $6,
             counter_receipt_no = $7, notes = $8, updated_at = NOW()
         WHERE id = $9`,
        [method, channel, txnId, actor.type, actor.id, actor.name, receiptNo, notes || `Collected by ${actor.name}`, inv.id]
      );
      if (inv.exam_id && inv.student_id) {
        await client.query(
          `UPDATE website_exam_candidates
           SET candidate_status = 'admit_issued',
               admit_card_number = COALESCE(admit_card_number, 'AC-' || exam_id || '-' || student_id),
               updated_at = NOW()
           WHERE website_id = $1 AND exam_id = $2 AND student_id = $3`,
          [websiteId, inv.exam_id, inv.student_id]
        ).catch(() => {});
      }
      await invalidateExamsCache(websiteId).catch(() => {});
    } else if (category === 'admission_fees') {
      const targetAppId = Number(applicant_id || invoice_id);
      const r = await client.query(
        `SELECT a.*, COALESCE(af.amount, 0) AS fee_amount, COALESCE(af.currency, 'BDT') AS fee_currency,
                p.id AS payment_id, p.payment_status, p.invoice_no
         FROM website_admission_applicants a
         LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
         LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id AND p.website_id = a.website_id
         WHERE a.website_id = $1 AND (a.id = $2 OR p.id = $3)
         FOR UPDATE OF a`,
        [websiteId, targetAppId, Number(invoice_id || 0)]
      );
      if (r.rows.length === 0) throw new Error('Admission applicant invoice not found.');
      const app = r.rows[0];
      if (app.payment_status === 'paid') throw new Error('Admission fee already paid.');
      settledAmount = Number(app.fee_amount || 0);
      currency = app.fee_currency || currency;
      invoiceRef = app.invoice_no || `INV-ADM-${app.application_no}`;
      payerName = app.applicant_name;
      payerEmail = app.email;
      payerPhone = app.phone;

      if (app.payment_id) {
        await client.query(
          `UPDATE website_admission_fee_payments
           SET payment_status = 'paid', amount = $1, paid_amount = $1, currency = $2,
               gateway_code = $3, transaction_id = $4, paid_date = NOW(),
               collected_by_type = $5, collected_by_id = $6, collected_by_name = $7,
               collection_channel = $8, counter_receipt_no = $9, notes = $10, updated_at = NOW()
           WHERE id = $11`,
          [settledAmount, currency, method, txnId, actor.type, actor.id, actor.name, channel, receiptNo, notes || `Collected by ${actor.name}`, app.payment_id]
        );
      } else {
        await client.query(
          `INSERT INTO website_admission_fee_payments (
             website_id, applicant_id, admission_id, gateway_code, amount, paid_amount, currency,
             transaction_id, payment_status, paid_date, invoice_no,
             collected_by_type, collected_by_id, collected_by_name, collection_channel, counter_receipt_no, notes
           ) VALUES ($1,$2,$3,$4,$5,$5,$6,$7,'paid',NOW(),$8,$9,$10,$11,$12,$13,$14)`,
          [websiteId, app.id, app.admission_id, method, settledAmount, currency, txnId, invoiceRef, actor.type, actor.id, actor.name, channel, receiptNo, notes || `Collected by ${actor.name}`]
        );
      }
      await client.query(`UPDATE website_admission_applicants SET status = 'paid', updated_at = NOW() WHERE id = $1`, [app.id]);
      await invalidateAdmissionsCache(websiteId).catch(() => {});
    } else if (category === 'hostel_fees' || category === 'residential_fees') {
      const r = await client.query(
        `SELECT p.*, COALESCE(i.name, i.data->>'name', 'Student') AS payer_name,
                COALESCE(i.email, i.data->>'email') AS payer_email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS payer_phone
         FROM website_hostel_fee_payments p
         JOIN website_students s ON s.id = p.student_id
         LEFT JOIN website_student_info i ON i.student_id = s.id
         WHERE p.id = $1 AND p.website_id = $2 FOR UPDATE OF p`,
        [Number(invoice_id), websiteId]
      );
      if (r.rows.length === 0) throw new Error('Hostel fee invoice not found.');
      const inv = r.rows[0];
      if (inv.payment_status === 'paid') throw new Error('Hostel fee already paid.');
      settledAmount = Math.max(0, Number(inv.amount || 0) + Number(inv.fine_amount || 0) - Number(inv.paid_amount || 0));
      currency = inv.currency || currency;
      invoiceRef = inv.invoice_no;
      studentId = inv.student_id;
      payerName = inv.payer_name;
      payerEmail = inv.payer_email;
      payerPhone = inv.payer_phone;

      await client.query(
        `UPDATE website_hostel_fee_payments
         SET payment_status = 'paid', paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
             payment_method = $1, gateway_code = $1, collection_channel = $2, transaction_id = $3, paid_date = NOW(),
             collected_by_type = $4, collected_by_id = $5, collected_by_name = $6,
             counter_receipt_no = $7, notes = $8, updated_at = NOW()
         WHERE id = $9`,
        [method, channel, txnId, actor.type, actor.id, actor.name, receiptNo, notes || `Collected by ${actor.name}`, inv.id]
      );
      if (inv.allocation_id && inv.fee_category === 'admission_fee') {
        await confirmPendingAllocationInTx(client, { websiteId, allocationId: Number(inv.allocation_id) });
      }
      await invalidateHostelsCache(websiteId).catch(() => {});
    } else if (category === 'course_fees') {
      const r = await client.query(
        `SELECT cp.*, l.name AS payer_name, l.email AS payer_email, l.phone AS payer_phone
         FROM website_course_payments cp
         JOIN website_course_learners l ON l.id = cp.learner_id
         WHERE cp.id = $1 AND cp.website_id = $2 FOR UPDATE OF cp`,
        [Number(invoice_id), websiteId]
      );
      if (r.rows.length === 0) throw new Error('Course payment invoice not found.');
      const inv = r.rows[0];
      if (inv.payment_status === 'paid') throw new Error('Course fee already paid.');
      settledAmount = Math.max(0, Number(inv.net_amount || 0) - Number(inv.paid_amount || 0));
      currency = inv.currency_code || currency;
      invoiceRef = inv.invoice_no;
      studentId = inv.student_id || null;
      payerName = inv.payer_name;
      payerEmail = inv.payer_email;
      payerPhone = inv.payer_phone;

      courseSettlement = await finalizeCourseEnrollmentSettlement(client, {
        websiteId,
        coursePaymentId: inv.id,
        gatewayCode: method,
        transactionId: txnId,
        paidAmount: Number(inv.net_amount || settledAmount),
        currency,
        rawPayload: { counter_channel: channel, collected_by: actor },
        notes: notes || `Collected at counter by ${actor.name} (${actor.type})`,
        regenerateFirstTimePassword: true,
      });

      await client.query(
        `UPDATE website_course_payments
         SET collected_by_type = $1, collected_by_id = $2, collected_by_name = $3,
             collection_channel = $4, counter_receipt_no = $5
         WHERE id = $6`,
        [actor.type, actor.id, actor.name, channel, receiptNo, inv.id]
      );
    } else if (category === 'other_fees') {
      const r = await client.query(
        `SELECT * FROM website_other_fee_payments WHERE id = $1 AND website_id = $2 FOR UPDATE`,
        [Number(invoice_id), websiteId]
      );
      if (r.rows.length === 0) throw new Error('Other fee invoice not found.');
      const inv = r.rows[0];
      if (inv.payment_status === 'paid') throw new Error('Other fee already paid.');
      settledAmount = Math.max(0, Number(inv.amount || 0) + Number(inv.fine_amount || 0) - Number(inv.paid_amount || 0));
      currency = inv.currency || currency;
      invoiceRef = inv.invoice_no;
      studentId = inv.student_id || null;
      payerName = inv.payer_name || payerName;
      payerEmail = inv.payer_email || null;
      payerPhone = inv.payer_phone || null;

      await client.query(
        `UPDATE website_other_fee_payments
         SET payment_status = 'paid', paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
             payment_method = $1, collection_channel = $2, transaction_id = $3, paid_date = NOW(),
             collected_by_type = $4, collected_by_id = $5, collected_by_name = $6,
             counter_receipt_no = $7, notes = $8, updated_at = NOW()
         WHERE id = $9`,
        [method, channel, txnId, actor.type, actor.id, actor.name, receiptNo, notes || `Collected by ${actor.name}`, inv.id]
      );
    } else {
      throw new Error(`Unsupported category: ${category}`);
    }

    const targetFund = await resolveCashCounterAccount(
      client,
      websiteId,
      category,
      gateway_account_id,
      currency
    );

    let creditedBalanceAfter: number | null = null;
    if (targetFund && settledAmount > 0) {
      const balUpd = await client.query(
        `UPDATE website_payment_gateway_accounts
         SET available_balance = COALESCE(available_balance, 0) + $1,
             updated_at = NOW()
         WHERE id = $2 AND website_id = $3
         RETURNING available_balance`,
        [settledAmount, targetFund.id, websiteId]
      );
      creditedBalanceAfter = Number(balUpd.rows[0]?.available_balance || 0);
    }

    const txIns = await client.query(
      `INSERT INTO website_payment_transactions (
         website_id, gateway_account_id, fund_id, gateway_code, purpose, invoice_ref, student_id,
         payer_name, payer_email, payer_phone, gross_amount, amount, merchant_net_amount,
         currency, environment, transaction_id, gateway_reference, status, validation_status,
         collected_by_type, collected_by_id, collected_by_name, collection_channel, counter_receipt_no,
         paid_at, verified_at, validated_at, notes
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$11,$12,'live',$13,'COUNTER-DESK','completed','valid',$14,$15,$16,$17,$18,NOW(),NOW(),NOW(),$19)
       RETURNING id`,
      [
        websiteId,
        targetFund ? targetFund.id : null,
        fund_id ? Number(fund_id) : null,
        targetFund?.gateway_code === 'cash_counter' && method === 'cash' ? 'cash_counter' : method,
        category,
        invoiceRef,
        studentId,
        payerName,
        payerEmail,
        payerPhone,
        settledAmount,
        currency,
        txnId,
        actor.type,
        actor.id,
        actor.name,
        channel,
        receiptNo,
        notes || `Manual counter settlement into ${targetFund?.account_name || 'Cash Counter'} by ${actor.name} (${actor.type})`,
      ]
    );

    const txId = txIns.rows[0]?.id || null;
    const creditedFund = await creditWebsiteFundTx(client, {
      websiteId,
      fundId: fund_id ? Number(fund_id) : null,
      gatewayAccountId: targetFund ? targetFund.id : null,
      purpose: category,
      amount: settledAmount,
      currency,
      idempotencyKey: txId ? `pay_tx:${txId}` : `counter:${receiptNo}`,
      paymentTransactionId: txId,
      title: `Counter Collection — ${category} (${invoiceRef || receiptNo})`,
      vendorOrPayer: payerName,
      referenceNo: receiptNo,
      notes: notes || `Collected via counter by ${actor.name}`,
      createdByAdminId: actor.type === 'admin' ? actor.id : null,
      createdByName: actor.name,
    });
    if (creditedFund?.id && txId && !fund_id) {
      await client.query(`UPDATE website_payment_transactions SET fund_id = $1 WHERE id = $2`, [creditedFund.id, txId]);
    }

    if (targetFund && settledAmount > 0 && creditedBalanceAfter !== null) {
      await client.query(
        `INSERT INTO website_merchant_payout_ledger (
           website_id, gateway_account_id, fund_id, entry_type, category, amount, balance_after,
           currency, reference_type, reference_id, description, created_by_type, created_by_id
         ) VALUES ($1,$2,$3,'credit','student_fee_collection',$4,$5,$6,'website_payment_transaction',$7,$8,$9,$10)`,
        [
          websiteId,
          targetFund.id,
          creditedFund?.id || (fund_id ? Number(fund_id) : null),
          settledAmount,
          creditedBalanceAfter,
          currency,
          txId,
          `Counter collection (${category}) ${invoiceRef} [${receiptNo}] by ${actor.name}`,
          actor.type,
          actor.id,
        ]
      );
    }

    await client.query('COMMIT');

    if (courseSettlement) {
      await dispatchCourseSettlementNotifications(websiteId, courseSettlement, request);
    }

    return NextResponse.json({
      success: true,
      message: 'Counter payment recorded and settled.',
      receipt_no: receiptNo,
      transaction_id: txnId,
      invoice_ref: invoiceRef,
      amount: settledAmount,
      currency,
      fund_name: targetFund?.account_name || 'Main Cash Counter',
      gateway_account_id: targetFund?.id || null,
      fund_balance_after: creditedBalanceAfter,
      collected_by: actor,
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('POST /api/finance/counter error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Counter collection failed.' }, { status: 400 });
  } finally {
    client.release();
  }
}
