import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from '@/lib/middleware/creator';
import { verifyAndSettleTransaction } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

async function handleVerify(request: any, context: any, rawBody: string | null = null) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
  }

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
  const invoiceRef = body.invoiceRef ?? body.invoice_ref ?? body.tran_id ?? queryObj.invoiceRef ?? queryObj.invoice_ref ?? queryObj.tran_id ?? null;

  if (!txId && !invoiceRef && !queryObj.paymentID && !queryObj.session_id && !queryObj.order_id && !queryObj.token) {
    return NextResponse.json({ success: false, error: 'Transaction identifier is required for verification.' }, { status: 400 });
  }

  const sanitizedBodyQuery: Record<string, any> =
    body?.gatewayQuery && typeof body.gatewayQuery === 'object' ? { ...body.gatewayQuery } : {};
  if (String(sanitizedBodyQuery.status || '').toLowerCase() === 'simulated') {
    delete sanitizedBodyQuery.status;
  }
  const sanitizedQueryObj: Record<string, any> = { ...queryObj };
  if (String(sanitizedQueryObj.status || '').toLowerCase() === 'simulated') {
    delete sanitizedQueryObj.status;
  }

  const result = await verifyAndSettleTransaction({
    websiteId: website.id,
    txId: txId ? Number(txId) : null,
    invoiceRef,
    gatewayQuery: { ...sanitizedQueryObj, ...sanitizedBodyQuery },
    bodyParams: body.bodyParams || body,
    rawBody,
    headers: request.headers,
    request,
  });

  if (!result.found) {
    return NextResponse.json({ success: false, error: result.error || 'Transaction not found.' }, { status: 404 });
  }

  if (!result.success) {
    return NextResponse.json(
      {
        success: false,
        validationStatus: result.validationStatus || 'failed',
        error: result.error || 'Transaction verification failed.',
        transaction: result.transaction,
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    success: true,
    alreadySettled: Boolean(result.alreadySettled),
    transaction: result.transaction,
    verification: result.verification,
    courseSettlement: result.courseSettlement
      ? {
          enrollmentCode: result.courseSettlement.enrollment?.enrollment_code,
          courseSlug: result.courseSettlement.course?.slug,
        }
      : null,
  });
}

export async function GET(request: any, context: any) {
  try {
    return await handleVerify(request, context, null);
  } catch (err: any) {
    console.error('Payment verify GET error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Verification failed.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const rawBody = await request.text().catch(() => '');
    return await handleVerify(request, context, rawBody);
  } catch (err: any) {
    console.error('Payment verify POST error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Verification failed.' }, { status: 500 });
  }
}
