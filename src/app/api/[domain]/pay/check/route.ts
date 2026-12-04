import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from '@/lib/middleware/creator';
import { checkGatewayTransactionStatus } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

async function handleCheck(request: any, context: any, bodyParams: Record<string, any> = {}) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const txId = bodyParams.txId ?? bodyParams.tx ?? searchParams.get('txId') ?? searchParams.get('tx');
  const invoiceRef = bodyParams.invoiceRef ?? bodyParams.invoice_ref ?? searchParams.get('invoiceRef') ?? searchParams.get('invoice_ref');
  const liveRaw = bodyParams.live ?? searchParams.get('live');
  const live = liveRaw === true || liveRaw === 'true' || liveRaw === '1';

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

  return NextResponse.json({
    success: true,
    transaction: data.transaction,
    liveCheck: data.liveCheck,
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
