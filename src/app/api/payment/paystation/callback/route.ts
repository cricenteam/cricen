import { NextResponse } from 'next/server';
import { getBaseUrl } from 'src/lib/database/secret';
import { queryDb } from 'src/lib/database/db';
import {
  extractPaystationParams,
  processSuccessfulPayment,
  verifyAndResolvePaystationPayment,
  verifyPaystationTransactionStatus,
} from 'src/lib/paystation/gateway';

async function findPaymentContext(invoiceNumber: string | null) {
  if (!invoiceNumber) return null;
  const res = await queryDb(
    `SELECT id, creator_id, status, transaction_id
     FROM payments
     WHERE transaction_id = $1 OR gateway_order_id = $1
     ORDER BY id DESC
     LIMIT 1`,
    [invoiceNumber]
  ).catch(() => ({ rows: [] }));
  return res.rows[0] || null;
}

async function handleCallback(request: any) {
  const origin = getBaseUrl(request);

  try {
    const params = await extractPaystationParams(request);
    const invoiceNumber = String(params.invoice_number || params.invoiceNumber || '').trim() || null;
    const rawStatus = String(params.status || '').trim().toLowerCase();
    const trxIdHint = String(params.trx_id || params.trxId || '').trim() || null;

    const existingPayment = await findPaymentContext(invoiceNumber);

    const isExplicitCancelled = ['cancel', 'canceled', 'cancelled'].includes(rawStatus);
    const isExplicitFailed = ['fail', 'failed', 'error'].includes(rawStatus);

    if (isExplicitCancelled || isExplicitFailed || !invoiceNumber) {
      if (existingPayment && !['successful', 'completed', 'paid'].includes(String(existingPayment.status || '').toLowerCase())) {
        await queryDb(
          `UPDATE payments
           SET status = 'unpaid',
               gateway_response = COALESCE(gateway_response, '{}'::jsonb) || $1::jsonb,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [JSON.stringify({ callback_params: params, callback_at: new Date().toISOString() }), existingPayment.id]
        ).catch(() => {});
      }

      const failStatus = isExplicitCancelled ? 'cancelled' : 'failed';
      const errText = isExplicitCancelled ? 'Payment was cancelled.' : 'Payment could not be completed.';
      if (existingPayment?.creator_id && existingPayment?.id) {
        return NextResponse.redirect(
          `${origin}/creator/${existingPayment.creator_id}/payments/${existingPayment.id}/pay?status=${failStatus}&tranId=${encodeURIComponent(invoiceNumber || '')}&error=${encodeURIComponent(errText)}`,
          303
        );
      }
      return NextResponse.redirect(
        `${origin}/creator/checkout?status=${failStatus}&tranId=${encodeURIComponent(invoiceNumber || '')}&error=${encodeURIComponent(errText)}`,
        303
      );
    }

    // Never trust URL status alone — always verify server-to-server via PayStation /transaction-status
    const verification = await verifyPaystationTransactionStatus(invoiceNumber);
    if (!verification.isSuccess) {
      if (existingPayment && !['successful', 'completed', 'paid'].includes(String(existingPayment.status || '').toLowerCase())) {
        await queryDb(
          `UPDATE payments
           SET status = 'unpaid',
               gateway_response = COALESCE(gateway_response, '{}'::jsonb) || $1::jsonb,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [
            JSON.stringify({
              callback_params: params,
              verification_response: verification.raw,
              verified_status: verification.trxStatus,
              verified_at: new Date().toISOString(),
            }),
            existingPayment.id,
          ]
        ).catch(() => {});
      }

      const reason = `PayStation status check returned: ${verification.trxStatus || 'unverified'}`;
      if (existingPayment?.creator_id && existingPayment?.id) {
        return NextResponse.redirect(
          `${origin}/creator/${existingPayment.creator_id}/payments/${existingPayment.id}/pay?status=failed&tranId=${encodeURIComponent(invoiceNumber)}&error=${encodeURIComponent(reason)}`,
          303
        );
      }
      return NextResponse.redirect(
        `${origin}/creator/checkout?status=failed&tranId=${encodeURIComponent(invoiceNumber)}&error=${encodeURIComponent(reason)}`,
        303
      );
    }

    const resolution = await verifyAndResolvePaystationPayment(
      verification,
      existingPayment?.id ? Number(existingPayment.id) : null,
      invoiceNumber,
      trxIdHint
    );

    const processed = await processSuccessfulPayment({
      paymentId: resolution.paymentId,
      purchaseId: resolution.purchaseId || undefined,
      tranId: resolution.tranId,
      valId: resolution.trxId || trxIdHint || resolution.tranId,
      bankTranId: verification.trxId || trxIdHint || undefined,
      cardType: verification.paymentMethod || undefined,
      gatewayResponse: {
        callback_params: params,
        verification_response: verification.raw,
        payer_mobile_no: verification.payerMobileNo,
        verified_at: new Date().toISOString(),
      },
      paymentMethod: verification.paymentMethod || 'paystation',
    });

    const creatorId = processed?.payment?.creator_id || resolution.payment?.creator_id;
    const settledPaymentId = processed?.payment?.id || resolution.paymentId;

    if (creatorId) {
      return NextResponse.redirect(
        `${origin}/creator/${creatorId}/payments/${settledPaymentId}?payment=success&tranId=${encodeURIComponent(resolution.tranId)}`,
        303
      );
    }

    return NextResponse.redirect(
      `${origin}/creator/checkout?payment=success&tranId=${encodeURIComponent(resolution.tranId)}`,
      303
    );
  } catch (err: any) {
    return NextResponse.redirect(
      `${origin}/creator/checkout?status=error&message=${encodeURIComponent(err?.message || 'PayStation callback verification failed')}`,
      303
    );
  }
}

export async function GET(request: any) {
  return handleCallback(request);
}

export async function POST(request: any) {
  return handleCallback(request);
}
