import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { initiatePayment } from 'src/lib/tenant-gateways/dispatcher';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    if (website.is_payment_gateway_allowed === false) {
      return NextResponse.json(
        { success: false, gatewayNotAllowed: true, error: 'Online payment gateways are not available on this subscription package. Contact the counter.' },
        { status: 403 }
      );
    }

    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Active verified student session required.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      payment_id,
      fee_type = 'Education Fee',
      payment_method = null,
      gateway_account_id = null,
    } = body;

    if (!payment_id) {
      return NextResponse.json({ success: false, error: 'payment_id is required.' }, { status: 400 });
    }

    const cleanPaymentId = String(payment_id).replace(/^(exam|hall|hostel)-/, '');
    const isExamFee = fee_type === 'Exam Fee' || String(payment_id).startsWith('exam-');
    const isHostelFee =
      fee_type === 'Hostel Fee' ||
      fee_type === 'Hostel Admission Fee' ||
      fee_type === 'Residential Fee' ||
      String(payment_id).startsWith('hostel-') ||
      String(payment_id).startsWith('hall-');

    const purpose = isHostelFee ? 'hostel_fees' : isExamFee ? 'exam_fees' : 'education_fees';
    const tableName = isHostelFee
      ? 'website_hostel_fee_payments'
      : isExamFee
        ? 'website_exam_fee_payments'
        : 'website_education_fee_payments';

    const invRes = await queryDb(
      `SELECT * FROM ${tableName} WHERE id = $1 AND student_id = $2 AND website_id = $3 LIMIT 1`,
      [cleanPaymentId, session.id, website.id]
    );
    if (invRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Fee invoice not found.' }, { status: 404 });
    }

    const inv = invRes.rows[0];
    if (String(inv.payment_status || '').toLowerCase() === 'paid') {
      return NextResponse.json({ success: false, error: 'This fee invoice has already been paid.' }, { status: 400 });
    }

    const dueAmount = Math.max(
      0,
      parseFloat(inv.amount || 0) + parseFloat(inv.fine_amount || 0) - parseFloat(inv.paid_amount || 0)
    );
    if (dueAmount <= 0) {
      return NextResponse.json({ success: false, error: 'No payable balance remaining on this invoice.' }, { status: 400 });
    }

    const resolvedParams = context?.params
      ? typeof context.params.then === 'function'
        ? await context.params
        : context.params
      : {};
    const tenantDomain = resolvedParams?.domain || website.domain || website.slug;
    const origin = new URL(request.url).origin;

    const paymentInit = await initiatePayment({
      websiteId: website.id,
      domain: tenantDomain,
      purpose,
      invoiceRef: inv.invoice_no || String(cleanPaymentId),
      studentId: session.id,
      amount: dueAmount,
      currency: inv.currency || website.currency || 'BDT',
      payerName: session.name || 'Student',
      payerEmail: session.email || '',
      payerPhone: session.number || '',
      hostelId: isHostelFee ? inv.hostel_id || null : null,
      preferredGateway: payment_method || null,
      gatewayAccountId: gateway_account_id ? Number(gateway_account_id) : null,
      isStudentPortal: true,
      applyTransactionFee: true,
      callbackUrl: `${origin}/api/${tenantDomain}/home/pay/callback`,
      cancelUrl: `${origin}/${tenantDomain}/student/fees?payment=cancelled`,
    });

    return NextResponse.json({
      success: true,
      requiresPayment: true,
      ...paymentInit,
    });
  } catch (error: any) {
    console.error('Error initiating student fee payment:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Payment gateway initiation failed.' },
      { status: 400 }
    );
  }
}
