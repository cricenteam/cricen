import { NextResponse } from 'next/server';
import { getBaseUrl } from 'src/lib/database/secret';
import { queryDb } from 'src/lib/database/db';
import { extractSslcommerzParams } from 'src/lib/sslcommerz/gateway';

async function handleFailCallback(request: any) {
  try {
    const origin = getBaseUrl(request);
    const bodyData = await extractSslcommerzParams(request);

    const tranId = bodyData.tran_id ? String(bodyData.tran_id).trim() : null;
    const paymentId = bodyData.value_b ? Number(bodyData.value_b) : null;
    const errorMsg = bodyData.error || bodyData.failedreason || 'Payment failed';

    let targetCreatorId: any = null;
    if (paymentId && tranId) {
      const updRes = await queryDb(
        `UPDATE payments SET status = 'unpaid', gateway_response = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND transaction_id = $3 AND status NOT IN ('successful', 'completed', 'paid')
         RETURNING creator_id`,
        [JSON.stringify(bodyData), paymentId, tranId]
      );
      targetCreatorId = updRes.rows[0]?.creator_id || null;
    } else if (tranId) {
      const updRes = await queryDb(
        `UPDATE payments SET status = 'unpaid', gateway_response = $1, updated_at = CURRENT_TIMESTAMP
         WHERE transaction_id = $2 AND status NOT IN ('successful', 'completed', 'paid')
         RETURNING creator_id`,
        [JSON.stringify(bodyData), tranId]
      );
      targetCreatorId = updRes.rows[0]?.creator_id || null;
    }

    if (targetCreatorId && paymentId) {
      return NextResponse.redirect(
        `${origin}/creator/${targetCreatorId}/payments/${paymentId}/pay?status=failed&tranId=${encodeURIComponent(tranId || '')}&error=${encodeURIComponent(errorMsg)}`,
        303
      );
    }

    return NextResponse.redirect(
      `${origin}/creator/checkout?status=failed&tranId=${encodeURIComponent(tranId || '')}&error=${encodeURIComponent(errorMsg)}`,
      303
    );
  } catch {
    const origin = getBaseUrl(request);
    return NextResponse.redirect(`${origin}/creator/checkout?status=error&message=payment_failed`, 303);
  }
}

export async function POST(request: any) {
  return handleFailCallback(request);
}

export async function GET(request: any) {
  return handleFailCallback(request);
}
