import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb, pool } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { fetchAssignedGatewaysForPurpose } from 'src/lib/database/paymentGateways';
import { checkRateLimit } from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

const AdmDetailPostSchema = z.object({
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
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-adm-id:${ip}`, 30, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many requests. Please wait a few minutes.' }, { status: 429 });
        }
        const { id } = await context.params;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Missing applicant ID.' }, { status: 400 });
        }
        const sanitizedGateways = await fetchAssignedGatewaysForPurpose(website.id, 'admission_fees');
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
          CAST(a.id AS TEXT) = $2 OR
          a.application_no = $2
        )
      LIMIT 1
    `, [website.id, id]);
        if (appRes.rows.length === 0) {
            return NextResponse.json({
                success: false,
                error: `Applicant record #${id} not found.`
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
      ORDER BY p.id DESC LIMIT 1
    `, [website.id, applicant.id]);
        let invoice = feeRes.rows[0] || null;
        if (!invoice) {
            const defaultAmount = Number(applicant.fee_amount ?? 0);
            invoice = {
                id: `adm-${applicant.id}`,
                applicant_id: applicant.id,
                invoice_no: `INV-ADM-${applicant.application_no}`,
                title: `Admission Application Fee — ${applicant.circular_title}`,
                amount: defaultAmount,
                net_due: defaultAmount,
                currency: applicant.fee_currency || 'BDT',
                payment_status: defaultAmount <= 0 || ['paid', 'fee_paid', 'completed'].includes(String(applicant.status || '').toLowerCase()) ? 'paid' : 'pending'
            };
        }
        else {
            invoice = {
                ...invoice,
                category: 'admission_fees',
                category_label: 'Admission Application Fee',
                amount: parseFloat(invoice.amount),
                net_due: parseFloat(invoice.net_due)
            };
        }
        return NextResponse.json({
            success: true,
            applicant,
            invoice,
            dues: { admission: [invoice] },
            summary: {
                total_unpaid_items: ['paid', 'completed'].includes(String(invoice.payment_status || '').toLowerCase()) ? 0 : 1,
                total_due_amount: ['paid', 'completed'].includes(String(invoice.payment_status || '').toLowerCase()) ? 0 : invoice.net_due,
                currency: applicant.fee_currency || 'BDT'
            },
            available_gateways: sanitizedGateways
        });
    }
    catch (error: any) {
        console.error('Error in GET /pay/admission-fees/[id]:', error);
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
        const { id } = resolvedParams;
        const tenantDomain = resolvedParams?.domain || website.domain || website.slug;
        const ip = String(request.headers?.get?.('x-forwarded-for') || request.headers?.get?.('x-real-ip') || 'unknown').split(',')[0].trim() || 'unknown';
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-adm-id-post:${ip}`, 25, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many payment attempts. Please wait a few minutes.' }, { status: 429 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = AdmDetailPostSchema.safeParse(rawBody || {});
        if (!parsed.success) {
            return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid admission fee payment parameters.' }, { status: 400 });
        }
        const { gateway_code, gateway_account_id, payment_details = {} } = parsed.data;
        const gw = String(gateway_code).toLowerCase().trim();
        if (['cash', 'manual', 'offline', 'bank_deposit', 'cheque'].includes(gw)) {
            return NextResponse.json({
                success: false,
                error: 'Counter settlements must be recorded from the Admin/Officer Counter Desk.'
            }, { status: 403 });
        }
        const appRes = await queryDb(`
          SELECT a.id, a.application_no, a.applicant_name, a.email, a.phone, a.status,
                 COALESCE(af.amount, 0) AS fee_amount,
                 COALESCE(af.currency, 'BDT') AS fee_currency,
                 p.invoice_no, p.payment_status
          FROM website_admission_applicants a
          LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
          LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id
          WHERE a.website_id = $1 AND (CAST(a.id AS TEXT) = $2 OR a.application_no = $2)
          ORDER BY p.id DESC LIMIT 1
        `, [website.id, id]);
        if (appRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: `Applicant record #${id} not found.` }, { status: 404 });
        }
        const app = appRes.rows[0];
        if (['paid', 'completed'].includes(String(app.payment_status || '').toLowerCase())) {
            return NextResponse.json({ success: false, error: 'Admission fee has already been settled.' }, { status: 400 });
        }
        const dueAmount = Number(app.fee_amount ?? 0);
        if (dueAmount <= 0) {
            return NextResponse.json({ success: false, error: 'No application fee is due for this circular.' }, { status: 400 });
        }
        const { initiatePayment } = await import('@/lib/tenant-gateways/dispatcher');
        const origin = new URL(request.url).origin;
        const result = await initiatePayment({
            websiteId: website.id,
            domain: tenantDomain,
            purpose: 'admission_fees',
            invoiceRef: app.invoice_no || `INV-ADM-${app.application_no}`,
            amount: dueAmount,
            currency: app.fee_currency || website.currency || 'BDT',
            payerName: app.applicant_name,
            payerEmail: app.email,
            payerPhone: payment_details.phone || app.phone,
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
        console.error('Error in POST /pay/admission-fees/[id]:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
