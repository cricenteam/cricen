import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess } from 'src/lib/database/paymentGateways';
import { creditWebsiteFundTx } from 'src/lib/database/funds';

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
    const feeId = searchParams.get('fee_id') || '';
    const search = (searchParams.get('search') || '').trim();

    const [classesRes, sessionsRes, feesRes] = await Promise.all([
      queryDb(`SELECT id, name FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [websiteId]),
      queryDb(
        `SELECT f.*, c.name AS class_name, s.name AS session_name,
                COUNT(p.id)::int AS invoice_count,
                COALESCE(SUM(p.paid_amount) FILTER (WHERE p.payment_status = 'paid'), 0)::numeric(12,2) AS total_collected
         FROM website_other_fees f
         LEFT JOIN website_classes c ON c.id = f.class_id
         LEFT JOIN website_sessions s ON s.id = f.session_id
         LEFT JOIN website_other_fee_payments p ON p.other_fee_id = f.id AND p.website_id = f.website_id
         WHERE f.website_id = $1
         GROUP BY f.id, c.name, s.name
         ORDER BY f.created_at DESC`,
        [websiteId]
      ),
    ]);

    const conds: string[] = ['p.website_id = $1'];
    const params: any[] = [websiteId];
    let idx = 2;

    if (feeId && feeId !== 'all') {
      conds.push(`p.other_fee_id = $${idx++}`);
      params.push(Number(feeId));
    }
    if (status === 'paid') {
      conds.push(`p.payment_status = 'paid'`);
    } else if (status === 'unpaid') {
      conds.push(`p.payment_status IN ('unpaid', 'partially_paid', 'failed')`);
    } else if (status !== 'all') {
      conds.push(`p.payment_status = $${idx++}`);
      params.push(status);
    }
    if (search) {
      conds.push(`(
        p.invoice_no ILIKE $${idx} OR
        p.title ILIKE $${idx} OR
        COALESCE(p.payer_name, i.name, i.data->>'name', '') ILIKE $${idx} OR
        COALESCE(p.payer_phone, s.registration_no, s.roll_no, '') ILIKE $${idx}
      )`);
      params.push(`%${search}%`);
      idx++;
    }

    const payRes = await queryDb(
      `SELECT p.*,
              COALESCE(p.payer_name, i.name, i.data->>'name', 'Student / Payer') AS display_name,
              COALESCE(p.payer_email, i.email, i.data->>'email') AS display_email,
              COALESCE(p.payer_phone, i.phone, i.number, i.data->>'phone') AS display_phone,
              s.registration_no,
              s.roll_no
       FROM website_other_fee_payments p
       LEFT JOIN website_students s ON s.id = p.student_id AND s.website_id = p.website_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE ${conds.join(' AND ')}
       ORDER BY p.created_at DESC
       LIMIT 150`,
      params
    );

    const payments = payRes.rows || [];
    const stats = payments.reduce(
      (acc: any, r: any) => {
        const due = Number(r.amount || 0) + Number(r.fine_amount || 0) - Number(r.paid_amount || 0);
        if (r.payment_status === 'paid') {
          acc.paid_count += 1;
          acc.total_collected += Number(r.paid_amount || 0);
        } else if (r.payment_status !== 'waived') {
          acc.unpaid_count += 1;
          acc.total_pending += Math.max(0, due);
        }
        return acc;
      },
      { total_records: payments.length, paid_count: 0, unpaid_count: 0, total_collected: 0, total_pending: 0 }
    );

    return NextResponse.json({
      success: true,
      classes: classesRes.rows,
      sessions: sessionsRes.rows,
      fees: feesRes.rows,
      payments,
      stats,
      websiteCurrency: auth.website.currency || 'BDT',
    });
  } catch (error: any) {
    console.error('GET /api/fees/others error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'fees', 'create');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actor = auth.actor || { type: 'admin', id: null, name: 'Authorized Admin' };

  try {
    const body = await request.json().catch(() => ({}));
    const action = body.action || 'create_fee';

    if (action === 'create_fee') {
      const { title, fee_category = 'general', class_id = null, session_id = null, amount, late_fee = 0, currency, due_date = null, description = '' } = body;
      if (!title || amount === undefined || Number(amount) < 0) {
        return NextResponse.json({ success: false, error: 'Title and non-negative amount are required.' }, { status: 400 });
      }
      if (class_id) {
        const clsCheck = await queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(class_id), websiteId]);
        if (clsCheck.rows.length === 0) {
          return NextResponse.json({ success: false, error: 'Selected class not found for this institution.' }, { status: 404 });
        }
      }
      if (session_id) {
        const sesCheck = await queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(session_id), websiteId]);
        if (sesCheck.rows.length === 0) {
          return NextResponse.json({ success: false, error: 'Selected session not found for this institution.' }, { status: 404 });
        }
      }
      const res = await queryDb(
        `INSERT INTO website_other_fees (
           website_id, title, fee_category, class_id, session_id, amount, late_fee, currency, due_date, description,
           created_by_type, created_by_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          websiteId,
          String(title).trim(),
          fee_category,
          class_id ? Number(class_id) : null,
          session_id ? Number(session_id) : null,
          Number(amount),
          Number(late_fee || 0),
          String(currency || auth.website.currency || 'BDT').toUpperCase(),
          due_date || null,
          description || null,
          actor.type,
          actor.id,
        ]
      );
      return NextResponse.json({ success: true, message: 'Other fee configured.', fee: res.rows[0] }, { status: 201 });
    }

    if (action === 'generate_invoices') {
      const { other_fee_id, student_identifier = '', payer_name = '', payer_email = '', payer_phone = '', class_id = null } = body;
      if (!other_fee_id) {
        return NextResponse.json({ success: false, error: 'other_fee_id is required.' }, { status: 400 });
      }
      const feeRes = await queryDb(
        `SELECT * FROM website_other_fees WHERE id = $1 AND website_id = $2`,
        [Number(other_fee_id), websiteId]
      );
      if (feeRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Other fee structure not found.' }, { status: 404 });
      }
      const fee = feeRes.rows[0];
      let inserted = 0;

      if (student_identifier.trim()) {
        const stRes = await queryDb(
          `SELECT s.id, COALESCE(i.name, i.data->>'name', 'Student') AS name,
                  COALESCE(i.email, i.data->>'email') AS email,
                  COALESCE(i.phone, i.number, i.data->>'phone') AS phone
           FROM website_students s
           LEFT JOIN website_student_info i ON i.student_id = s.id
           WHERE s.website_id = $1 AND (
             s.registration_no = $2 OR s.roll_no = $2 OR i.student_unique_id = $2 OR CAST(s.id AS TEXT) = $2
           ) LIMIT 1`,
          [websiteId, student_identifier.trim()]
        );
        if (stRes.rows.length === 0) {
          return NextResponse.json({ success: false, error: `Student "${student_identifier}" not found.` }, { status: 404 });
        }
        const st = stRes.rows[0];
        const invNo = `INV-OTH-${Date.now().toString(36).toUpperCase()}-${st.id}`;
        await queryDb(
          `INSERT INTO website_other_fee_payments (
             website_id, other_fee_id, student_id, payer_name, payer_email, payer_phone,
             invoice_no, title, amount, fine_amount, currency, due_date
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [websiteId, fee.id, st.id, st.name, st.email, st.phone, invNo, fee.title, fee.amount, fee.late_fee || 0, fee.currency, fee.due_date || null]
        );
        inserted = 1;
      } else if (class_id || fee.class_id) {
        const targetClassId = Number(class_id || fee.class_id);
        const studentsRes = await queryDb(
          `SELECT s.id, COALESCE(i.name, i.data->>'name', 'Student') AS name,
                  COALESCE(i.email, i.data->>'email') AS email,
                  COALESCE(i.phone, i.number, i.data->>'phone') AS phone
           FROM website_students s
           LEFT JOIN website_student_info i ON i.student_id = s.id
           WHERE s.website_id = $1 AND s.class_id = $2`,
          [websiteId, targetClassId]
        );
        for (const st of studentsRes.rows) {
          const invNo = `INV-OTH-${fee.id}-${st.id}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
          await queryDb(
            `INSERT INTO website_other_fee_payments (
               website_id, other_fee_id, student_id, payer_name, payer_email, payer_phone,
               invoice_no, title, amount, fine_amount, currency, due_date
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
            [websiteId, fee.id, st.id, st.name, st.email, st.phone, invNo, fee.title, fee.amount, fee.late_fee || 0, fee.currency, fee.due_date || null]
          );
          inserted++;
        }
      } else {
        if (!payer_name.trim()) {
          return NextResponse.json({ success: false, error: 'Provide a student identifier, class_id, or payer_name.' }, { status: 400 });
        }
        const invNo = `INV-OTH-${Date.now().toString(36).toUpperCase()}`;
        await queryDb(
          `INSERT INTO website_other_fee_payments (
             website_id, other_fee_id, payer_name, payer_email, payer_phone,
             invoice_no, title, amount, fine_amount, currency, due_date
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [websiteId, fee.id, payer_name.trim(), payer_email || null, payer_phone || null, invNo, fee.title, fee.amount, fee.late_fee || 0, fee.currency, fee.due_date || null]
        );
        inserted = 1;
      }

      return NextResponse.json({ success: true, message: `Generated ${inserted} other-fee invoice(s).`, inserted });
    }

    if (action === 'collect_payment') {
      const editAuth = await verifyAdminPaymentAccess(request, context, 'fees', 'edit');
      if (!editAuth.allowed) {
        return NextResponse.json({ success: false, error: editAuth.error }, { status: editAuth.status || 403 });
      }
      const { payment_id, payment_method = 'cash', notes = '' } = body;
      if (!payment_id) {
        return NextResponse.json({ success: false, error: 'payment_id is required.' }, { status: 400 });
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const payRes = await client.query(
          `SELECT * FROM website_other_fee_payments WHERE id = $1 AND website_id = $2 FOR UPDATE`,
          [Number(payment_id), websiteId]
        );
        if (payRes.rows.length === 0) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Invoice not found.' }, { status: 404 });
        }
        const inv = payRes.rows[0];
        if (inv.payment_status === 'paid') {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Invoice already paid.' }, { status: 400 });
        }
        const total = Number(inv.amount || 0) + Number(inv.fine_amount || 0);
        const txnId = `CTR-OTH-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const receiptNo = `RCPT-${Date.now().toString(36).toUpperCase()}`;
        const collector = editAuth.actor || actor;
        const channel =
          payment_method === 'bank_deposit'
            ? 'counter_bank'
            : payment_method === 'manual_mfs'
            ? 'counter_mfs'
            : 'counter_cash';

        await client.query(
          `UPDATE website_other_fee_payments
           SET payment_status = 'paid', paid_amount = $1, payment_method = $2,
               collection_channel = $3, transaction_id = $4, paid_date = NOW(),
               collected_by_type = $5, collected_by_id = $6, collected_by_name = $7,
               counter_receipt_no = $8, notes = $9, updated_at = NOW()
           WHERE id = $10`,
          [total, payment_method, channel, txnId, collector.type, collector.id, collector.name, receiptNo, notes || `Collected by ${collector.name}`, inv.id]
        );

        const txRow = await client.query(
          `INSERT INTO website_payment_transactions (
             website_id, gateway_code, purpose, invoice_ref, student_id, payer_name, payer_email, payer_phone,
             gross_amount, amount, merchant_net_amount, currency, environment, transaction_id, gateway_reference,
             status, validation_status, collected_by_type, collected_by_id, collected_by_name,
             collection_channel, counter_receipt_no, paid_at, verified_at, validated_at, notes
           ) VALUES ($1,$2,'other_fees',$3,$4,$5,$6,$7,$8,$8,$8,$9,'live',$10,'COUNTER-DESK','completed','valid',$11,$12,$13,$14,$15,NOW(),NOW(),NOW(),$16)
           RETURNING id`,
          [
            websiteId, payment_method, inv.invoice_no, inv.student_id, inv.payer_name || 'Payer',
            inv.payer_email, inv.payer_phone, total, inv.currency || 'BDT', txnId,
            collector.type, collector.id, collector.name, channel, receiptNo,
            notes || `Manual ${inv.title} collected by ${collector.name} (${collector.type})`,
          ]
        );
        const creditedFund = await creditWebsiteFundTx(client, {
          websiteId,
          fundId: body.fund_id ? Number(body.fund_id) : null,
          purpose: 'other_fees',
          amount: total,
          currency: inv.currency || 'BDT',
          idempotencyKey: txRow.rows[0]?.id ? `pay_tx:${txRow.rows[0].id}` : `other_fee:${inv.id}:${receiptNo}`,
          paymentTransactionId: txRow.rows[0]?.id || null,
          title: `Other Fee — ${inv.title || inv.invoice_no}`,
          vendorOrPayer: inv.payer_name || 'Payer',
          referenceNo: receiptNo,
          notes: notes || `Collected by ${collector.name}`,
          createdByName: collector.name,
        });
        if (creditedFund?.id && txRow.rows[0]?.id) {
          await client.query(`UPDATE website_payment_transactions SET fund_id = $1 WHERE id = $2`, [creditedFund.id, txRow.rows[0].id]);
        }
        await client.query('COMMIT');
        return NextResponse.json({ success: true, message: 'Other fee collected at counter.', transaction_id: txnId, receipt_no: receiptNo });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    if (action === 'waive_payment') {
      const { payment_id, notes = 'Waived by finance desk' } = body;
      const upd = await queryDb(
        `UPDATE website_other_fee_payments
         SET payment_status = 'waived', notes = $1, updated_at = NOW()
         WHERE id = $2 AND website_id = $3
         RETURNING *`,
        [notes, Number(payment_id), websiteId]
      );
      if (upd.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Invoice not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true, message: 'Invoice waived.', payment: upd.rows[0] });
    }

    return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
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
    const { id, title, fee_category, amount, late_fee, currency, due_date, description, status } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'id is required.' }, { status: 400 });
    }
    const upd = await queryDb(
      `UPDATE website_other_fees
       SET title = COALESCE($1, title),
           fee_category = COALESCE($2, fee_category),
           amount = COALESCE($3, amount),
           late_fee = COALESCE($4, late_fee),
           currency = COALESCE($5, currency),
           due_date = COALESCE($6, due_date),
           description = COALESCE($7, description),
           status = COALESCE($8, status),
           updated_at = NOW()
       WHERE id = $9 AND website_id = $10
       RETURNING *`,
      [
        title ? String(title).trim() : null,
        fee_category || null,
        amount !== undefined ? Number(amount) : null,
        late_fee !== undefined ? Number(late_fee) : null,
        currency ? String(currency).toUpperCase() : null,
        due_date || null,
        description !== undefined ? description : null,
        status || null,
        Number(id),
        auth.website.id,
      ]
    );
    if (upd.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Other fee rule not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Other fee updated.', fee: upd.rows[0] });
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
    const type = searchParams.get('type') || 'fee';
    if (!id) {
      return NextResponse.json({ success: false, error: 'id is required.' }, { status: 400 });
    }
    const table = type === 'payment' ? 'website_other_fee_payments' : 'website_other_fees';
    const res = await queryDb(`DELETE FROM ${table} WHERE id = $1 AND website_id = $2 RETURNING id`, [Number(id), auth.website.id]);
    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Record not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Record deleted.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
