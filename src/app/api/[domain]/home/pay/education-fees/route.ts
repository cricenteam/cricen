import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb, pool } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { fetchAssignedGatewaysForPurpose } from 'src/lib/database/paymentGateways';
import { syncAutoEducationFees } from 'src/lib/fees/educationFeeEngine';
import { checkRateLimit } from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

const EduFeePostSchema = z.object({
    invoice_id: z.union([z.number().int().positive(), z.string().trim().min(1).max(80)]),
    gateway_code: z.string().trim().min(1).max(60),
    gateway_account_id: z.preprocess((v) => (v === null || v === undefined || v === '' ? null : Number(v)), z.number().int().positive().nullable().optional()),
    payment_details: z.object({ phone: z.string().trim().max(40).optional() }).optional(),
});

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
        }
        const ip = String(request.headers?.get?.('x-forwarded-for') || request.headers?.get?.('x-real-ip') || 'unknown').split(',')[0].trim() || 'unknown';
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-edu:${ip}`, 30, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many requests. Please wait a few minutes.' }, { status: 429 });
        }
        await syncAutoEducationFees(website.id);
        const { searchParams } = new URL(request.url);
        const identifier = (searchParams.get('identifier') || '').trim().slice(0, 150);
        const sanitizedGateways = await fetchAssignedGatewaysForPurpose(website.id, 'education_fees');
        if (!identifier) {
            return NextResponse.json({
                success: true,
                message: 'Provide Student ID, Roll No, or Registration No to check education fees.',
                available_gateways: sanitizedGateways
            });
        }
        const maskEmail = (email: any) => {
            if (!email || typeof email !== 'string')
                return null;
            const parts = email.split('@');
            if (parts.length !== 2)
                return '***@***';
            const name = parts[0];
            const host = parts[1];
            if (name.length <= 2)
                return `${name.charAt(0)}*@${host}`;
            return `${name.slice(0, 2)}****${name.slice(-1)}@${host}`;
        };
        const maskPhone = (phone: any) => {
            if (!phone || typeof phone !== 'string')
                return null;
            const clean = phone.trim();
            if (clean.length <= 4)
                return '****';
            return `${clean.slice(0, 3)}*****${clean.slice(-3)}`;
        };
        const studentRes = await queryDb(`
      SELECT s.id, s.registration_no, s.roll_no, i.student_unique_id,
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
      LIMIT 1
    `, [website.id, identifier]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({
                success: false,
                error: `No enrolled student found matching "${identifier}".`,
                available_gateways: sanitizedGateways
            }, { status: 404 });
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
            masked_phone: maskPhone(row.raw_phone)
        };
        const feeRes = await queryDb(`
      SELECT id, invoice_no, title, fee_type, month_name, amount, fine_amount, paid_amount,
             currency, due_date, apply_from, last_day, payment_status,
             (amount + fine_amount - paid_amount) AS net_due
      FROM website_education_fee_payments
      WHERE website_id = $1 AND student_id = $2
        AND payment_status IN ('unpaid', 'partially_paid')
      ORDER BY id ASC
    `, [website.id, student.id]);
        const educationDues = feeRes.rows.map((r: any) => ({
            ...r,
            category: 'education_fees',
            category_label: 'Education & Tuition Fee',
            amount: parseFloat(r.amount),
            fine_amount: parseFloat(r.fine_amount || 0),
            paid_amount: parseFloat(r.paid_amount || 0),
            net_due: parseFloat(r.net_due)
        }));
        const totalDue = educationDues.reduce((acc: any, curr: any) => acc + (curr.net_due || 0), 0);
        return NextResponse.json({
            success: true,
            student,
            dues: { education: educationDues },
            summary: {
                total_unpaid_items: educationDues.length,
                total_due_amount: totalDue,
                currency: 'BDT'
            },
            available_gateways: sanitizedGateways
        });
    }
    catch (error: any) {
        console.error('Error in GET /pay/education-fees:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
        }
        if (website.is_payment_gateway_allowed === false) {
            return NextResponse.json({ success: false, gatewayNotAllowed: true, error: 'No gateway found. Contact the counter.' }, { status: 403 });
        }
        const resolvedParams = context?.params
            ? (typeof context.params.then === 'function' ? await context.params : context.params)
            : {};
        const tenantDomain = resolvedParams?.domain || website.domain || website.slug;
        const ip = String(request.headers?.get?.('x-forwarded-for') || request.headers?.get?.('x-real-ip') || 'unknown').split(',')[0].trim() || 'unknown';
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-edu-post:${ip}`, 25, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many payment attempts. Please wait a few minutes.' }, { status: 429 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = EduFeePostSchema.safeParse(rawBody || {});
        if (!parsed.success) {
            return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid education fee payment parameters.' }, { status: 400 });
        }
        const { invoice_id, gateway_code, gateway_account_id, payment_details = {} } = parsed.data;
        const gw = String(gateway_code).toLowerCase().trim();
        if (['cash', 'manual', 'offline', 'bank_deposit', 'cheque'].includes(gw)) {
            return NextResponse.json({
                success: false,
                error: 'Counter settlements must be recorded from the Admin/Officer Counter Desk.'
            }, { status: 403 });
        }
        const invRes = await queryDb(`
          SELECT p.*, COALESCE(i.name, i.data->>'name', 'Student') AS full_name,
                 COALESCE(i.email, i.data->>'email') AS email,
                 COALESCE(i.phone, i.number, i.data->>'number') AS mobile_number
          FROM website_education_fee_payments p
          JOIN website_students s ON s.id = p.student_id
          LEFT JOIN website_student_info i ON i.student_id = s.id
          WHERE p.id = $1 AND p.website_id = $2
          LIMIT 1
        `, [invoice_id, website.id]);
        if (invRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Education fee invoice not found.' }, { status: 404 });
        }
        const inv = invRes.rows[0];
        if (inv.payment_status === 'paid') {
            return NextResponse.json({ success: false, error: 'This invoice has already been settled.' }, { status: 400 });
        }
        const dueAmount = parseFloat(inv.amount) + parseFloat(inv.fine_amount || 0) - parseFloat(inv.paid_amount || 0);
        const { initiatePayment } = await import('@/lib/tenant-gateways/dispatcher');
        const origin = new URL(request.url).origin;
        const result = await initiatePayment({
            websiteId: website.id,
            domain: tenantDomain,
            purpose: 'education_fees',
            invoiceRef: inv.invoice_no,
            studentId: inv.student_id,
            amount: dueAmount,
            currency: inv.currency || website.currency || 'BDT',
            payerName: inv.full_name,
            payerEmail: inv.email,
            payerPhone: payment_details.phone || inv.mobile_number,
            preferredGateway: gw,
            gatewayAccountId: gateway_account_id ? Number(gateway_account_id) : null,
            isPublicCheckout: true,
            applyTransactionFee: true,
            callbackUrl: `${origin}/api/${tenantDomain}/home/pay/callback`,
            cancelUrl: `${origin}/${tenantDomain}/pay?payment=cancelled`,
        });
        return NextResponse.json(result);
    }
    catch (error: any) {
        console.error('Error in POST /pay/education-fees:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
