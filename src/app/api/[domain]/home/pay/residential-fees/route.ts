import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb, pool } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { fetchAssignedGatewaysForPurpose } from 'src/lib/database/paymentGateways';
import { invalidateResidenceCache, checkRateLimit } from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

const ResFeePostSchema = z.object({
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
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-res:${ip}`, 30, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many requests. Please wait a few minutes.' }, { status: 429 });
        }
        const { searchParams } = new URL(request.url);
        const identifier = (searchParams.get('identifier') || '').trim().slice(0, 150);
        const sanitizedGateways = await fetchAssignedGatewaysForPurpose(website.id, 'residential_fees');
        if (!identifier) {
            return NextResponse.json({
                success: true,
                message: 'Provide Student ID or Roll No to check dormitory and hall seat dues.',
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
                error: `No student record found matching "${identifier}".`,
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
      SELECT p.id, p.invoice_no, p.title, p.month_name, p.amount, p.fine_amount,
             p.paid_amount, p.currency, p.due_date, p.payment_status,
             h.name AS hall_name, r.room_number, s.seat_number,
             (p.amount + p.fine_amount - p.paid_amount) AS net_due
      FROM website_hall_fee_payments p
      LEFT JOIN website_halls h ON h.id = p.hall_id
      LEFT JOIN website_hall_rooms r ON r.id = p.room_id
      LEFT JOIN website_hall_room_seats s ON s.id = p.seat_id
      WHERE p.website_id = $1 AND p.student_id = $2
        AND p.payment_status IN ('unpaid', 'partially_paid')
      ORDER BY p.id ASC
    `, [website.id, student.id]);
        let residentialDues = feeRes.rows.map((r: any) => ({
            ...r,
            category: 'residential_fees',
            category_label: 'Hall & Residential Fee',
            amount: parseFloat(r.amount),
            fine_amount: parseFloat(r.fine_amount || 0),
            paid_amount: parseFloat(r.paid_amount || 0),
            net_due: parseFloat(r.net_due)
        }));
        if (residentialDues.length === 0) {
            const allocRes = await queryDb(`
        SELECT a.id, a.fee_monthly, h.name AS hall_name, r.room_number, s.seat_number
        FROM website_hall_seat_allocations a
        JOIN website_halls h ON h.id = a.hall_id
        JOIN website_hall_rooms r ON r.id = a.room_id
        JOIN website_hall_room_seats s ON s.id = a.seat_id
        WHERE a.website_id = $1 AND a.student_id = $2 AND a.status = 'active'
        LIMIT 1
      `, [website.id, student.id]);
            if (allocRes.rows.length > 0) {
                const alloc = allocRes.rows[0];
                const rent = parseFloat(alloc.fee_monthly) || 0;
                if (rent > 0) {
                    const currentMonth = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });
                    residentialDues.push({
                        id: `alloc-${alloc.id}`,
                        allocation_id: alloc.id,
                        category: 'residential_fees',
                        category_label: 'Hall Seat Monthly Rent',
                        invoice_no: `INV-HALL-${student.registration_no || student.id}-${Date.now().toString().slice(-4)}`,
                        title: `Hall Seat Rent — ${alloc.hall_name} (Room ${alloc.room_number}, Seat ${alloc.seat_number})`,
                        month_name: currentMonth,
                        hall_name: alloc.hall_name,
                        room_number: alloc.room_number,
                        seat_number: alloc.seat_number,
                        amount: rent,
                        fine_amount: 0.00,
                        paid_amount: 0.00,
                        net_due: rent,
                        currency: 'BDT',
                        due_date: new Date().toISOString().split('T')[0],
                        payment_status: 'unpaid'
                    });
                }
            }
        }
        const totalDue = residentialDues.reduce((acc: any, curr: any) => acc + (curr.net_due || 0), 0);
        return NextResponse.json({
            success: true,
            student,
            dues: { residential: residentialDues },
            summary: {
                total_unpaid_items: residentialDues.length,
                total_due_amount: totalDue,
                currency: 'BDT'
            },
            available_gateways: sanitizedGateways
        });
    }
    catch (error: any) {
        console.error('Error in GET /pay/residential-fees:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
        }
        const resolvedParams = context?.params
            ? (typeof context.params.then === 'function' ? await context.params : context.params)
            : {};
        const tenantDomain = resolvedParams?.domain || website.domain || website.slug;
        const ip = String(request.headers?.get?.('x-forwarded-for') || request.headers?.get?.('x-real-ip') || 'unknown').split(',')[0].trim() || 'unknown';
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-res-post:${ip}`, 25, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many payment attempts. Please wait a few minutes.' }, { status: 429 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = ResFeePostSchema.safeParse(rawBody || {});
        if (!parsed.success) {
            return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid residential fee payment parameters.' }, { status: 400 });
        }
        const { invoice_id, gateway_code, gateway_account_id, payment_details = {} } = parsed.data;
        const gw = String(gateway_code).toLowerCase().trim();
        if (website.is_payment_gateway_allowed === false) {
            return NextResponse.json({ success: false, gatewayNotAllowed: true, error: 'No gateway found. Contact the counter.' }, { status: 403 });
        }
        if (['cash', 'manual', 'offline', 'bank_deposit', 'cheque'].includes(gw)) {
            return NextResponse.json({
                success: false,
                error: 'Counter settlements must be recorded from the Admin/Officer Counter Desk.'
            }, { status: 403 });
        }

        let dueAmount = 0;
        let invoiceRef = String(invoice_id);
        let studentId: any = null;
        let hostelId: any = null;
        let currency = website.currency || 'BDT';
        let payerName = 'Student / Resident';
        let payerEmail: string | null = null;
        let payerPhone: string | null = payment_details.phone || null;

        if (!String(invoice_id).startsWith('alloc-')) {
            const invRes = await queryDb(`
              SELECT p.*, COALESCE(i.name, i.data->>'name', 'Student') AS full_name,
                     COALESCE(i.email, i.data->>'email') AS email,
                     COALESCE(i.phone, i.number, i.data->>'number') AS mobile_number
              FROM website_hall_fee_payments p
              JOIN website_students s ON s.id = p.student_id
              LEFT JOIN website_student_info i ON i.student_id = s.id
              WHERE p.id = $1 AND p.website_id = $2
              LIMIT 1
            `, [invoice_id, website.id]);
            if (invRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Hall fee invoice not found.' }, { status: 404 });
            }
            const inv = invRes.rows[0];
            if (inv.payment_status === 'paid') {
                return NextResponse.json({ success: false, error: 'This hall invoice has already been settled.' }, { status: 400 });
            }
            dueAmount = parseFloat(inv.amount) + parseFloat(inv.fine_amount || 0) - parseFloat(inv.paid_amount || 0);
            invoiceRef = inv.invoice_no;
            studentId = inv.student_id;
            hostelId = inv.hall_id;
            currency = inv.currency || currency;
            payerName = inv.full_name;
            payerEmail = inv.email;
            payerPhone = payerPhone || inv.mobile_number;
        } else {
            const allocId = parseInt(String(invoice_id).replace('alloc-', ''), 10);
            const allocRes = await queryDb(`
              SELECT a.*, COALESCE(i.name, i.data->>'name', 'Student') AS full_name,
                     COALESCE(i.email, i.data->>'email') AS email,
                     COALESCE(i.phone, i.number, i.data->>'number') AS mobile_number
              FROM website_hall_seat_allocations a
              JOIN website_students s ON s.id = a.student_id
              LEFT JOIN website_student_info i ON i.student_id = s.id
              WHERE a.id = $1 AND a.website_id = $2 AND a.status = 'active'
              LIMIT 1
            `, [allocId, website.id]);
            if (allocRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Active hall seat allocation not found.' }, { status: 404 });
            }
            const alloc = allocRes.rows[0];
            dueAmount = parseFloat(alloc.fee_monthly) || 0;
            invoiceRef = `alloc-${alloc.id}`;
            studentId = alloc.student_id;
            hostelId = alloc.hall_id;
            currency = alloc.currency || currency;
            payerName = alloc.full_name;
            payerEmail = alloc.email;
            payerPhone = payerPhone || alloc.mobile_number;
        }

        const { initiatePayment } = await import('@/lib/tenant-gateways/dispatcher');
        const origin = new URL(request.url).origin;
        const result = await initiatePayment({
            websiteId: website.id,
            domain: tenantDomain,
            purpose: 'residential_fees',
            invoiceRef,
            studentId,
            hostelId,
            amount: dueAmount,
            currency,
            payerName,
            payerEmail,
            payerPhone,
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
        console.error('Error in POST /pay/residential-fees:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
