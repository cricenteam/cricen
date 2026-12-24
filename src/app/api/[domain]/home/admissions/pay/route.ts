import { NextResponse } from 'next/server';
import pool from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { verifyAdminPaymentAccess, resolveCashCounterAccount } from 'src/lib/database/paymentGateways';
import { creditWebsiteFundTx } from 'src/lib/database/funds';
import { initiatePayment } from 'src/lib/tenant-gateways/dispatcher';
import { notifyAdminAllowed } from 'src/lib/notifications/service';
import { invalidateAdmissionsCache } from 'src/lib/redis/redisClient';

export async function POST(request: any, context: any) {
    const client = await pool.connect();
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const resolvedParams = context?.params
            ? (typeof context.params.then === 'function' ? await context.params : context.params)
            : {};
        const tenantDomain = resolvedParams?.domain || website.domain || website.slug;

        const body = await request.json().catch(() => ({}));
        const { applicant_id, transaction_id = null, gateway_code = '', gateway_account_id = null, payment_details = {} } = body;
        if (!applicant_id) {
            return NextResponse.json({ success: false, error: 'Applicant ID is required.' }, { status: 400 });
        }
        const appId = parseInt(applicant_id, 10);
        const gw = String(gateway_code || '').toLowerCase().trim();

        if (['cash', 'manual', 'offline', 'bank_deposit', 'cheque'].includes(gw)) {
            const auth = await verifyAdminPaymentAccess(request, context, 'fees', 'edit');
            if (!auth.allowed) {
                return NextResponse.json({
                    success: false,
                    error: auth.error || 'Unauthorized: Offline counter settlements require authorized admin or officer credentials.'
                }, { status: auth.status || 401 });
            }
            await client.query('BEGIN');
            const appRes = await client.query(`
              SELECT a.id, a.admission_id, a.application_no, a.applicant_name, a.email, a.phone, a.status,
                     c.title AS circular_title,
                     COALESCE(af.amount, 0) AS fee_amount,
                     COALESCE(af.currency, 'BDT') AS fee_currency,
                     p.id AS payment_id, p.payment_status
              FROM website_admission_applicants a
              JOIN website_admissions c ON a.admission_id = c.id
              LEFT JOIN website_admission_fees af ON af.admission_id = c.id AND af.status = 'active'
              LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id
              WHERE a.id = $1 AND a.website_id = $2
              FOR UPDATE OF a
            `, [appId, website.id]);
            if (appRes.rows.length === 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'Applicant record not found.' }, { status: 404 });
            }
            const applicant = appRes.rows[0];
            if (['paid', 'completed'].includes(String(applicant.payment_status || '').toLowerCase())) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'Admission fee has already been settled.' }, { status: 400 });
            }
            const dueAmount = Number(applicant.fee_amount ?? 0);
            if (dueAmount <= 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'This admission circular has no application fee.' }, { status: 400 });
            }
            const feeCurrency = applicant.fee_currency || 'BDT';
            const txnId = transaction_id || `CASH-ADM-${Date.now()}`;
            const invNo = `INV-ADM-${applicant.application_no}`;
            const collector = auth.actor || { type: 'admin', id: null, name: 'Authorized Counter' };
            const channel = gw === 'bank_deposit' ? 'counter_bank' : gw === 'cheque' ? 'counter_cheque' : 'counter_cash';
            const receiptNo = `RCPT-${Date.now().toString(36).toUpperCase()}`;

            if (applicant.payment_id) {
                await client.query(`
                  UPDATE website_admission_fee_payments
                  SET payment_status = 'paid',
                      paid_amount = $1,
                      gateway_code = $2,
                      amount = $1,
                      currency = $3,
                      transaction_id = $4,
                      paid_date = CURRENT_TIMESTAMP,
                      collected_by_type = $5,
                      collected_by_id = $6,
                      collected_by_name = $7,
                      collection_channel = $8,
                      counter_receipt_no = $9,
                      notes = $10,
                      updated_at = CURRENT_TIMESTAMP
                  WHERE id = $11
                `, [dueAmount, gw, feeCurrency, txnId, collector.type, collector.id, collector.name, channel, receiptNo, `Collected at counter by ${collector.name} (${collector.type})`, applicant.payment_id]);
            } else {
                await client.query(`
                  INSERT INTO website_admission_fee_payments (
                    website_id, applicant_id, admission_id, gateway_code, amount, paid_amount, currency,
                    transaction_id, payment_status, paid_date, invoice_no,
                    collected_by_type, collected_by_id, collected_by_name, collection_channel, counter_receipt_no, notes
                  ) VALUES (
                    $1, $2, $3, $4, $5, $5, $6,
                    $7, 'paid', CURRENT_TIMESTAMP, $8,
                    $9, $10, $11, $12, $13, $14
                  )
                `, [
                    website.id, appId, applicant.admission_id, gw, dueAmount, feeCurrency,
                    txnId, invNo, collector.type, collector.id, collector.name, channel, receiptNo,
                    `Collected at counter by ${collector.name} (${collector.type})`
                ]);
            }

            await client.query(`
              UPDATE website_admission_applicants
              SET status = 'paid', updated_at = CURRENT_TIMESTAMP
              WHERE id = $1 AND website_id = $2
            `, [appId, website.id]);

            const cashAcc = await resolveCashCounterAccount(client, website.id, 'admission_fees', gateway_account_id || null, feeCurrency);
            let cashBalAfter: number | null = null;
            if (cashAcc && dueAmount > 0) {
                const updBal = await client.query(
                    `UPDATE website_payment_gateway_accounts
                     SET available_balance = COALESCE(available_balance, 0) + $1, updated_at = NOW()
                     WHERE id = $2 AND website_id = $3
                     RETURNING available_balance`,
                    [dueAmount, cashAcc.id, website.id]
                );
                cashBalAfter = Number(updBal.rows[0]?.available_balance || 0);
            }

            const txRow = await client.query(`
              INSERT INTO website_payment_transactions (
                website_id, gateway_account_id, gateway_code, purpose, invoice_ref,
                payer_name, payer_email, payer_phone, gross_amount, amount, merchant_net_amount, currency,
                environment, transaction_id, gateway_reference, status, validation_status,
                collected_by_type, collected_by_id, collected_by_name, collection_channel, counter_receipt_no,
                paid_at, verified_at, validated_at, notes
              ) VALUES (
                $1, $2, $3, 'admission_fees', $4,
                $5, $6, $7, $8, $8, $8, $9,
                'live', $10, $11, 'completed', 'valid',
                $12, $13, $14, $15, $16,
                NOW(), NOW(), NOW(), $17
              )
              RETURNING id
            `, [
                website.id, cashAcc?.id || null,
                cashAcc?.gateway_code === 'cash_counter' && gw === 'cash' ? 'cash_counter' : gw,
                invNo, applicant.applicant_name, applicant.email, applicant.phone,
                dueAmount, feeCurrency, txnId, 'COUNTER-DESK',
                collector.type, collector.id, collector.name, channel, receiptNo,
                `Counter settlement by ${collector.name} (${collector.type}) for ${applicant.application_no}`
            ]);

            const txId = txRow.rows[0]?.id || null;
            const creditedFund = await creditWebsiteFundTx(client, {
                websiteId: website.id,
                fundId: body.fund_id ? Number(body.fund_id) : null,
                gatewayAccountId: cashAcc?.id || null,
                purpose: 'admission_fees',
                amount: dueAmount,
                currency: feeCurrency,
                idempotencyKey: txId ? `pay_tx:${txId}` : `adm_ctr:${receiptNo}`,
                paymentTransactionId: txId,
                title: `Admission Fee Counter — ${applicant.applicant_name} (${applicant.application_no})`,
                vendorOrPayer: applicant.applicant_name,
                referenceNo: receiptNo,
                notes: `Counter settlement by ${collector.name}`,
                createdByAdminId: collector.type === 'admin' ? collector.id : null,
                createdByName: collector.name,
            });
            if (creditedFund?.id && txId) {
                await client.query(`UPDATE website_payment_transactions SET fund_id = $1 WHERE id = $2`, [creditedFund.id, txId]);
            }

            if (cashAcc && dueAmount > 0 && cashBalAfter !== null) {
                await client.query(
                    `INSERT INTO website_merchant_payout_ledger (
                        website_id, gateway_account_id, fund_id, entry_type, category, amount, balance_after,
                        currency, reference_type, reference_id, description, created_by_type, created_by_id
                     ) VALUES ($1,$2,$3,'credit','counter_collection',$4,$5,$6,'website_payment_transaction',$7,$8,$9,$10)`,
                    [
                        website.id,
                        cashAcc.id,
                        creditedFund?.id || null,
                        dueAmount,
                        cashBalAfter,
                        feeCurrency,
                        txId,
                        `Admission counter payment ${applicant.application_no} [${receiptNo}] by ${collector.name}`,
                        collector.type,
                        collector.id,
                    ]
                );
            }
            await client.query('COMMIT');

            await notifyAdminAllowed({
                websiteId: website.id,
                moduleSlugs: ['transactions', 'fees-admissions', 'admission-applicants', 'fees', 'finance-counter'],
                excludeAdminId: auth.adminSession?.admin_id || auth.adminSession?.id || null,
                type: 'admission_payment',
                title: `Admission Fee Paid (${applicant.application_no})`,
                message: `${applicant.applicant_name} paid ${feeCurrency} ${dueAmount} via counter (${collector.name}).`,
                link: '/admin-panel/transactions',
                referenceType: 'website_payment',
                referenceId: txnId,
            });
            await invalidateAdmissionsCache(website.id);
            return NextResponse.json({
                success: true,
                message: 'Admission fee recorded as PAID via Counter Desk.',
                applicant_id: appId,
                status: 'paid',
                payment_status: 'paid',
                transaction_id: txnId,
                receipt_no: receiptNo,
                next_step: 'upload'
            });
        }

        const appRes = await client.query(`
          SELECT a.id, a.admission_id, a.application_no, a.applicant_name, a.email, a.phone,
                 COALESCE(af.amount, 0) AS fee_amount,
                 COALESCE(af.currency, 'BDT') AS fee_currency,
                 p.invoice_no, p.payment_status
          FROM website_admission_applicants a
          JOIN website_admissions c ON a.admission_id = c.id
          LEFT JOIN website_admission_fees af ON af.admission_id = c.id AND af.status = 'active'
          LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id
          WHERE a.id = $1 AND a.website_id = $2
          LIMIT 1
        `, [appId, website.id]);
        if (appRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Applicant record not found.' }, { status: 404 });
        }
        const applicant = appRes.rows[0];
        if (['paid', 'completed'].includes(String(applicant.payment_status || '').toLowerCase())) {
            return NextResponse.json({ success: false, error: 'Admission fee has already been settled.' }, { status: 400 });
        }
        const dueAmount = Number(applicant.fee_amount ?? 0);
        if (dueAmount <= 0) {
            return NextResponse.json({ success: false, error: 'This admission circular does not require an online application fee.' }, { status: 400 });
        }
        const origin = new URL(request.url).origin;
        const result = await initiatePayment({
            websiteId: website.id,
            domain: tenantDomain,
            purpose: 'admission_fees',
            invoiceRef: applicant.invoice_no || `INV-ADM-${applicant.application_no}`,
            amount: dueAmount,
            currency: applicant.fee_currency || website.currency || 'BDT',
            payerName: applicant.applicant_name,
            payerEmail: applicant.email,
            payerPhone: payment_details.phone || applicant.phone,
            preferredGateway: gw || null,
            gatewayAccountId: gateway_account_id ? Number(gateway_account_id) : null,
            isPublicCheckout: true,
            applyTransactionFee: true,
            callbackUrl: `${origin}/api/${tenantDomain}/home/pay/callback`,
            cancelUrl: `${origin}/${tenantDomain}/pay?payment=cancelled`,
        });
        return NextResponse.json(result);
    }
    catch (error: any) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('Error in admission pay route:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    finally {
        client.release();
    }
}
