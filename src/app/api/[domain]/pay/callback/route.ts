import { NextResponse } from 'next/server';
import pool from '@/lib/database/db';
import { verifyPaymentResponse } from '@/lib/tenant-gateways/dispatcher';
import { decryptCredentials } from '@/lib/tenant-gateways/crypto';
import { notifyStaffAllowed } from 'src/lib/notifications/service';
import {
    finalizeCourseEnrollmentSettlement,
    dispatchCourseSettlementNotifications,
} from '@/lib/courses/settlement';
async function handleCallback(request: any, domain: any) {
    const client = await pool.connect();
    try {
        const url = new URL(request.url);
        const searchParams = Object.fromEntries(url.searchParams.entries());
        let bodyParams: any = {};
        if (request.method === 'POST') {
            const contentType = request.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
                bodyParams = await request.json().catch(() => ({}));
            }
            else if (contentType.includes('application/x-www-form-urlencoded')) {
                const formData = await request.formData().catch(() => new Map());
                bodyParams = Object.fromEntries(formData.entries());
            }
        }
        const merged = { ...searchParams, ...bodyParams };
        const txId = merged.tx || merged.transaction_record_id;
        const invoiceRef = merged.invoiceRef || merged.invoice_ref || merged.order_id || merged.tran_id;
        const paymentID = merged.paymentID || merged.trxID;
        const valId = merged.val_id;
        const tranId = merged.tran_id;
        const spOrderId = merged.sp_order_id || merged.order_id;
        const sessionId = merged.session_id;
        const paypalToken = merged.token;
        let txRow = null;
        if (txId) {
            const res = await client.query(`SELECT * FROM website_payment_transactions WHERE id = $1`, [txId]);
            if (res.rows.length > 0)
                txRow = res.rows[0];
        }
        if (!txRow && invoiceRef) {
            const res = await client.query(`SELECT * FROM website_payment_transactions WHERE invoice_ref = $1 ORDER BY id DESC LIMIT 1`, [invoiceRef]);
            if (res.rows.length > 0)
                txRow = res.rows[0];
        }
        if (!txRow && tranId) {
            const res = await client.query(`SELECT * FROM website_payment_transactions WHERE invoice_ref LIKE $1 ORDER BY id DESC LIMIT 1`, [`%${tranId}%`]);
            if (res.rows.length > 0)
                txRow = res.rows[0];
        }
        if (!txRow) {
            const redirectUrl = `/${domain}/pay?status=error&message=Transaction+record+not+found`;
            return NextResponse.redirect(new URL(redirectUrl, request.url));
        }
        let credentials: any = {};
        let environment = 'sandbox';
        if (txRow.gateway_account_id) {
            const accRes = await client.query(`SELECT credentials, environment FROM website_payment_gateway_accounts WHERE id = $1`, [txRow.gateway_account_id]);
            if (accRes.rows.length > 0) {
                credentials = decryptCredentials(accRes.rows[0].credentials);
                environment = accRes.rows[0].environment || 'sandbox';
            }
        }
        const verification = await verifyPaymentResponse({
            gatewayCode: txRow.gateway_code,
            credentials,
            environment,
            query: merged,
            body: bodyParams,
            orderId: spOrderId || invoiceRef,
            tranId: tranId,
            paymentId: paymentID,
            sessionId: sessionId,
            valId: valId
        });
        if (verification.success) {
            await client.query('BEGIN');
            await client.query(`UPDATE website_payment_transactions
         SET status = 'paid',
             transaction_id = $1,
             updated_at = NOW()
         WHERE id = $2`, [verification.transactionId || `TX-${Date.now()}`, txRow.id]);
            if (txRow.purpose === 'admission_fees' && txRow.invoice_ref) {
                await client.query(`UPDATE website_admission_applicants
           SET payment_status = 'paid', updated_at = NOW()
           WHERE application_number = $1 OR tracking_number = $1`, [txRow.invoice_ref]).catch(() => { });
            }
            let courseSettlement: any = null;
            if ((txRow.purpose === 'course_fees' || (txRow.invoice_ref || '').startsWith('INV-CRS-')) && txRow.invoice_ref) {
                courseSettlement = await finalizeCourseEnrollmentSettlement(client, {
                    websiteId: txRow.website_id,
                    invoiceNo: txRow.invoice_ref,
                    gatewayCode: txRow.gateway_code,
                    transactionId: verification.transactionId || `TX-${Date.now()}`,
                    gatewayAccountId: txRow.gateway_account_id,
                    paidAmount: Number(txRow.gross_amount || txRow.amount || 0),
                    currency: txRow.currency || 'BDT',
                    rawPayload: merged,
                    notes: `Paid online via ${txRow.gateway_code}`,
                    regenerateFirstTimePassword: true,
                });
            }
            await client.query('COMMIT');
            if (courseSettlement) {
                await dispatchCourseSettlementNotifications(txRow.website_id, courseSettlement, request);
            }
            await notifyStaffAllowed({
                websiteId: txRow.website_id,
                moduleSlugs: ['transactions', 'payment-education-paid', 'payment-exam-paid', 'payment-residence-paid', 'fees', 'fee-accounting'],
                type: 'student_payment',
                title: `Payment Settled (${txRow.invoice_ref || txRow.purpose || 'Fee'})`,
                message: `${txRow.payer_name || 'Payer'} completed payment of ${txRow.currency || 'BDT'} ${txRow.gross_amount || txRow.amount || 0}.`,
                link: '/staff-panel/transactions',
                referenceType: 'website_payment_transaction',
                referenceId: txRow.id,
            });
            const redirectUrl = courseSettlement
                ? `/${domain}/courses/${courseSettlement.course.slug}?payment=success&enrollment=${encodeURIComponent(courseSettlement.enrollment.enrollment_code)}`
                : `/${domain}/pay?tx=${txRow.id}&status=success&amount=${txRow.gross_amount}`;
            return NextResponse.redirect(new URL(redirectUrl, request.url));
        }
        else {
            await client.query(`UPDATE website_payment_transactions SET status = 'failed', updated_at = NOW() WHERE id = $1`, [txRow.id]);
            const redirectUrl = `/${domain}/pay?tx=${txRow.id}&status=failed`;
            return NextResponse.redirect(new URL(redirectUrl, request.url));
        }
    }
    catch (error: any) {
        await client.query('ROLLBACK').catch(() => { });
        const redirectUrl = `/${domain}/pay?status=error&message=${encodeURIComponent(error.message)}`;
        return NextResponse.redirect(new URL(redirectUrl, request.url));
    }
    finally {
        client.release();
    }
}
export async function GET(request: any, { params }: any) {
    const { domain } = await params;
    return handleCallback(request, domain);
}
export async function POST(request: any, { params }: any) {
    const { domain } = await params;
    return handleCallback(request, domain);
}
