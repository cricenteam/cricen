import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest, getCreatorSession } from '@/lib/middleware/creator';
import { getAdminSession } from '@/lib/middleware/admin';
import { getOfficerSession } from '@/lib/middleware/officer';
import { verifyAndSettleTransaction } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

async function handleVerify(request: any, context: any, rawBody: string | null = null) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
  }

  const [admin, officer, creator] = await Promise.all([
    getAdminSession(request).catch(() => null),
    getOfficerSession(request).catch(() => null),
    getCreatorSession(request).catch(() => null),
  ]);
  const isCreatorOwner = creator && (String(creator.id || creator.creator?.id) === String(website.creator_id) || creator.isDeveloper);
  if (!officer && !admin && !isCreatorOwner) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Officer or Admin access required.' }, { status: 401 });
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

  const isPrivilegeActor = true;

  const safeTx = (tx: any) => {
    if (!tx || isPrivilegeActor) return tx;
    return {
      id: tx.id,
      website_id: tx.website_id,
      gateway_code: tx.gateway_code,
      purpose: tx.purpose,
      invoice_ref: tx.invoice_ref,
      amount: tx.amount,
      gross_amount: tx.gross_amount,
      currency: tx.currency,
      status: tx.status,
      validation_status: tx.validation_status,
      transaction_id: tx.transaction_id,
      paid_at: tx.paid_at,
    };
  };

  if (!result.success) {
    return NextResponse.json(
      {
        success: false,
        validationStatus: result.validationStatus || 'failed',
        error: result.error || 'Transaction verification failed.',
        transaction: safeTx(result.transaction),
      },
      { status: 400 }
    );
  }

  const { raw: _rawVer, ...safeVer } = result.verification || {};
  return NextResponse.json({
    success: true,
    alreadySettled: Boolean(result.alreadySettled),
    transaction: safeTx(result.transaction),
    verification: isPrivilegeActor ? result.verification : safeVer,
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
