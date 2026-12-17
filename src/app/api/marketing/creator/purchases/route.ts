import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    assertAllowedPaystationCurrency,
    getAllowedPaystationCurrencies,
    upsertUnpaidPackageOrder,
    getPublicMerchantGatewayStatus,
    resolveAuthoritativePackagePricing,
} from 'src/lib/paystation/gateway';
import {
    activateZeroBalancePackageOrder,
    getCreatorTrialState,
    isTrialPackage,
} from 'src/lib/packages/trialService';
export async function GET(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        const creatorIdParam = searchParams.get('creatorId');
        const purchaseIdParam = searchParams.get('id');
        const creatorId = Number(sessionCreator.id);
        if (creatorIdParam && Number(creatorIdParam) !== creatorId) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        if (purchaseIdParam) {
            const singleRes = await queryDb(`SELECT pu.id, pu.creator_id, pu.package_id, pu.website_id, pu.promo_id,
                pu.purchase_code, pu.billing_cycle, pu.currency, pu.base_amount, pu.discount_amount,
                pu.tax_amount, pu.total_amount, pu.status, pu.period_start, pu.period_end,
                pu.invoice_pdf_url, pu.created_at, pu.updated_at,
                p.name AS package_name, 
                p.slug AS package_slug, 
                p.description AS package_description,
                1 AS max_websites,
                pay.id AS payment_id,
                pay.status AS payment_status, 
                pay.transaction_id,
                pay.payment_method,
                pay.amount AS payment_amount,
                pay.currency AS payment_currency,
                (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS amount_in_cents
         FROM purchases pu
         LEFT JOIN packages p ON pu.package_id = p.id
         LEFT JOIN payments pay ON pay.purchase_id = pu.id
         WHERE pu.id = $1 AND pu.creator_id = $2
         LIMIT 1`, [Number(purchaseIdParam), creatorId]);
            if (singleRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Purchase not found.' }, { status: 404 });
            }
            const allowedCurrencies = await getAllowedPaystationCurrencies();
            const gatewayStatus = getPublicMerchantGatewayStatus(allowedCurrencies);
            return NextResponse.json({
                success: true,
                purchase: singleRes.rows[0],
                merchantConfigured: gatewayStatus.merchantConfigured,
                allowedCurrencies,
                mode: gatewayStatus.mode,
                supportPath: `/creator/${creatorId}/tickets`,
            });
        }
        const res = await queryDb(`SELECT pu.id, pu.creator_id, pu.package_id, pu.website_id, pu.promo_id,
              pu.purchase_code, pu.billing_cycle, pu.currency, pu.base_amount, pu.discount_amount,
              pu.tax_amount, pu.total_amount, pu.status, pu.period_start, pu.period_end,
              pu.invoice_pdf_url, pu.created_at, pu.updated_at,
              p.name AS package_name, 
              p.slug AS package_slug, 
              1 AS max_websites,
              pay.id AS payment_id,
              pay.status AS payment_status, 
              pay.transaction_id,
              pay.payment_method,
              pay.payment_date,
              pay.created_at AS payment_created_at,
              COALESCE(pay.currency, pu.currency, 'BDT') AS payment_currency,
              COALESCE(pay.amount, pu.total_amount, 0) AS payment_amount,
              (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS amount_in_cents
       FROM purchases pu
       LEFT JOIN packages p ON pu.package_id = p.id
       LEFT JOIN LATERAL (
         SELECT id, status, transaction_id, payment_method, payment_date, created_at, currency, amount
         FROM payments
         WHERE purchase_id = pu.id
         ORDER BY id DESC
         LIMIT 1
       ) pay ON TRUE
       WHERE pu.creator_id = $1
       ORDER BY pu.id DESC`, [creatorId]).catch(() => ({ rows: [] }));
        const allowedCurrencies = await getAllowedPaystationCurrencies();
        const gatewayStatus = getPublicMerchantGatewayStatus(allowedCurrencies);
        return NextResponse.json({
            success: true,
            purchases: res.rows,
            merchantConfigured: gatewayStatus.merchantConfigured,
            allowedCurrencies,
            mode: gatewayStatus.mode,
            supportPath: `/creator/${creatorId}/tickets`,
        });
    }
    catch (error: any) {
        console.error('Purchases GET API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function handlePurchasesAction(body: any, sessionCreator: any) {
    if (!sessionCreator?.id) {
        return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }
    const { action } = body;
    const creatorId = Number(sessionCreator.id);
    if (body.creatorId && Number(body.creatorId) !== creatorId) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
    if (action === 'create_order' || !action) {
        const packageId = Number(body.packageId);
        const subscriptionId = body.subscriptionId ? Number(body.subscriptionId) : null;
        const websiteId = body.websiteId ? Number(body.websiteId) : null;
        const rawMethod = String(body.paymentMethod || 'paystation').toLowerCase();
        const paymentMethod = rawMethod === 'sslcommerz' ? 'paystation' : rawMethod;
        const billingCycle: 'monthly' | 'yearly' = (body.billingInterval || body.billingCycle || 'monthly').toLowerCase() === 'yearly' ? 'yearly' : 'monthly';
        const subdomain = (body.subdomain || '').trim().toLowerCase();
        const websiteName = (body.websiteName || '').trim();
        const promoCode = body.promoCode ? String(body.promoCode).trim().toUpperCase() : null;
        const notes = body.notes || '';
        if (!packageId) {
            return NextResponse.json({ success: false, error: 'Package ID is required' }, { status: 400 });
        }
        const pkgRes = await queryDb('SELECT * FROM packages WHERE id = $1 AND is_active = TRUE LIMIT 1', [packageId]);
        const pkg = pkgRes.rows[0];
        if (!pkg) {
            return NextResponse.json({ success: false, error: 'Selected package does not exist or is inactive' }, { status: 404 });
        }
        const trialPkg = isTrialPackage(pkg);
        if (trialPkg) {
            if (subscriptionId) {
                return NextResponse.json({
                    success: false,
                    code: 'TRIAL_UPGRADE_ONLY',
                    error: 'You cannot switch or upgrade an existing subscription to a free trial package. Please choose a paid plan.',
                }, { status: 403 });
            }
            const trialState = await getCreatorTrialState(creatorId);
            if (!trialState.isEligibleForTrial) {
                return NextResponse.json({
                    success: false,
                    code: 'TRIAL_ALREADY_USED',
                    error: 'Your one-time free trial has already been used. Please choose a paid plan to upgrade.',
                }, { status: 403 });
            }
        }
        const effectiveCycle: 'monthly' | 'yearly' | 'trial' = trialPkg ? 'trial' : billingCycle;
        const { currency } = trialPkg
            ? { currency: 'BDT' }
            : await assertAllowedPaystationCurrency(body.currency || 'BDT');
        const rawPricing = resolveAuthoritativePackagePricing({
            pkg,
            currency,
            billingCycle: effectiveCycle,
            promo: null,
        });
        const baseAmount = rawPricing.baseAmount;
        let promoId: number | null = null;
        let discountAmount = 0;
        if (promoCode) {
            const promoRes = await queryDb(`SELECT * FROM promos WHERE UPPER(code) = UPPER($1) AND is_active = TRUE LIMIT 1`, [promoCode]);
            const promo = promoRes.rows[0];
            if (!promo) {
                return NextResponse.json({ success: false, error: 'Invalid or disabled promo code.' }, { status: 400 });
            }
            const now = new Date();
            if ((promo.start_date && new Date(promo.start_date) > now) || (promo.ending_date && new Date(promo.ending_date) < now)) {
                return NextResponse.json({ success: false, error: 'This promo code is not currently valid or has expired.' }, { status: 400 });
            }
            if (promo.max_total_uses !== null && promo.max_total_uses !== undefined) {
                const totalUsageRes = await queryDb(
                    `SELECT COUNT(*)::int AS count FROM promo_usages pu LEFT JOIN payments pay ON pay.id = pu.payment_id WHERE pu.promo_id = $1 AND (pay.id IS NULL OR LOWER(pay.status) IN ('successful', 'completed', 'paid'))`,
                    [promo.id]
                );
                if (Number(totalUsageRes.rows[0]?.count || 0) >= Number(promo.max_total_uses)) {
                    return NextResponse.json({ success: false, error: 'This promo code has reached its global usage limit.' }, { status: 400 });
                }
            }
            const userUsageRes = await queryDb(
                `SELECT COUNT(*)::int AS count FROM promo_usages pu LEFT JOIN payments pay ON pay.id = pu.payment_id WHERE pu.promo_id = $1 AND pu.creator_id = $2 AND (pay.id IS NULL OR LOWER(pay.status) IN ('successful', 'completed', 'paid'))`,
                [promo.id, creatorId]
            );
            if (Number(userUsageRes.rows[0]?.count || 0) >= Number(promo.max_uses_per_creator || 1)) {
                return NextResponse.json({ success: false, error: 'You have reached the usage limit for this promo code.' }, { status: 400 });
            }
            promoId = Number(promo.id);
            discountAmount = Number(((baseAmount * Number(promo.discount_percentage || 0)) / 100).toFixed(2));
        }
        const totalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
        const purchaseNotes = notes || `Package checkout (${pkg.name}${subdomain ? ` - ${subdomain}` : ''}${websiteName ? ` / ${websiteName}` : ''})`;
        if (totalAmount === 0 && Boolean(body.activateZeroBalance)) {
            const activated = await activateZeroBalancePackageOrder({
                creatorId,
                packageId,
                subscriptionId,
                websiteId,
                promoId,
                baseAmount,
                discountAmount,
                billingCycle: effectiveCycle,
                notes: purchaseNotes,
            });
            return NextResponse.json({
                success: true,
                zeroBalance: true,
                activated: true,
                isTrial: trialPkg,
                paymentId: activated.payment.id,
                purchaseId: activated.purchase.id,
                subscriptionId: activated.subscription?.id || null,
                payment: activated.payment,
                purchase: activated.purchase,
                subscription: activated.subscription,
                package: pkg,
                redirectUrl: `/creator/${creatorId}/subscription`,
                message: trialPkg ? 'Free trial activated successfully.' : 'Order activated with zero balance.',
            });
        }
        const creatorRes = await queryDb(`SELECT email, phone FROM creators WHERE id = $1 LIMIT 1`, [creatorId]);
        const creatorRow = creatorRes.rows[0] || {};
        const { purchase, payment, overwritten } = await upsertUnpaidPackageOrder({
            creatorId,
            packageId,
            subscriptionId,
            websiteId,
            billingCycle: effectiveCycle,
            currency,
            baseAmount,
            discountAmount,
            totalAmount,
            promoId,
            paymentMethod: totalAmount === 0 ? 'free' : paymentMethod,
            payerEmail: creatorRow.email || null,
            payerPhone: creatorRow.phone || null,
            notes: purchaseNotes,
        });
        const gatewayStatus = getPublicMerchantGatewayStatus();
        return NextResponse.json({
            success: true,
            overwritten,
            zeroBalance: totalAmount === 0,
            isTrial: trialPkg,
            merchantConfigured: gatewayStatus.merchantConfigured,
            supportPath: `/creator/${creatorId}/tickets`,
            message: overwritten ? 'Updated your existing unpaid order. Ready for payment.' : 'Order created successfully. Ready for payment.',
            purchase: {
                ...purchase,
                payment_id: payment.id,
            },
            payment: {
                ...payment,
                purchase_id: purchase.id,
            },
            package: pkg,
        });
    }
    if (action === 'delete_purchase') {
        const purchaseId = Number(body.purchaseId || body.id);
        if (!purchaseId) {
            return NextResponse.json({ success: false, error: 'Purchase ID is required' }, { status: 400 });
        }
        return await deleteUnpaidPurchaseResponse(purchaseId, creatorId);
    }
    if (action === 'update_status') {
        const { purchaseId, status } = body;
        if (!purchaseId || !status) {
            return NextResponse.json({ success: false, error: 'Purchase ID and status required' }, { status: 400 });
        }
        if (String(status).toLowerCase() !== 'cancelled') {
            return NextResponse.json({ success: false, error: 'Creators can only cancel pending orders.' }, { status: 403 });
        }
        const res = await queryDb("UPDATE purchases SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND creator_id = $2 AND status = 'pending' RETURNING *", [Number(purchaseId), creatorId]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Pending purchase not found or cannot be cancelled' }, { status: 404 });
        }
        return NextResponse.json({ success: true, purchase: res.rows[0] });
    }
    return NextResponse.json({ success: false, error: `Unknown purchases action: ${action}` }, { status: 400 });
}
export async function deleteUnpaidPurchaseResponse(purchaseId: number, creatorId: number) {
    try {
        const result = await withTransaction(async (txQuery) => {
            const puRes = await txQuery(
                `SELECT id, creator_id, status FROM purchases WHERE id = $1 AND creator_id = $2 FOR UPDATE`,
                [purchaseId, creatorId]
            );
            if (puRes.rows.length === 0) {
                return { status: 404, error: 'Purchase not found' };
            }
            const purchase = puRes.rows[0];
            if (String(purchase.status || '').toLowerCase() === 'completed') {
                return { status: 403, error: 'Paid or completed purchases cannot be deleted.' };
            }

            const paidCheck = await txQuery(
                `SELECT id, status FROM payments WHERE purchase_id = $1 FOR UPDATE`,
                [purchaseId]
            );
            const hasPaidPayment = paidCheck.rows.some((p: any) =>
                ['successful', 'completed', 'paid'].includes(String(p.status || '').toLowerCase())
            );
            if (hasPaidPayment) {
                return { status: 403, error: 'Paid purchases cannot be deleted.' };
            }

            const subCheck = await txQuery(
                `SELECT id FROM subscriptions WHERE purchase_id = $1 LIMIT 1`,
                [purchaseId]
            );
            if (subCheck.rows.length > 0) {
                return { status: 403, error: 'Purchases linked to a subscription cannot be deleted.' };
            }

            await txQuery(
                `DELETE FROM promo_usages WHERE purchase_id = $1 OR payment_id IN (SELECT id FROM payments WHERE purchase_id = $1)`,
                [purchaseId]
            );
            await txQuery(
                `DELETE FROM payments WHERE purchase_id = $1 AND creator_id = $2 AND status NOT IN ('successful', 'completed', 'paid')`,
                [purchaseId, creatorId]
            );
            await txQuery(
                `DELETE FROM purchases WHERE id = $1 AND creator_id = $2`,
                [purchaseId, creatorId]
            );
            return { status: 200 };
        });

        if (result.status !== 200) {
            return NextResponse.json({ success: false, error: result.error }, { status: result.status });
        }
        return NextResponse.json({ success: true, deletedId: purchaseId, message: 'Unpaid purchase deleted successfully.' });
    }
    catch (error: any) {
        console.error('Error deleting unpaid purchase:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete purchase' }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        const body = await request.json();
        return await handlePurchasesAction(body, sessionCreator);
    }
    catch (error: any) {
        console.error('Purchases POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: error?.status || 500 });
    }
}

export async function DELETE(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        let purchaseId = Number(searchParams.get('id') || searchParams.get('purchaseId'));
        if (!purchaseId) {
            const body = await request.json().catch(() => ({}));
            purchaseId = Number(body.id || body.purchaseId);
        }
        if (!purchaseId) {
            return NextResponse.json({ success: false, error: 'Purchase ID is required' }, { status: 400 });
        }
        return await deleteUnpaidPurchaseResponse(purchaseId, Number(sessionCreator.id));
    }
    catch (error: any) {
        console.error('Purchases DELETE API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
