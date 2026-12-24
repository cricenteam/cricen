import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess, getWebsiteFinanceBalances } from 'src/lib/database/paymentGateways';
import { debitWebsiteFundTx, resolveFundForSourceTx } from 'src/lib/database/funds';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set([
  'stationery',
  'electronics',
  'furniture',
  'sports',
  'laboratory',
  'uniform',
  'books',
  'other',
]);

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-list', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const category = (searchParams.get('category') || 'all').trim();
    const stockState = (searchParams.get('stock_state') || 'all').trim();

    const conds: string[] = ['i.website_id = $1'];
    const params: any[] = [websiteId];
    let idx = 2;

    if (category && category !== 'all') {
      conds.push(`i.category = $${idx++}`);
      params.push(category);
    }
    if (search) {
      conds.push(`(i.name ILIKE $${idx} OR COALESCE(i.item_code, '') ILIKE $${idx} OR COALESCE(i.description, '') ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    const [itemsRes, stocksRes, suppliersRes, balanceOverview] = await Promise.all([
      queryDb(
        `SELECT i.*,
                COALESCE(
                  (SELECT SUM(CASE WHEN s.transaction_type IN ('purchase_in', 'adjustment_return') THEN s.quantity ELSE -s.quantity END)
                   FROM website_inventory_stocks s
                   WHERE s.item_id = i.id AND s.website_id = i.website_id),
                  0
                )::int AS current_stock,
                (SELECT MAX(s.created_at) FROM website_inventory_stocks s WHERE s.item_id = i.id AND s.website_id = i.website_id) AS last_stock_at
         FROM website_inventory_items i
         WHERE ${conds.join(' AND ')}
         ORDER BY i.name ASC, i.id DESC`,
        params
      ),
      queryDb(
        `SELECT s.*, i.name AS item_name, i.item_code, i.unit, sup.name AS supplier_name
         FROM website_inventory_stocks s
         JOIN website_inventory_items i ON i.id = s.item_id
         LEFT JOIN website_inventory_suppliers sup ON sup.id = s.supplier_id
         WHERE s.website_id = $1
         ORDER BY s.created_at DESC
         LIMIT 60`,
        [websiteId]
      ),
      queryDb(
        `SELECT id, name, company_name, phone, category
         FROM website_inventory_suppliers
         WHERE website_id = $1 AND is_active = TRUE
         ORDER BY name ASC`,
        [websiteId]
      ).catch(() => ({ rows: [] })),
      getWebsiteFinanceBalances(websiteId, null, auth.website.currency || 'BDT'),
    ]);

    let items = itemsRes.rows.map((it: any) => {
      const currentStock = Number(it.current_stock || 0);
      const minAlert = Number(it.min_stock_alert || 5);
      const unitPrice = Number(it.unit_price || 0);
      return {
        ...it,
        current_stock: currentStock,
        stock_value: Number((Math.max(0, currentStock) * unitPrice).toFixed(2)),
        is_low_stock: currentStock <= minAlert,
      };
    });

    if (stockState === 'low') {
      items = items.filter((it: any) => it.is_low_stock);
    } else if (stockState === 'in_stock') {
      items = items.filter((it: any) => it.current_stock > 0);
    } else if (stockState === 'out_of_stock') {
      items = items.filter((it: any) => it.current_stock <= 0);
    }

    const totalItems = items.length;
    const totalUnits = items.reduce((s: number, it: any) => s + Math.max(0, Number(it.current_stock || 0)), 0);
    const lowStockCount = items.filter((it: any) => it.is_low_stock).length;
    const inventoryValue = Number(items.reduce((s: number, it: any) => s + Number(it.stock_value || 0), 0).toFixed(2));

    return NextResponse.json({
      success: true,
      items,
      recentStocks: stocksRes.rows,
      suppliers: suppliersRes.rows,
      funds: balanceOverview.accounts,
      accounts: balanceOverview.accounts,
      balancesByCurrency: balanceOverview.balancesByCurrency,
      websiteCurrency: balanceOverview.websiteCurrency,
      summary: {
        totalItems,
        totalUnits,
        lowStockCount,
        inventoryValue,
      },
    });
  } catch (error: any) {
    console.error('GET /api/admin-panel/inventory error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const auth = await verifyAdminPaymentAccess(request, context, 'inventory-new', 'create');
  if (!auth.allowed) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
  }
  const websiteId = auth.website.id;
  const actor = auth.actor || { type: 'admin', id: null, name: 'Authorized Admin' };
  const adminId = auth.adminSession?.admin_id || auth.adminSession?.id || actor.id || null;

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'create_item').toLowerCase();

    await client.query('BEGIN');

    if (action === 'stock_adjustment') {
      const itemId = Number(body.item_id || 0);
      const txType = String(body.transaction_type || 'purchase_in');
      const qty = Math.abs(parseInt(body.quantity || 0, 10));
      const unitCost = Math.max(0, Number(body.unit_cost || 0));
      const supplierId = body.supplier_id ? Number(body.supplier_id) : null;
      const gatewayAccountId = body.gateway_account_id ? Number(body.gateway_account_id) : null;
      const recordExpense = Boolean(body.record_expense);
      const paymentStatus = String(body.payment_status || 'paid').toLowerCase();

      if (!itemId || !qty || qty <= 0) {
        throw new Error('item_id and a positive quantity are required.');
      }
      if (!['purchase_in', 'issue_out', 'damage_loss', 'adjustment_return'].includes(txType)) {
        throw new Error('Invalid stock transaction_type.');
      }

      const itemRes = await client.query(
        `SELECT * FROM website_inventory_items WHERE id = $1 AND website_id = $2 FOR UPDATE`,
        [itemId, websiteId]
      );
      if (itemRes.rows.length === 0) throw new Error('Inventory item not found.');
      const item = itemRes.rows[0];

      const effectiveUnitCost = unitCost > 0 ? unitCost : Number(item.unit_price || 0);
      const totalCost = Number((qty * effectiveUnitCost).toFixed(2));
      let expenseId: number | null = null;

      if (txType === 'purchase_in' && recordExpense && totalCost > 0) {
        if (!gatewayAccountId) {
          throw new Error('You must select a Fund (Cash Counter or Payment Gateway) to record purchase expenses.');
        }
        const fundRes = await client.query(
          `SELECT * FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 FOR UPDATE`,
          [gatewayAccountId, websiteId]
        );
        if (fundRes.rows.length === 0) throw new Error('Selected fund account not found.');
        const fund = fundRes.rows[0];
        const currBal = Number(fund.available_balance || 0);
        const paidNow = paymentStatus === 'unpaid' ? 0 : paymentStatus === 'partially_paid' ? Math.min(totalCost, Math.max(0, Number(body.paid_amount || 0))) : totalCost;

        if (paidNow > currBal) {
          throw new Error(`Insufficient balance in ${fund.account_name} (${fund.currency} ${currBal.toFixed(2)} available, ${fund.currency} ${paidNow.toFixed(2)} required).`);
        }

        let nextBal = currBal;
        if (paidNow > 0) {
          nextBal = Number((currBal - paidNow).toFixed(2));
          await client.query(
            `UPDATE website_payment_gateway_accounts SET available_balance = $1, updated_at = NOW() WHERE id = $2`,
            [nextBal, fund.id]
          );
        }

        const expNo = `EXP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
        const finalStatus = paidNow >= totalCost ? 'paid' : paidNow > 0 ? 'partially_paid' : 'unpaid';
        const resolvedFund = await resolveFundForSourceTx(client, {
          websiteId,
          fundId: body.fund_id ? Number(body.fund_id) : null,
          gatewayAccountId: fund.id,
          currency: fund.currency || auth.website.currency || 'BDT',
        });
        const expIns = await client.query(
          `INSERT INTO website_purchase_expenses (
             website_id, expense_no, title, category, supplier_id, item_id,
             quantity, unit_cost, total_amount, paid_amount, currency, payment_status,
             gateway_account_id, fund_id, fund_name, reference_no, expense_date, paid_at,
             notes, created_by_admin_id, paid_by_admin_id
           ) VALUES (
             $1, $2, $3, 'inventory_purchase', $4, $5,
             $6, $7, $8, $9, $10, $11,
             $12, $13, $14, $15, CURRENT_DATE, $16,
             $17, $18, $19
           )
           RETURNING id`,
          [
            websiteId,
            expNo,
            body.expense_title || `Stock Purchase: ${item.name} (${qty} ${item.unit})`,
            supplierId,
            item.id,
            qty,
            effectiveUnitCost,
            totalCost,
            paidNow,
            fund.currency || auth.website.currency || 'BDT',
            finalStatus,
            fund.id,
            resolvedFund?.id || null,
            resolvedFund?.name || fund.account_name,
            body.reference_no || null,
            paidNow > 0 ? new Date() : null,
            body.notes || null,
            adminId,
            paidNow > 0 ? adminId : null,
          ]
        );
        expenseId = expIns.rows[0].id;

        if (paidNow > 0) {
          if (resolvedFund?.id) {
            await debitWebsiteFundTx(client, {
              websiteId,
              fundId: resolvedFund.id,
              amount: paidNow,
              category: 'purchase_expense',
              purchaseExpenseId: expenseId,
              gatewayAccountId: fund.id,
              idempotencyKey: `purchase_exp:${expenseId}:stock_adj`,
              title: `${expNo} — ${body.expense_title || `Stock Purchase: ${item.name}`}`,
              referenceNo: body.reference_no || expNo,
              notes: body.notes || null,
              createdByAdminId: adminId,
              createdByName: actor.name,
            });
          }
          await client.query(
            `INSERT INTO website_merchant_payout_ledger (
               website_id, gateway_account_id, fund_id, entry_type, category, amount, balance_after,
               currency, reference_type, reference_id, description, created_by_type, created_by_id
             ) VALUES ($1,$2,$3,'debit','purchase_expense',$4,$5,$6,'website_purchase_expense',$7,$8,$9,$10)`,
            [
              websiteId,
              fund.id,
              resolvedFund?.id || null,
              paidNow,
              nextBal,
              fund.currency || 'BDT',
              expenseId,
              `Purchase ${expNo} for ${item.name} paid from ${resolvedFund?.name || fund.account_name}`,
              actor.type,
              actor.id,
            ]
          );
        }
      }

      const stockIns = await client.query(
        `INSERT INTO website_inventory_stocks (
           website_id, item_id, supplier_id, expense_id, transaction_type,
           quantity, unit_cost, total_cost, issued_to_type, issued_to_id,
           recorded_by_admin_id, notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          websiteId,
          item.id,
          supplierId,
          expenseId,
          txType,
          qty,
          effectiveUnitCost,
          totalCost,
          body.issued_to_type || null,
          body.issued_to_id ? Number(body.issued_to_id) : null,
          adminId,
          body.notes || null,
        ]
      );

      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        message: 'Stock transaction recorded successfully.',
        stock: stockIns.rows[0],
        expense_id: expenseId,
      });
    }

    // Create new inventory item (with optional initial stock + mandatory fund when recording paid purchase)
    const name = String(body.name || '').trim();
    if (!name) throw new Error('Item name is required.');
    const rawCat = String(body.category || 'stationery').toLowerCase().trim();
    const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'other';
    const unit = String(body.unit || 'pcs').trim() || 'pcs';
    const unitPrice = Math.max(0, Number(body.unit_price || 0));
    const minAlert = Math.max(0, parseInt(body.min_stock_alert ?? 5, 10) || 0);
    const initialStock = Math.max(0, parseInt(body.initial_stock || 0, 10) || 0);
    const supplierId = body.supplier_id ? Number(body.supplier_id) : null;
    const gatewayAccountId = body.gateway_account_id ? Number(body.gateway_account_id) : null;
    const recordExpense = body.record_expense !== undefined ? Boolean(body.record_expense) : initialStock > 0 && unitPrice > 0;
    const paymentStatus = String(body.payment_status || 'paid').toLowerCase();

    const itemIns = await client.query(
      `INSERT INTO website_inventory_items (
         website_id, name, item_code, category, unit, unit_price, min_stock_alert, description
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        websiteId,
        name,
        body.item_code ? String(body.item_code).trim() : null,
        category,
        unit,
        unitPrice,
        minAlert,
        body.description ? String(body.description).trim() : null,
      ]
    );
    const createdItem = itemIns.rows[0];
    let expenseId: number | null = null;

    if (initialStock > 0) {
      const totalCost = Number((initialStock * unitPrice).toFixed(2));
      if (recordExpense && totalCost > 0) {
        if (!gatewayAccountId) {
          throw new Error('Must select a Fund (Cash Counter or Gateway) when recording an inventory purchase expense.');
        }
        const fundRes = await client.query(
          `SELECT * FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 FOR UPDATE`,
          [gatewayAccountId, websiteId]
        );
        if (fundRes.rows.length === 0) throw new Error('Selected fund account not found.');
        const fund = fundRes.rows[0];
        const currBal = Number(fund.available_balance || 0);
        const paidNow = paymentStatus === 'unpaid' ? 0 : paymentStatus === 'partially_paid' ? Math.min(totalCost, Math.max(0, Number(body.paid_amount || 0))) : totalCost;

        if (paidNow > currBal) {
          throw new Error(`Insufficient balance in ${fund.account_name} (${fund.currency} ${currBal.toFixed(2)} available, ${fund.currency} ${paidNow.toFixed(2)} required).`);
        }

        let nextBal = currBal;
        if (paidNow > 0) {
          nextBal = Number((currBal - paidNow).toFixed(2));
          await client.query(
            `UPDATE website_payment_gateway_accounts SET available_balance = $1, updated_at = NOW() WHERE id = $2`,
            [nextBal, fund.id]
          );
        }

        const expNo = `EXP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
        const finalStatus = paidNow >= totalCost ? 'paid' : paidNow > 0 ? 'partially_paid' : 'unpaid';
        const resolvedFund = await resolveFundForSourceTx(client, {
          websiteId,
          fundId: body.fund_id ? Number(body.fund_id) : null,
          gatewayAccountId: fund.id,
          currency: fund.currency || auth.website.currency || 'BDT',
        });
        const expIns = await client.query(
          `INSERT INTO website_purchase_expenses (
             website_id, expense_no, title, category, supplier_id, item_id,
             quantity, unit_cost, total_amount, paid_amount, currency, payment_status,
             gateway_account_id, fund_id, fund_name, reference_no, expense_date, paid_at,
             notes, created_by_admin_id, paid_by_admin_id
           ) VALUES (
             $1, $2, $3, 'inventory_purchase', $4, $5,
             $6, $7, $8, $9, $10, $11,
             $12, $13, $14, $15, CURRENT_DATE, $16,
             $17, $18, $19
           )
           RETURNING id`,
          [
            websiteId,
            expNo,
            `Initial Purchase: ${name} (${initialStock} ${unit})`,
            supplierId,
            createdItem.id,
            initialStock,
            unitPrice,
            totalCost,
            paidNow,
            fund.currency || auth.website.currency || 'BDT',
            finalStatus,
            fund.id,
            resolvedFund?.id || null,
            resolvedFund?.name || fund.account_name,
            body.reference_no || null,
            paidNow > 0 ? new Date() : null,
            body.notes || null,
            adminId,
            paidNow > 0 ? adminId : null,
          ]
        );
        expenseId = expIns.rows[0].id;

        if (paidNow > 0) {
          if (resolvedFund?.id) {
            await debitWebsiteFundTx(client, {
              websiteId,
              fundId: resolvedFund.id,
              amount: paidNow,
              category: 'purchase_expense',
              purchaseExpenseId: expenseId,
              gatewayAccountId: fund.id,
              idempotencyKey: `purchase_exp:${expenseId}:initial`,
              title: `${expNo} — Initial Purchase: ${name}`,
              referenceNo: body.reference_no || expNo,
              notes: body.notes || null,
              createdByAdminId: adminId,
              createdByName: actor.name,
            });
          }
          await client.query(
            `INSERT INTO website_merchant_payout_ledger (
               website_id, gateway_account_id, fund_id, entry_type, category, amount, balance_after,
               currency, reference_type, reference_id, description, created_by_type, created_by_id
             ) VALUES ($1,$2,$3,'debit','purchase_expense',$4,$5,$6,'website_purchase_expense',$7,$8,$9,$10)`,
            [
              websiteId,
              fund.id,
              resolvedFund?.id || null,
              paidNow,
              nextBal,
              fund.currency || 'BDT',
              expenseId,
              `Initial inventory purchase ${expNo} (${name}) from ${resolvedFund?.name || fund.account_name}`,
              actor.type,
              actor.id,
            ]
          );
        }
      }

      await client.query(
        `INSERT INTO website_inventory_stocks (
           website_id, item_id, supplier_id, expense_id, transaction_type,
           quantity, unit_cost, total_cost, recorded_by_admin_id, notes
         ) VALUES ($1,$2,$3,$4,'purchase_in',$5,$6,$7,$8,'Initial stock entry')`,
        [websiteId, createdItem.id, supplierId, expenseId, initialStock, unitPrice, totalCost, adminId]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      message: `Inventory item "${createdItem.name}" created.`,
      item: createdItem,
      expense_id: expenseId,
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('POST /api/admin-panel/inventory error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-list', 'edit');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const body = await request.json().catch(() => ({}));
    const id = Number(body.id || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Item ID is required.' }, { status: 400 });
    }

    const rawCat = String(body.category || 'stationery').toLowerCase().trim();
    const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'other';

    const upd = await queryDb(
      `UPDATE website_inventory_items
       SET name = COALESCE(NULLIF($1, ''), name),
           item_code = COALESCE($2, item_code),
           category = $3,
           unit = COALESCE(NULLIF($4, ''), unit),
           unit_price = COALESCE($5, unit_price),
           min_stock_alert = COALESCE($6, min_stock_alert),
           description = COALESCE($7, description),
           updated_at = NOW()
       WHERE id = $8 AND website_id = $9
       RETURNING *`,
      [
        body.name?.trim() || '',
        body.item_code !== undefined ? (body.item_code ? String(body.item_code).trim() : null) : null,
        category,
        body.unit?.trim() || '',
        body.unit_price !== undefined ? Math.max(0, Number(body.unit_price || 0)) : null,
        body.min_stock_alert !== undefined ? Math.max(0, parseInt(body.min_stock_alert, 10) || 0) : null,
        body.description !== undefined ? body.description : null,
        id,
        auth.website.id,
      ]
    );
    if (upd.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Inventory item not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Inventory item updated.', item: upd.rows[0] });
  } catch (error: any) {
    console.error('PUT /api/admin-panel/inventory error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-list', 'delete');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id') || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Item ID is required.' }, { status: 400 });
    }
    const del = await queryDb(
      `DELETE FROM website_inventory_items WHERE id = $1 AND website_id = $2 RETURNING id`,
      [id, auth.website.id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Inventory item not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Inventory item deleted.' });
  } catch (error: any) {
    console.error('DELETE /api/admin-panel/inventory error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
