import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { checkRateLimit, getClientIp } from 'src/lib/security/shield';
import {
  getAllowedPaystationCurrencies,
  getPublicMerchantGatewayStatus,
  processSuccessfulPayment,
  verifyAndResolvePaystationPayment,
  verifyPaystationTransactionStatus,
} from 'src/lib/paystation/gateway';

async function checkAndSyncStatus(request: any, invoiceInput?: string | null, paymentIdInput?: number | null) {
  const sessionCreator = await getCreatorSession(request);
  if (!sessionCreator?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
  }

  const creatorId = Number(sessionCreator.id);
  const rate = await checkRateLimit({
    ip: getClientIp(request),
    identifier: String(creatorId),
    action: 'paystation_status',
    maxAttempts: 40,
    windowSeconds: 180,
    blockDurationSeconds: 180,
  });
  if (!rate.isAllowed) {
    return NextResponse.json({ success: false, error: rate.error || 'Too many status requests.' }, { status: 429 });
  }
  let paymentRow: any = null;

  if (paymentIdInput) {
    const res = await queryDb(
      `SELECT * FROM payments WHERE id = $1 AND creator_id = $2 LIMIT 1`,
      [Number(paymentIdInput), creatorId]
    );
    paymentRow = res.rows[0] || null;
  } else if (invoiceInput) {
    const res = await queryDb(
      `SELECT * FROM payments WHERE (transaction_id = $1 OR gateway_order_id = $1) AND creator_id = $2 ORDER BY id DESC LIMIT 1`,
      [String(invoiceInput).trim(), creatorId]
    );
    paymentRow = res.rows[0] || null;
  }

  if (!paymentRow) {
    return NextResponse.json({ success: false, error: 'Payment invoice not found' }, { status: 404 });
  }

  if (['successful', 'completed', 'paid'].includes(String(paymentRow.status || '').toLowerCase())) {
    return NextResponse.json({
      success: true,
      settled: true,
      status: paymentRow.status,
      paymentId: paymentRow.id,
      transactionId: paymentRow.transaction_id,
    });
  }

  const allowedCurrencies = await getAllowedPaystationCurrencies();
  const gatewayStatus = getPublicMerchantGatewayStatus(allowedCurrencies);
  if (!gatewayStatus.merchantConfigured) {
    return NextResponse.json(
      {
        success: false,
        code: 'MERCHANT_NOT_CONFIGURED',
        merchantConfigured: false,
        supportPath: `/creator/${creatorId}/tickets`,
        error: 'PayStation payment gateway is not configured yet.',
      },
      { status: 503 }
    );
  }

  const invoiceNumber = String(invoiceInput || paymentRow.transaction_id || '').trim();
  const verification = await verifyPaystationTransactionStatus(invoiceNumber);

  if (verification.isSuccess) {
    const resolution = await verifyAndResolvePaystationPayment(
      verification,
      Number(paymentRow.id),
      invoiceNumber
    );
    const settled = await processSuccessfulPayment({
      paymentId: resolution.paymentId,
      purchaseId: resolution.purchaseId || undefined,
      tranId: resolution.tranId,
      valId: resolution.trxId || resolution.tranId,
      bankTranId: verification.trxId || undefined,
      cardType: verification.paymentMethod || undefined,
      gatewayResponse: {
        verification_response: verification.raw,
        payer_mobile_no: verification.payerMobileNo,
        verified_at: new Date().toISOString(),
      },
      paymentMethod: verification.paymentMethod || 'paystation',
    });

    return NextResponse.json({
      success: true,
      settled: true,
      trxStatus: verification.trxStatus,
      payment: settled.payment,
      subscription: settled.subscription,
    });
  }

  return NextResponse.json({
    success: true,
    settled: false,
    trxStatus: verification.trxStatus,
    isPending: verification.isPending,
    invoiceNumber: verification.invoiceNumber,
  });
}

export async function GET(request: any) {
  try {
    const { searchParams } = new URL(request.url);
    const invoiceNumber = searchParams.get('invoice_number') || searchParams.get('tranId');
    const paymentId = searchParams.get('paymentId') ? Number(searchParams.get('paymentId')) : null;
    return await checkAndSyncStatus(request, invoiceNumber, paymentId);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Status verification failed' }, { status: err?.status || 500 });
  }
}

export async function POST(request: any) {
  try {
    const body = await request.json().catch(() => ({}));
    const invoiceNumber = body.invoice_number || body.tranId || null;
    const paymentId = body.paymentId ? Number(body.paymentId) : null;
    return await checkAndSyncStatus(request, invoiceNumber, paymentId);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Status verification failed' }, { status: err?.status || 500 });
  }
}
