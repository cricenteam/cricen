import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess, getWebsiteFinanceBalances } from 'src/lib/database/paymentGateways';
import {
  creditWebsiteFundTx,
  debitWebsiteFundTx,
  ensureDefaultWebsiteFund,
  listFundSourceAssignments,
  listWebsiteFunds,
  listWebsiteFundTransactions,
  REVENUE_SOURCE_KEYS,
  REVENUE_SOURCE_LABELS,
  saveFundSourceAssignments,
  transferWebsiteFundsTx,
  VALID_FUND_TYPES,
} from 'src/lib/database/funds';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'finance-funds', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const txFundId = searchParams.get('fund_id') ? Number(searchParams.get('fund_id')) : null;
    const txType = searchParams.get('entry_type') || null;
    const txCategory = searchParams.get('category') || null;
    const txSearch = searchParams.get('search') || null;

    const [funds, sourceAssignments, transactions, balances] = await Promise.all([
      listWebsiteFunds(websiteId, false),
      listFundSourceAssignments(websiteId),
      listWebsiteFundTransactions(websiteId, {
        fundId: txFundId,
        entryType: txType,
        category: txCategory,
        search: txSearch,
        limit: 120,
      }),
      getWebsiteFinanceBalances(websiteId, null, auth.website.currency || 'BDT'),
    ]);

    return NextResponse.json({
      success: true,
      websiteCurrency: auth.website.currency || 'BDT',
      funds,
      source_assignments: sourceAssignments,
      transactions,
      gateway_accounts: balances.accounts || [],
      balancesByCurrency: balances.balancesByCurrency || {},
      fund_types: VALID_FUND_TYPES,
      revenue_sources: REVENUE_SOURCE_KEYS.map((key) => ({
        key,
        label: REVENUE_SOURCE_LABELS[key],
      })),
    });
  } catch (error: any) {
    console.error('GET /admin-panel/finance/funds error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to load funds.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'finance-funds', 'create');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actorName = auth.actor?.name || auth.adminSession?.name || 'Authorized Admin';
  const adminId = auth.role === 'admin' ? auth.actor?.id || auth.adminSession?.id || null : null;

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'create_fund').trim();

    if (action === 'record_income') {
      const amount = Number(Number(body.amount || 0).toFixed(2));
      const title = String(body.title || '').trim();
      if (!title) {
        return NextResponse.json({ success: false, error: 'Income title is required.' }, { status: 400 });
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ success: false, error: 'Income amount must be greater than 0.' }, { status: 400 });
      }
      const category = body.category === 'donation' ? 'donation' : 'manual_income';
      const fundId = body.fund_id ? Number(body.fund_id) : null;
      const gatewayAccountId = body.gateway_account_id ? Number(body.gateway_account_id) : null;
      const safeReceipt = body.receipt_url ? sanitizeSafeUrl(String(body.receipt_url), '') : null;

      await client.query('BEGIN');
      const credited = await creditWebsiteFundTx(client, {
        websiteId,
        fundId,
        gatewayAccountId,
        sourceKey: 'manual_income',
        category,
        amount,
        currency: body.currency || auth.website.currency || 'BDT',
        idempotencyKey: body.idempotency_key ? String(body.idempotency_key) : null,
        title,
        vendorOrPayer: body.vendor_or_payer || body.payer_name || null,
        referenceNo: body.reference_no || null,
        notes: body.notes || (safeReceipt ? `Receipt: ${safeReceipt}` : null),
        transactionDate: body.transaction_date || null,
        createdByAdminId: adminId,
        createdByName: actorName,
      });
      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        message: `Income "${title}" credited cleanly.`,
        fund: credited,
      }, { status: 201 });
    }

    if (action === 'record_expense') {
      const fundId = Number(body.fund_id || 0);
      const amount = Number(Number(body.amount || 0).toFixed(2));
      const title = String(body.title || '').trim();
      if (!fundId) {
        return NextResponse.json({ success: false, error: 'Select a source fund for this expense.' }, { status: 400 });
      }
      if (!title) {
        return NextResponse.json({ success: false, error: 'Expense title is required.' }, { status: 400 });
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json({ success: false, error: 'Expense amount must be greater than 0.' }, { status: 400 });
      }
      const allowedDebitCats = ['institutional_expense', 'purchase_expense', 'salary_disbursement'] as const;
      const category = allowedDebitCats.includes(body.category)
        ? body.category
        : 'institutional_expense';
      const safeReceipt = body.receipt_url ? sanitizeSafeUrl(String(body.receipt_url), '') : null;

      await client.query('BEGIN');
      const debited = await debitWebsiteFundTx(client, {
        websiteId,
        fundId,
        amount,
        category,
        idempotencyKey: body.idempotency_key ? String(body.idempotency_key) : null,
        title,
        vendorOrPayer: body.vendor_or_payer || body.vendor_name || null,
        referenceNo: body.reference_no || null,
        receiptUrl: safeReceipt || null,
        notes: body.notes || null,
        transactionDate: body.transaction_date || null,
        createdByAdminId: adminId,
        createdByName: actorName,
        metadata: body.expense_category ? { expense_category: String(body.expense_category) } : {},
      });
      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        message: `Expense "${title}" recorded and deducted from fund.`,
        fund: debited,
      }, { status: 201 });
    }

    if (action === 'transfer') {
      const fromFundId = Number(body.from_fund_id || 0);
      const toFundId = Number(body.to_fund_id || 0);
      const amount = Number(Number(body.amount || 0).toFixed(2));
      await client.query('BEGIN');
      const result = await transferWebsiteFundsTx(client, {
        websiteId,
        fromFundId,
        toFundId,
        amount,
        title: body.title ? String(body.title).trim() : null,
        referenceNo: body.reference_no ? String(body.reference_no).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        createdByAdminId: adminId,
        createdByName: actorName,
      });
      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        message: `Transferred ${amount.toFixed(2)} (${result.referenceNo}).`,
        ...result,
      }, { status: 201 });
    }

    // Default: Create institutional fund
    const name = String(body.name || '').trim();
    const rawCode = String(body.code || name.replace(/[^a-zA-Z0-9]+/g, '_'))
      .toUpperCase()
      .replace(/^_|_$/g, '')
      .slice(0, 60);
    const fundType = VALID_FUND_TYPES.includes(body.fund_type) ? body.fund_type : 'general';
    const currency = String(body.currency || auth.website.currency || 'BDT').trim().toUpperCase();
    const gatewayAccountId = body.gateway_account_id ? Number(body.gateway_account_id) : null;
    const initialBalance = Math.max(0, Number(Number(body.balance || 0).toFixed(2)));
    const isDefault = Boolean(body.is_default);
    const description = body.description ? String(body.description).trim() : null;

    if (!name || !rawCode) {
      return NextResponse.json({ success: false, error: 'Fund name and unique code are required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    await ensureDefaultWebsiteFund(websiteId, client, currency);

    if (gatewayAccountId) {
      const gaCheck = await client.query(
        `SELECT id FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2`,
        [gatewayAccountId, websiteId]
      );
      if (gaCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Linked gateway account not found.' }, { status: 404 });
      }
    }

    if (isDefault) {
      await client.query(`UPDATE website_funds SET is_default = FALSE WHERE website_id = $1`, [websiteId]);
    }

    const ins = await client.query(
      `INSERT INTO website_funds (
         website_id, name, code, fund_type, balance, currency,
         gateway_account_id, description, is_default, is_active, created_by_admin_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, $10)
       RETURNING *`,
      [
        websiteId,
        name,
        rawCode,
        fundType,
        initialBalance,
        currency,
        gatewayAccountId,
        description,
        isDefault,
        adminId,
      ]
    );

    const createdFund = ins.rows[0];
    if (initialBalance > 0) {
      await client.query(
        `INSERT INTO website_fund_transactions (
           website_id, fund_id, entry_type, category, amount, currency,
           balance_before, balance_after, title, created_by_admin_id, created_by_name, notes
         ) VALUES ($1, $2, 'credit', 'opening_balance', $3, $4, 0.00, $3, $5, $6, $7, 'Initial fund opening balance')`,
        [
          websiteId,
          createdFund.id,
          initialBalance,
          currency,
          `Opening Balance — ${name}`,
          adminId,
          actorName,
        ]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      message: `Fund "${name}" created.`,
      fund: createdFund,
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    const msg = error?.code === '23505'
      ? 'A fund with that code already exists.'
      : (error?.message || 'Failed to process fund request.');
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'finance-funds', 'edit');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actorName = auth.actor?.name || auth.adminSession?.name || 'Authorized Admin';
  const adminId = auth.role === 'admin' ? auth.actor?.id || auth.adminSession?.id || null : null;

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'update_fund').trim();

    if (action === 'save_source_assignments') {
      const mode = body.mode === 'unified' ? 'unified' : 'per_source';
      await client.query('BEGIN');
      await saveFundSourceAssignments(client, {
        websiteId,
        mode,
        unifiedFundId: body.unified_fund_id ? Number(body.unified_fund_id) : null,
        assignments: Array.isArray(body.assignments) ? body.assignments : [],
        adminId,
      });
      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        message: 'Revenue source fund routing updated.',
      });
    }

    const id = Number(body.id || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Fund ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    const currRes = await client.query(
      `SELECT * FROM website_funds WHERE id = $1 AND website_id = $2 FOR UPDATE`,
      [id, websiteId]
    );
    if (currRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Fund not found.' }, { status: 404 });
    }

    const currentFund = currRes.rows[0];
    const isDefault = body.is_default !== undefined ? Boolean(body.is_default) : currentFund.is_default;
    if (isDefault) {
      await client.query(`UPDATE website_funds SET is_default = FALSE WHERE website_id = $1 AND id <> $2`, [websiteId, id]);
    }

    const gatewayAccountId =
      body.gateway_account_id === undefined
        ? currentFund.gateway_account_id
        : (body.gateway_account_id ? Number(body.gateway_account_id) : null);

    if (gatewayAccountId) {
      const gaCheck = await client.query(
        `SELECT id FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2`,
        [gatewayAccountId, websiteId]
      );
      if (gaCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Linked gateway account not found.' }, { status: 404 });
      }
    }

    const prevBalance = Number(currentFund.balance || 0);
    const nextBalance =
      body.balance !== undefined && body.balance !== ''
        ? Math.max(0, Number(Number(body.balance).toFixed(2)))
        : prevBalance;

    const upd = await client.query(
      `UPDATE website_funds
       SET name = COALESCE($3, name),
           fund_type = COALESCE($4, fund_type),
           currency = COALESCE($5, currency),
           gateway_account_id = $6,
           balance = $7,
           description = $8,
           is_default = $9,
           is_active = COALESCE($10, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`,
      [
        id,
        websiteId,
        body.name ? String(body.name).trim() : null,
        body.fund_type && VALID_FUND_TYPES.includes(body.fund_type) ? body.fund_type : null,
        body.currency ? String(body.currency).trim().toUpperCase() : null,
        gatewayAccountId,
        nextBalance,
        body.description !== undefined ? (body.description ? String(body.description).trim() : null) : currentFund.description,
        isDefault,
        body.is_active !== undefined ? Boolean(body.is_active) : null,
      ]
    );

    const delta = Number((nextBalance - prevBalance).toFixed(2));
    if (Math.abs(delta) > 0) {
      await client.query(
        `INSERT INTO website_fund_transactions (
           website_id, fund_id, entry_type, category, amount, currency,
           balance_before, balance_after, title, created_by_admin_id, created_by_name, notes
         ) VALUES ($1, $2, $3, 'manual_adjustment', $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          websiteId,
          id,
          delta > 0 ? 'credit' : 'debit',
          Math.abs(delta),
          upd.rows[0].currency || 'BDT',
          prevBalance,
          nextBalance,
          `Manual Balance Adjustment (${upd.rows[0].name})`,
          adminId,
          actorName,
          body.adjustment_reason || 'Adjusted via Fund Management modal',
        ]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      message: 'Fund updated successfully.',
      fund: upd.rows[0],
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update fund.' }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'finance-funds', 'delete');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get('id') || 0);
  if (!id) {
    return NextResponse.json({ success: false, error: 'Fund ID is required.' }, { status: 400 });
  }
  const existing = await queryDb(`SELECT is_default, balance FROM website_funds WHERE id = $1 AND website_id = $2`, [id, auth.website.id]);
  if (existing.rows.length === 0) {
    return NextResponse.json({ success: false, error: 'Fund not found.' }, { status: 404 });
  }
  if (existing.rows[0].is_default) {
    return NextResponse.json({ success: false, error: 'Cannot delete the default institutional fund.' }, { status: 400 });
  }
  const txCount = await queryDb(`SELECT 1 FROM website_fund_transactions WHERE website_id = $1 AND fund_id = $2 LIMIT 1`, [auth.website.id, id]);
  if (txCount.rows.length > 0) {
    return NextResponse.json(
      { success: false, error: 'Cannot delete a fund that already has ledger history. Deactivate it instead.' },
      { status: 400 }
    );
  }
  await queryDb(`DELETE FROM website_funds WHERE id = $1 AND website_id = $2`, [id, auth.website.id]);
  return NextResponse.json({ success: true, message: 'Fund deleted.' });
}
