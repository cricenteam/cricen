import { NextResponse } from 'next/server';
import {
  extractPaystationParams,
  processSuccessfulPayment,
  verifyAndResolvePaystationPayment,
  verifyPaystationTransactionStatus,
} from 'src/lib/paystation/gateway';

export async function POST(request: any) {
  try {
    const params = await extractPaystationParams(request);
    const invoiceNumber = String(params.invoice_number || params.invoiceNumber || '').trim();
    const trxIdHint = String(params.trx_id || params.trxId || '').trim() || null;

    if (!invoiceNumber) {
      return NextResponse.json({ success: false, error: 'Missing invoice_number in IPN payload' }, { status: 400 });
    }

    const verification = await verifyPaystationTransactionStatus(invoiceNumber);
    if (!verification.isSuccess) {
      return NextResponse.json({
        success: false,
        trxStatus: verification.trxStatus,
        message: 'Transaction not completed at PayStation',
      }, { status: 200 });
    }

    const resolution = await verifyAndResolvePaystationPayment(verification, null, invoiceNumber, trxIdHint);
    const result = await processSuccessfulPayment({
      paymentId: resolution.paymentId,
      purchaseId: resolution.purchaseId || undefined,
      tranId: resolution.tranId,
      valId: resolution.trxId || resolution.tranId,
      bankTranId: verification.trxId || undefined,
      cardType: verification.paymentMethod || undefined,
      gatewayResponse: {
        ipn_params: params,
        verification_response: verification.raw,
        payer_mobile_no: verification.payerMobileNo,
        verified_at: new Date().toISOString(),
      },
      paymentMethod: verification.paymentMethod || 'paystation',
    });

    return NextResponse.json({
      success: true,
      paymentId: resolution.paymentId,
      alreadyProcessed: result.alreadyProcessed,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'PayStation IPN verification failed' },
      { status: err?.status || 500 }
    );
  }
}

export async function GET(request: any) {
  return POST(request);
}
