import { NextResponse } from 'next/server';
import pool from '@/lib/database/db';
import { resolveWebsiteFromRequest, getCreatorSession } from '@/lib/middleware/creator';
import { getAdminSession } from '@/lib/middleware/admin';
import { getOfficerSession } from '@/lib/middleware/officer';
import { decryptCredentials } from '@/lib/tenant-gateways/crypto';
import { verifyPaymentResponse, validateTransactionIntegrity } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }

    const rawBody = await request.text().catch(() => '');
    let body: Record<string, any> = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        const form = new URLSearchParams(rawBody);
        body = Object.fromEntries(form.entries());
      }
    }

    const { searchParams } = new URL(request.url);
    const queryObj = Object.fromEntries(searchParams.entries());
    const txId = body.txId ?? body.tx ?? queryObj.txId ?? queryObj.tx ?? null;
    const invoiceRef = body.invoiceRef ?? body.invoice_ref ?? queryObj.invoiceRef ?? queryObj.invoice_ref ?? null;

    if (!txId && !invoiceRef) {
      return NextResponse.json({ success: false, error: 'txId or invoiceRef is required.' }, { status: 400 });
    }

    const txRes = await pool.query(
      `SELECT t.*, ga.credentials AS account_credentials, ga.environment AS account_environment
       FROM website_payment_transactions t
       LEFT JOIN website_payment_gateway_accounts ga ON ga.id = t.gateway_account_id
       WHERE t.website_id = $1
         AND (($2::bigint IS NOT NULL AND t.id = $2) OR ($3::varchar IS NOT NULL AND t.invoice_ref = $3))
       ORDER BY t.id DESC LIMIT 1`,
      [website.id, txId ? Number(txId) : null, invoiceRef || null]
    );

    if (txRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Transaction not found.' }, { status: 404 });
    }

    const txRow = txRes.rows[0];
    const plainCredentials = txRow.account_credentials ? decryptCredentials(txRow.account_credentials) : {};
    const environment = txRow.account_environment || txRow.environment || 'sandbox';
    const gatewayQuery = body.gatewayQuery && typeof body.gatewayQuery === 'object' ? { ...body.gatewayQuery } : { ...queryObj };
    if (String(gatewayQuery.status || '').toLowerCase() === 'simulated') {
      delete gatewayQuery.status;
    }
    const bodyParams = body.bodyParams || body || {};

    const verification = await verifyPaymentResponse({
      gatewayCode: txRow.gateway_code,
      credentials: plainCredentials,
      environment,
      query: gatewayQuery,
      body: bodyParams,
      orderId: gatewayQuery.sp_order_id || gatewayQuery.order_id || gatewayQuery.token || txRow.gateway_reference || txRow.invoice_ref,
      tranId: gatewayQuery.tran_id || txRow.gateway_reference,
      paymentId: gatewayQuery.paymentID || gatewayQuery.paymentId || txRow.gateway_reference,
      sessionId: gatewayQuery.session_id || txRow.gateway_reference,
      valId: gatewayQuery.val_id,
      transactionId: gatewayQuery.txn_id || txRow.gateway_reference,
    });

    const validation = validateTransactionIntegrity({
      txRow,
      verification,
      rawBody: rawBody || null,
      headers: request.headers,
      credentials: plainCredentials,
    });

    await pool.query(
      `UPDATE website_payment_transactions
       SET validation_status = $1,
           validated_at = NOW(),
           updated_at = NOW()
       WHERE id = $2`,
      [validation.validationStatus, txRow.id]
    );

    const [admin, officer, creator] = await Promise.all([
      getAdminSession(request).catch(() => null),
      getOfficerSession(request).catch(() => null),
      getCreatorSession(request).catch(() => null),
    ]);
    const isPrivilegeActor = Boolean(admin || officer || creator);

    const { account_credentials: _ignored, raw_request: _req, raw_response: _res, payer_email: _pe, payer_phone: _pp, payer_name: _pn, gross_amount: _ga, gateway_processing_fee: _gf, platform_commission_amount: _pc, merchant_net_amount: _mn, ...redactedTx } = txRow;
    const { raw: _rawVer, ...safeVerification } = verification || {};
    return NextResponse.json({
      success: validation.valid,
      validation,
      verification: isPrivilegeActor ? verification : safeVerification,
      transaction: isPrivilegeActor
        ? { ...txRow, account_credentials: undefined, validation_status: validation.validationStatus }
        : { ...redactedTx, validation_status: validation.validationStatus },
    });
  } catch (err: any) {
    console.error('Payment validate error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Validation failed.' }, { status: 500 });
  }
}
