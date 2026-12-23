import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb, pool } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { fetchAssignedGatewaysForPurpose } from 'src/lib/database/paymentGateways';
import { checkRateLimit } from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

const AdmFeePostSchema = z.object({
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
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-adm:${ip}`, 30, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many requests. Please wait a few minutes.' }, { status: 429 });
        }
        const { searchParams } = new URL(request.url);
        const identifier = (searchParams.get('identifier') || searchParams.get('applicant_id') || searchParams.get('id') || '').trim().slice(0, 150);
        const sanitizedGateways = await fetchAssignedGatewaysForPurpose(website.id, 'admission_fees');
        if (!identifier) {
            return NextResponse.json({
                success: true,
                message: 'Provide Application Tracking No or Phone to check admission fees.',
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
        const appRes = await queryDb(`
      SELECT a.id, a.application_no, a.applicant_name, a.email, a.phone,
             a.status, a.admission_id, adm.title AS circular_title,
             COALESCE(af.amount, 0) AS fee_amount,
             COALESCE(af.currency, 'BDT') AS fee_currency
      FROM website_admission_applicants a
      LEFT JOIN website_admissions adm ON adm.id = a.admission_id
      LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
      WHERE a.website_id = $1
        AND (
          a.application_no = $2 OR
          a.phone = $2 OR
          a.email = $2 OR
          CAST(a.id AS TEXT) = $2
        )
      ORDER BY a.id DESC LIMIT 1
    `, [website.id, identifier]);
        if (appRes.rows.length === 0) {
            return NextResponse.json({
                success: false,
                error: `No admission applicant found matching "${identifier}".`,
                available_gateways: sanitizedGateways
            }, { status: 404 });
        }
        const row = appRes.rows[0];
        const applicant = {
            id: row.id,
            application_no: row.application_no,
            applicant_name: row.applicant_name,
            circular_title: row.circular_title,
            fee_amount: row.fee_amount,
            fee_currency: row.fee_currency,
            status: row.status,
            masked_email: maskEmail(row.email),
            masked_phone: maskPhone(row.phone)
        };
        const feeRes = await queryDb(`
      SELECT p.id, p.invoice_no, p.amount, p.currency, p.payment_status,
             a.application_no, a.applicant_name,
             COALESCE(c.title, 'Admission Application Fee') AS title,
             p.amount AS net_due
      FROM website_admission_fee_payments p
      JOIN website_admission_applicants a ON a.id = p.applicant_id
      LEFT JOIN website_admissions c ON c.id = p.admission_id
      WHERE p.website_id = $1 AND p.applicant_id = $2
        AND p.payment_status IN ('pending', 'unpaid')
      ORDER BY p.id ASC
    `, [website.id, applicant.id]);
        const admissionDues = feeRes.rows.map((r: any) => ({
            ...r,
            category: 'admission_fees',
            category_label: 'Admission Application Fee',
            amount: parseFloat(r.amount),
            net_due: parseFloat(r.net_due)
        }));
        const totalDue = admissionDues.reduce((acc: any, curr: any) => acc + (curr.net_due || 0), 0);
        return NextResponse.json({
            success: true,
            applicant,
            dues: { admission: admissionDues },
            summary: {
                total_unpaid_items: admissionDues.length,
                total_due_amount: totalDue,
                currency: applicant.fee_currency || 'BDT'
            },
            available_gateways: sanitizedGateways
        });
    }
    catch (error: any) {
        console.error('Error in GET /pay/admission-fees:', error);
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
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-adm-post:${ip}`, 25, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many payment attempts. Please wait a few minutes.' }, { status: 429 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = AdmFeePostSchema.safeParse(rawBody || {});
        if (!parsed.success) {
            return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid admission fee payment parameters.' }, { status: 400 });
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
          SELECT p.*, a.application_no, a.applicant_name, a.email, a.phone
          FROM website_admission_fee_payments p
          JOIN website_admission_applicants a ON a.id = p.applicant_id
          WHERE p.id = $1 AND p.website_id = $2
          LIMIT 1
        `, [invoice_id, website.id]);
        if (invRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Admission fee invoice not found.' }, { status: 404 });
        }
        const inv = invRes.rows[0];
        if (['paid', 'completed'].includes(String(inv.payment_status || '').toLowerCase())) {
            return NextResponse.json({ success: false, error: 'Admission fee has already been settled.' }, { status: 400 });
        }
        const dueAmount = parseFloat(inv.amount);
        const { initiatePayment } = await import('@/lib/tenant-gateways/dispatcher');
        const origin = new URL(request.url).origin;
        const result = await initiatePayment({
            websiteId: website.id,
            domain: tenantDomain,
            purpose: 'admission_fees',
            invoiceRef: inv.invoice_no || `INV-ADM-${inv.application_no}`,
            amount: dueAmount,
            currency: inv.currency || website.currency || 'BDT',
            payerName: inv.applicant_name,
            payerEmail: inv.email,
            payerPhone: payment_details.phone || inv.phone,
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
        console.error('Error in POST /pay/admission-fees:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
