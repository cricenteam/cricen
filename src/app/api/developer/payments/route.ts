import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { assertAllowedPaystationCurrency, processSuccessfulPayment } from 'src/lib/paystation/gateway';

export async function GET(request: any) {
  try {
    const auth = await hasModulePermission(request, 'payments');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (id) {
      const singleRes = await queryDb(
        `SELECT pay.*,
                (pay.amount * 100)::bigint AS amount_in_cents,
                COALESCE(pay.package_id, pu.package_id) AS package_id,
                c.name AS creator_name,
                c.email AS creator_email,
                p.name AS package_name,
                COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_interval,
                pu.status AS subscription_status,
                pu.period_end AS current_period_end,
                pu.status AS purchase_status,
                pu.notes AS purchase_notes,
                d.name AS developer_name,
                d.email AS developer_email
         FROM payments pay
         LEFT JOIN creators c ON pay.creator_id = c.id
         LEFT JOIN purchases pu ON pay.purchase_id = pu.id
         LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
         LEFT JOIN developers d ON pay.processed_by_developer_id = d.id
         WHERE pay.id = $1
         LIMIT 1`,
        [Number(id)]
      );

      const txRes = await queryDb(
        `SELECT * FROM payment_transactions WHERE payment_id = $1 ORDER BY id DESC`,
        [Number(id)]
      ).catch(() => ({ rows: [] }));

      return NextResponse.json({
        success: true,
        record: singleRes.rows[0] || null,
        transactions: txRes.rows,
      });
    }

    const res = await queryDb(
      `SELECT pay.*,
              (pay.amount * 100)::bigint AS amount_in_cents,
              COALESCE(pay.package_id, pu.package_id) AS package_id,
              c.name AS creator_name,
              c.email AS creator_email,
              p.name AS package_name,
              COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_interval,
              pu.status AS subscription_status,
              pu.period_end AS current_period_end,
              pu.status AS purchase_status,
              d.name AS developer_name,
              d.email AS developer_email
       FROM payments pay
       LEFT JOIN creators c ON pay.creator_id = c.id
       LEFT JOIN purchases pu ON pay.purchase_id = pu.id
       LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
       LEFT JOIN developers d ON pay.processed_by_developer_id = d.id
       ORDER BY pay.id DESC`
    ).catch(() => ({ rows: [] }));

    return NextResponse.json({ success: true, table: 'payments', records: res.rows });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any) {
  try {
    const auth = await hasModulePermission(request, 'payments');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
    }
    const developerId = Number(auth.developer?.id || auth.user?.id || 0);
    if (!developerId) {
      return NextResponse.json({ success: false, error: 'Authenticated developer ID is required.' }, { status: 401 });
    }

    const body = await request.json();
    const action = body.action || '';
    const data = body.data || body;

    if (action === 'manual_payment' || data.is_manual) {
      const creatorId = Number(data.creator_id);
      const packageId = Number(data.package_id);
      const billingCycle: 'monthly' | 'yearly' = String(data.billing_cycle || 'monthly').toLowerCase() === 'yearly' ? 'yearly' : 'monthly';
      const amount = Number(data.amount || 0);
      const { currency } = await assertAllowedPaystationCurrency(data.currency || 'BDT');
      const paymentMethod = String(data.payment_method || 'manual_payment');
      const transactionId = data.transaction_id || `MANUAL-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const manualNotes = data.manual_payment_notes || data.notes || 'Manual payment taken by developer';
      const statusStr = String(data.status || 'successful').toLowerCase();
      const isPaid = statusStr === 'successful' || statusStr === 'completed' || statusStr === 'paid';

      if (!creatorId || !packageId) {
        return NextResponse.json({ success: false, error: 'creator_id and package_id are required' }, { status: 400 });
      }

      const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const purchaseCode = `MAN-PUR-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const created = await withTransaction(async (txQuery) => {
        const creatorRes = await txQuery(`SELECT id, email, phone FROM creators WHERE id = $1 LIMIT 1`, [creatorId]);
        if (creatorRes.rows.length === 0) {
          throw new Error(`Creator #${creatorId} not found.`);
        }
        const creatorRow = creatorRes.rows[0];

        const pkgRes = await txQuery(`SELECT * FROM packages WHERE id = $1 LIMIT 1`, [packageId]);
        if (pkgRes.rows.length === 0) {
          throw new Error(`Package #${packageId} not found.`);
        }
        const pkgRow = pkgRes.rows[0];

        let purchaseId = data.purchase_id ? Number(data.purchase_id) : null;
        if (!purchaseId) {
          const purInsert = await txQuery(
            `INSERT INTO purchases (
               creator_id, package_id, purchase_type, purchase_code, billing_cycle, currency,
               base_amount, discount_amount, tax_amount, total_amount, status, notes
             ) VALUES (
               $1, $2, 'package', $3, $4, $5,
               $6, 0.00, 0.00, $6, 'pending', $7
             ) RETURNING id`,
            [creatorId, packageId, purchaseCode, billingCycle, currency, amount, manualNotes]
          );
          purchaseId = Number(purInsert.rows[0].id);
          await txQuery(
            `INSERT INTO purchase_items (purchase_id, item_type, package_id, quantity, unit_price, subtotal)
             VALUES ($1, 'package', $2, 1, $3, $3)`,
            [purchaseId, packageId, amount]
          ).catch(() => {});
        }
        void pkgRow;

        const payInsert = await txQuery(
          `INSERT INTO payments (
             purchase_id, creator_id, package_id, billing_cycle, invoice_no,
             transaction_id, amount, base_amount, discount_amount, currency,
             payment_method, payment_gateway, status, processed_by_developer_id,
             manual_payment_notes, payer_email, payer_phone
           ) VALUES (
             $1, $2, $3, $4, $5,
             $6, $7, $7, 0.00, $8,
             $9, 'manual_payment', 'unpaid', $10,
             $11, $12, $13
           ) RETURNING *`,
          [
            purchaseId,
            creatorId,
            packageId,
            billingCycle,
            invoiceNo,
            transactionId,
            amount,
            currency,
            paymentMethod,
            developerId,
            manualNotes,
            creatorRow.email || null,
            creatorRow.phone || null,
          ]
        );

        return { payment: payInsert.rows[0], purchaseId };
      });

      if (isPaid && created.payment?.id) {
        await processSuccessfulPayment({
          paymentId: Number(created.payment.id),
          purchaseId: created.purchaseId || undefined,
          tranId: transactionId,
          valId: transactionId,
          gatewayResponse: {
            approval_type: 'manual_payment',
            payment_gateway: 'manual_payment',
            developer_id: developerId,
            approved_at: new Date().toISOString(),
            notes: manualNotes,
          },
          processedByDeveloperId: developerId,
          paymentMethod,
          manualNotes,
        });
      }

      const refreshed = await queryDb(`SELECT * FROM payments WHERE id = $1 LIMIT 1`, [created.payment.id]);
      return NextResponse.json({
        success: true,
        message: isPaid
          ? 'Manual payment recorded successfully and creator subscription activated.'
          : 'Unpaid manual invoice created.',
        record: refreshed.rows[0] || created.payment,
      });
    }

    const ALLOWED_PAYMENT_COLUMNS = new Set([
      'purchase_id',
      'creator_id',
      'package_id',
      'subscription_id',
      'amount',
      'currency',
      'payment_method',
      'payment_gateway',
      'transaction_id',
      'status',
      'billing_cycle',
      'manual_payment_notes',
      'processed_by_developer_id',
      'payment_date',
    ]);
    const keys = Object.keys(data).filter((k: string) => ALLOWED_PAYMENT_COLUMNS.has(k));
    if (!keys.includes('processed_by_developer_id') && developerId) {
      keys.push('processed_by_developer_id');
      data.processed_by_developer_id = developerId;
    }
    if (data.status !== undefined) {
      data.status = String(data.status).toLowerCase();
    }
    if (keys.length === 0) {
      return NextResponse.json({ success: false, error: 'No valid payment columns provided.' }, { status: 400 });
    }
    const values = keys.map((k: string) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
    const placeholders = keys.map((_: any, i: any) => '$' + (i + 1));
    const res = await queryDb(`INSERT INTO payments (${keys.map((k: string) => `"${k}"`).join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`, values);
    return NextResponse.json({ success: true, record: res.rows[0] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function PUT(request: any) {
  try {
    const auth = await hasModulePermission(request, 'payments', 'edit');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
    }
    const developerId = Number(auth.developer?.id || auth.user?.id || 0);
    if (!developerId) {
      return NextResponse.json({ success: false, error: 'Authenticated developer ID is required.' }, { status: 401 });
    }

    const body = await request.json();
    const id = Number(body.id || body.data?.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Payment ID is required' }, { status: 400 });
    }

    const data = body.data || body;
    const requestedStatus = String(data.status || '').toLowerCase();
    const existingRes = await queryDb('SELECT * FROM payments WHERE id = $1 LIMIT 1', [id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Payment record not found' }, { status: 404 });
    }

    const wasAlreadyPaid = ['successful', 'completed', 'paid'].includes(String(existing.status || '').toLowerCase());
    const isBecomingPaid = ['successful', 'completed', 'paid'].includes(requestedStatus) && !wasAlreadyPaid;

    if (isBecomingPaid) {
      const rawMethod = String(data.payment_method || existing.payment_method || 'manual_payment');
      const resolvedMethod = rawMethod === 'directpay' || rawMethod === 'sslcommerz' || rawMethod === 'paystation' ? 'manual_payment' : rawMethod;
      const notes = data.manual_payment_notes || body.manual_payment_notes || existing.manual_payment_notes || 'Manual payment received by developer';
      const manualTxn = existing.transaction_id || `MANUAL-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

      await processSuccessfulPayment({
        paymentId: id,
        purchaseId: existing.purchase_id || undefined,
        tranId: manualTxn,
        valId: manualTxn,
        gatewayResponse: {
          approval_type: 'manual_payment',
          payment_gateway: 'manual_payment',
          developer_id: developerId,
          approved_at: new Date().toISOString(),
          notes,
        },
        processedByDeveloperId: developerId,
        paymentMethod: resolvedMethod,
        manualNotes: notes,
      });

      const refreshedPay = await queryDb(`SELECT * FROM payments WHERE id = $1 LIMIT 1`, [id]);
      const refreshedPu = existing.purchase_id
        ? await queryDb(`SELECT * FROM purchases WHERE id = $1 LIMIT 1`, [existing.purchase_id])
        : { rows: [] };

      return NextResponse.json({
        success: true,
        message: 'Manual payment recorded as paid and creator subscription updated.',
        record: refreshedPay.rows[0] || existing,
        purchase: refreshedPu.rows[0] || null,
      });
    }

    const ALLOWED_PAYMENT_COLUMNS = new Set([
      'amount',
      'currency',
      'payment_method',
      'payment_gateway',
      'transaction_id',
      'status',
      'billing_cycle',
      'manual_payment_notes',
      'payment_date',
    ]);
    const updateData: Record<string, any> = {};
    for (const k of Object.keys(data)) {
      if (ALLOWED_PAYMENT_COLUMNS.has(k)) {
        updateData[k] = k === 'status' && data[k] !== undefined ? String(data[k]).toLowerCase() : data[k];
      }
    }
    if (body.manual_payment_notes !== undefined) {
      updateData.manual_payment_notes = body.manual_payment_notes;
    }

    const keys = Object.keys(updateData);
    if (keys.length === 0) {
      return NextResponse.json({ success: true, record: existing });
    }

    const values = keys.map((k: string) => (typeof updateData[k] === 'object' && updateData[k] !== null ? JSON.stringify(updateData[k]) : updateData[k]));
    const setClauses = keys.map((k: string, i: any) => `"${k}" = $${i + 1}`);
    values.push(id);
    const res = await queryDb(
      `UPDATE payments SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`,
      values
    );

    if (wasAlreadyPaid && ['refunded', 'failed', 'cancelled'].includes(requestedStatus)) {
      const revAmount = Number(existing.amount || 0);
      const revCur = String(existing.currency || 'BDT').toUpperCase();
      if (revAmount > 0) {
        await queryDb(
          `INSERT INTO cashflows (title, category, flow_type, amount, currency, balance_after, reference_type, reference_id, creator_id, developer_id, payment_method, metadata)
           SELECT $1, 'refund', 'outflow', $2, $3, GREATEST(0, COALESCE((SELECT available_balance FROM platform_balances WHERE currency = $3 LIMIT 1), 0) - $2),
                  'payment_reversal', $4, $5, $6, $7, $8
           WHERE NOT EXISTS (SELECT 1 FROM cashflows WHERE reference_type = 'payment_reversal' AND reference_id = $4)`,
          [
            `Payment #${id} ${requestedStatus}`,
            revAmount,
            revCur,
            id,
            existing.creator_id || null,
            developerId,
            existing.payment_method || 'manual',
            JSON.stringify({ status: requestedStatus }),
          ]
        ).catch(() => {});
        await queryDb(
          `UPDATE platform_balances SET available_balance = GREATEST(0, available_balance - $1), updated_at = CURRENT_TIMESTAMP WHERE currency = $2`,
          [revAmount, revCur]
        ).catch(() => {});
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Payment updated successfully.',
      record: res.rows[0],
    });
  } catch (error: any) {
    console.error('Developer payment update error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(request: any) {
  try {
    const auth = await hasModulePermission(request, 'payments', 'delete');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
    }
    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');
    if (!id) {
      const body = await request.json().catch(() => ({}));
      id = body.id;
    }
    if (!id) {
      return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
    }
    const checkRes = await queryDb(`SELECT status FROM payments WHERE id = $1 LIMIT 1`, [id]);
    const st = String(checkRes.rows[0]?.status || '').toLowerCase();
    if (['successful', 'completed', 'paid'].includes(st)) {
      return NextResponse.json(
        { success: false, error: 'Settled payments cannot be deleted. Mark as refunded instead.' },
        { status: 400 }
      );
    }
    await queryDb('DELETE FROM payments WHERE id = $1', [id]);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
