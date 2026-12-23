import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb, pool } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { fetchAssignedGatewaysForPurpose } from 'src/lib/database/paymentGateways';
import { checkRateLimit } from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

const HostelFeePaySchema = z.object({
  invoice_id: z.union([z.number().int().positive(), z.string().trim().min(1).max(80)]),
  gateway_code: z.string().trim().min(1).max(60),
  gateway_account_id: z.preprocess(
    (v) => (v === null || v === undefined || v === '' ? null : Number(v)),
    z.number().int().positive().nullable().optional()
  ),
  payment_details: z.object({ phone: z.string().trim().max(40).optional() }).optional(),
});

function maskEmail(email: any) {
  if (!email || typeof email !== 'string') return null;
  const parts = email.split('@');
  if (parts.length !== 2) return '***@***';
  const name = parts[0];
  const host = parts[1];
  if (name.length <= 2) return `${name.charAt(0)}*@${host}`;
  return `${name.slice(0, 2)}****${name.slice(-1)}@${host}`;
}

function maskPhone(phone: any) {
  if (!phone || typeof phone !== 'string') return null;
  const clean = phone.trim();
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 3)}*****${clean.slice(-3)}`;
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }
    const ip =
      String(request.headers?.get?.('x-forwarded-for') || request.headers?.get?.('x-real-ip') || 'unknown')
        .split(',')[0]
        .trim() || 'unknown';
    const rl = await checkRateLimit(`website:${website.id}:rl:pay-hostel:${ip}`, 30, 300);
    if (!rl.allowed) {
      return NextResponse.json({ success: false, error: 'Too many requests. Please wait a few minutes.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const identifier = (searchParams.get('identifier') || '').trim().slice(0, 150);
    const sanitizedGateways = await fetchAssignedGatewaysForPurpose(website.id, 'hostel_fees');

    if (!identifier) {
      return NextResponse.json({
        success: true,
        message: 'Provide Student ID, Roll No, or Registration No to check hostel dues.',
        available_gateways: sanitizedGateways,
      });
    }

    const studentRes = await queryDb(
      `SELECT s.id, s.registration_no, s.roll_no, i.student_unique_id,
              COALESCE(i.name, i.data->>'name', 'Student') AS name,
              COALESCE(i.email, i.data->>'email') AS raw_email,
              COALESCE(i.number, i.phone, i.data->>'phone', i.data->>'number') AS raw_phone,
              c.name AS class_name, c.id AS class_id
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes c ON c.id = s.class_id
       WHERE s.website_id = $1
         AND (
           i.student_unique_id = $2 OR
           s.roll_no = $2 OR
           s.registration_no = $2 OR
           i.email = $2 OR
           i.data->>'email' = $2 OR
           i.number = $2 OR
           i.phone = $2 OR
           i.data->>'phone' = $2 OR
           i.data->>'number' = $2
         )
       LIMIT 1`,
      [website.id, identifier]
    );

    if (studentRes.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: `No student record found matching "${identifier}".`,
          available_gateways: sanitizedGateways,
        },
        { status: 404 }
      );
    }

    const row = studentRes.rows[0];
    const student = {
      id: row.id,
      name: row.name,
      student_unique_id: row.student_unique_id,
      roll_no: row.roll_no,
      registration_no: row.registration_no,
      class_name: row.class_name,
      masked_email: maskEmail(row.raw_email),
      masked_phone: maskPhone(row.raw_phone),
    };

    const feeRes = await queryDb(
      `SELECT p.id, p.invoice_no, p.title, p.month_name, p.fee_category, p.billing_cycle,
              p.amount, p.fine_amount, p.paid_amount, p.currency, p.due_date, p.payment_status,
              p.hostel_id, h.name AS hostel_name, r.room_number, s.seat_number,
              GREATEST(p.amount + p.fine_amount - p.paid_amount, 0) AS net_due
       FROM website_hostel_fee_payments p
       LEFT JOIN website_hostels h ON h.id = p.hostel_id
       LEFT JOIN website_hostel_rooms r ON r.id = p.room_id
       LEFT JOIN website_hostel_seats s ON s.id = p.seat_id
       WHERE p.website_id = $1 AND p.student_id = $2
         AND p.payment_status IN ('unpaid', 'partially_paid', 'failed')
       ORDER BY CASE WHEN p.fee_category = 'admission_fee' THEN 0 ELSE 1 END, p.id ASC`,
      [website.id, student.id]
    );

    const hostelDues = feeRes.rows.map((r: any) => ({
      ...r,
      category: 'hostel_fees',
      category_label: r.fee_category === 'admission_fee' ? 'Hostel Seat Admission Fee' : 'Hostel Fee',
      amount: parseFloat(r.amount),
      fine_amount: parseFloat(r.fine_amount || 0),
      paid_amount: parseFloat(r.paid_amount || 0),
      net_due: parseFloat(r.net_due),
    }));

    const totalDue = hostelDues.reduce((acc: number, item: any) => acc + (item.net_due || 0), 0);

    return NextResponse.json({
      success: true,
      student,
      dues: hostelDues,
      total_due: totalDue,
      available_gateways: sanitizedGateways,
    });
  } catch (error) {
    console.error('Error in home/pay/hostel-fees GET:', error);
    return NextResponse.json({ success: false, error: 'Failed to retrieve hostel dues.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }
    if (website.is_payment_gateway_allowed === false) {
      return NextResponse.json(
        { success: false, gatewayNotAllowed: true, error: 'Online payment gateways are not active on this plan.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = HostelFeePaySchema.safeParse(body || {});
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid payment payload.' }, { status: 400 });
    }
    const { invoice_id, gateway_code, gateway_account_id } = parsed.data;

    const assignedGateways = await fetchAssignedGatewaysForPurpose(website.id, 'hostel_fees');
    if (assignedGateways.length === 0) {
      return NextResponse.json(
        {
          success: false,
          gatewayNotConfigured: true,
          contactCampus: true,
          error: 'No payment gateway is configured for Hostel Fees. Contact campus authority.',
        },
        { status: 400 }
      );
    }

    const invRes = await client.query(
      `SELECT id, invoice_no, student_id, hostel_id, currency,
              GREATEST(amount + fine_amount - paid_amount, 0) AS net_due
       FROM website_hostel_fee_payments
       WHERE website_id = $1 AND (id::text = $2 OR invoice_no = $2)
         AND payment_status IN ('unpaid', 'partially_paid', 'failed')
       LIMIT 1`,
      [website.id, String(invoice_id)]
    );
    if (invRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Hostel fee invoice not found or already paid.' }, { status: 404 });
    }
    const inv = invRes.rows[0];

    const resolvedParams = context?.params
      ? typeof context.params.then === 'function'
        ? await context.params
        : context.params
      : {};
    const tenantDomain = resolvedParams?.domain || website.domain || website.slug;
    const origin = new URL(request.url).origin;

    const { initiatePayment } = await import('src/lib/tenant-gateways/dispatcher');
    const result = await initiatePayment({
      websiteId: website.id,
      domain: tenantDomain,
      purpose: 'hostel_fees',
      invoiceRef: inv.invoice_no,
      studentId: Number(inv.student_id),
      amount: Number(inv.net_due),
      currency: inv.currency || website.currency || 'BDT',
      hostelId: inv.hostel_id ? Number(inv.hostel_id) : null,
      preferredGateway: gateway_code,
      gatewayAccountId: gateway_account_id ? Number(gateway_account_id) : null,
      isPublicCheckout: true,
      applyTransactionFee: true,
      callbackUrl: `${origin}/api/${tenantDomain}/home/pay/callback`,
      cancelUrl: `${origin}/${tenantDomain}/pay?payment=cancelled`,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Payment initiation failed.' }, { status: 400 });
  } finally {
    client.release();
  }
}
