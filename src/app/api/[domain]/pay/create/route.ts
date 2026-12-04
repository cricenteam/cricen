import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from '@/lib/middleware/creator';
import { initiatePayment } from '@/lib/tenant-gateways/dispatcher';

export const dynamic = 'force-dynamic';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      purpose = 'education_fees',
      invoiceRef = null,
      studentId = null,
      amount,
      currency = 'BDT',
      payerName = '',
      payerEmail = '',
      payerPhone = '',
      hostelId = null,
      gateway = null,
      preferredGateway = null,
      gatewayAccountId = null,
      callbackUrl = null,
      cancelUrl = null,
    } = body;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return NextResponse.json({ success: false, error: 'Valid positive amount is required.' }, { status: 400 });
    }

    const origin = new URL(request.url).origin;
    const resolvedParams = context?.params
      ? typeof context.params.then === 'function'
        ? await context.params
        : context.params
      : {};
    const tenantDomain = resolvedParams?.domain || website.domain || website.slug;
    const defaultCallback = `${origin}/api/${tenantDomain}/pay/callback`;

    const result = await initiatePayment({
      websiteId: website.id,
      domain: tenantDomain,
      purpose,
      invoiceRef,
      studentId: studentId ? Number(studentId) : null,
      amount: numericAmount,
      currency,
      payerName,
      payerEmail,
      payerPhone,
      hostelId: hostelId ? Number(hostelId) : null,
      preferredGateway: preferredGateway || gateway || null,
      gatewayAccountId: gatewayAccountId ? Number(gatewayAccountId) : null,
      callbackUrl: callbackUrl || defaultCallback,
      cancelUrl: cancelUrl || defaultCallback,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Payment create error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Payment creation failed.' }, { status: 400 });
  }
}
