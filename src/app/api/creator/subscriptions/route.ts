import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession, invalidateWebsiteCache } from 'src/lib/middleware/creator';
import { generateToken } from 'src/lib/utils/random';
import { ensureLifecycleSynced, enforceSubscriptionMaintenanceForWebsite } from 'src/lib/database/websiteLifecycle';
import { getPackageModulesBundle } from 'src/lib/modules/packageModulesService';
import {
    invalidateSubscriptionModulesCache,
    invalidateWebsiteModulesCache,
} from 'src/lib/redis/redisClient';
import {
    assertAllowedPaystationCurrency,
    getAllowedPaystationCurrencies,
    upsertUnpaidPackageOrder,
    getPublicMerchantGatewayStatus,
    resolveAuthoritativePackagePricing,
} from 'src/lib/paystation/gateway';
import { getCreatorTrialState } from 'src/lib/packages/trialService';
export async function GET(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        const creatorIdParam = searchParams.get('creatorId');
        const creatorId = Number(sessionCreator.id);
        if (creatorIdParam && Number(creatorIdParam) !== creatorId) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        await ensureLifecycleSynced();
        await queryDb(`INSERT INTO subscriptions (creator_id, package_id, purchase_id, status, billing_cycle, current_period_start, current_period_end)
       SELECT pu.creator_id, pu.package_id, pu.id, 'active', pu.billing_cycle, COALESCE(pu.period_start, pu.created_at), COALESCE(pu.period_end, pu.created_at + INTERVAL '30 days')
       FROM purchases pu
       WHERE pu.creator_id = $1 AND pu.status = 'completed'
         AND pu.package_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.purchase_id = pu.id)`, [creatorId]).catch(() => { });
        const subsRes = await queryDb(`SELECT s.id, s.subscription_id AS subscription_ref, s.creator_id, s.package_id, s.purchase_id, s.website_id, s.status,
              COALESCE(s.is_trial, FALSE) AS is_trial,
              s.package_name_snapshot, s.price_paid, s.currency AS subscription_currency, s.limits_snapshot,
              s.sms_credits_per_month, s.sms_credits_used,
              s.email_credits_per_month, s.email_credits_used,
              s.credits_reset_at,
              s.addon_sms_balance, s.addon_mail_balance, s.addon_storage_mb, s.addon_students,
              s.current_period_start, s.current_period_end,
              s.current_period_start AS period_start,
              s.current_period_end AS period_end,
              s.billing_cycle AS billing_interval,
              s.created_at,
              COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name, 
              p.slug AS package_slug, 
              p.tagline AS package_tagline,
              p.description AS package_description,
              COALESCE(p.is_trial, FALSE) AS package_is_trial,
              COALESCE(p.trial_days, 0) AS trial_days, 
              COALESCE(p.bdt_per_month, 0) AS bdt_per_month,
              COALESCE(p.usd_per_month, 0) AS usd_per_month,
              COALESCE(p.eur_per_month, 0) AS eur_per_month,
              COALESCE(p.gbp_per_month, 0) AS gbp_per_month,
              COALESCE(p.aud_per_month, 0) AS aud_per_month,
              COALESCE(p.cad_per_month, 0) AS cad_per_month,
              COALESCE(NULLIF(s.price_paid, 0), pu.total_amount, p.bdt_per_month, 0) AS price,
              (COALESCE(NULLIF(s.price_paid, 0), pu.total_amount, p.bdt_per_month, 0) * 100)::int AS price_in_cents, 
              COALESCE(NULLIF(s.currency, ''), pu.currency, 'BDT') AS currency, 
              1 AS max_websites,
              COALESCE((s.limits_snapshot->>'max_teachers')::int, p.max_teachers, 0) AS max_teachers,
              COALESCE((s.limits_snapshot->>'max_students')::int, p.max_students, 0) + COALESCE(s.addon_students, 0) AS max_students,
              COALESCE((s.limits_snapshot->>'max_admins')::int, p.max_admins, 0) AS max_admins,
              COALESCE((s.limits_snapshot->>'max_officers')::int, p.max_officers, 10) AS max_officers,
              COALESCE((s.limits_snapshot->>'max_storage_mb')::int, p.max_storage_mb, 5120) + COALESCE(s.addon_storage_mb, 0) AS max_storage_mb,
              pu.purchase_code,
              pu.total_amount,
              pu.status AS purchase_status,
              (SELECT pay.id FROM payments pay WHERE pay.purchase_id = s.purchase_id ORDER BY pay.id DESC LIMIT 1) AS payment_id,
              (SELECT pay.transaction_id FROM payments pay WHERE pay.purchase_id = s.purchase_id ORDER BY pay.id DESC LIMIT 1) AS transaction_id,
              (SELECT COUNT(*)::int FROM websites w WHERE w.creator_id = $1 AND w.subscription_id = s.id) AS websites_count,
              (
                SELECT COALESCE(json_agg(json_build_object(
                  'id', w.id,
                  'name', w.name,
                  'slug', w.slug,
                  'subdomain', COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug),
                  'status', w.status,
                  'institution_type', w.institution_type,
                  'created_at', w.created_at
                )), '[]'::json)
                FROM websites w
                WHERE w.creator_id = $1 AND w.subscription_id = s.id
              ) AS provisioned_websites
       FROM subscriptions s
       JOIN packages p ON s.package_id = p.id
       LEFT JOIN purchases pu ON s.purchase_id = pu.id
       WHERE s.creator_id = $1
       ORDER BY s.id DESC`, [creatorId]).catch(() => ({ rows: [] }));
        const now = new Date();
        const pkgBundles = new Map<number, any>();
        const uniquePkgIds = Array.from(new Set(subsRes.rows.map((s: any) => Number(s.package_id)).filter(Boolean)));
        await Promise.all(
            uniquePkgIds.map(async (pkgId) => {
                const bundle = await getPackageModulesBundle(pkgId).catch(() => null);
                if (bundle) pkgBundles.set(pkgId, bundle);
            })
        );

        const allSubscriptions = subsRes.rows.map((sub: any) => {
            let daysRemaining = 0;
            if (sub.current_period_end) {
                const end = new Date(sub.current_period_end);
                const diffTime = end.getTime() - now.getTime();
                daysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
            }
            const isActiveStatus = ['active', 'completed'].includes(String(sub.status || '').toLowerCase());
            const isPeriodValid = !sub.current_period_end || new Date(sub.current_period_end) > now;
            const is_active = isActiveStatus && isPeriodValid;
            const websitesAllowed = Number(sub.max_websites || 1);
            const websitesUsed = Number(sub.websites_count || 0);
            const websitesRemaining = Math.max(0, websitesAllowed - websitesUsed);
            const pkgBundle = pkgBundles.get(Number(sub.package_id));
            return {
                ...sub,
                daysRemaining,
                is_active,
                websitesAllowed,
                websitesUsed,
                websitesRemaining,
                canCreateWebsite: is_active && websitesRemaining > 0,
                control_modules: pkgBundle?.control_modules || [],
            };
        });
        const activeSubscriptions = allSubscriptions.filter((s: any) => s.is_active);
        const activeSub = activeSubscriptions[0] || allSubscriptions[0] || null;
        const allowedCurrencies = await getAllowedPaystationCurrencies();
        const gatewayStatus = getPublicMerchantGatewayStatus(allowedCurrencies);
        const trialState = await getCreatorTrialState(creatorId);
        return NextResponse.json({
            success: true,
            activeSubscription: activeSub,
            activeSubscriptions,
            subscription: activeSub,
            subscriptions: allSubscriptions,
            daysRemaining: activeSub?.daysRemaining || 0,
            hasActivePackage: activeSubscriptions.length > 0,
            trialState,
            merchantConfigured: gatewayStatus.merchantConfigured,
            allowedCurrencies,
            mode: gatewayStatus.mode,
            supportPath: `/creator/${creatorId}/tickets`,
        });
    }
    catch (error: any) {
        console.error('Subscriptions GET API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function handleSubscriptionsAction(body: any, sessionCreator: any) {
    if (!sessionCreator?.id) {
        return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }
    const { action } = body;
    const creatorId = Number(sessionCreator.id);
    if (body.creatorId && Number(body.creatorId) !== creatorId) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
    if (action === 'purchase_subscription' || action === 'purchase') {
        return NextResponse.json({
            success: false,
            error: 'Direct unpaid subscription activation is disabled. Please proceed through PayStation checkout.',
        }, { status: 400 });
    }
    if (action === 'renew' || action === 'renew_subscription') {
        const subId = Number(body.subscriptionId || body.id);
        const packageId = Number(body.packageId || 0);
        let queryText = 'SELECT s.*, p.name AS package_name, p.slug AS package_slug, COALESCE(p.is_trial, FALSE) AS package_is_trial, p.bdt_per_month, p.usd_per_month, p.eur_per_month, p.gbp_per_month, p.aud_per_month, p.cad_per_month FROM subscriptions s JOIN packages p ON s.package_id = p.id WHERE s.creator_id = $1';
        const params: any[] = [creatorId];
        if (subId) {
            queryText += ' AND s.id = $2 LIMIT 1';
            params.push(subId);
        }
        else if (packageId) {
            queryText += ' AND s.package_id = $2 ORDER BY s.id DESC LIMIT 1';
            params.push(packageId);
        }
        else {
            return NextResponse.json({ success: false, error: 'Subscription ID or Package ID is required for renewal.' }, { status: 400 });
        }
        const subRes = await queryDb(queryText, params);
        const sub = subRes.rows[0];
        if (!sub) {
            return NextResponse.json({ success: false, error: 'Subscription record not found.' }, { status: 404 });
        }
        if (sub.is_trial || sub.package_is_trial || Number(sub.bdt_per_month ?? 0) === 0) {
            return NextResponse.json({
                success: false,
                code: 'TRIAL_UPGRADE_ONLY',
                error: 'Free trial plans are limited to one period and cannot be renewed. Please upgrade to a paid package.',
            }, { status: 400 });
        }
        const isYearly = String(body.billingCycle || sub.billing_cycle || '').toLowerCase() === 'yearly';
        const billingCycle: 'monthly' | 'yearly' = isYearly ? 'yearly' : 'monthly';
        const { currency } = await assertAllowedPaystationCurrency(body.currency || sub.currency || 'BDT');
        const pricing = resolveAuthoritativePackagePricing({
            pkg: sub,
            currency,
            billingCycle,
            promo: null,
        });
        const baseAmount = pricing.baseAmount;
        const creatorRes = await queryDb(`SELECT email, phone FROM creators WHERE id = $1 LIMIT 1`, [creatorId]);
        const creatorRow = creatorRes.rows[0] || {};
        const { purchase, payment } = await upsertUnpaidPackageOrder({
            creatorId,
            packageId: Number(sub.package_id),
            subscriptionId: Number(sub.id),
            websiteId: sub.website_id ? Number(sub.website_id) : null,
            billingCycle,
            currency,
            baseAmount,
            discountAmount: 0,
            totalAmount: baseAmount,
            promoId: null,
            paymentMethod: 'paystation',
            payerEmail: creatorRow.email || null,
            payerPhone: creatorRow.phone || null,
            notes: `Renewal order for ${sub.package_name}`,
        });
        const gatewayStatus = getPublicMerchantGatewayStatus();
        return NextResponse.json({
            success: true,
            requiresPayment: true,
            merchantConfigured: gatewayStatus.merchantConfigured,
            supportPath: `/creator/${creatorId}/tickets`,
            paymentId: payment.id,
            purchaseId: purchase.id,
            payment,
            purchase,
            redirectUrl: `/creator/${creatorId}/payments/${payment.id}/pay`,
            message: 'Renewal invoice created. Complete payment to extend your subscription.',
        });
    }
    if (action === 'cancel') {
        const subId = Number(body.subscriptionId || body.id);
        const res = await queryDb(`UPDATE subscriptions SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND creator_id = $2 RETURNING *`, [subId, creatorId]);
        if (res.rows[0]?.purchase_id) {
            await queryDb(`UPDATE purchases SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND creator_id = $2`, [res.rows[0].purchase_id, creatorId]).catch(() => { });
        }
        const cancelledSub = res.rows[0];
        if (cancelledSub) {
            await invalidateSubscriptionModulesCache(cancelledSub.id).catch(() => {});
            const linkedSitesRes = await queryDb(
                `SELECT id FROM websites WHERE (subscription_id = $1 OR ($2::bigint IS NOT NULL AND id = $2::bigint)) AND creator_id = $3`,
                [cancelledSub.id, cancelledSub.website_id || null, creatorId]
            ).catch(() => ({ rows: [] }));
            for (const lw of linkedSitesRes.rows || []) {
                await enforceSubscriptionMaintenanceForWebsite(Number(lw.id)).catch(() => {});
                await invalidateWebsiteModulesCache(Number(lw.id)).catch(() => {});
                await invalidateWebsiteCache(lw.id).catch(() => {});
            }
        }
        return NextResponse.json({ success: true, subscription: cancelledSub });
    }
    return NextResponse.json({ success: false, error: `Unknown subscription action: ${action}` }, { status: 400 });
}
export async function POST(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        const body = await request.json();
        return await handleSubscriptionsAction(body, sessionCreator);
    }
    catch (error: any) {
        console.error('Subscriptions POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: error?.status || 500 });
    }
}
