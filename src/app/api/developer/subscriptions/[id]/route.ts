import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { generateToken } from 'src/lib/utils/random';
import { ALL_SUBSCRIPTION_STATUSES, ensureLifecycleSynced, enforceSubscriptionMaintenanceForWebsite } from 'src/lib/database/websiteLifecycle';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { invalidateSubscriptionModulesCache, invalidateWebsiteModulesCache } from 'src/lib/redis/redisClient';
import { getPackageModulesBundle } from 'src/lib/modules/packageModulesService';
import { processSuccessfulPayment } from 'src/lib/paystation/gateway';
import { buildPackageLimitsSnapshot } from 'src/lib/packages/packageSnapshot';
import { withTransaction } from 'src/lib/database/db';
async function fetchFullSubscription(idNum: any) {
    let subRes = await queryDb(`SELECT s.*,
            pu.id AS purchase_id,
            pu.purchase_code,
            pu.billing_cycle AS purchase_billing_cycle,
            pu.base_amount,
            pu.discount_amount,
            pu.tax_amount,
            pu.total_amount,
            pu.status AS purchase_status,
            pu.period_start AS purchase_period_start,
            pu.period_end AS purchase_period_end,
            pu.notes AS purchase_notes,
            pu.invoice_pdf_url,
            c.id AS creator_id,
            c.name AS creator_name,
            c.email AS creator_email,
            c.phone AS creator_phone,
            w.name AS creator_institution,
            c.country AS creator_country,
            c.city AS creator_city,
            c.address AS creator_address,
            c.is_active AS creator_is_active,
            c.email_verified AS creator_email_verified,
            p.id AS package_id,
            p.name AS package_name,
            p.slug AS package_slug,
            p.tagline AS package_tagline,
            p.description AS package_description,
            p.bdt_per_month,
            p.usd_per_month,
            p.eur_per_month,
            p.gbp_per_month,
            p.aud_per_month,
            p.cad_per_month,
            COALESCE(p.usd_per_month, 0) AS monthly_price_usd,
            (COALESCE(p.usd_per_month, 0) * 12) AS yearly_price_usd,
            COALESCE(p.bdt_per_month, 0) AS monthly_price_bdt,
            (COALESCE(p.bdt_per_month, 0) * 12) AS yearly_price_bdt,
            p.discount_percentage,
            COALESCE(s.max_students, (s.limits_snapshot->>'max_students')::int, p.max_students, 500) AS max_students,
            COALESCE(s.max_teachers, (s.limits_snapshot->>'max_teachers')::int, p.max_teachers, 30) AS max_teachers,
            COALESCE(s.max_admins, (s.limits_snapshot->>'max_admins')::int, p.max_admins, 20) AS max_admins,
            COALESCE(s.max_officers, (s.limits_snapshot->>'max_officers')::int, p.max_officers, 10) AS max_officers,
            COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) AS max_storage_mb,
            COALESCE(s.is_sms_allowed, (s.limits_snapshot->>'is_sms_allowed')::boolean, p.is_sms_allowed, TRUE) AS is_sms_allowed,
            COALESCE(s.monthly_sms_limit, (s.limits_snapshot->>'monthly_sms_limit')::int, p.monthly_sms_limit, 200) AS monthly_sms_limit,
            COALESCE(s.monthly_mail_limit, (s.limits_snapshot->>'monthly_mail_limit')::int, p.monthly_mail_limit, 1000) AS monthly_mail_limit,
            COALESCE(s.is_course_allowed, (s.limits_snapshot->>'is_course_allowed')::boolean, p.is_course_allowed, FALSE) AS is_course_allowed,
            COALESCE(s.max_courses, (s.limits_snapshot->>'max_courses')::int, p.max_courses, 0) AS max_courses,
            COALESCE(s.is_payment_gateway_allowed, (s.limits_snapshot->>'is_payment_gateway_allowed')::boolean, p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed,
            COALESCE(s.is_available_student_panel, (s.limits_snapshot->>'is_available_student_panel')::boolean, p.is_available_student_panel, TRUE) AS is_available_student_panel,
            COALESCE(s.is_available_teacher_panel, (s.limits_snapshot->>'is_available_teacher_panel')::boolean, p.is_available_teacher_panel, TRUE) AS is_available_teacher_panel,
            COALESCE(s.is_available_admin_panel, (s.limits_snapshot->>'is_available_admin_panel')::boolean, p.is_available_admin_panel, TRUE) AS is_available_admin_panel,
            COALESCE(s.is_available_officer_panel, (s.limits_snapshot->>'is_available_officer_panel')::boolean, p.is_available_officer_panel, TRUE) AS is_available_officer_panel,
            COALESCE(s.is_available_applicant_panel, (s.limits_snapshot->>'is_available_applicant_panel')::boolean, p.is_available_applicant_panel, TRUE) AS is_available_applicant_panel,
            COALESCE(s.is_available_learner_panel, (s.limits_snapshot->>'is_available_learner_panel')::boolean, p.is_available_learner_panel, TRUE) AS is_available_learner_panel,
            COALESCE(s.is_available_custom_domain, (s.limits_snapshot->>'is_available_custom_domain')::boolean, p.is_available_custom_domain, FALSE) AS is_available_custom_domain,
            COALESCE(s.features, CASE WHEN jsonb_typeof(s.limits_snapshot->'features') = 'array' THEN s.limits_snapshot->'features' ELSE NULL END, p.features, '[]'::jsonb) AS features,
            COALESCE(s.is_popular, (s.limits_snapshot->>'is_popular')::boolean, p.is_popular, FALSE) AS is_popular,
            COALESCE(s.is_public, (s.limits_snapshot->>'is_public')::boolean, p.is_public, TRUE) AS is_public,
            COALESCE(s.is_active, (s.limits_snapshot->>'is_active')::boolean, p.is_active, TRUE) AS is_active,
            COALESCE(s.trial_days, (s.limits_snapshot->>'trial_days')::int, p.trial_days, 0) AS trial_days,
            COALESCE(s.grace_period, (s.limits_snapshot->>'grace_period')::int, p.grace_period, 3) AS grace_period,
            1 AS max_websites,
            p.features AS package_features,
            p.grace_period AS package_grace_period,
            p.is_public AS package_is_public,
            w.id AS website_id,
            w.name AS website_name,
            w.slug AS website_slug,
            COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
            (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type IN ('custom_domain', 'custom') LIMIT 1) AS website_custom_domain,
            (SELECT COALESCE(wd.is_verified, FALSE) FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type IN ('custom_domain', 'custom') LIMIT 1) AS website_custom_domain_verified,
            s.id AS subscription_table_id,
            COALESCE(s.subscription_id, 'SUB-' || s.id::text) AS subscription_ref,
            s.package_name_snapshot, s.price_paid, s.limits_snapshot,
            s.sms_credits_per_month, s.sms_credits_used,
            s.email_credits_per_month, s.email_credits_used, s.credits_reset_at,
            s.addon_sms_balance, s.addon_mail_balance, s.addon_storage_mb, s.addon_students,
            w.status AS website_status,
            w.is_verified AS website_is_verified,
            w.theme_id AS website_theme_id,
            w.active_custom_theme_id AS website_active_custom_theme_id,
            w.primary_color AS website_primary_color,
            w.secondary_color AS website_secondary_color,
            w.institution_type AS website_institution_type,
            w.eiin_number AS website_eiin_number,
            w.storage_used_mb AS website_storage_used_mb,
            w.is_maintenance_mode AS website_is_maintenance_mode,
            w.subscription_expires_at AS website_subscription_expires_at,
            pay.id AS payment_id,
            pay.transaction_id,
            pay.amount AS payment_amount,
            pay.currency AS payment_currency,
            pay.payment_method,
            pay.payment_gateway,
            pay.status AS payment_status,
            pay.payment_date
     FROM subscriptions s
     LEFT JOIN purchases pu ON s.purchase_id = pu.id
     LEFT JOIN packages p ON COALESCE(s.package_id, pu.package_id) = p.id
     LEFT JOIN creators c ON COALESCE(s.creator_id, pu.creator_id) = c.id
     LEFT JOIN websites w ON COALESCE(s.website_id, pu.website_id) = w.id
     LEFT JOIN LATERAL (
       SELECT * FROM payments WHERE purchase_id = pu.id ORDER BY id DESC LIMIT 1
     ) pay ON true
     WHERE s.id = $1
     LIMIT 1`, [idNum]).catch(() => ({ rows: [] }));
    if (subRes.rows.length === 0) {
        subRes = await queryDb(`SELECT COALESCE(s.id, pu.id) AS id,
              s.id AS subscription_table_id,
              s.current_period_start,
              s.current_period_end,
              s.cancel_at_period_end,
              COALESCE(s.status, CASE WHEN pu.status = 'completed' THEN 'active' ELSE 'past_due' END) AS status,
              COALESCE(s.billing_cycle, pu.billing_cycle) AS billing_cycle,
              s.created_at,
              s.updated_at,
              pu.id AS purchase_id,
              pu.purchase_code,
              pu.billing_cycle AS purchase_billing_cycle,
              pu.base_amount,
              pu.discount_amount,
              pu.tax_amount,
              pu.total_amount,
              pu.status AS purchase_status,
              pu.period_start AS purchase_period_start,
              pu.period_end AS purchase_period_end,
              pu.notes AS purchase_notes,
              pu.invoice_pdf_url,
              c.id AS creator_id,
              c.name AS creator_name,
              c.email AS creator_email,
              c.phone AS creator_phone,
              w.name AS creator_institution,
              c.country AS creator_country,
              c.city AS creator_city,
              c.address AS creator_address,
              c.is_active AS creator_is_active,
              c.email_verified AS creator_email_verified,
              p.id AS package_id,
              p.name AS package_name,
              p.slug AS package_slug,
              p.tagline AS package_tagline,
              p.description AS package_description,
              p.bdt_per_month,
              p.usd_per_month,
              p.eur_per_month,
              p.gbp_per_month,
              p.aud_per_month,
              p.cad_per_month,
              p.discount_percentage,
              p.max_students,
              p.max_teachers,
              p.max_admins,
              p.max_storage_mb,
              1 AS max_websites,
              p.features AS package_features,
              p.grace_period AS package_grace_period,
              p.is_public AS package_is_public,
              w.id AS website_id,
              w.name AS website_name,
              w.slug AS website_slug,
              COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
              (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type IN ('custom_domain', 'custom') LIMIT 1) AS website_custom_domain,
              (SELECT COALESCE(wd.is_verified, FALSE) FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type IN ('custom_domain', 'custom') LIMIT 1) AS website_custom_domain_verified,
              w.status AS website_status,
              w.is_verified AS website_is_verified,
              w.theme_id AS website_theme_id,
              w.active_custom_theme_id AS website_active_custom_theme_id,
              w.primary_color AS website_primary_color,
              w.secondary_color AS website_secondary_color,
              w.institution_type AS website_institution_type,
              w.eiin_number AS website_eiin_number,
              w.storage_used_mb AS website_storage_used_mb,
              w.is_maintenance_mode AS website_is_maintenance_mode,
              w.subscription_expires_at AS website_subscription_expires_at,
              pay.id AS payment_id,
              pay.transaction_id,
              pay.amount AS payment_amount,
              pay.currency AS payment_currency,
              pay.payment_method,
              pay.payment_gateway,
              pay.status AS payment_status,
              pay.payment_date
       FROM purchases pu
       LEFT JOIN subscriptions s ON s.purchase_id = pu.id
       LEFT JOIN packages p ON COALESCE(s.package_id, pu.package_id) = p.id
       LEFT JOIN creators c ON COALESCE(s.creator_id, pu.creator_id) = c.id
       LEFT JOIN websites w ON COALESCE(s.website_id, pu.website_id) = w.id
       LEFT JOIN LATERAL (
         SELECT * FROM payments WHERE purchase_id = pu.id ORDER BY id DESC LIMIT 1
       ) pay ON true
       WHERE pu.id = $1 OR s.purchase_id = $1 OR s.id = $1
       LIMIT 1`, [idNum]).catch(() => ({ rows: [] }));
    }
    return subRes.rows[0] || null;
}
export async function GET(request: any, { params }: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators']);
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const resolvedParams = await params;
        const subId = Number(resolvedParams?.id);
        if (!subId || isNaN(subId)) {
            return NextResponse.json({ success: false, error: 'Invalid subscription ID' }, { status: 400 });
        }
        const subscription = await fetchFullSubscription(subId);
        if (!subscription) {
            return NextResponse.json({ success: false, error: 'Subscription not found' }, { status: 404 });
        }
        const creatorId = Number(subscription.creator_id);
        const purchaseId = Number(subscription.purchase_id);
        const [paymentsRes, purchasesRes, packagesRes, websitesRes] = await Promise.all([
            queryDb(`SELECT pay.*, 
                pu.purchase_code,
                pu.billing_cycle,
                p.name AS package_name
         FROM payments pay
         LEFT JOIN purchases pu ON pay.purchase_id = pu.id
         LEFT JOIN packages p ON pu.package_id = p.id
         WHERE (pay.purchase_id = $1 OR (pay.creator_id = $2 AND $2 IS NOT NULL))
         ORDER BY pay.id DESC LIMIT 30`, [purchaseId || 0, creatorId || 0]).catch(() => ({ rows: [] })),
            queryDb(`SELECT pu.*, 
                p.name AS package_name, 
                p.slug AS package_slug,
                pay.transaction_id, 
                pay.payment_method, 
                pay.status AS payment_status,
                pay.currency AS payment_currency
         FROM purchases pu
         LEFT JOIN packages p ON pu.package_id = p.id
         LEFT JOIN LATERAL (
           SELECT * FROM payments WHERE purchase_id = pu.id ORDER BY id DESC LIMIT 1
         ) pay ON true
         WHERE pu.creator_id = $1
         ORDER BY pu.id DESC LIMIT 30`, [creatorId || 0]).catch(() => ({ rows: [] })),
            queryDb(`SELECT id, name, slug, tagline, description,
                bdt_per_month, usd_per_month, eur_per_month, gbp_per_month, aud_per_month, cad_per_month,
                discount_percentage, max_students, max_teachers, max_admins, max_storage_mb, 1 AS max_websites,
                features, is_active, is_public
         FROM packages
         WHERE is_active = TRUE
         ORDER BY bdt_per_month ASC, id ASC`).catch(() => ({ rows: [] })),
            queryDb(`SELECT id, creator_id, name, slug,
                COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.is_primary = TRUE LIMIT 1), websites.slug) AS subdomain,
                (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = websites.id AND wd.domain_type IN ('custom_domain', 'custom') LIMIT 1) AS custom_domain,
                status, storage_used_mb,
                subscription_expires_at, is_maintenance_mode, primary_color, secondary_color, created_at
         FROM websites
         WHERE creator_id = $1
         ORDER BY id DESC`, [creatorId || 0]).catch(() => ({ rows: [] })),
        ]);
        let daysRemaining = 0;
        const periodEnd = subscription.current_period_end || subscription.purchase_period_end;
        if (periodEnd) {
            const diff = new Date(periodEnd).getTime() - Date.now();
            daysRemaining = Math.ceil(diff / (1000 * 60 * 60 * 24));
        }
        const moduleBundle = subscription.package_id
            ? await getPackageModulesBundle(Number(subscription.package_id)).catch(() => null)
            : null;
        return NextResponse.json({
            success: true,
            subscription: {
                ...subscription,
                days_remaining: daysRemaining,
                is_expired: daysRemaining < 0,
                control_modules: moduleBundle?.control_modules || [],
            },
            creator: {
                id: subscription.creator_id,
                name: subscription.creator_name,
                email: subscription.creator_email,
                phone: subscription.creator_phone,
                institution: subscription.creator_institution,
                country: subscription.creator_country,
                city: subscription.creator_city,
                address: subscription.creator_address,
                is_active: subscription.creator_is_active,
                email_verified: subscription.creator_email_verified,
            },
            package: {
                id: subscription.package_id,
                name: subscription.package_name,
                slug: subscription.package_slug,
                tagline: subscription.package_tagline,
                description: subscription.package_description,
                bdt_per_month: subscription.bdt_per_month,
                usd_per_month: subscription.usd_per_month,
                eur_per_month: subscription.eur_per_month,
                gbp_per_month: subscription.gbp_per_month,
                aud_per_month: subscription.aud_per_month,
                cad_per_month: subscription.cad_per_month,
                monthly_price_usd: subscription.usd_per_month,
                yearly_price_usd: Number(subscription.usd_per_month || 0) * 12,
                monthly_price_bdt: subscription.bdt_per_month,
                yearly_price_bdt: Number(subscription.bdt_per_month || 0) * 12,
                discount_percentage: subscription.discount_percentage,
                max_students: subscription.max_students,
                max_teachers: subscription.max_teachers,
                max_admins: subscription.max_admins,
                max_storage_mb: subscription.max_storage_mb,
                max_websites: subscription.max_websites,
                features: subscription.package_features,
                grace_period: subscription.package_grace_period,
                is_public: subscription.package_is_public,
                control_modules: moduleBundle?.control_modules || [],
            },
            website: subscription.website_id ? {
                id: subscription.website_id,
                name: subscription.website_name,
                slug: subscription.website_slug,
                subdomain: subscription.website_subdomain,
                custom_domain: subscription.website_custom_domain,
                custom_domain_verified: subscription.website_custom_domain_verified,
                status: subscription.website_status,
                theme: subscription.website_theme,
                primary_color: subscription.website_primary_color,
                secondary_color: subscription.website_secondary_color,
                institution_type: subscription.website_institution_type,
                eiin_number: subscription.website_eiin_number,
                storage_used_mb: subscription.website_storage_used_mb,
                is_maintenance_mode: subscription.website_is_maintenance_mode,
                subscription_expires_at: subscription.website_subscription_expires_at,
            } : null,
            payments: paymentsRes.rows,
            purchases: purchasesRes.rows,
            available_packages: packagesRes.rows,
            creator_websites: websitesRes.rows,
        });
    }
    catch (error: any) {
        console.error('Subscription [id] GET error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, { params }: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const resolvedParams = await params;
        const subId = Number(resolvedParams?.id);
        if (!subId || isNaN(subId)) {
            return NextResponse.json({ success: false, error: 'Invalid subscription ID' }, { status: 400 });
        }
        const currentSub = await fetchFullSubscription(subId);
        if (!currentSub) {
            return NextResponse.json({ success: false, error: 'Subscription not found' }, { status: 404 });
        }
        const body = await request.json();
        const action = body.action || 'renew';
        if (action === 'renew') {
            const creatorId = Number(currentSub.creator_id);
            const selectedPkgId = Number(body.package_id || currentSub.package_id);
            const pkgRes = await queryDb('SELECT * FROM packages WHERE id = $1 LIMIT 1', [selectedPkgId]);
            const pkg = pkgRes.rows[0];
            if (!pkg) {
                return NextResponse.json({ success: false, error: 'Package not found' }, { status: 404 });
            }
            const durationType = (body.duration_type || 'monthly').toLowerCase();
            const durationMultiplier = Math.max(1, parseInt(body.duration_multiplier, 10) || 1);
            const extendFrom = body.extend_from || 'period_end';
            const now = new Date();
            let periodStart = new Date();
            const currentEnd = currentSub.current_period_end || currentSub.purchase_period_end;
            if (extendFrom === 'period_end' && currentEnd && new Date(currentEnd) > now) {
                periodStart = new Date(currentEnd);
            }
            let periodEnd = new Date(periodStart);
            let billingCycle = 'monthly';
            let monthsSpan = 1;
            if (durationType === 'yearly') {
                billingCycle = 'yearly';
                monthsSpan = 12;
                periodEnd.setFullYear(periodEnd.getFullYear() + 1);
            }
            else if (durationType === 'multiple_years') {
                billingCycle = 'yearly';
                monthsSpan = durationMultiplier * 12;
                periodEnd.setFullYear(periodEnd.getFullYear() + durationMultiplier);
            }
            else if (durationType === 'multiple_months') {
                monthsSpan = durationMultiplier;
                billingCycle = monthsSpan === 12 ? 'yearly' : 'custom';
                periodEnd.setMonth(periodEnd.getMonth() + monthsSpan);
            }
            else if (durationType === 'custom' && body.custom_period_end) {
                billingCycle = 'custom';
                periodEnd = new Date(body.custom_period_end);
            }
            else {
                billingCycle = 'monthly';
                monthsSpan = 1;
                periodEnd.setMonth(periodEnd.getMonth() + 1);
            }
            const currency = (body.currency || 'BDT').toUpperCase();
            let calculatedAmount = 0;
            if (body.amount !== undefined && body.amount !== '' && !isNaN(Number(body.amount))) {
                calculatedAmount = Math.max(0, Number(body.amount));
            }
            else {
                const isYearly = durationType === 'yearly' || durationType === 'multiple_years';
                const yearCount = durationType === 'multiple_years' ? durationMultiplier : 1;
                const currKey = `${currency.toLowerCase()}_per_month`;
                const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
                if (isYearly) {
                    calculatedAmount = monthlyRate * 12 * yearCount;
                }
                else {
                    calculatedAmount = monthlyRate * monthsSpan;
                }
            }
            const isPaid = String(body.payment_status || '').toUpperCase() === 'PAID' ||
                Boolean(body.is_paid) === true;
            const purchaseCode = `PUR-${generateToken(10).toUpperCase()}`;
            const transactionId = (body.transaction_id || `TXN-${generateToken(12).toUpperCase()}`).trim();
            const rawMethod = String(body.payment_method || '').toUpperCase();
            let paymentMethod = 'manual_payment';
            let paymentGateway = isPaid ? 'manual_payment' : 'paystation';
            if (rawMethod === 'MANUAL_USD' || rawMethod === 'EPS' || rawMethod === 'PADDLE') {
                paymentMethod = 'manual_usd';
            }
            else if (rawMethod === 'BKASH') {
                paymentMethod = 'manual_bkash';
            }
            const notes = (body.notes || `Subscription renewed for ${pkg.name} (${billingCycle})`).trim();
            const actualSubId = currentSub.subscription_table_id || currentSub.id || null;
            const actorDevId = auth.developer?.id || auth.user?.id || null;

            const puRes = await queryDb(`INSERT INTO purchases (
          creator_id, website_id, package_id, purchase_code, billing_cycle,
          currency, base_amount, discount_amount, tax_amount, total_amount,
          status, period_start, period_end, notes
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, 0.00, 0.00, $7,
          'pending', $8, $9, $10
        )
        RETURNING *`, [
                creatorId,
                currentSub.website_id || null,
                selectedPkgId,
                purchaseCode,
                billingCycle,
                currency,
                calculatedAmount,
                periodStart,
                periodEnd,
                notes,
            ]);
            const newPurchase = puRes.rows[0];
            let updatedSub = null;
            let targetSubId = actualSubId;
            if (!targetSubId) {
                const pkgSnap = buildPackageLimitsSnapshot(pkg);
                const subRes = await queryDb(`INSERT INTO subscriptions (
            creator_id, package_id, website_id, purchase_id, status, billing_cycle,
            package_name_snapshot, price_paid, currency, limits_snapshot,
            sms_credits_per_month, email_credits_per_month,
            max_students, max_teachers, max_admins, max_officers, max_storage_mb,
            is_sms_allowed, monthly_sms_limit, monthly_mail_limit,
            is_course_allowed, max_courses, is_payment_gateway_allowed,
            is_available_student_panel, is_available_teacher_panel, is_available_admin_panel,
            is_available_officer_panel, is_available_applicant_panel, is_available_learner_panel,
            is_available_custom_domain, features, is_popular, is_public, is_active,
            is_trial, trial_days, grace_period,
            current_period_start, current_period_end, cancel_at_period_end
          ) VALUES (
            $1, $2, $3, $4, 'past_due', $5,
            $8, $9, $10, $11::jsonb,
            $12, $13,
            $14, $15, $16, $17, $18,
            $19, $20, $21,
            $22, $23, $24,
            $25, $26, $27,
            $28, $29, $30,
            $31, $32::jsonb, $33, $34, $35,
            $36, $37, $38,
            $6, $7, FALSE
          )
          RETURNING *`, [
                    creatorId,
                    selectedPkgId,
                    currentSub.website_id || null,
                    newPurchase.id,
                    billingCycle,
                    periodStart,
                    periodEnd,
                    pkg.name || null,
                    calculatedAmount,
                    currency,
                    JSON.stringify(pkgSnap),
                    pkgSnap.is_sms_allowed ? pkgSnap.monthly_sms_limit : 0,
                    pkgSnap.monthly_mail_limit,
                    pkgSnap.max_students,
                    pkgSnap.max_teachers,
                    pkgSnap.max_admins,
                    pkgSnap.max_officers,
                    pkgSnap.max_storage_mb,
                    pkgSnap.is_sms_allowed,
                    pkgSnap.monthly_sms_limit,
                    pkgSnap.monthly_mail_limit,
                    pkgSnap.is_course_allowed,
                    pkgSnap.max_courses,
                    pkgSnap.is_payment_gateway_allowed,
                    pkgSnap.is_available_student_panel,
                    pkgSnap.is_available_teacher_panel,
                    pkgSnap.is_available_admin_panel,
                    pkgSnap.is_available_officer_panel,
                    pkgSnap.is_available_applicant_panel,
                    pkgSnap.is_available_learner_panel,
                    pkgSnap.is_available_custom_domain,
                    JSON.stringify(pkgSnap.features),
                    pkgSnap.is_popular,
                    pkgSnap.is_public,
                    pkgSnap.is_active,
                    billingCycle === 'trial' || pkgSnap.is_trial,
                    pkgSnap.trial_days,
                    pkgSnap.grace_period,
                ]);
                updatedSub = subRes.rows[0];
                targetSubId = updatedSub?.id || null;
            }
            const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
            const payRes = await queryDb(`INSERT INTO payments (
          purchase_id, creator_id, package_id, billing_cycle,
          invoice_no, transaction_id, amount, base_amount, discount_amount, currency,
          payment_method, payment_gateway, status, gateway_response
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, $7, $7, 0.00, $8,
          $9, $10, 'unpaid', $11::jsonb
        )
        RETURNING *`, [
                newPurchase.id,
                creatorId,
                selectedPkgId,
                billingCycle,
                invoiceNo,
                transactionId,
                calculatedAmount,
                currency,
                paymentMethod,
                paymentGateway,
                targetSubId ? JSON.stringify({ target_subscription_id: Number(targetSubId) }) : null,
            ]);
            let newPayment = payRes.rows[0];
            if (updatedSub?.id && newPayment?.id) {
                await queryDb(
                    `UPDATE subscriptions SET payment_id = COALESCE(payment_id, $1) WHERE id = $2`,
                    [newPayment.id, updatedSub.id]
                ).catch(() => {});
            }
            if (isPaid) {
                await processSuccessfulPayment({
                    paymentId: Number(newPayment.id),
                    purchaseId: Number(newPurchase.id),
                    tranId: transactionId,
                    processedByDeveloperId: actorDevId ? Number(actorDevId) : undefined,
                    paymentMethod,
                    manualNotes: notes,
                });
                if (durationType === 'multiple_years' || durationType === 'multiple_months' || durationType === 'custom' || extendFrom === 'period_end') {
                    if (targetSubId) {
                        await queryDb(
                            `UPDATE subscriptions
                             SET package_id = $1, billing_cycle = $2, status = 'active',
                                 current_period_start = COALESCE(current_period_start, $3),
                                 current_period_end = $4, cancel_at_period_end = FALSE,
                                 updated_at = CURRENT_TIMESTAMP
                             WHERE id = $5`,
                            [selectedPkgId, billingCycle, periodStart, periodEnd, targetSubId]
                        ).catch(() => {});
                    }
                    await queryDb(
                        `UPDATE purchases SET period_start = $1, period_end = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
                        [periodStart, periodEnd, newPurchase.id]
                    ).catch(() => {});
                    if (currentSub.website_id) {
                        await queryDb(
                            `UPDATE websites SET subscription_expires_at = $1, subscription_id = COALESCE(subscription_id, $2), updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
                            [periodEnd, targetSubId, currentSub.website_id]
                        ).catch(() => {});
                    }
                }
                const refreshedPay = await queryDb(`SELECT * FROM payments WHERE id = $1 LIMIT 1`, [newPayment.id]);
                if (refreshedPay.rows[0]) newPayment = refreshedPay.rows[0];
            }
            if (currentSub.website_id) {
                await invalidateWebsiteModulesCache(Number(currentSub.website_id)).catch(() => { });
                await invalidateWebsiteCache(currentSub.website_id).catch(() => { });
            }
            if (targetSubId) {
                await invalidateSubscriptionModulesCache(Number(targetSubId)).catch(() => { });
            }
            const refreshed = await fetchFullSubscription(subId);
            return NextResponse.json({
                success: true,
                message: isPaid
                    ? `Subscription renewed successfully for "${pkg.name}". Payment recorded as PAID.`
                    : `Renewal invoice issued for "${pkg.name}". Pending payment from creator.`,
                purchase: newPurchase,
                payment: newPayment,
                subscription: refreshed || updatedSub,
            });
        }
        if (action === 'update_status') {
            const newStatus = String(body.status || '').toLowerCase().trim();
            if (!ALL_SUBSCRIPTION_STATUSES.includes(newStatus as any)) {
                return NextResponse.json({ success: false, error: 'Invalid subscription status value' }, { status: 400 });
            }
            const actualSubId = currentSub.subscription_table_id || currentSub.id;
            const res = await queryDb(`UPDATE subscriptions
         SET status = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2
         RETURNING *`, [newStatus, actualSubId]);
            const linkedWebsites = await queryDb(
                `SELECT id FROM websites WHERE subscription_id = $1 OR ($2::bigint IS NOT NULL AND id = $2::bigint)`,
                [actualSubId, currentSub.website_id || null]
            );
            for (const lw of linkedWebsites.rows || []) {
                if (newStatus !== 'active') {
                    const siteStatus = newStatus === 'expired' ? 'expired' : newStatus === 'suspended' ? 'suspended' : undefined;
                    if (siteStatus) {
                        await queryDb(`UPDATE websites SET status = $1, is_maintenance_mode = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [siteStatus, lw.id]).catch(() => { });
                    }
                    else {
                        await queryDb(`UPDATE websites SET is_maintenance_mode = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [lw.id]).catch(() => { });
                    }
                }
                else {
                    await queryDb(`UPDATE websites SET status = CASE WHEN status IN ('expired', 'suspended') THEN 'active' ELSE status END, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [lw.id]).catch(() => { });
                    await enforceSubscriptionMaintenanceForWebsite(Number(lw.id));
                }
                await invalidateWebsiteModulesCache(Number(lw.id)).catch(() => { });
                await invalidateWebsiteCache(lw.id).catch(() => { });
            }
            await invalidateSubscriptionModulesCache(Number(actualSubId)).catch(() => { });
            const refreshed = await fetchFullSubscription(subId);
            return NextResponse.json({
                success: true,
                message: `Subscription status updated to "${newStatus}".${newStatus !== 'active' ? ' Linked website placed in maintenance mode.' : ''}`,
                subscription: refreshed || res.rows[0],
            });
        }
        if (action === 'toggle_cancel') {
            const actualSubId = currentSub.subscription_table_id || currentSub.id;
            const res = await queryDb(`UPDATE subscriptions
         SET cancel_at_period_end = NOT cancel_at_period_end, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`, [actualSubId]);
            const refreshed = await fetchFullSubscription(subId);
            return NextResponse.json({
                success: true,
                message: 'Auto-renewal setting updated.',
                subscription: refreshed || res.rows[0],
            });
        }
        if (action === 'settle_payment') {
            const paymentId = Number(body.payment_id);
            if (!paymentId) {
                return NextResponse.json({ success: false, error: 'Payment ID is required' }, { status: 400 });
            }
            const pRes = await queryDb('SELECT * FROM payments WHERE id = $1 LIMIT 1', [paymentId]);
            const payRecord = pRes.rows[0];
            if (!payRecord) {
                return NextResponse.json({ success: false, error: 'Payment record not found' }, { status: 404 });
            }
            const actorDevId = auth.developer?.id || auth.user?.id || null;
            const actualSubId = currentSub.subscription_table_id || currentSub.id || null;
            if (actualSubId) {
                await queryDb(`UPDATE subscriptions SET payment_id = COALESCE(payment_id, $1) WHERE id = $2`, [paymentId, actualSubId]).catch(() => {});
            }
            await processSuccessfulPayment({
                paymentId,
                purchaseId: payRecord.purchase_id ? Number(payRecord.purchase_id) : undefined,
                tranId: payRecord.transaction_id || undefined,
                processedByDeveloperId: actorDevId ? Number(actorDevId) : undefined,
                paymentMethod: payRecord.payment_method || 'manual_payment',
                manualNotes: body.notes || 'Manually settled from subscription management panel',
            });
            const refreshed = await fetchFullSubscription(subId);
            return NextResponse.json({
                success: true,
                message: 'Payment settled as PAID and subscription activated successfully!',
                subscription: refreshed,
            });
        }
        return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
    }
    catch (error: any) {
        console.error('Subscription [id] POST error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, { params }: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const resolvedParams = await params;
        const subId = Number(resolvedParams?.id);
        if (!subId || isNaN(subId)) {
            return NextResponse.json({ success: false, error: 'Invalid subscription ID' }, { status: 400 });
        }
        const currentSub = await fetchFullSubscription(subId);
        if (!currentSub) {
            return NextResponse.json({ success: false, error: 'Subscription not found' }, { status: 404 });
        }
        const body = await request.json();
        const data = body.data || body;
        const actualSubId = currentSub.subscription_table_id || currentSub.id;
        const allowedSubKeys = [
            'package_id', 'website_id', 'status', 'billing_cycle',
            'current_period_start', 'current_period_end', 'cancel_at_period_end',
            'max_students', 'max_teachers', 'max_admins', 'max_officers', 'max_storage_mb',
            'is_sms_allowed', 'monthly_sms_limit', 'monthly_mail_limit',
            'is_course_allowed', 'max_courses', 'is_payment_gateway_allowed',
            'is_available_student_panel', 'is_available_teacher_panel', 'is_available_admin_panel',
            'is_available_officer_panel', 'is_available_applicant_panel', 'is_available_learner_panel',
            'is_available_custom_domain', 'features', 'is_popular', 'is_public', 'is_active',
            'is_trial', 'trial_days', 'grace_period'
        ];
        const nextData: Record<string, any> = { ...data };
        if (nextData.package_id && Number(nextData.package_id) !== Number(currentSub.package_id)) {
            const newPkgRes = await queryDb(`SELECT * FROM packages WHERE id = $1 LIMIT 1`, [Number(nextData.package_id)]);
            if (newPkgRes.rows[0]) {
                const snap = buildPackageLimitsSnapshot(newPkgRes.rows[0]);
                for (const [k, v] of Object.entries(snap)) {
                    if (nextData[k] === undefined) nextData[k] = v;
                }
                nextData.package_name_snapshot = newPkgRes.rows[0].name || currentSub.package_name_snapshot;
                allowedSubKeys.push('package_name_snapshot');
            }
        }
        const keys = Object.keys(nextData).filter((k: any) => allowedSubKeys.includes(k));
        if (keys.length > 0) {
            if (nextData.status && !ALL_SUBSCRIPTION_STATUSES.includes(String(nextData.status).toLowerCase() as any)) {
                return NextResponse.json({ success: false, error: 'Invalid subscription status value' }, { status: 400 });
            }
            const jsonCols = new Set(['features', 'limits_snapshot']);
            const values = keys.map((k: any) => {
                if (k === 'status') return String(nextData[k]).toLowerCase();
                if (jsonCols.has(k)) {
                    return typeof nextData[k] === 'string' ? nextData[k] : JSON.stringify(nextData[k] ?? []);
                }
                return nextData[k];
            });
            const setClauses = keys.map((k: any, i: any) => jsonCols.has(k) ? `"${k}" = $${i + 1}::jsonb` : `"${k}" = $${i + 1}`);
            values.push(actualSubId);
            const updatedRowRes = await queryDb(
                `UPDATE subscriptions SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`,
                values
            );
            const updatedRow = updatedRowRes.rows[0];
            if (updatedRow) {
                const syncedSnap = buildPackageLimitsSnapshot(updatedRow);
                const effSmsCredits = syncedSnap.is_sms_allowed ? syncedSnap.monthly_sms_limit : 0;
                await queryDb(
                    `UPDATE subscriptions
                     SET limits_snapshot = $1::jsonb,
                         sms_credits_per_month = $2,
                         email_credits_per_month = $3
                     WHERE id = $4`,
                    [JSON.stringify(syncedSnap), effSmsCredits, syncedSnap.monthly_mail_limit, actualSubId]
                ).catch(() => {});
            }
        }
        if (data.website_id !== undefined) {
            const targetWebsiteId = data.website_id ? Number(data.website_id) : null;
            if (targetWebsiteId) {
                await queryDb(`UPDATE subscriptions SET website_id = NULL WHERE website_id = $1 AND id != $2`, [targetWebsiteId, actualSubId]).catch(() => { });
                await queryDb(`UPDATE websites SET subscription_id = NULL WHERE subscription_id = $1 AND id != $2`, [actualSubId, targetWebsiteId]).catch(() => { });
                await queryDb(`UPDATE websites SET subscription_id = $1, subscription_expires_at = COALESCE($2, subscription_expires_at), updated_at = CURRENT_TIMESTAMP WHERE id = $3`, [actualSubId, data.current_period_end || currentSub.current_period_end, targetWebsiteId]).catch(() => { });
                await enforceSubscriptionMaintenanceForWebsite(targetWebsiteId);
                await invalidateWebsiteModulesCache(targetWebsiteId).catch(() => { });
                await invalidateWebsiteCache(targetWebsiteId).catch(() => { });
            }
            else {
                await queryDb(`UPDATE websites SET subscription_id = NULL, is_maintenance_mode = TRUE, updated_at = CURRENT_TIMESTAMP WHERE subscription_id = $1`, [actualSubId]).catch(() => { });
                await invalidateWebsiteModulesCache().catch(() => { });
                await invalidateWebsiteCache().catch(() => { });
            }
            if (actualSubId) {
                await invalidateSubscriptionModulesCache(Number(actualSubId)).catch(() => { });
            }
        }
        else if (
            data.current_period_end || data.status || data.package_id ||
            keys.some((k: string) => k.startsWith('max_') || k.startsWith('is_') || k.startsWith('monthly_') || k === 'grace_period' || k === 'features')
        ) {
            const linkedRows = await queryDb(
                `SELECT id FROM websites WHERE subscription_id = $1 OR ($2::bigint IS NOT NULL AND id = $2::bigint)`,
                [actualSubId, currentSub.website_id || null]
            );
            for (const lw of linkedRows.rows || []) {
                if (data.current_period_end) {
                    await queryDb(`UPDATE websites SET subscription_expires_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [data.current_period_end, lw.id]).catch(() => { });
                }
                await enforceSubscriptionMaintenanceForWebsite(Number(lw.id));
                await invalidateWebsiteModulesCache(Number(lw.id)).catch(() => { });
                await invalidateWebsiteCache(lw.id).catch(() => { });
            }
            if (actualSubId) {
                await invalidateSubscriptionModulesCache(Number(actualSubId)).catch(() => { });
            }
        }
        const refreshed = await fetchFullSubscription(subId);
        return NextResponse.json({
            success: true,
            message: 'Subscription updated successfully',
            subscription: refreshed,
        });
    }
    catch (error: any) {
        console.error('Subscription [id] PUT error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, { params }: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators'], 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const resolvedParams = await params;
        const subId = Number(resolvedParams?.id);
        if (!subId || isNaN(subId)) {
            return NextResponse.json({ success: false, error: 'Invalid subscription ID' }, { status: 400 });
        }
        const currentSub = await fetchFullSubscription(subId);
        if (!currentSub) {
            return NextResponse.json({ success: false, error: 'Subscription not found' }, { status: 404 });
        }
        const purchaseId = currentSub.purchase_id;
        const actualSubId = currentSub.subscription_table_id || currentSub.id;
        await withTransaction(async (txQuery) => {
            if (actualSubId) {
                await txQuery('DELETE FROM subscriptions WHERE id = $1', [actualSubId]).catch(() => { });
            }
            if (purchaseId) {
                await txQuery('DELETE FROM promo_usages WHERE purchase_id = $1 OR payment_id IN (SELECT id FROM payments WHERE purchase_id = $1)', [purchaseId]).catch(() => { });
                await txQuery('DELETE FROM payment_transactions WHERE payment_id IN (SELECT id FROM payments WHERE purchase_id = $1)', [purchaseId]).catch(() => { });
                await txQuery('DELETE FROM payments WHERE purchase_id = $1', [purchaseId]).catch(() => { });
                await txQuery('DELETE FROM purchases WHERE id = $1', [purchaseId]).catch(() => { });
            }
        });
        if (actualSubId) {
            await invalidateSubscriptionModulesCache(Number(actualSubId)).catch(() => { });
        }
        if (currentSub.website_id) {
            await invalidateWebsiteModulesCache(Number(currentSub.website_id)).catch(() => { });
            await invalidateWebsiteCache(Number(currentSub.website_id)).catch(() => { });
        }
        return NextResponse.json({ success: true, message: 'Subscription removed successfully' });
    }
    catch (error: any) {
        console.error('Subscription [id] DELETE error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
