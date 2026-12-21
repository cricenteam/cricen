import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    assertAllowedPaystationCurrency,
    getAllowedPaystationCurrencies,
    upsertUnpaidPackageOrder,
    getPublicMerchantGatewayStatus,
    resolveAuthoritativeCheckoutPricing,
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
                COALESCE(pu.purchase_type, 'package') AS purchase_type,
                pu.purchase_code, pu.billing_cycle, pu.currency, pu.base_amount, pu.discount_amount,
                pu.tax_amount, pu.total_amount, pu.status, pu.period_start, pu.period_end,
                pu.invoice_pdf_url, pu.notes, pu.created_at, pu.updated_at,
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
                (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS amount_in_cents,
                COALESCE(
                  (
                    SELECT json_agg(
                      json_build_object(
                        'id', pi.id,
                        'item_type', pi.item_type,
                        'package_id', pi.package_id,
                        'addon_package_id', pi.addon_package_id,
                        'quantity', pi.quantity,
                        'unit_price', pi.unit_price,
                        'subtotal', pi.subtotal,
                        'name', COALESCE(pk.name, ap.name),
                        'addon_type', ap.addon_type
                      ) ORDER BY pi.id ASC
                    )
                    FROM purchase_items pi
                    LEFT JOIN packages pk ON pk.id = pi.package_id
                    LEFT JOIN addon_packages ap ON ap.id = pi.addon_package_id
                    WHERE pi.purchase_id = pu.id
                  ),
                  '[]'::json
                ) AS items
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
              COALESCE(pu.purchase_type, 'package') AS purchase_type,
              pu.purchase_code, pu.billing_cycle, pu.currency, pu.base_amount, pu.discount_amount,
              pu.tax_amount, pu.total_amount, pu.status, pu.period_start, pu.period_end,
              pu.invoice_pdf_url, pu.notes, pu.created_at, pu.updated_at,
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
              (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS amount_in_cents,
              COALESCE(
                (
                  SELECT json_agg(
                    json_build_object(
                      'id', pi.id,
                      'item_type', pi.item_type,
                      'package_id', pi.package_id,
                      'addon_package_id', pi.addon_package_id,
                      'quantity', pi.quantity,
                      'unit_price', pi.unit_price,
                      'subtotal', pi.subtotal,
                      'name', COALESCE(pk.name, ap.name),
                      'addon_type', ap.addon_type
                    ) ORDER BY pi.id ASC
                  )
                  FROM purchase_items pi
                  LEFT JOIN packages pk ON pk.id = pi.package_id
                  LEFT JOIN addon_packages ap ON ap.id = pi.addon_package_id
                  WHERE pi.purchase_id = pu.id
                ),
                '[]'::json
              ) AS items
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
        const packageId = body.packageId ? Number(body.packageId) : null;
        const subscriptionId = body.subscriptionId ? Number(body.subscriptionId) : null;
        let websiteId = body.websiteId ? Number(body.websiteId) : null;
        const rawAddonItems = Array.isArray(body.addonItems) ? body.addonItems : [];
        const normalizedAddonReq: { addonPackageId: number; quantity: number }[] = rawAddonItems
            .map((it: any) => ({
                addonPackageId: Number(it?.addonPackageId ?? it?.id ?? 0),
                quantity: Math.max(1, parseInt(String(it?.quantity ?? 1), 10) || 1),
            }))
            .filter((it: any) => Number.isFinite(it.addonPackageId) && it.addonPackageId > 0);
        const rawMethod = String(body.paymentMethod || 'paystation').toLowerCase();
        const paymentMethod = rawMethod === 'sslcommerz' ? 'paystation' : rawMethod;
        const billingCycle: 'monthly' | 'yearly' = (body.billingInterval || body.billingCycle || 'monthly').toLowerCase() === 'yearly' ? 'yearly' : 'monthly';
        const subdomain = (body.subdomain || '').trim().toLowerCase();
        const websiteName = (body.websiteName || '').trim();
        const promoCode = body.promoCode ? String(body.promoCode).trim().toUpperCase() : null;
        const notes = body.notes || '';
        if (!packageId && normalizedAddonReq.length === 0) {
            return NextResponse.json({ success: false, error: 'Package ID or add-on items are required' }, { status: 400 });
        }
        if (subscriptionId) {
            const subRes = await queryDb(
                `SELECT s.id, COALESCE(s.website_id, (SELECT w.id FROM websites w WHERE w.subscription_id = s.id ORDER BY w.id DESC LIMIT 1)) AS resolved_website_id
                 FROM subscriptions s WHERE s.id = $1 AND s.creator_id = $2 LIMIT 1`,
                [subscriptionId, creatorId]
            );
            if (subRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected subscription was not found on your creator account' }, { status: 404 });
            }
            if (!websiteId && subRes.rows[0].resolved_website_id) {
                websiteId = Number(subRes.rows[0].resolved_website_id);
            }
        } else if (!packageId && normalizedAddonReq.length > 0) {
            return NextResponse.json({ success: false, error: 'Subscription ID is required when purchasing standalone add-ons' }, { status: 400 });
        }
        if (websiteId) {
            const siteRes = await queryDb('SELECT id FROM websites WHERE id = $1 AND creator_id = $2 LIMIT 1', [websiteId, creatorId]);
            if (siteRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected website was not found on your creator account' }, { status: 404 });
            }
        }
        let pkg: any = null;
        let trialPkg = false;
        if (packageId) {
            const pkgRes = await queryDb('SELECT * FROM packages WHERE id = $1 AND is_active = TRUE LIMIT 1', [packageId]);
            pkg = pkgRes.rows[0] || null;
            if (!pkg) {
                return NextResponse.json({ success: false, error: 'Selected package does not exist or is inactive' }, { status: 404 });
            }
            trialPkg = isTrialPackage(pkg);
            if (trialPkg) {
                if (normalizedAddonReq.length > 0) {
                    return NextResponse.json({ success: false, error: 'Free trial packages cannot be bundled with add-ons.' }, { status: 400 });
                }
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
        }
        const addonSelections: { addon: any; quantity: number }[] = [];
        if (normalizedAddonReq.length > 0) {
            const ids = Array.from(new Set(normalizedAddonReq.map((x) => x.addonPackageId)));
            const addonRes = await queryDb(`SELECT * FROM addon_packages WHERE id = ANY($1::bigint[]) AND is_active = TRUE`, [ids]);
            const addonMap = new Map<number, any>();
            for (const r of addonRes.rows || []) addonMap.set(Number(r.id), r);
            for (const reqItem of normalizedAddonReq) {
                const found = addonMap.get(reqItem.addonPackageId);
                if (!found) {
                    return NextResponse.json({ success: false, error: `Add-on #${reqItem.addonPackageId} not found or inactive.` }, { status: 404 });
                }
                addonSelections.push({ addon: found, quantity: reqItem.quantity });
            }
        }
        const effectiveCycle: 'monthly' | 'yearly' | 'trial' = trialPkg ? 'trial' : billingCycle;
        const { currency } = trialPkg
            ? { currency: 'BDT' }
            : await assertAllowedPaystationCurrency(body.currency || 'BDT');
        const rawPricing = resolveAuthoritativeCheckoutPricing({
            pkg,
            addons: addonSelections,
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
        const addonSummary = addonSelections.map((a) => `${a.quantity}x ${a.addon.name}`).join(', ');
        const purchaseNotes = notes || (
            rawPricing.purchaseType === 'bundle'
                ? `Bundle checkout (${pkg?.name} + ${addonSummary})`
                : rawPricing.purchaseType === 'addon'
                    ? `Add-On checkout (${addonSummary})`
                    : `Package checkout (${pkg?.name}${subdomain ? ` - ${subdomain}` : ''}${websiteName ? ` / ${websiteName}` : ''})`
        );
        if (totalAmount === 0 && Boolean(body.activateZeroBalance) && packageId && addonSelections.length === 0) {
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
        const checkoutItems: any[] = [];
        if (packageId && pkg) {
            checkoutItems.push({
                itemType: 'package',
                packageId,
                addonPackageId: null,
                quantity: 1,
                unitPrice: rawPricing.packageBase,
                subtotal: rawPricing.packageBase,
            });
        }
        for (const aItem of rawPricing.addonItems) {
            checkoutItems.push({
                itemType: 'addon',
                packageId: null,
                addonPackageId: aItem.addonPackageId,
                quantity: aItem.quantity,
                unitPrice: aItem.unitPrice,
                subtotal: aItem.subtotal,
            });
        }
        const creatorRes = await queryDb(`SELECT email, phone FROM creators WHERE id = $1 LIMIT 1`, [creatorId]);
        const creatorRow = creatorRes.rows[0] || {};
        const { purchase, payment, overwritten } = await upsertUnpaidPackageOrder({
            creatorId,
            packageId,
            subscriptionId,
            websiteId,
            purchaseType: rawPricing.purchaseType,
            items: checkoutItems,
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
