import { NextResponse } from 'next/server';
import { getBaseUrl } from 'src/lib/database/secret';
import {
  extractSslcommerzParams,
  validateSslcommerzPayment,
  verifyAndResolveSslcommerzPayment,
  processSuccessfulPayment,
} from 'src/lib/sslcommerz/gateway';
import { queryDb } from 'src/lib/database/db';

async function handleSuccessCallback(request: any) {
  try {
    const origin = getBaseUrl(request);
    const bodyData = await extractSslcommerzParams(request);

    const valId = bodyData.val_id;
    const tranId = bodyData.tran_id;
    const paymentId = bodyData.value_b ? Number(bodyData.value_b) : null;
    const purchaseId = bodyData.value_a ? Number(bodyData.value_a) : null;

    if (!valId) {
      return NextResponse.redirect(`${origin}/creator/checkout?status=error&message=missing_val_id`, 303);
    }

    const validation = await validateSslcommerzPayment(valId);

    if (!validation.isValid) {
      let targetCreator: any = null;
      if (paymentId && tranId) {
        const payMetaRes = await queryDb(
          `UPDATE payments SET status = 'unpaid', gateway_response = $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2 AND transaction_id = $3 AND status NOT IN ('successful', 'completed', 'paid')
           RETURNING creator_id`,
          [JSON.stringify(validation.raw || bodyData), paymentId, tranId]
        );
        targetCreator = payMetaRes.rows[0]?.creator_id || null;
      } else if (tranId) {
        const payMetaRes = await queryDb(
          `SELECT creator_id FROM payments WHERE transaction_id = $1 LIMIT 1`,
          [tranId]
        );
        targetCreator = payMetaRes.rows[0]?.creator_id || null;
      }
      if (targetCreator && paymentId) {
        return NextResponse.redirect(`${origin}/creator/${targetCreator}/payments/${paymentId}/pay?status=failed&tranId=${encodeURIComponent(tranId || '')}`, 303);
      }
      return NextResponse.redirect(`${origin}/creator/checkout?status=failed&tranId=${encodeURIComponent(tranId || '')}`, 303);
    }

    const resolution = await verifyAndResolveSslcommerzPayment(validation, paymentId, tranId);
    if (!resolution.matched || !resolution.payment) {
      const targetCreator = resolution.payment?.creator_id || null;
      const targetPayment = resolution.payment?.id || null;
      if (targetCreator && targetPayment) {
        return NextResponse.redirect(
          `${origin}/creator/${targetCreator}/payments/${targetPayment}/pay?status=failed&error=${encodeURIComponent(resolution.reason || 'Validation mismatch')}`,
          303
        );
      }
      return NextResponse.redirect(
        `${origin}/creator/checkout?status=failed&message=${encodeURIComponent(resolution.reason || 'Validation mismatch')}`,
        303
      );
    }

    const resolvedPaymentId = Number(resolution.payment.id);
    const resolvedCreatorId = Number(resolution.payment.creator_id);

    await processSuccessfulPayment({
      paymentId: resolvedPaymentId,
      purchaseId: resolution.payment.purchase_id || purchaseId || undefined,
      tranId: validation.tranId || tranId,
      valId,
      gatewayResponse: validation.raw || bodyData,
      paymentMethod: validation.cardType || 'sslcommerz',
    });

    if (resolvedCreatorId && resolvedPaymentId) {
      return NextResponse.redirect(
        `${origin}/creator/${resolvedCreatorId}/payments/${resolvedPaymentId}?status=success&tranId=${encodeURIComponent(validation.tranId || tranId || '')}`,
        303
      );
    }

    return NextResponse.redirect(
      `${origin}/creator/checkout?status=success&purchaseId=${resolution.payment.purchase_id || ''}&paymentId=${resolvedPaymentId || ''}&tranId=${encodeURIComponent(tranId || '')}`,
      303
    );
  } catch (err: any) {
    const origin = getBaseUrl(request);
    const code = err?.code === 'MERCHANT_NOT_CONFIGURED' ? 'merchant_not_configured' : 'payment_processing_error';
    return NextResponse.redirect(`${origin}/creator/checkout?status=error&message=${code}`, 303);
  }
}

export async function POST(request: any) {
  return handleSuccessCallback(request);
}

export async function GET(request: any) {
  return handleSuccessCallback(request);
}
