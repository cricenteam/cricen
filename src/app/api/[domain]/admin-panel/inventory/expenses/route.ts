import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess, getWebsiteFinanceBalances } from 'src/lib/database/paymentGateways';
import { debitWebsiteFundTx, listWebsiteFunds, resolveFundForSourceTx } from 'src/lib/database/funds';
import { notifyAdminAllowed } from 'src/lib/notifications/service';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-expenses', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const status = (searchParams.get('status') || 'all').trim();
    const institutionalFundFilter = (searchParams.get('fund_id') || '').trim();
    const gatewayFundFilter = (searchParams.get('gateway_account_id') || '').trim();
    const supplierId = (searchParams.get('supplier_id') || '').trim();
    const category = (searchParams.get('category') || 'all').trim();
    const search = (searchParams.get('search') || '').trim();

    const conds: string[] = ['e.website_id = $1'];
    const params: any[] = [websiteId];
    let idx = 2;

    if (status === 'unpaid_only') {
      conds.push(`e.payment_status IN ('unpaid', 'partially_paid')`);
    } else if (status && status !== 'all') {
      conds.push(`e.payment_status = $${idx++}`);
      params.push(status);
    }
    if (institutionalFundFilter && institutionalFundFilter !== 'all') {
      conds.push(`(e.fund_id = $${idx} OR e.gateway_account_id = $${idx})`);
      params.push(Number(institutionalFundFilter));
      idx++;
    } else if (gatewayFundFilter && gatewayFundFilter !== 'all') {
      conds.push(`e.gateway_account_id = $${idx++}`);
      params.push(Number(gatewayFundFilter));
    }
    if (supplierId && supplierId !== 'all') {
      conds.push(`e.supplier_id = $${idx++}`);
      params.push(Number(supplierId));
    }
    if (category && category !== 'all') {
      conds.push(`e.category = $${idx++}`);
      params.push(category);
    }
    if (search) {
      conds.push(`(
        e.expense_no ILIKE $${idx} OR
        e.title ILIKE $${idx} OR
        COALESCE(e.reference_no, '') ILIKE $${idx} OR
        COALESCE(sup.name, '') ILIKE $${idx} OR
        COALESCE(ga.account_name, e.fund_name, '') ILIKE $${idx}
      )`);
      params.push(`%${search}%`);
      idx++;
    }

    const [expensesRes, ledgerRes, suppliersRes, itemsRes, balanceOverview, institutionalFunds] = await Promise.all([
      queryDb(
        `SELECT e.*,
                GREATEST(0, e.total_amount - e.paid_amount)::numeric(14,2) AS remaining_due,
                sup.name AS supplier_name, sup.company_name AS supplier_company,
                it.name AS item_name, it.unit AS item_unit,
                COALESCE(wf.name, ga.account_name, e.fund_name) AS resolved_fund_name,
                ga.gateway_code AS fund_gateway_code
         FROM website_purchase_expenses e
         LEFT JOIN website_inventory_suppliers sup ON sup.id = e.supplier_id
         LEFT JOIN website_inventory_items it ON it.id = e.item_id
         LEFT JOIN website_funds wf ON wf.id = e.fund_id
         LEFT JOIN website_payment_gateway_accounts ga ON ga.id = e.gateway_account_id
         WHERE ${conds.join(' AND ')}
         ORDER BY e.expense_date DESC, e.id DESC
         LIMIT 200`,
        params
      ),
      queryDb(
        `SELECT l.*,
                ga.account_name AS fund_name,
                ga.gateway_code AS fund_gateway_code,
                e.expense_no, e.title AS expense_title, e.category AS expense_category,
                sup.name AS supplier_name
         FROM website_merchant_payout_ledger l
         LEFT JOIN website_payment_gateway_accounts ga ON ga.id = l.gateway_account_id
         LEFT JOIN website_purchase_expenses e ON l.reference_type = 'website_purchase_expense' AND e.id = l.reference_id
         LEFT JOIN website_inventory_suppliers sup ON sup.id = e.supplier_id
         WHERE l.website_id = $1 AND l.category = 'purchase_expense'
         ORDER BY l.created_at DESC
         LIMIT 150`,
        [websiteId]
      ),
      queryDb(
        `SELECT id, name, company_name, phone FROM website_inventory_suppliers WHERE website_id = $1 AND is_active = TRUE ORDER BY name ASC`,
        [websiteId]
      ).catch(() => ({ rows: [] })),
      queryDb(
        `SELECT id, name, item_code, unit, unit_price FROM website_inventory_items WHERE website_id = $1 ORDER BY name ASC`,
        [websiteId]
      ).catch(() => ({ rows: [] })),
      getWebsiteFinanceBalances(websiteId, null, auth.website.currency || 'BDT'),
      listWebsiteFunds(websiteId, true).catch(() => []),
    ]);

    const expenses = expensesRes.rows;
    const totalBilled = expenses.reduce((s: number, e: any) => s + Number(e.total_amount || 0), 0);
    const totalPaid = expenses.reduce((s: number, e: any) => s + Number(e.paid_amount || 0), 0);
    const totalUnpaid = expenses.reduce((s: number, e: any) => s + Math.max(0, Number(e.total_amount || 0) - Number(e.paid_amount || 0)), 0);

    return NextResponse.json({
      success: true,
      expenses,
      transactions: ledgerRes.rows,
      suppliers: suppliersRes.rows,
      items: itemsRes.rows,
      funds: balanceOverview.accounts,
      institutional_funds: institutionalFunds,
      accounts: balanceOverview.accounts,
      balancesByCurrency: balanceOverview.balancesByCurrency,
      websiteCurrency: balanceOverview.websiteCurrency,
      summary: {
        expenseCount: expenses.length,
        unpaidCount: expenses.filter((e: any) => e.payment_status !== 'paid').length,
        totalBilled: Number(totalBilled.toFixed(2)),
        totalPaid: Number(totalPaid.toFixed(2)),
        totalUnpaid: Number(totalUnpaid.toFixed(2)),
      },
    });
  } catch (error: any) {
    console.error('GET /api/admin-panel/inventory/expenses error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'inventory-expenses', 'create');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actor = auth.actor || { type: 'admin', id: null, name: 'Authorized Admin' };
  const adminId = auth.adminSession?.admin_id || auth.adminSession?.id || actor.id || null;

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    const category = String(body.category || 'inventory_purchase').trim() || 'inventory_purchase';
    const supplierId = body.supplier_id ? Number(body.supplier_id) : null;
    const itemId = body.item_id ? Number(body.item_id) : null;
    const quantity = Math.max(0, parseInt(body.quantity || 0, 10) || 0);
    const unitCost = Math.max(0, Number(body.unit_cost || 0));
    const computedTotal = quantity > 0 && unitCost > 0 ? Number((quantity * unitCost).toFixed(2)) : 0;
    const totalAmount = Number(Number(body.total_amount ?? computedTotal).toFixed(2));
    let gatewayAccountId = Number(body.gateway_account_id || 0);
    const requestedFundId = body.fund_id ? Number(body.fund_id) : null;
    const vendorName = body.vendor_name ? String(body.vendor_name).trim() : (body.vendor_or_payee ? String(body.vendor_or_payee).trim() : null);
    const receiptUrl = body.receipt_url ? sanitizeSafeUrl(String(body.receipt_url), '') : null;
    const reqStatus = String(body.payment_status || 'paid').toLowerCase();

    if (!title) throw new Error('Expense title is required.');
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      throw new Error('Total purchase/expense amount must be greater than 0.');
    }
    if (!gatewayAccountId && requestedFundId) {
      const fLookup = await queryDb(`SELECT gateway_account_id FROM website_funds WHERE id = $1 AND website_id = $2 LIMIT 1`, [requestedFundId, websiteId]);
      gatewayAccountId = Number(fLookup.rows[0]?.gateway_account_id || 0);
      if (!gatewayAccountId) {
        const defGa = await queryDb(`SELECT id FROM website_payment_gateway_accounts WHERE website_id = $1 AND is_active = TRUE ORDER BY is_default DESC, id ASC LIMIT 1`, [websiteId]);
        gatewayAccountId = Number(defGa.rows[0]?.id || 0);
      }
    }
    if (!gatewayAccountId && !requestedFundId) {
      throw new Error('You must select an institutional Fund or Payment account for purchase expenses.');
    }

    await client.query('BEGIN');

    let fund: any = null;
    if (gatewayAccountId) {
      const fundRes = await client.query(
        `SELECT * FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 FOR UPDATE`,
        [gatewayAccountId, websiteId]
      );
      if (fundRes.rows.length === 0) {
        throw new Error('Selected payment fund account not found.');
      }
      fund = fundRes.rows[0];
      if (!fund.is_active) {
        throw new Error(`Selected fund "${fund.account_name}" is currently inactive.`);
      }
    }

    const resolvedLedgerFund = await resolveFundForSourceTx(client, {
      websiteId,
      fundId: requestedFundId,
      gatewayAccountId: fund?.id || null,
      currency: fund?.currency || auth.website.currency || 'BDT',
    });
    const effectiveLedgerFundId = resolvedLedgerFund ? Number(resolvedLedgerFund.id) : null;

    let paidNow = 0;
    if (reqStatus === 'paid') {
      paidNow = totalAmount;
    } else if (reqStatus === 'partially_paid') {
      paidNow = Number(Number(body.paid_amount || 0).toFixed(2));
      if (!Number.isFinite(paidNow) || paidNow <= 0 || paidNow >= totalAmount) {
        throw new Error('For partially paid expenses, enter a partial payment amount greater than 0 and less than total amount.');
      }
    }

    let balanceAfter = Number(fund?.available_balance || 0);
    if (paidNow > 0 && fund) {
      const currentBal = Number(fund.available_balance || 0);
      if (paidNow > currentBal) {
        throw new Error(
          `Insufficient balance in ${fund.account_name}: available ${fund.currency} ${currentBal.toFixed(2)}, required ${fund.currency} ${paidNow.toFixed(2)}.`
        );
      }
      balanceAfter = Number((currentBal - paidNow).toFixed(2));
      await client.query(
        `UPDATE website_payment_gateway_accounts
         SET available_balance = $1, updated_at = NOW()
         WHERE id = $2`,
        [balanceAfter, fund.id]
      );
    }

    const finalStatus = paidNow >= totalAmount ? 'paid' : paidNow > 0 ? 'partially_paid' : 'unpaid';
    const expNo = `EXP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    let resolvedVendor = vendorName;
    if (!resolvedVendor && supplierId) {
      const sRes = await client.query(`SELECT name FROM website_inventory_suppliers WHERE id = $1 AND website_id = $2 LIMIT 1`, [supplierId, websiteId]);
      resolvedVendor = sRes.rows[0]?.name || null;
    }

    const insRes = await client.query(
      `INSERT INTO website_purchase_expenses (
         website_id, expense_no, title, category, supplier_id, item_id,
         quantity, unit_cost, total_amount, paid_amount, currency, payment_status,
         gateway_account_id, fund_id, fund_name, vendor_name, reference_no, receipt_url,
         expense_date, due_date, paid_at,
         notes, created_by_admin_id, paid_by_admin_id
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10, $11, $12,
         $13, $14, $15, $16, $17, $18,
         COALESCE($19::date, CURRENT_DATE), $20::date, $21,
         $22, $23, $24
       )
       RETURNING *`,
      [
        websiteId,
        expNo,
        title,
        category,
        supplierId,
        itemId,
        quantity,
        unitCost,
        totalAmount,
        paidNow,
        resolvedLedgerFund?.currency || fund?.currency || auth.website.currency || 'BDT',
        finalStatus,
        fund?.id || null,
        effectiveLedgerFundId,
        resolvedLedgerFund?.name || fund?.account_name || null,
        resolvedVendor,
        body.reference_no ? String(body.reference_no).trim() : null,
        receiptUrl || null,
        body.expense_date || null,
        body.due_date || null,
        paidNow > 0 ? new Date() : null,
        body.notes ? String(body.notes).trim() : null,
        adminId,
        paidNow > 0 ? adminId : null,
      ]
    );
    const createdExpense = insRes.rows[0];

    if (itemId && quantity > 0) {
      await client.query(
        `INSERT INTO website_inventory_stocks (
           website_id, item_id, supplier_id, expense_id, transaction_type,
           quantity, unit_cost, total_cost, recorded_by_admin_id, notes
         ) VALUES ($1,$2,$3,$4,'purchase_in',$5,$6,$7,$8,$9)`,
        [
          websiteId,
          itemId,
          supplierId,
          createdExpense.id,
          quantity,
          unitCost > 0 ? unitCost : Number((totalAmount / quantity).toFixed(2)),
          totalAmount,
          adminId,
          `Purchase expense ${expNo}: ${title}`,
        ]
      );
    }

    if (paidNow > 0) {
      if (effectiveLedgerFundId) {
        await debitWebsiteFundTx(client, {
          websiteId,
          fundId: effectiveLedgerFundId,
          amount: paidNow,
          category: 'purchase_expense',
          purchaseExpenseId: createdExpense.id,
          gatewayAccountId: fund?.id || null,
          idempotencyKey: `purchase_exp:${createdExpense.id}:initial`,
          title: `${expNo} — ${title}`,
          vendorOrPayer: resolvedVendor,
          referenceNo: body.reference_no ? String(body.reference_no).trim() : expNo,
          receiptUrl: receiptUrl || null,
          notes: body.notes ? String(body.notes).trim() : null,
          transactionDate: body.expense_date || null,
          createdByAdminId: adminId,
          createdByName: actor.name,
        });
      }
      if (fund) {
        await client.query(
          `INSERT INTO website_merchant_payout_ledger (
             website_id, gateway_account_id, fund_id, entry_type, category, amount, balance_after,
             currency, reference_type, reference_id, description, created_by_type, created_by_id
           ) VALUES ($1,$2,$3,'debit','purchase_expense',$4,$5,$6,'website_purchase_expense',$7,$8,$9,$10)`,
          [
            websiteId,
            fund.id,
            effectiveLedgerFundId,
            paidNow,
            balanceAfter,
            fund.currency || 'BDT',
            createdExpense.id,
            `Purchase expense ${expNo} (${title}) paid from ${resolvedLedgerFund?.name || fund.account_name} by ${actor.name}`,
            actor.type,
            actor.id,
          ]
        );
      }
    }

    await client.query('COMMIT');

    await notifyAdminAllowed({
      websiteId,
      moduleSlugs: ['inventory-expenses', 'inventory-transactions', 'transactions', 'fees', 'finance-funds'],
      type: 'purchase_expense',
      title: `Purchase Expense Recorded (${expNo})`,
      message: `${title} — ${(resolvedLedgerFund?.currency || fund?.currency || 'BDT')} ${paidNow.toFixed(2)} paid out of ${totalAmount.toFixed(2)} from ${resolvedLedgerFund?.name || fund?.account_name || 'Fund'}.`,
      link: '/admin-panel/inventory-expenses',
      referenceType: 'website_purchase_expense',
      referenceId: createdExpense.id,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Expense ${expNo} saved${paidNow > 0 ? ` and ${paidNow.toFixed(2)} deducted from ${resolvedLedgerFund?.name || fund?.account_name || 'Fund'}` : ''}.`,
      expense: createdExpense,
      fund_balance_after: balanceAfter,
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('POST /api/admin-panel/inventory/expenses error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'inventory-expenses', 'edit');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actor = auth.actor || { type: 'admin', id: null, name: 'Authorized Admin' };
  const adminId = auth.adminSession?.admin_id || auth.adminSession?.id || actor.id || null;

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const id = Number(body.id || 0);
    const action = String(body.action || 'pay_due').toLowerCase();
    if (!id) throw new Error('Expense ID is required.');

    await client.query('BEGIN');

    const expRes = await client.query(
      `SELECT * FROM website_purchase_expenses WHERE id = $1 AND website_id = $2 FOR UPDATE`,
      [id, websiteId]
    );
    if (expRes.rows.length === 0) throw new Error('Purchase expense not found.');
    const exp = expRes.rows[0];

    if (action === 'pay_due') {
      const remaining = Number((Number(exp.total_amount || 0) - Number(exp.paid_amount || 0)).toFixed(2));
      if (remaining <= 0) throw new Error('This expense is already fully paid.');

      const gatewayAccountId = Number(body.gateway_account_id || exp.gateway_account_id || 0);
      if (!gatewayAccountId) {
        throw new Error('Must select a Fund (Cash Counter or Gateway account) to pay this bill.');
      }

      const payAmount = body.pay_amount !== undefined
        ? Number(Number(body.pay_amount).toFixed(2))
        : remaining;
      if (!Number.isFinite(payAmount) || payAmount <= 0 || payAmount > remaining) {
        throw new Error(`Payment amount must be between 0.01 and ${remaining.toFixed(2)}.`);
      }

      const fundRes = await client.query(
        `SELECT * FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 FOR UPDATE`,
        [gatewayAccountId, websiteId]
      );
      if (fundRes.rows.length === 0) throw new Error('Selected fund account not found.');
      const fund = fundRes.rows[0];
      if (!fund.is_active) throw new Error(`Selected fund "${fund.account_name}" is inactive.`);

      const currBal = Number(fund.available_balance || 0);
      if (payAmount > currBal) {
        throw new Error(`Insufficient balance in ${fund.account_name} (${fund.currency} ${currBal.toFixed(2)} available).`);
      }

      const resolvedLedgerFund = await resolveFundForSourceTx(client, {
        websiteId,
        fundId: body.fund_id ? Number(body.fund_id) : (exp.fund_id ? Number(exp.fund_id) : null),
        gatewayAccountId: fund.id,
        currency: fund.currency || 'BDT',
      });
      const effectiveFundId = resolvedLedgerFund ? Number(resolvedLedgerFund.id) : null;

      const balanceAfter = Number((currBal - payAmount).toFixed(2));
      await client.query(
        `UPDATE website_payment_gateway_accounts SET available_balance = $1, updated_at = NOW() WHERE id = $2`,
        [balanceAfter, fund.id]
      );
      if (effectiveFundId) {
        await debitWebsiteFundTx(client, {
          websiteId,
          fundId: effectiveFundId,
          amount: payAmount,
          category: 'purchase_expense',
          purchaseExpenseId: exp.id,
          gatewayAccountId: fund.id,
          idempotencyKey: `purchase_exp:${exp.id}:settle:${Date.now()}`,
          title: `Due Settlement — ${exp.expense_no} (${exp.title})`,
          vendorOrPayer: exp.vendor_name || null,
          referenceNo: body.reference_no ? String(body.reference_no).trim() : exp.reference_no || exp.expense_no,
          receiptUrl: body.receipt_url ? sanitizeSafeUrl(String(body.receipt_url), '') : exp.receipt_url || null,
          notes: body.notes ? String(body.notes).trim() : exp.notes || null,
          createdByAdminId: adminId,
          createdByName: actor.name,
        });
      }

      const newPaidTotal = Number((Number(exp.paid_amount || 0) + payAmount).toFixed(2));
      const newStatus = newPaidTotal >= Number(exp.total_amount || 0) ? 'paid' : 'partially_paid';

      const upd = await client.query(
        `UPDATE website_purchase_expenses
         SET paid_amount = $1,
             payment_status = $2,
             gateway_account_id = $3,
             fund_id = COALESCE($4, fund_id),
             fund_name = $5,
             reference_no = COALESCE(NULLIF($6, ''), reference_no),
             paid_at = NOW(),
             paid_by_admin_id = $7,
             notes = COALESCE(NULLIF($8, ''), notes),
             updated_at = NOW()
         WHERE id = $9
         RETURNING *`,
        [
          newPaidTotal,
          newStatus,
          fund.id,
          effectiveFundId,
          resolvedLedgerFund?.name || fund.account_name,
          body.reference_no ? String(body.reference_no).trim() : '',
          adminId,
          body.notes ? String(body.notes).trim() : '',
          exp.id,
        ]
      );

      await client.query(
        `INSERT INTO website_merchant_payout_ledger (
           website_id, gateway_account_id, fund_id, entry_type, category, amount, balance_after,
           currency, reference_type, reference_id, description, created_by_type, created_by_id
         ) VALUES ($1,$2,$3,'debit','purchase_expense',$4,$5,$6,'website_purchase_expense',$7,$8,$9,$10)`,
        [
          websiteId,
          fund.id,
          effectiveFundId,
          payAmount,
          balanceAfter,
          fund.currency || 'BDT',
          exp.id,
          `Settled bill ${exp.expense_no} (${exp.title}) from ${resolvedLedgerFund?.name || fund.account_name} by ${actor.name}`,
          actor.type,
          actor.id,
        ]
      );

      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        message: `Paid ${fund.currency} ${payAmount.toFixed(2)} for ${exp.expense_no} from ${fund.account_name}.`,
        expense: upd.rows[0],
        fund_balance_after: balanceAfter,
      });
    }

    throw new Error(`Unsupported action: ${action}`);
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('PUT /api/admin-panel/inventory/expenses error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-expenses', 'delete');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id') || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Expense ID is required.' }, { status: 400 });
    }

    const existing = await queryDb(
      `SELECT id, paid_amount FROM website_purchase_expenses WHERE id = $1 AND website_id = $2`,
      [id, auth.website.id]
    );
    if (existing.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Purchase expense not found.' }, { status: 404 });
    }
    if (Number(existing.rows[0].paid_amount || 0) > 0) {
      return NextResponse.json(
        { success: false, error: 'Paid or partially paid expenses cannot be deleted because funds were already debited from the ledger.' },
        { status: 400 }
      );
    }

    await queryDb(`DELETE FROM website_purchase_expenses WHERE id = $1 AND website_id = $2`, [id, auth.website.id]);
    return NextResponse.json({ success: true, message: 'Unpaid purchase expense deleted.' });
  } catch (error: any) {
    console.error('DELETE /api/admin-panel/inventory/expenses error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
