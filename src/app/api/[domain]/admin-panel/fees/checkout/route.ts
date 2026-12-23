import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, getCreatorSession } from 'src/lib/middleware/creator';
import { getAdminSession } from 'src/lib/middleware/admin';
import { getOfficerSession } from 'src/lib/middleware/officer';
import { getStudentSession } from 'src/lib/middleware/students';
import { authenticateApplicant } from 'src/lib/middleware/applicant';
import { resolveGatewayRouteForTask, initiatePaymentForPurpose } from 'src/lib/database/paymentGateways';

function isSafeReturnUrl(urlStr: string, origin: string): boolean {
    if (!urlStr) return true;
    if (/^\/[^/]/.test(urlStr)) return true;
    try {
        const parsed = new URL(urlStr);
        return parsed.origin === origin;
    } catch {
        return false;
    }
}

export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        if (website.is_payment_gateway_allowed === false) {
            return NextResponse.json({
                success: false,
                gatewayNotAllowed: true,
                contactCampus: true,
                error: 'Online payment gateways are not available under this institution plan. Contact campus authority.',
            }, { status: 403 });
        }

        const [admin, officer, creator, student, applicant] = await Promise.all([
            getAdminSession(request).catch(() => null),
            getOfficerSession(request).catch(() => null),
            getCreatorSession(request).catch(() => null),
            getStudentSession(request).catch(() => null),
            authenticateApplicant(request, website.id).catch(() => null),
        ]);
        const isPrivilegeActor = Boolean(admin || officer || creator);
        if (!isPrivilegeActor && !student && !applicant) {
            return NextResponse.json({ success: false, error: 'Authentication required to initiate fee checkout.' }, { status: 401 });
        }

        const body = await request.json().catch(() => ({}));
        const { purpose = 'education_fees', hostel_id, gateway_account_id, amount, currency, invoice_ref, student_id, payer = {}, return_url } = body;

        const reqOrigin = new URL(request.url).origin;
        if (return_url && !isSafeReturnUrl(String(return_url), reqOrigin)) {
            return NextResponse.json({ success: false, error: 'Invalid return_url origin.' }, { status: 400 });
        }

        let authoritativeAmount = isPrivilegeActor && amount !== undefined && amount !== null && amount !== ''
            ? parseFloat(String(amount))
            : 0;
        let authoritativeCurrency = String(currency || website.currency || 'BDT').toUpperCase().trim();
        const scopedStudentId = student ? student.id : (student_id || null);

        if (!isPrivilegeActor || (invoice_ref && (!Number.isFinite(authoritativeAmount) || authoritativeAmount <= 0))) {
            const ref = String(invoice_ref || '').trim();
            if (!ref) {
                return NextResponse.json({ success: false, error: 'Invoice reference is required for checkout.' }, { status: 400 });
            }
            const tableMap: Record<string, { table: string; unpaid: string }> = {
                education_fees: { table: 'website_education_fee_payments', unpaid: `('unpaid', 'partially_paid', 'failed')` },
                exam_fees: { table: 'website_exam_fee_payments', unpaid: `('pending', 'unpaid', 'partially_paid', 'failed')` },
                residential_fees: { table: 'website_hall_fee_payments', unpaid: `('unpaid', 'partially_paid', 'failed')` },
                other_fees: { table: 'website_other_fee_payments', unpaid: `('unpaid', 'partially_paid', 'failed')` },
            };
            if (tableMap[purpose]) {
                const cfg = tableMap[purpose];
                const invRes = await queryDb(
                    `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount,0) + COALESCE(fine_amount,0) - COALESCE(paid_amount,0))), 0) AS due, MAX(currency) AS cur
                     FROM ${cfg.table}
                     WHERE website_id = $1 AND ($2::bigint IS NULL OR student_id = $2)
                       AND (invoice_no = $3 OR id::text = $3)
                       AND payment_status IN ${cfg.unpaid}`,
                    [website.id, scopedStudentId, ref]
                );
                authoritativeAmount = Number(invRes.rows[0]?.due || 0);
                authoritativeCurrency = invRes.rows[0]?.cur || authoritativeCurrency;
            } else if (purpose === 'admission_fees') {
                const invRes = await queryDb(
                    `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount,0) - COALESCE(paid_amount,0))), 0) AS due, MAX(currency) AS cur
                     FROM website_admission_fee_payments
                     WHERE website_id = $1 AND (invoice_no = $2 OR applicant_id::text = $2)
                       AND payment_status IN ('pending', 'unpaid', 'failed')`,
                    [website.id, ref]
                );
                authoritativeAmount = Number(invRes.rows[0]?.due || 0);
                authoritativeCurrency = invRes.rows[0]?.cur || authoritativeCurrency;
            } else if (purpose === 'course_fees') {
                const invRes = await queryDb(
                    `SELECT COALESCE(SUM(GREATEST(0, COALESCE(net_amount,0) - COALESCE(paid_amount,0))), 0) AS due, MAX(currency_code) AS cur
                     FROM website_course_payments
                     WHERE website_id = $1 AND (invoice_no = $2 OR id::text = $2)
                       AND payment_status IN ('unpaid', 'partially_paid')`,
                    [website.id, ref]
                );
                authoritativeAmount = Number(invRes.rows[0]?.due || 0);
                authoritativeCurrency = invRes.rows[0]?.cur || authoritativeCurrency;
            }
        }

        if (isNaN(authoritativeAmount) || authoritativeAmount <= 0) {
            return NextResponse.json({ success: false, error: 'A valid payable invoice amount greater than zero is required.' }, { status: 400 });
        }
        const resolvedParams = context?.params
            ? typeof context.params.then === 'function'
                ? await context.params
                : context.params
            : {};
        const institutionDomain = resolvedParams?.domain || website.subdomain || website.domain;
        const result = await initiatePaymentForPurpose({
            websiteId: website.id,
            domain: institutionDomain,
            purpose,
            hostelId: hostel_id ? parseInt(hostel_id, 10) : null,
            gatewayAccountId: isPrivilegeActor && gateway_account_id ? parseInt(gateway_account_id, 10) : null,
            amount: authoritativeAmount,
            currency: authoritativeCurrency,
            invoiceRef: invoice_ref,
            studentId: scopedStudentId,
            payer,
            returnUrl: return_url || '',
            applyTransactionFee: !isPrivilegeActor,
        });
        return NextResponse.json({
            success: true,
            message: `Payment initiated via assigned ${result.gateway.name} account [${result.gateway.account_name}].`,
            checkout_url: result.checkout_url,
            transaction_id: result.transaction_id,
            gateway_reference: result.gateway_reference,
            gateway: result.gateway,
            transaction: result.transaction
        });
    }
    catch (error: any) {
        console.error('Error in POST /fees/checkout:', error);
        const msg = String(error?.message || 'Checkout failed.');
        if (/no .*payment gateway|not configured/i.test(msg)) {
            return NextResponse.json({
                success: false,
                gatewayNotConfigured: true,
                contactCampus: true,
                error: msg,
            }, { status: 503 });
        }
        return NextResponse.json({ success: false, error: msg }, { status: 500 });
    }
}
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const [admin, officer, creator] = await Promise.all([
            getAdminSession(request).catch(() => null),
            getOfficerSession(request).catch(() => null),
            getCreatorSession(request).catch(() => null),
        ]);
        if (!admin && !officer && !creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Admin, officer, or creator access required.' }, { status: 401 });
        }
        if (website.is_payment_gateway_allowed === false) {
            return NextResponse.json({
                success: false,
                configured: false,
                gateway_not_allowed: true,
                message: 'No gateway found. Contact the counter.',
            });
        }
        const { searchParams } = new URL(request.url);
        const purpose = searchParams.get('purpose') || 'education_fees';
        const hostelId = searchParams.get('hostel_id') ? parseInt(searchParams.get('hostel_id') || '', 10) : null;
        const route = await resolveGatewayRouteForTask(website.id, purpose, { hostelId });
        if (!route) {
            return NextResponse.json({
                success: false,
                configured: false,
                message: `No active payment gateway account is assigned for '${purpose}'.`
            });
        }
        return NextResponse.json({
            success: true,
            configured: true,
            purpose,
            gateway: {
                code: route.gateway_code,
                name: route.gateway_name,
                account_name: route.account_name,
                account_number: route.account_number,
                environment: route.environment,
                currency: route.currency,
                logo_icon: route.logo_icon,
                source: route.source
            }
        });
    }
    catch (error: any) {
        console.error('Error in GET /fees/checkout:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
