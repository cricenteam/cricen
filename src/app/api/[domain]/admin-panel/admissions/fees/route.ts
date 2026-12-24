import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess } from 'src/lib/database/paymentGateways';
import { creditWebsiteFundTx } from 'src/lib/database/funds';
import { invalidateAdmissionsCache } from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'fees', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const admissionId = searchParams.get('admission_id') || '';
    const search = (searchParams.get('search') || '').trim();

    const [circularsRes, feesRes] = await Promise.all([
      queryDb(
        `SELECT a.id, a.title, a.session_id, s.name AS session_name, a.semester_id, sem.name AS semester_name,
                a.status, a.end_date AS application_deadline
         FROM website_admissions a
         LEFT JOIN website_sessions s ON s.id = a.session_id
         LEFT JOIN website_semesters sem ON sem.id = a.semester_id
         WHERE a.website_id = $1
         ORDER BY a.created_at DESC`,
        [websiteId]
      ),
      queryDb(
        `SELECT af.*, adm.title AS circular_title, adm.status AS circular_status,
                COUNT(DISTINCT p.id) FILTER (WHERE p.payment_status = 'paid')::int AS paid_count,
                COALESCE(SUM(p.amount) FILTER (WHERE p.payment_status = 'paid'), 0)::numeric(12,2) AS collected_amount
         FROM website_admission_fees af
         JOIN website_admissions adm ON adm.id = af.admission_id
         LEFT JOIN website_admission_fee_payments p ON p.admission_id = af.admission_id AND p.website_id = af.website_id
         WHERE af.website_id = $1
         GROUP BY af.id, adm.title, adm.status
         ORDER BY af.created_at DESC`,
        [websiteId]
      ),
    ]);

    const conds: string[] = ['a.website_id = $1'];
    const params: any[] = [websiteId];
    let idx = 2;

    if (admissionId && admissionId !== 'all') {
      conds.push(`a.admission_id = $${idx++}`);
      params.push(Number(admissionId));
    }

    if (status === 'paid') {
      conds.push(`(p.payment_status = 'paid' OR a.status = 'paid')`);
    } else if (status === 'unpaid') {
      conds.push(`(p.payment_status IS NULL OR p.payment_status IN ('pending', 'failed')) AND a.status != 'paid'`);
    }

    if (search) {
      conds.push(`(
        a.application_no ILIKE $${idx} OR
        a.applicant_name ILIKE $${idx} OR
        a.email ILIKE $${idx} OR
        a.phone ILIKE $${idx} OR
        COALESCE(p.invoice_no, '') ILIKE $${idx} OR
        COALESCE(p.transaction_id, '') ILIKE $${idx}
      )`);
      params.push(`%${search}%`);
      idx++;
    }

    const payRes = await queryDb(
      `SELECT a.id AS applicant_id,
              a.admission_id,
              a.application_no,
              a.applicant_name,
              a.email,
              a.phone,
              a.status AS applicant_status,
              adm.title AS circular_title,
              p.id AS payment_id,
              COALESCE(p.invoice_no, 'INV-ADM-' || a.application_no) AS invoice_no,
              COALESCE(p.amount, af.amount, 500.00)::numeric(10,2) AS amount,
              COALESCE(p.paid_amount, CASE WHEN p.payment_status = 'paid' THEN p.amount ELSE 0 END, 0)::numeric(10,2) AS paid_amount,
              COALESCE(p.currency, af.currency, 'BDT') AS currency,
              COALESCE(p.payment_status, CASE WHEN a.status = 'paid' THEN 'paid' ELSE 'pending' END) AS payment_status,
              p.gateway_code,
              p.transaction_id,
              p.paid_date,
              p.collected_by_type,
              p.collected_by_name,
              p.collection_channel,
              p.counter_receipt_no,
              COALESCE(p.created_at, a.created_at) AS created_at
       FROM website_admission_applicants a
       JOIN website_admissions adm ON adm.id = a.admission_id
       LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
       LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id AND p.website_id = a.website_id
       WHERE ${conds.join(' AND ')}
       ORDER BY COALESCE(p.paid_date, p.created_at, a.created_at) DESC
       LIMIT 150`,
      params
    );

    const rows = payRes.rows || [];
    const stats = rows.reduce(
      (acc: any, r: any) => {
        const amt = Number(r.amount || 0);
        if (r.payment_status === 'paid') {
          acc.paid_count += 1;
          acc.total_collected += Number(r.paid_amount || amt);
        } else {
          acc.unpaid_count += 1;
          acc.total_pending += amt;
        }
        return acc;
      },
      { total_records: rows.length, paid_count: 0, unpaid_count: 0, total_collected: 0, total_pending: 0 }
    );

    return NextResponse.json({
      success: true,
      circulars: circularsRes.rows,
      fees: feesRes.rows,
      payments: rows,
      stats,
      websiteCurrency: auth.website.currency || 'BDT',
    });
  } catch (error: any) {
    console.error('GET /api/admissions/fees error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'fees', 'create');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;

  try {
    const body = await request.json().catch(() => ({}));
    const action = body.action || 'create_fee';

    if (action === 'collect_payment') {
      const editAuth = await verifyAdminPaymentAccess(request, context, 'fees', 'edit');
      if (!editAuth.allowed) {
        return NextResponse.json({ success: false, error: editAuth.error }, { status: editAuth.status || 403 });
      }
      const { applicant_id, payment_method = 'cash', notes = '' } = body;
      if (!applicant_id) {
        return NextResponse.json({ success: false, error: 'applicant_id is required.' }, { status: 400 });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const appRes = await client.query(
          `SELECT a.*, c.title AS circular_title,
                  COALESCE(af.amount, 500.00) AS fee_amount,
                  COALESCE(af.currency, 'BDT') AS fee_currency,
                  p.id AS payment_id, p.payment_status
           FROM website_admission_applicants a
           JOIN website_admissions c ON c.id = a.admission_id
           LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
           LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id AND p.website_id = a.website_id
           WHERE a.id = $1 AND a.website_id = $2
           FOR UPDATE OF a`,
          [Number(applicant_id), websiteId]
        );
        if (appRes.rows.length === 0) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Applicant record not found.' }, { status: 404 });
        }
        const app = appRes.rows[0];
        if (app.payment_status === 'paid') {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Admission fee is already marked paid.' }, { status: 400 });
        }
        const dueAmount = Number(app.fee_amount || 500);
        const currency = app.fee_currency || auth.website.currency || 'BDT';
        const invNo = `INV-ADM-${app.application_no}`;
        const txnId = `CTR-ADM-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const receiptNo = `RCPT-${Date.now().toString(36).toUpperCase()}`;
        const actor = editAuth.actor || { type: 'admin', id: null, name: 'Authorized Admin' };
        const channel =
          payment_method === 'bank_deposit'
            ? 'counter_bank'
            : payment_method === 'manual_mfs'
            ? 'counter_mfs'
            : 'counter_cash';

        if (app.payment_id) {
          await client.query(
            `UPDATE website_admission_fee_payments
             SET payment_status = 'paid', amount = $1, paid_amount = $1, currency = $2,
                 gateway_code = $3, transaction_id = $4, paid_date = NOW(),
                 collected_by_type = $5, collected_by_id = $6, collected_by_name = $7,
                 collection_channel = $8, counter_receipt_no = $9, notes = $10, updated_at = NOW()
             WHERE id = $11`,
            [
              dueAmount, currency, payment_method, txnId,
              actor.type, actor.id, actor.name, channel, receiptNo,
              notes || `Collected by ${actor.name}`, app.payment_id,
            ]
          );
        } else {
          await client.query(
            `INSERT INTO website_admission_fee_payments (
               website_id, applicant_id, admission_id, gateway_code, amount, paid_amount, currency,
               transaction_id, payment_status, paid_date, invoice_no,
               collected_by_type, collected_by_id, collected_by_name, collection_channel, counter_receipt_no, notes
             ) VALUES ($1,$2,$3,$4,$5,$5,$6,$7,'paid',NOW(),$8,$9,$10,$11,$12,$13,$14)`,
            [
              websiteId, app.id, app.admission_id, payment_method, dueAmount, currency,
              txnId, invNo, actor.type, actor.id, actor.name, channel, receiptNo,
              notes || `Collected by ${actor.name}`,
            ]
          );
        }

        await client.query(
          `UPDATE website_admission_applicants SET status = 'paid', updated_at = NOW() WHERE id = $1`,
          [app.id]
        );

        const txRow = await client.query(
          `INSERT INTO website_payment_transactions (
             website_id, gateway_code, purpose, invoice_ref, payer_name, payer_email, payer_phone,
             gross_amount, amount, merchant_net_amount, currency, environment, transaction_id,
             gateway_reference, status, validation_status,
             collected_by_type, collected_by_id, collected_by_name, collection_channel, counter_receipt_no,
             paid_at, verified_at, validated_at, notes
           ) VALUES ($1,$2,'admission_fees',$3,$4,$5,$6,$7,$7,$7,$8,'live',$9,'COUNTER-DESK','completed','valid',$10,$11,$12,$13,$14,NOW(),NOW(),NOW(),$15)
           RETURNING id`,
          [
            websiteId, payment_method, invNo, app.applicant_name, app.email, app.phone,
            dueAmount, currency, txnId, actor.type, actor.id, actor.name, channel, receiptNo,
            notes || `Manual admission fee collected by ${actor.name} (${actor.type})`,
          ]
        );
        const creditedFund = await creditWebsiteFundTx(client, {
          websiteId,
          fundId: body.fund_id ? Number(body.fund_id) : null,
          purpose: 'admission_fees',
          amount: dueAmount,
          currency,
          idempotencyKey: txRow.rows[0]?.id ? `pay_tx:${txRow.rows[0].id}` : `adm_fee:${app.id}:${receiptNo}`,
          paymentTransactionId: txRow.rows[0]?.id || null,
          title: `Admission Fee — ${app.applicant_name} (${app.application_no})`,
          vendorOrPayer: app.applicant_name,
          referenceNo: receiptNo,
          notes: notes || `Collected at counter by ${actor.name}`,
          createdByAdminId: actor.type === 'admin' ? actor.id : null,
          createdByName: actor.name,
        });
        if (creditedFund?.id && txRow.rows[0]?.id) {
          await client.query(`UPDATE website_payment_transactions SET fund_id = $1 WHERE id = $2`, [creditedFund.id, txRow.rows[0].id]);
        }
        await client.query('COMMIT');
        await invalidateAdmissionsCache(websiteId);
        return NextResponse.json({ success: true, message: 'Admission fee collected at counter.', receipt_no: receiptNo, transaction_id: txnId });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    const { admission_id, fee_title = 'Application Form Fee', amount, late_fee = 0, currency, status = 'active' } = body;
    if (!admission_id || amount === undefined || Number(amount) < 0) {
      return NextResponse.json({ success: false, error: 'Admission circular and non-negative amount are required.' }, { status: 400 });
    }

    const circCheck = await queryDb(
      `SELECT id FROM website_admissions WHERE id = $1 AND website_id = $2`,
      [Number(admission_id), websiteId]
    );
    if (circCheck.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
    }

    const ins = await queryDb(
      `INSERT INTO website_admission_fees (website_id, admission_id, fee_title, amount, late_fee, currency, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        websiteId,
        Number(admission_id),
        String(fee_title).trim(),
        Number(amount),
        Number(late_fee || 0),
        String(currency || auth.website.currency || 'BDT').toUpperCase(),
        status === 'inactive' ? 'inactive' : 'active',
      ]
    );
    await invalidateAdmissionsCache(websiteId);
    return NextResponse.json({ success: true, message: 'Admission fee rule saved.', fee: ins.rows[0] }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function PUT(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'fees', 'edit');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const { id, fee_title, amount, late_fee, currency, status } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Fee ID is required.' }, { status: 400 });
    }
    const res = await queryDb(
      `UPDATE website_admission_fees
       SET fee_title = COALESCE($1, fee_title),
           amount = COALESCE($2, amount),
           late_fee = COALESCE($3, late_fee),
           currency = COALESCE($4, currency),
           status = COALESCE($5, status),
           updated_at = NOW()
       WHERE id = $6 AND website_id = $7
       RETURNING *`,
      [
        fee_title ? String(fee_title).trim() : null,
        amount !== undefined ? Number(amount) : null,
        late_fee !== undefined ? Number(late_fee) : null,
        currency ? String(currency).toUpperCase() : null,
        status || null,
        Number(id),
        auth.website.id,
      ]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Admission fee record not found.' }, { status: 404 });
    }
    await invalidateAdmissionsCache(auth.website.id);
    return NextResponse.json({ success: true, message: 'Admission fee updated.', fee: res.rows[0] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'fees', 'delete');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'id is required.' }, { status: 400 });
    }
    const del = await queryDb(
      `DELETE FROM website_admission_fees WHERE id = $1 AND website_id = $2 RETURNING id`,
      [Number(id), auth.website.id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Admission fee rule not found.' }, { status: 404 });
    }
    await invalidateAdmissionsCache(auth.website.id);
    return NextResponse.json({ success: true, message: 'Admission fee rule removed.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
