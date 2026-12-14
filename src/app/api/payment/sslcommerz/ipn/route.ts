import { NextResponse } from 'next/server';
import {
  extractSslcommerzParams,
  validateSslcommerzPayment,
  verifyAndResolveSslcommerzPayment,
  processSuccessfulPayment,
} from 'src/lib/sslcommerz/gateway';
import { queryDb } from 'src/lib/database/db';

async function handleIpn(request: any) {
  try {
    const bodyData = await extractSslcommerzParams(request);

    const valId = bodyData.val_id;
    const tranId = bodyData.tran_id;
    const paymentId = bodyData.value_b ? Number(bodyData.value_b) : null;
    const purchaseId = bodyData.value_a ? Number(bodyData.value_a) : null;

    if (!valId) {
      return NextResponse.json({ success: false, error: 'val_id is required' }, { status: 400 });
    }

    const validation = await validateSslcommerzPayment(valId);

    if (!validation.isValid) {
      if (paymentId && tranId) {
        await queryDb(
          `UPDATE payments SET status = 'unpaid', gateway_response = $1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2 AND transaction_id = $3 AND status NOT IN ('successful', 'completed', 'paid')`,
          [JSON.stringify(validation.raw || bodyData), paymentId, tranId]
        );
      }
      return NextResponse.json({ success: false, message: 'Validation failed', status: validation.status }, { status: 400 });
    }

    const resolution = await verifyAndResolveSslcommerzPayment(validation, paymentId, tranId);
    if (!resolution.matched || !resolution.payment) {
      return NextResponse.json({ success: false, error: resolution.reason || 'Transaction verification mismatch' }, { status: 400 });
    }

    await processSuccessfulPayment({
      paymentId: Number(resolution.payment.id),
      purchaseId: purchaseId || resolution.payment.purchase_id || undefined,
      tranId: validation.tranId || tranId,
      valId,
      gatewayResponse: validation.raw || bodyData,
      paymentMethod: validation.cardType || 'sslcommerz',
    });

    return NextResponse.json({ success: true, message: 'IPN processed successfully' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: any) {
  return handleIpn(request);
}

export async function GET(request: any) {
  return handleIpn(request);
}
