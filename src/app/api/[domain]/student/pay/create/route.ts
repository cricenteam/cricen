import { NextResponse } from 'next/server';
import { z } from 'zod';
import pool from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/creator';
import { getStudentSession } from '@/lib/middleware/students';
import { initiatePayment } from '@/lib/tenant-gateways/dispatcher';
import { checkRateLimit } from '@/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

const StudentCreatePaymentSchema = z.object({
  purpose: z.enum(['education_fees', 'exam_fees', 'admission_fees', 'residential_fees', 'other_fees', 'course_fees']).default('education_fees'),
  invoiceRef: z.string().trim().min(1).max(160).nullable().optional(),
  payerName: z.string().trim().max(150).optional().default(''),
  payerEmail: z.string().trim().max(180).optional().default(''),
  payerPhone: z.string().trim().max(40).optional().default(''),
  hostelId: z.preprocess((v) => (v === null || v === undefined || v === '' ? null : Number(v)), z.number().int().positive().nullable().optional()),
  gateway: z.string().trim().max(60).nullable().optional(),
  preferredGateway: z.string().trim().max(60).nullable().optional(),
  gatewayAccountId: z.preprocess((v) => (v === null || v === undefined || v === '' ? null : Number(v)), z.number().int().positive().nullable().optional()),
  callbackUrl: z.string().trim().max(500).nullable().optional(),
  cancelUrl: z.string().trim().max(500).nullable().optional(),
});

function validateSameOriginCallbackUrl(rawUrl: string | null | undefined, origin: string, fallback: string): string | null {
  if (!rawUrl) return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (/^\/[^/]/.test(trimmed)) return `${origin}${trimmed}`;
  try {
    const parsed = new URL(trimmed);
    if (parsed.origin === origin) return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

async function resolveAuthoritativeDueAmount(
  websiteId: number | string,
  purpose: string,
  invoiceRef: string | null,
  studentId: number | null
): Promise<{ found: boolean; amount: number; currency: string; error?: string }> {
  const refs = String(invoiceRef || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (purpose === 'admission_fees') {
    if (refs.length === 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Admission invoice or application reference is required.' };
    }
    const payRes = await pool.query(
      `SELECT p.id, p.amount, p.paid_amount, p.currency, p.payment_status
       FROM website_admission_fee_payments p
       WHERE p.website_id = $1
         AND (p.invoice_no = ANY($2::text[]) OR p.applicant_id::text = ANY($2::text[]))
         AND p.payment_status IN ('pending', 'unpaid', 'failed')
       ORDER BY p.id DESC
       LIMIT 1`,
      [websiteId, refs]
    );
    if (payRes.rows.length > 0) {
      const r = payRes.rows[0];
      const due = Math.max(0, Number(r.amount || 0) - Number(r.paid_amount || 0));
      return { found: true, amount: due, currency: r.currency || 'BDT' };
    }

    const appRes = await pool.query(
      `SELECT a.id, COALESCE(af.amount, 0) AS fee_amount, COALESCE(af.late_fee, 0) AS late_fee,
              COALESCE(af.currency, 'BDT') AS currency, a.status
       FROM website_admission_applicants a
       LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.website_id = a.website_id AND af.status = 'active'
       WHERE a.website_id = $1
         AND (a.application_no = ANY($2::text[]) OR a.id::text = ANY($2::text[]))
       ORDER BY a.id DESC
       LIMIT 1`,
      [websiteId, refs]
    );
    if (appRes.rows.length === 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Admission applicant invoice not found.' };
    }
    const appRow = appRes.rows[0];
    if (['paid', 'completed', 'selected', 'enrolled'].includes(String(appRow.status || '').toLowerCase())) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Admission application fee is already settled.' };
    }
    const due = Math.max(0, Number(appRow.fee_amount || 0) + Number(appRow.late_fee || 0));
    return { found: true, amount: due, currency: appRow.currency || 'BDT' };
  }

  if (purpose === 'education_fees') {
    if (refs.length === 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Education fee invoice reference is required.' };
    }
    const res = await pool.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due,
              MAX(currency) AS currency
       FROM website_education_fee_payments
       WHERE website_id = $1
         AND ($2::bigint IS NULL OR student_id = $2)
         AND (invoice_no = ANY($3::text[]) OR id::text = ANY($3::text[]))
         AND payment_status IN ('unpaid', 'partially_paid', 'failed')`,
      [websiteId, studentId, refs]
    );
    const totalDue = Number(res.rows[0]?.total_due || 0);
    if (totalDue <= 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'No unpaid education fee due found for the specified reference.' };
    }
    return { found: true, amount: totalDue, currency: res.rows[0]?.currency || 'BDT' };
  }

  if (purpose === 'exam_fees') {
    if (refs.length === 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Exam fee invoice reference is required.' };
    }
    const res = await pool.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due,
              MAX(currency) AS currency
       FROM website_exam_fee_payments
       WHERE website_id = $1
         AND ($2::bigint IS NULL OR student_id = $2)
         AND (invoice_no = ANY($3::text[]) OR id::text = ANY($3::text[]))
         AND payment_status IN ('pending', 'unpaid', 'partially_paid', 'failed')`,
      [websiteId, studentId, refs]
    );
    const totalDue = Number(res.rows[0]?.total_due || 0);
    if (totalDue <= 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'No unpaid exam fee due found for the specified reference.' };
    }
    return { found: true, amount: totalDue, currency: res.rows[0]?.currency || 'BDT' };
  }

  if (purpose === 'residential_fees') {
    if (refs.length === 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Residential fee invoice reference is required.' };
    }
    const res = await pool.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due,
              MAX(currency) AS currency
       FROM website_hall_fee_payments
       WHERE website_id = $1
         AND ($2::bigint IS NULL OR student_id = $2)
         AND (invoice_no = ANY($3::text[]) OR id::text = ANY($3::text[]))
         AND payment_status IN ('unpaid', 'partially_paid', 'failed')`,
      [websiteId, studentId, refs]
    );
    let totalDue = Number(res.rows[0]?.total_due || 0);
    let currency = res.rows[0]?.currency || 'BDT';
    if (totalDue <= 0) {
      const allocIds = refs
        .filter((r) => r.startsWith('alloc-'))
        .map((r) => Number(r.replace('alloc-', '')))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (allocIds.length > 0) {
        const allocRes = await pool.query(
          `SELECT COALESCE(SUM(COALESCE(fee_monthly, 0)), 0) AS total_due, MAX(currency) AS currency
           FROM website_hall_seat_allocations
           WHERE website_id = $1 AND id = ANY($2::bigint[]) AND status = 'active'`,
          [websiteId, allocIds]
        );
        totalDue = Number(allocRes.rows[0]?.total_due || 0);
        currency = allocRes.rows[0]?.currency || currency;
      }
    }
    if (totalDue <= 0) {
      return { found: false, amount: 0, currency, error: 'No unpaid residential fee due found.' };
    }
    return { found: true, amount: totalDue, currency };
  }

  if (purpose === 'other_fees') {
    if (refs.length === 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Other fee invoice reference is required.' };
    }
    const res = await pool.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due,
              MAX(currency) AS currency
       FROM website_other_fee_payments
       WHERE website_id = $1
         AND ($2::bigint IS NULL OR student_id = $2)
         AND (invoice_no = ANY($3::text[]) OR id::text = ANY($3::text[]))
         AND payment_status IN ('unpaid', 'partially_paid', 'failed')`,
      [websiteId, studentId, refs]
    );
    const totalDue = Number(res.rows[0]?.total_due || 0);
    if (totalDue <= 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'No unpaid fee due found.' };
    }
    return { found: true, amount: totalDue, currency: res.rows[0]?.currency || 'BDT' };
  }

  if (purpose === 'course_fees') {
    if (refs.length === 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'Course invoice reference is required.' };
    }
    const res = await pool.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(net_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due,
              MAX(currency_code) AS currency
       FROM website_course_payments
       WHERE website_id = $1
         AND (invoice_no = ANY($2::text[]) OR id::text = ANY($2::text[]))
         AND payment_status IN ('unpaid', 'partially_paid')`,
      [websiteId, refs]
    );
    const totalDue = Number(res.rows[0]?.total_due || 0);
    if (totalDue <= 0) {
      return { found: false, amount: 0, currency: 'BDT', error: 'No unpaid course payment found.' };
    }
    return { found: true, amount: totalDue, currency: res.rows[0]?.currency || 'BDT' };
  }

  return { found: false, amount: 0, currency: 'BDT', error: `Unsupported payment purpose: ${purpose}` };
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }
    const studentSession = await getStudentSession(request).catch(() => null);
    if (!studentSession || !studentSession.isActive || !studentSession.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Verified student session required.' }, { status: 401 });
    }
    if (website.is_payment_gateway_allowed === false) {
      return NextResponse.json(
        {
          success: false,
          gatewayNotAllowed: true,
          contactCampus: true,
          error: 'Online payment gateways are not available under this institution plan. Contact campus authority.',
        },
        { status: 403 }
      );
    }

    const clientIp =
      request.headers?.get?.('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers?.get?.('x-real-ip') ||
      'unknown';

    const rl = await checkRateLimit(`website:${website.id}:rl:stu-pay:${studentSession.id}:${clientIp}`, 25, 300);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many payment requests. Please wait a few minutes.' },
        { status: 429 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = StudentCreatePaymentSchema.safeParse(rawBody || {});
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid payment request parameters.' },
        { status: 400 }
      );
    }
    const {
      purpose,
      invoiceRef = null,
      payerName = '',
      payerEmail = '',
      payerPhone = '',
      hostelId = null,
      gateway = null,
      preferredGateway = null,
      gatewayAccountId = null,
      callbackUrl = null,
      cancelUrl = null,
    } = parsed.data;

    const resolvedDue = await resolveAuthoritativeDueAmount(
      website.id,
      String(purpose || 'education_fees'),
      invoiceRef ? String(invoiceRef) : null,
      Number(studentSession.id)
    );

    if (!resolvedDue.found || resolvedDue.amount <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: resolvedDue.error || 'No valid payable balance found for this invoice reference.',
        },
        { status: 400 }
      );
    }

    const origin = new URL(request.url).origin;
    const resolvedParams = context?.params
      ? typeof context.params.then === 'function'
        ? await context.params
        : context.params
      : {};
    const institutionDomain = resolvedParams?.domain || website.domain || website.slug;
    const defaultCallback = `${origin}/api/${institutionDomain}/home/pay/callback`;
    const safeCallbackUrl = validateSameOriginCallbackUrl(callbackUrl, origin, defaultCallback);
    const safeCancelUrl = validateSameOriginCallbackUrl(cancelUrl, origin, defaultCallback);
    if (!safeCallbackUrl || !safeCancelUrl) {
      return NextResponse.json({ success: false, error: 'Invalid callbackUrl or cancelUrl origin.' }, { status: 400 });
    }

    const result = await initiatePayment({
      websiteId: website.id,
      domain: institutionDomain,
      purpose,
      invoiceRef,
      studentId: Number(studentSession.id),
      amount: resolvedDue.amount,
      currency: resolvedDue.currency,
      payerName: payerName || studentSession.name || '',
      payerEmail: payerEmail || studentSession.email || '',
      payerPhone: payerPhone || studentSession.phone || '',
      hostelId: hostelId ? Number(hostelId) : null,
      preferredGateway: preferredGateway || gateway || null,
      gatewayAccountId: gatewayAccountId ? Number(gatewayAccountId) : null,
      isStudentPortal: true,
      applyTransactionFee: true,
      callbackUrl: safeCallbackUrl,
      cancelUrl: safeCancelUrl,
      clientIp,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Payment create error:', err);
    const msg = String(err?.message || 'Payment creation failed.');
    const isNoGateway = /no gateway|not configured/i.test(msg);
    if (isNoGateway) {
      const website = await resolveWebsiteFromRequest(request, context).catch(() => null);
      return NextResponse.json(
        {
          success: false,
          gatewayNotConfigured: true,
          contactCampus: true,
          contactPhone: website?.contact_phone || null,
          contactEmail: website?.contact_email || null,
          error: 'No online payment gateway is configured for this fee. Please contact the campus authority.',
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
