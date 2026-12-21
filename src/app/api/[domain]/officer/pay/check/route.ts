import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest, getCreatorSession } from '@/lib/middleware/creator';
import { getAdminSession } from '@/lib/middleware/admin';
import { getOfficerSession } from '@/lib/middleware/officer';
import { checkGatewayTransactionStatus } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

function sanitizeTxForCaller(tx: any, isAdminOrAdmin: boolean) {
  if (!tx) return null;
  if (isAdminOrAdmin) return tx;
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
    created_at: tx.created_at,
  };
}

async function handleCheck(request: any, context: any, bodyParams: Record<string, any> = {}) {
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
  const isAdminOrAdmin = true;

  const { searchParams } = new URL(request.url);
  const txId = bodyParams.txId ?? bodyParams.tx ?? searchParams.get('txId') ?? searchParams.get('tx');
  const invoiceRef = bodyParams.invoiceRef ?? bodyParams.invoice_ref ?? searchParams.get('invoiceRef') ?? searchParams.get('invoice_ref');
  const liveRaw = bodyParams.live ?? searchParams.get('live');
  const live = isAdminOrAdmin && (liveRaw === true || liveRaw === 'true' || liveRaw === '1');

  if (!txId && !invoiceRef) {
    return NextResponse.json({ success: false, error: 'txId or invoiceRef is required.' }, { status: 400 });
  }

  const data = await checkGatewayTransactionStatus({
    websiteId: website.id,
    txId: txId ? Number(txId) : null,
    invoiceRef: invoiceRef || null,
    live,
  });

  if (!data) {
    return NextResponse.json({ success: false, error: 'Transaction not found.' }, { status: 404 });
  }

  const safeLive = data.liveCheck
    ? isAdminOrAdmin
      ? data.liveCheck
      : { success: data.liveCheck.success, status: data.liveCheck.status }
    : null;

  return NextResponse.json({
    success: true,
    transaction: sanitizeTxForCaller(data.transaction, isAdminOrAdmin),
    liveCheck: safeLive,
  });
}

export async function GET(request: any, context: any) {
  try {
    return await handleCheck(request, context);
  } catch (err: any) {
    console.error('Payment check GET error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Status check failed.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const body = await request.json().catch(() => ({}));
    return await handleCheck(request, context, body);
  } catch (err: any) {
    console.error('Payment check POST error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Status check failed.' }, { status: 500 });
  }
}
