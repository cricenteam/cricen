import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from '@/lib/middleware/creator';
import { verifyAndSettleTransaction } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

function extractWebhookIdentifiers(payload: Record<string, any>) {
  // Stripe checkout.session.completed / payment_intent
  const stripeObj = payload?.data?.object;
  // Paddle transaction.completed
  const paddleData = payload?.data;
  // PayPal CHECKOUT.ORDER.APPROVED / PAYMENT.CAPTURE.COMPLETED
  const paypalResource = payload?.resource;

  const sessionId = stripeObj?.object === 'checkout.session' ? stripeObj.id : payload?.session_id || null;
  const invoiceRef =
    payload?.tran_id ||
    payload?.invoice_ref ||
    payload?.merchantInvoiceNumber ||
    stripeObj?.client_reference_id ||
    stripeObj?.metadata?.invoice_ref ||
    paddleData?.custom_data?.invoice_ref ||
    paypalResource?.purchase_units?.[0]?.reference_id ||
    paypalResource?.custom_id ||
    null;

  const gatewayRef =
    sessionId ||
    payload?.paymentID ||
    payload?.payment_ref_id ||
    payload?.val_id ||
    paddleData?.id ||
    paypalResource?.supplementary_data?.related_ids?.order_id ||
    paypalResource?.id ||
    payload?.order_id ||
    payload?.tran_id ||
    null;

  return {
    txId: payload?.tx ? Number(payload.tx) : null,
    invoiceRef,
    gatewayQuery: {
      tran_id: payload?.tran_id || invoiceRef,
      val_id: payload?.val_id || null,
      paymentID: payload?.paymentID || payload?.payment_ref_id || null,
      payment_ref_id: payload?.payment_ref_id || null,
      session_id: sessionId,
      order_id: payload?.order_id || paypalResource?.supplementary_data?.related_ids?.order_id || paypalResource?.id || null,
      txn_id: payload?.txn_id || (paddleData?.id?.startsWith?.('txn_') ? paddleData.id : null),
      gateway_reference: gatewayRef,
    },
  };
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ received: false, error: 'Institution not found.' }, { status: 404 });
    }
    const rawBody = await request.text().catch(() => '');

    let payload: Record<string, any> = {};
    if (rawBody) {
      try {
        payload = JSON.parse(rawBody);
      } catch {
        payload = Object.fromEntries(new URLSearchParams(rawBody).entries());
      }
    }

    const { txId, invoiceRef, gatewayQuery } = extractWebhookIdentifiers(payload);
    if (
      !txId &&
      !invoiceRef &&
      !gatewayQuery.tran_id &&
      !gatewayQuery.session_id &&
      !gatewayQuery.txn_id &&
      !gatewayQuery.order_id &&
      !gatewayQuery.gateway_reference
    ) {
      return NextResponse.json({ received: true, ignored: true, reason: 'No matching transaction identifiers in webhook.' });
    }

    const result = await verifyAndSettleTransaction({
      websiteId: website.id,
      txId,
      invoiceRef,
      gatewayQuery,
      bodyParams: payload,
      rawBody,
      headers: request.headers,
      request,
      requireWebhookSignature: true,
    });

    if (!result.found) {
      return NextResponse.json({ received: true, matched: false }, { status: 202 });
    }

    return NextResponse.json({
      received: true,
      matched: true,
      settled: Boolean(result.success),
      alreadySettled: Boolean(result.alreadySettled),
      status: result.success ? 'completed' : result.validationStatus || 'unverified',
      transactionId: result.transaction?.transaction_id || null,
      error: result.success ? undefined : result.error,
    });
  } catch (error: any) {
    console.error('Payment webhook error:', error);
    return NextResponse.json({ received: false, error: error.message || 'Webhook error.' }, { status: 500 });
  }
}
