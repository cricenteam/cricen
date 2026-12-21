import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getAdminSession, hasAdminModulePermission } from 'src/lib/middleware/admin';
import { getCreatorSession } from 'src/lib/middleware/creator';

async function authorizeTransactionFeeAdmin(request: any, context: any, action: 'view' | 'edit' | 'delete' = 'view') {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const creatorSession = await getCreatorSession(request).catch(() => null);
  if (creatorSession) {
    const creatorId = creatorSession.creator?.id || creatorSession.id || creatorSession.creatorId;
    if ((creatorId && String(creatorId) === String(website.creator_id)) || creatorSession.isDeveloper) {
      return { website, adminId: null, isCreator: true };
    }
  }

  const adminSession = await getAdminSession(request).catch(() => null);
  if (!adminSession) {
    return { error: 'Unauthorized: Admin authentication required.', status: 401 };
  }

  const adminWebsiteId =
    adminSession?.website_id ||
    adminSession?.websiteId ||
    adminSession?.admin?.websiteId ||
    adminSession?.admin?.website_id;
  if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
  }

  const isSuper = Boolean(
    adminSession.is_superadmin ||
      adminSession.is_admin ||
      adminSession.admin?.is_superadmin ||
      adminSession.admin?.is_admin
  );
  const permAction = action === 'view' ? 'view' : 'edit';
  const hasPerm =
    isSuper ||
    hasAdminModulePermission(adminSession, 'transaction-fee', permAction) ||
    hasAdminModulePermission(adminSession, 'fees', permAction) ||
    hasAdminModulePermission(adminSession, 'settings', permAction);
  if (!hasPerm) {
    return { error: 'Forbidden: Insufficient privileges to manage transaction fees.', status: 403 };
  }

  return {
    website,
    adminId: adminSession.admin_id || adminSession.adminId || adminSession.admin?.id || null,
    isCreator: false,
  };
}

export async function GET(request: any, context: any) {
  try {
    const auth = await authorizeTransactionFeeAdmin(request, context, 'view');
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const res = await queryDb(
      `SELECT f.id, f.website_id, f.fee_type, f.amount, f.is_active, f.updated_by_admin_id,
              f.created_at, f.updated_at, a.name AS updated_by_name
       FROM website_transaction_fee f
       LEFT JOIN website_admins a ON a.id = f.updated_by_admin_id
       WHERE f.website_id = $1
       LIMIT 1`,
      [auth.website.id]
    );

    return NextResponse.json({
      success: true,
      currency: auth.website.currency || 'BDT',
      transaction_fee: res.rows[0] || {
        website_id: auth.website.id,
        fee_type: 'fixed',
        amount: 0,
        is_active: false,
      },
    });
  } catch (error: any) {
    console.error('Admin transaction-fee GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load transaction fee configuration.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await authorizeTransactionFeeAdmin(request, context, 'edit');
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const feeType = String(body.fee_type || 'fixed').trim().toLowerCase();
    if (!['fixed', 'percentage'].includes(feeType)) {
      return NextResponse.json({ success: false, error: "fee_type must be 'fixed' or 'percentage'." }, { status: 400 });
    }

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ success: false, error: 'amount must be a valid non-negative number.' }, { status: 400 });
    }
    if (feeType === 'percentage' && amount > 100) {
      return NextResponse.json({ success: false, error: 'Percentage fee cannot exceed 100%.' }, { status: 400 });
    }

    const isActive = body.is_active !== undefined ? Boolean(body.is_active) : true;
    const upsertRes = await queryDb(
      `INSERT INTO website_transaction_fee (website_id, fee_type, amount, is_active, updated_by_admin_id)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (website_id) DO UPDATE SET
         fee_type = EXCLUDED.fee_type,
         amount = EXCLUDED.amount,
         is_active = EXCLUDED.is_active,
         updated_by_admin_id = EXCLUDED.updated_by_admin_id,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [auth.website.id, feeType, amount.toFixed(2), isActive, auth.adminId ? Number(auth.adminId) : null]
    );

    return NextResponse.json({
      success: true,
      message: 'Transaction fee configuration saved.',
      transaction_fee: upsertRes.rows[0],
    });
  } catch (error: any) {
    console.error('Admin transaction-fee PUT error:', error);
    return NextResponse.json({ success: false, error: 'Failed to save transaction fee configuration.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  return PUT(request, context);
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await authorizeTransactionFeeAdmin(request, context, 'delete');
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    await queryDb(`DELETE FROM website_transaction_fee WHERE website_id = $1`, [auth.website.id]);
    return NextResponse.json({ success: true, message: 'Transaction fee rule removed.' });
  } catch (error: any) {
    console.error('Admin transaction-fee DELETE error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete transaction fee rule.' }, { status: 500 });
  }
}
