import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess, getWebsiteFinanceBalances } from 'src/lib/database/paymentGateways';
import {
  ensureDefaultWebsiteFund,
  listWebsiteFunds,
  VALID_FUND_TYPES,
} from 'src/lib/database/funds';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'finance-funds', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const [funds, balances] = await Promise.all([
      listWebsiteFunds(websiteId, false),
      getWebsiteFinanceBalances(websiteId, null, auth.website.currency || 'BDT'),
    ]);

    return NextResponse.json({
      success: true,
      websiteCurrency: auth.website.currency || 'BDT',
      funds,
      gateway_accounts: balances.accounts || [],
      balancesByCurrency: balances.balancesByCurrency || {},
      fund_types: VALID_FUND_TYPES,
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
  const adminId = auth.role === 'admin' ? auth.actor?.id || null : null;

  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    const rawCode = String(body.code || name.replace(/[^a-zA-Z0-9]+/g, '_')).toUpperCase().replace(/^_|_$/g, '').slice(0, 60);
    const fundType = VALID_FUND_TYPES.includes(body.fund_type) ? body.fund_type : 'general';
    const currency = String(body.currency || auth.website.currency || 'BDT').trim().toUpperCase();
    const gatewayAccountId = body.gateway_account_id ? Number(body.gateway_account_id) : null;
    const initialBalance = Math.max(0, Number(body.balance || 0));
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

    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      message: `Fund "${name}" created.`,
      fund: ins.rows[0],
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    const msg = error?.code === '23505' ? 'A fund with that code already exists.' : (error?.message || 'Failed to create fund.');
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
  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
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

    const isDefault = body.is_default !== undefined ? Boolean(body.is_default) : currRes.rows[0].is_default;
    if (isDefault) {
      await client.query(`UPDATE website_funds SET is_default = FALSE WHERE website_id = $1 AND id <> $2`, [websiteId, id]);
    }

    const gatewayAccountId =
      body.gateway_account_id === undefined
        ? currRes.rows[0].gateway_account_id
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

    const nextBalance =
      body.balance !== undefined && body.balance !== ''
        ? Math.max(0, Number(body.balance))
        : Number(currRes.rows[0].balance || 0);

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
        body.description !== undefined ? (body.description ? String(body.description).trim() : null) : currRes.rows[0].description,
        isDefault,
        body.is_active !== undefined ? Boolean(body.is_active) : null,
      ]
    );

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
  await queryDb(`DELETE FROM website_funds WHERE id = $1 AND website_id = $2`, [id, auth.website.id]);
  return NextResponse.json({ success: true, message: 'Fund deleted.' });
}
