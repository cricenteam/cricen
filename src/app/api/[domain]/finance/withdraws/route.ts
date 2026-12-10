import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyStaffPaymentAccess } from 'src/lib/database/paymentGateways';
import { notifyStaffAllowed } from 'src/lib/notifications/service';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyStaffPaymentAccess(request, context, 'finance-withdraw', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const gatewayAccountId = searchParams.get('gateway_account_id') || '';
    const search = (searchParams.get('search') || '').trim();

    const accountsRes = await queryDb(
      `SELECT id, gateway_code, account_name, account_number, account_type,
              environment, currency, payout_details,
              available_balance, pending_escrow_balance, total_platform_fees_paid,
              is_active, is_default
       FROM website_payment_gateway_accounts
       WHERE website_id = $1
       ORDER BY is_default DESC, id ASC`,
      [websiteId]
    );

    const conds: string[] = ['w.website_id = $1'];
    const params: any[] = [websiteId];
    let idx = 2;

    if (status && status !== 'all') {
      conds.push(`w.status = $${idx++}`);
      params.push(status);
    }
    if (gatewayAccountId && gatewayAccountId !== 'all') {
      conds.push(`w.gateway_account_id = $${idx++}`);
      params.push(Number(gatewayAccountId));
    }
    if (search) {
      conds.push(`(
        w.withdraw_no ILIKE $${idx} OR
        COALESCE(w.transaction_reference, '') ILIKE $${idx} OR
        COALESCE(w.requested_by_name, '') ILIKE $${idx} OR
        COALESCE(ga.account_name, '') ILIKE $${idx}
      )`);
      params.push(`%${search}%`);
      idx++;
    }

    const [withdrawsRes, ledgerRes] = await Promise.all([
      queryDb(
        `SELECT w.*, ga.account_name, ga.gateway_code, ga.account_number
         FROM website_balance_withdraws w
         LEFT JOIN website_payment_gateway_accounts ga ON ga.id = w.gateway_account_id
         WHERE ${conds.join(' AND ')}
         ORDER BY w.created_at DESC
         LIMIT 150`,
        params
      ),
      queryDb(
        `SELECT l.*, ga.account_name, ga.gateway_code
         FROM website_merchant_payout_ledger l
         LEFT JOIN website_payment_gateway_accounts ga ON ga.id = l.gateway_account_id
         WHERE l.website_id = $1
         ORDER BY l.created_at DESC
         LIMIT 80`,
        [websiteId]
      ),
    ]);

    const balancesByCurrency: Record<string, { available: number; escrow: number; withdrawn: number; pending: number }> = {};
    for (const acc of accountsRes.rows) {
      const curr = String(acc.currency || 'BDT').toUpperCase();
      if (!balancesByCurrency[curr]) {
        balancesByCurrency[curr] = { available: 0, escrow: 0, withdrawn: 0, pending: 0 };
      }
      balancesByCurrency[curr].available += Number(acc.available_balance || 0);
      balancesByCurrency[curr].escrow += Number(acc.pending_escrow_balance || 0);
    }
    for (const w of withdrawsRes.rows) {
      const curr = String(w.currency || 'BDT').toUpperCase();
      if (!balancesByCurrency[curr]) {
        balancesByCurrency[curr] = { available: 0, escrow: 0, withdrawn: 0, pending: 0 };
      }
      if (w.status === 'processed') {
        balancesByCurrency[curr].withdrawn += Number(w.amount || 0);
      } else if (w.status === 'pending' || w.status === 'approved') {
        balancesByCurrency[curr].pending += Number(w.amount || 0);
      }
    }

    return NextResponse.json({
      success: true,
      actor: auth.actor,
      accounts: accountsRes.rows,
      withdraws: withdrawsRes.rows,
      ledger: ledgerRes.rows,
      balancesByCurrency,
      websiteCurrency: auth.website.currency || 'BDT',
    });
  } catch (error: any) {
    console.error('GET /api/finance/withdraws error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyStaffPaymentAccess(request, context, 'finance-withdraw', 'create');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actor = auth.actor || { type: 'staff', id: null, name: 'Authorized Staff' };

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const {
      gateway_account_id,
      amount,
      payout_method = 'bank_transfer',
      payout_details = {},
      receipt_notes = '',
    } = body;

    const reqAmount = Number(Number(amount || 0).toFixed(2));
    if (!gateway_account_id || !Number.isFinite(reqAmount) || reqAmount <= 0) {
      return NextResponse.json({ success: false, error: 'gateway_account_id and a positive withdrawal amount are required.' }, { status: 400 });
    }

    await client.query('BEGIN');

    const accRes = await client.query(
      `SELECT * FROM website_payment_gateway_accounts
       WHERE id = $1 AND website_id = $2
       FOR UPDATE`,
      [Number(gateway_account_id), websiteId]
    );
    if (accRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Gateway account not found.' }, { status: 404 });
    }
    const acc = accRes.rows[0];
    const currentAvail = Number(acc.available_balance || 0);
    if (reqAmount > currentAvail) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        {
          success: false,
          error: `Requested withdrawal (${acc.currency} ${reqAmount.toFixed(2)}) exceeds available balance (${acc.currency} ${currentAvail.toFixed(2)}).`,
        },
        { status: 400 }
      );
    }

    const newBalance = Number((currentAvail - reqAmount).toFixed(2));
    const mergedPayout = {
      ...(acc.payout_details && typeof acc.payout_details === 'object' ? acc.payout_details : {}),
      ...(payout_details && typeof payout_details === 'object' ? payout_details : {}),
    };

    await client.query(
      `UPDATE website_payment_gateway_accounts
       SET available_balance = $1,
           payout_details = $2::jsonb,
           updated_at = NOW()
       WHERE id = $3`,
      [newBalance, JSON.stringify(mergedPayout), acc.id]
    );

    const withdrawNo = `WDR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const insRes = await client.query(
      `INSERT INTO website_balance_withdraws (
         website_id, gateway_account_id, withdraw_no, amount, fee, net_amount, currency,
         payout_method, payout_details, status, receipt_notes,
         requested_by_type, requested_by_id, requested_by_name
       ) VALUES ($1,$2,$3,$4,0.00,$4,$5,$6,$7::jsonb,'pending',$8,$9,$10,$11)
       RETURNING *`,
      [
        websiteId,
        acc.id,
        withdrawNo,
        reqAmount,
        acc.currency || 'BDT',
        payout_method,
        JSON.stringify(mergedPayout),
        receipt_notes || null,
        actor.type,
        actor.id,
        actor.name,
      ]
    );

    await client.query(
      `INSERT INTO website_merchant_payout_ledger (
         website_id, gateway_account_id, entry_type, category, amount, balance_after,
         currency, reference_type, reference_id, description, created_by_type, created_by_id
       ) VALUES ($1,$2,'debit','balance_withdraw_hold',$3,$4,$5,'website_balance_withdraw',$6,$7,$8,$9)`,
      [
        websiteId,
        acc.id,
        reqAmount,
        newBalance,
        acc.currency || 'BDT',
        insRes.rows[0].id,
        `Withdrawal hold ${withdrawNo} via ${payout_method} by ${actor.name}`,
        actor.type,
        actor.id,
      ]
    );

    await client.query('COMMIT');

    await notifyStaffAllowed({
      websiteId,
      moduleSlugs: ['finance-withdraw-transactions', 'finance-withdraw', 'transactions', 'fees'],
      type: 'finance_withdraw',
      title: `Withdrawal Requested (${withdrawNo})`,
      message: `${actor.name} requested ${acc.currency} ${reqAmount.toFixed(2)} withdrawal from ${acc.account_name}.`,
      link: '/staff-panel/finance-withdraw-transactions',
      referenceType: 'website_balance_withdraw',
      referenceId: insRes.rows[0].id,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Withdrawal request ${withdrawNo} submitted.`,
      withdraw: insRes.rows[0],
      available_balance: newBalance,
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('POST /api/finance/withdraws error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const auth = await verifyStaffPaymentAccess(request, context, 'finance-withdraw-transactions', 'edit');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actor = auth.actor || { type: 'staff', id: null, name: 'Authorized Admin' };

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const { id, action, transaction_reference = '', receipt_notes = '' } = body;
    if (!id || !action) {
      return NextResponse.json({ success: false, error: 'id and action are required.' }, { status: 400 });
    }

    await client.query('BEGIN');

    const wRes = await client.query(
      `SELECT * FROM website_balance_withdraws WHERE id = $1 AND website_id = $2 FOR UPDATE`,
      [Number(id), websiteId]
    );
    if (wRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Withdrawal record not found.' }, { status: 404 });
    }
    const w = wRes.rows[0];

    if (w.status === 'processed' || w.status === 'rejected' || w.status === 'cancelled') {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Withdrawal is already ${w.status} and cannot be modified.` }, { status: 400 });
    }

    if (action === 'approve') {
      const upd = await client.query(
        `UPDATE website_balance_withdraws
         SET status = 'approved',
             receipt_notes = COALESCE(NULLIF($1, ''), receipt_notes),
             processed_by_type = $2, processed_by_id = $3, processed_by_name = $4,
             updated_at = NOW()
         WHERE id = $5
         RETURNING *`,
        [receipt_notes, actor.type, actor.id, actor.name, w.id]
      );
      await client.query('COMMIT');
      return NextResponse.json({ success: true, message: `Withdrawal ${w.withdraw_no} approved.`, withdraw: upd.rows[0] });
    }

    if (action === 'mark_processed') {
      const ref = String(transaction_reference || '').trim() || `STL-${Date.now().toString(36).toUpperCase()}`;
      const upd = await client.query(
        `UPDATE website_balance_withdraws
         SET status = 'processed',
             transaction_reference = $1,
             receipt_notes = COALESCE(NULLIF($2, ''), receipt_notes),
             processed_by_type = $3, processed_by_id = $4, processed_by_name = $5,
             processed_at = NOW(),
             updated_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [ref, receipt_notes, actor.type, actor.id, actor.name, w.id]
      );
      await client.query('COMMIT');
      return NextResponse.json({ success: true, message: `Withdrawal ${w.withdraw_no} marked processed.`, withdraw: upd.rows[0] });
    }

    if (action === 'reject' || action === 'cancel') {
      const nextStatus = action === 'reject' ? 'rejected' : 'cancelled';
      const accRes = await client.query(
        `UPDATE website_payment_gateway_accounts
         SET available_balance = COALESCE(available_balance, 0) + $1,
             updated_at = NOW()
         WHERE id = $2 AND website_id = $3
         RETURNING available_balance`,
        [Number(w.amount), w.gateway_account_id, websiteId]
      );
      const restoredBalance = Number(accRes.rows[0]?.available_balance || 0);

      const upd = await client.query(
        `UPDATE website_balance_withdraws
         SET status = $1,
             receipt_notes = COALESCE(NULLIF($2, ''), receipt_notes),
             processed_by_type = $3, processed_by_id = $4, processed_by_name = $5,
             processed_at = NOW(),
             updated_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [nextStatus, receipt_notes, actor.type, actor.id, actor.name, w.id]
      );

      await client.query(
        `INSERT INTO website_merchant_payout_ledger (
           website_id, gateway_account_id, entry_type, category, amount, balance_after,
           currency, reference_type, reference_id, description, created_by_type, created_by_id
         ) VALUES ($1,$2,'credit','balance_withdraw_reversal',$3,$4,$5,'website_balance_withdraw',$6,$7,$8,$9)`,
        [
          websiteId,
          w.gateway_account_id,
          Number(w.amount),
          restoredBalance,
          w.currency || 'BDT',
          w.id,
          `Reversed ${nextStatus} withdrawal ${w.withdraw_no} by ${actor.name}`,
          actor.type,
          actor.id,
        ]
      );

      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        message: `Withdrawal ${w.withdraw_no} ${nextStatus}; funds returned to gateway balance.`,
        withdraw: upd.rows[0],
        available_balance: restoredBalance,
      });
    }

    await client.query('ROLLBACK');
    return NextResponse.json({ success: false, error: `Invalid action: ${action}` }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('PUT /api/finance/withdraws error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}
