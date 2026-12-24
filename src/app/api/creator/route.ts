import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { handleAuthAction } from './auth/route';
import { handleWebsitesAction } from './websites/route';
import { handlePaymentsAction } from './payments/route';
import { handlePurchasesAction } from './purchases/route';
import { handleSubscriptionsAction } from './subscriptions/route';
import { handleProfileAction } from './profile/route';
import { handleSupportAction } from './support/route';
import { getCreatorTrialState } from 'src/lib/packages/trialService';
export async function GET(request: any) {
    try {
        const { searchParams } = new URL(request.url);
        const creatorIdParam = searchParams.get('creatorId');
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator) {
            return NextResponse.json({
                success: false,
                error: 'Unauthorized: Valid creator session required',
            }, { status: 401 });
        }
        const sessionCreatorId = Number(sessionCreator.id);
        let creator = sessionCreator;
        let redirectUrl = null;
        if (creatorIdParam && !isNaN(Number(creatorIdParam))) {
            const requestedId = Number(creatorIdParam);
            if (requestedId !== sessionCreatorId) {
                redirectUrl = `/creator/${sessionCreatorId}`;
            }
        }
        if (!creator) {
            return NextResponse.json({
                success: false,
                error: 'Creator not found',
                creator: null,
                packages: [],
            }, { status: 404 });
        }
        const creatorId = creator.id;
        await queryDb(`INSERT INTO subscriptions (
            creator_id, package_id, purchase_id, website_id, status, billing_cycle,
            package_name_snapshot, price_paid, currency, limits_snapshot,
            sms_credits_per_month, email_credits_per_month,
            max_students, max_teachers, max_admins, max_officers, max_storage_mb,
            is_sms_allowed, monthly_sms_limit, monthly_mail_limit,
            is_course_allowed, max_courses, is_payment_gateway_allowed,
            is_available_student_panel, is_available_teacher_panel, is_available_admin_panel,
            is_available_officer_panel, is_available_applicant_panel, is_available_learner_panel,
            is_available_custom_domain, features, is_popular, is_public, is_active,
            is_trial, trial_days, grace_period,
            current_period_start, current_period_end
          )
          SELECT pu.creator_id, pu.package_id, pu.id, pu.website_id, 'active', pu.billing_cycle,
                 p.name, COALESCE(pu.total_amount, 0), COALESCE(pu.currency, 'BDT'),
                 jsonb_build_object(
                   'max_students', COALESCE(p.max_students, 500),
                   'max_teachers', COALESCE(p.max_teachers, 30),
                   'max_admins', COALESCE(p.max_admins, 20),
                   'max_officers', COALESCE(p.max_officers, 10),
                   'max_storage_mb', COALESCE(p.max_storage_mb, 5120),
                   'is_sms_allowed', COALESCE(p.is_sms_allowed, TRUE),
                   'monthly_sms_limit', COALESCE(p.monthly_sms_limit, 200),
                   'monthly_mail_limit', COALESCE(p.monthly_mail_limit, 1000),
                   'is_course_allowed', COALESCE(p.is_course_allowed, FALSE),
                   'max_courses', COALESCE(p.max_courses, 0),
                   'is_payment_gateway_allowed', COALESCE(p.is_payment_gateway_allowed, TRUE),
                   'is_available_student_panel', COALESCE(p.is_available_student_panel, TRUE),
                   'is_available_teacher_panel', COALESCE(p.is_available_teacher_panel, TRUE),
                   'is_available_admin_panel', COALESCE(p.is_available_admin_panel, TRUE),
                   'is_available_officer_panel', COALESCE(p.is_available_officer_panel, TRUE),
                   'is_available_applicant_panel', COALESCE(p.is_available_applicant_panel, TRUE),
                   'is_available_learner_panel', COALESCE(p.is_available_learner_panel, TRUE),
                   'is_available_custom_domain', COALESCE(p.is_available_custom_domain, FALSE),
                   'features', COALESCE(p.features, '[]'::jsonb),
                   'is_popular', COALESCE(p.is_popular, FALSE),
                   'is_public', COALESCE(p.is_public, TRUE),
                   'is_active', COALESCE(p.is_active, TRUE),
                   'is_trial', COALESCE(p.is_trial, FALSE),
                   'trial_days', COALESCE(p.trial_days, 0),
                   'grace_period', COALESCE(p.grace_period, 3)
                 ),
                 CASE WHEN COALESCE(p.is_sms_allowed, TRUE) THEN COALESCE(p.monthly_sms_limit, 200) ELSE 0 END,
                 COALESCE(p.monthly_mail_limit, 1000),
                 COALESCE(p.max_students, 500), COALESCE(p.max_teachers, 30), COALESCE(p.max_admins, 20), COALESCE(p.max_officers, 10), COALESCE(p.max_storage_mb, 5120),
                 COALESCE(p.is_sms_allowed, TRUE), COALESCE(p.monthly_sms_limit, 200), COALESCE(p.monthly_mail_limit, 1000),
                 COALESCE(p.is_course_allowed, FALSE), COALESCE(p.max_courses, 0), COALESCE(p.is_payment_gateway_allowed, TRUE),
                 COALESCE(p.is_available_student_panel, TRUE), COALESCE(p.is_available_teacher_panel, TRUE), COALESCE(p.is_available_admin_panel, TRUE),
                 COALESCE(p.is_available_officer_panel, TRUE), COALESCE(p.is_available_applicant_panel, TRUE), COALESCE(p.is_available_learner_panel, TRUE),
                 COALESCE(p.is_available_custom_domain, FALSE), COALESCE(p.features, '[]'::jsonb), COALESCE(p.is_popular, FALSE), COALESCE(p.is_public, TRUE), COALESCE(p.is_active, TRUE),
                 COALESCE(p.is_trial, FALSE), COALESCE(p.trial_days, 0), COALESCE(p.grace_period, 3),
                 COALESCE(pu.period_start, pu.created_at), COALESCE(pu.period_end, pu.created_at + INTERVAL '30 days')
          FROM purchases pu
          JOIN packages p ON p.id = pu.package_id
          WHERE pu.creator_id = $1 AND pu.status = 'completed'
            AND pu.package_id IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.purchase_id = pu.id)`, [creatorId]).catch(() => { });
        const [allSubsRes, pendingSubRes, pendingPurchaseRes, websitesRes, paymentsRes, packagesRes, ticketsRes, purchasesRes, updatesRes,] = await Promise.all([
            queryDb(`SELECT s.id, s.creator_id, s.package_id, s.purchase_id, s.status,
                COALESCE(s.is_trial, FALSE) AS is_trial,
                s.package_name_snapshot,
                COALESCE(s.price_paid, 0) AS price_paid,
                COALESCE(s.currency, pu.currency, 'BDT') AS subscription_currency,
                COALESCE(s.limits_snapshot, '{}'::jsonb) AS limits_snapshot,
                s.current_period_start, s.current_period_end,
                s.current_period_start AS period_start,
                s.current_period_end AS period_end,
                s.billing_cycle AS billing_interval,
                s.created_at,
                COALESCE(s.package_name_snapshot, p.name) AS package_name,  
                p.slug AS package_slug, 
                p.tagline AS package_tagline,
                p.short_description AS package_short_description,
                p.description AS package_description,
                COALESCE(p.is_trial, FALSE) AS package_is_trial,
                COALESCE(s.trial_days, (s.limits_snapshot->>'trial_days')::int, p.trial_days, 0) AS trial_days, 
                COALESCE(s.grace_period, (s.limits_snapshot->>'grace_period')::int, p.grace_period, 3) AS grace_period,
                COALESCE(p.bdt_per_month, 0) AS bdt_per_month,
                COALESCE(p.usd_per_month, 0) AS usd_per_month,
                COALESCE(p.eur_per_month, 0) AS eur_per_month,
                COALESCE(p.gbp_per_month, 0) AS gbp_per_month,
                COALESCE(p.aud_per_month, 0) AS aud_per_month,
                COALESCE(p.cad_per_month, 0) AS cad_per_month,
                COALESCE(NULLIF(s.price_paid, 0), p.usd_per_month, 0) AS price,
                (COALESCE(NULLIF(s.price_paid, 0), p.usd_per_month, 0) * 100)::int AS price_in_cents,
                COALESCE(NULLIF(s.currency, ''), pu.currency, 'BDT') AS currency,
                1 AS max_websites,
                COALESCE(s.max_teachers, (s.limits_snapshot->>'max_teachers')::int, p.max_teachers, 0) AS max_teachers,
                COALESCE(s.max_students, (s.limits_snapshot->>'max_students')::int, p.max_students, 0) + COALESCE(s.addon_students, 0) AS max_students,
                COALESCE(s.max_admins, (s.limits_snapshot->>'max_admins')::int, p.max_admins, 0) AS max_admins,
                COALESCE(s.max_officers, (s.limits_snapshot->>'max_officers')::int, p.max_officers, 10) AS max_officers,
                COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) + COALESCE(s.addon_storage_mb, 0) AS max_storage_mb,
                COALESCE(s.is_sms_allowed, (s.limits_snapshot->>'is_sms_allowed')::boolean, p.is_sms_allowed, TRUE) AS is_sms_allowed,
                COALESCE(s.monthly_sms_limit, (s.limits_snapshot->>'monthly_sms_limit')::int, p.monthly_sms_limit, 200) AS monthly_sms_limit,
                COALESCE(s.monthly_mail_limit, (s.limits_snapshot->>'monthly_mail_limit')::int, p.monthly_mail_limit, 1000) AS monthly_mail_limit,
                COALESCE(s.is_course_allowed, (s.limits_snapshot->>'is_course_allowed')::boolean, p.is_course_allowed, FALSE) AS is_course_allowed,
                COALESCE(s.max_courses, (s.limits_snapshot->>'max_courses')::int, p.max_courses, 0) AS max_courses,
                COALESCE(s.is_available_student_panel, (s.limits_snapshot->>'is_available_student_panel')::boolean, p.is_available_student_panel, TRUE) AS is_available_student_panel,
                COALESCE(s.is_available_teacher_panel, (s.limits_snapshot->>'is_available_teacher_panel')::boolean, p.is_available_teacher_panel, TRUE) AS is_available_teacher_panel,
                COALESCE(s.is_available_admin_panel, (s.limits_snapshot->>'is_available_admin_panel')::boolean, p.is_available_admin_panel, TRUE) AS is_available_admin_panel,
                COALESCE(s.is_available_officer_panel, (s.limits_snapshot->>'is_available_officer_panel')::boolean, p.is_available_officer_panel, TRUE) AS is_available_officer_panel,
                COALESCE(s.is_available_applicant_panel, (s.limits_snapshot->>'is_available_applicant_panel')::boolean, p.is_available_applicant_panel, TRUE) AS is_available_applicant_panel,
                COALESCE(s.is_available_learner_panel, (s.limits_snapshot->>'is_available_learner_panel')::boolean, p.is_available_learner_panel, TRUE) AS is_available_learner_panel,
                COALESCE(s.is_available_custom_domain, (s.limits_snapshot->>'is_available_custom_domain')::boolean, p.is_available_custom_domain, FALSE) AS is_available_custom_domain,
                COALESCE(s.is_payment_gateway_allowed, (s.limits_snapshot->>'is_payment_gateway_allowed')::boolean, p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed,
                COALESCE(s.features, CASE WHEN jsonb_typeof(s.limits_snapshot->'features') = 'array' THEN s.limits_snapshot->'features' ELSE NULL END, p.features, '[]'::jsonb) AS features,
                pu.purchase_code,
                pu.total_amount,
                pu.status AS purchase_status,
                (SELECT pay.id FROM payments pay WHERE pay.purchase_id = s.purchase_id ORDER BY pay.id DESC LIMIT 1) AS payment_id,
                (SELECT pay.transaction_id FROM payments pay WHERE pay.purchase_id = s.purchase_id ORDER BY pay.id DESC LIMIT 1) AS transaction_id,
                (SELECT COUNT(*)::int FROM websites w WHERE w.creator_id = $1 AND w.subscription_id = s.id) AS websites_count
         FROM subscriptions s
         JOIN packages p ON s.package_id = p.id
         LEFT JOIN purchases pu ON s.purchase_id = pu.id
         WHERE s.creator_id = $1
         ORDER BY s.id DESC`, [creatorId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT pu.id, pu.purchase_code, pu.creator_id, pu.package_id, pu.website_id, pu.promo_id,
                pu.billing_cycle, pu.currency, pu.base_amount, pu.discount_amount, pu.total_amount,
                pu.status, pu.period_start, pu.period_end, pu.created_at, pu.updated_at,
                pu.period_start AS current_period_start,
                pu.period_end AS current_period_end,
                p.name AS package_name, 
                p.slug AS package_slug, 
                p.description AS package_description, 
                COALESCE(p.bdt_per_month, 0) AS price,
                (COALESCE(p.bdt_per_month, 0) * 100)::int AS price_in_cents, 
                COALESCE(pu.currency, 'BDT') AS currency, 
                pu.billing_cycle AS billing_interval
         FROM purchases pu
         JOIN packages p ON pu.package_id = p.id
         WHERE pu.creator_id = $1 AND LOWER(pu.status) = 'pending'
         ORDER BY pu.id DESC LIMIT 1`, [creatorId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT pu.id, pu.purchase_code, pu.creator_id, pu.package_id, pu.website_id, pu.promo_id,
                pu.billing_cycle, pu.currency, pu.base_amount, pu.discount_amount, pu.total_amount,
                pu.status, pu.period_start, pu.period_end, pu.created_at, pu.updated_at,
                p.name AS package_name, 
                p.slug AS package_slug, 
                (COALESCE(p.bdt_per_month, 0) * 100)::int AS price_in_cents
         FROM purchases pu
         JOIN packages p ON pu.package_id = p.id
         WHERE pu.creator_id = $1 AND LOWER(pu.status) = 'pending'
         ORDER BY pu.id DESC LIMIT 1`, [creatorId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT w.id, w.name, w.slug,
                COALESCE(
                  (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1),
                  (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'subdomain' LIMIT 1),
                  w.slug
                ) AS subdomain,
                (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain,
                w.status,
                (CASE WHEN w.status = 'active' AND w.is_maintenance_mode = false THEN true ELSE false END) AS is_published,
                w.is_maintenance_mode, w.logo, w.theme_id, w.active_custom_theme_id, w.is_verified,
                w.primary_color, w.secondary_color,
                w.subscription_id,
                COALESCE(NULLIF(sub.package_name_snapshot, ''), p.name) AS package_name,
                COALESCE(sub.sms_credits_per_month, 0) AS sms_credits_per_month,
                COALESCE(sub.sms_credits_used, 0) AS sms_credits_used,
                COALESCE(sub.email_credits_per_month, 0) AS email_credits_per_month,
                COALESCE(sub.email_credits_used, 0) AS email_credits_used,
                COALESCE(sub.addon_sms_balance, 0) AS addon_sms_balance,
                COALESCE(sub.addon_mail_balance, 0) AS addon_mail_balance
         FROM websites w
         LEFT JOIN subscriptions sub ON w.subscription_id = sub.id LEFT JOIN packages p ON sub.package_id = p.id
         WHERE w.creator_id = $1
         ORDER BY w.id DESC LIMIT 50`, [creatorId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT pay.id, pay.purchase_id, pay.creator_id,
                (SELECT sub.id FROM subscriptions sub WHERE sub.payment_id = pay.id OR (pay.purchase_id IS NOT NULL AND sub.purchase_id = pay.purchase_id) LIMIT 1) AS subscription_id,
                pay.amount,
                pay.currency, pay.payment_method, pay.payment_gateway, pay.transaction_id, pay.status,
                pay.billing_cycle, pay.payment_date, pay.created_at, pay.updated_at,
                (pay.amount * 100)::bigint AS amount_in_cents,
                COALESCE(pay.package_id, pu.package_id) AS package_id,
                p.name AS package_name, 
                p.slug AS package_slug, 
                1 AS max_websites,
                COALESCE(p.max_teachers, 0) AS max_teachers,
                COALESCE(p.max_students, 0) AS max_students,
                COALESCE(p.max_admins, 0) AS max_admins,
                COALESCE(p.max_officers, 10) AS max_officers,
                COALESCE(p.max_storage_mb, 5120) AS max_storage_mb,
                pu.purchase_code,
                pu.base_amount,
                pu.discount_amount,
                pu.total_amount,
                pu.period_start,
                pu.period_end,
                COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_interval
         FROM payments pay
         LEFT JOIN purchases pu ON pay.purchase_id = pu.id
         LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
         WHERE pay.creator_id = $1
         ORDER BY pay.id DESC LIMIT 50`, [creatorId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT p.*,
                COALESCE(p.usd_per_month, 0) AS monthly_price,
                (COALESCE(p.usd_per_month, 0) * 100)::bigint AS price_in_cents,
                1 AS max_websites,
                COALESCE(p.monthly_sms_limit, 200) AS sms_credits_per_month,
                COALESCE(p.monthly_mail_limit, 1000) AS email_credits_per_month,
                COALESCE(
                  (
                    SELECT json_agg(
                      json_build_object(
                        'id', pf.id,
                        'title', pf.title,
                        'slug', pf.slug,
                        'display_order', pf.display_order
                      ) ORDER BY pf.display_order ASC, pf.id ASC
                    )
                    FROM package_features pf
                    WHERE pf.package_id = p.id AND pf.is_active = TRUE
                  ),
                  '[]'::json
                ) AS package_features,
                COALESCE(
                  (
                    SELECT json_agg(
                      json_build_object(
                        'id', cm.id,
                        'name', cm.name,
                        'slug', cm.slug,
                        'category', cm.category
                      ) ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC
                    )
                    FROM package_control_modules pcm
                    JOIN website_control_modules cm ON pcm.control_module_id = cm.id
                    WHERE pcm.package_id = p.id
                  ),
                  '[]'::json
                ) AS control_modules
         FROM packages p
         WHERE p.is_active = TRUE AND p.is_public = TRUE
         ORDER BY p.sort_order ASC, p.bdt_per_month ASC, p.id ASC`).catch(() => ({ rows: [] })),
            queryDb(`SELECT s.id, s.creator_id, s.ticket_number, s.subject, s.status, s.priority,
                s.created_at, s.updated_at,
                (SELECT COUNT(*)::int FROM support_messages WHERE support_id = s.id AND COALESCE(is_internal_note, FALSE) = FALSE) AS message_count,
                (SELECT message FROM support_messages WHERE support_id = s.id AND COALESCE(is_internal_note, FALSE) = FALSE ORDER BY id DESC LIMIT 1) AS last_message
         FROM supports s
         WHERE s.creator_id = $1
         ORDER BY s.id DESC LIMIT 20`, [creatorId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT pu.id, pu.purchase_code, pu.creator_id, pu.package_id, pu.website_id, pu.promo_id,
                pu.billing_cycle, pu.currency, pu.base_amount, pu.discount_amount, pu.total_amount,
                pu.status, pu.period_start, pu.period_end, pu.created_at, pu.updated_at,
                (pu.total_amount * 100)::bigint AS amount_in_cents, 
                p.name AS package_name, 
                p.slug AS package_slug
         FROM purchases pu
         LEFT JOIN packages p ON pu.package_id = p.id
         WHERE pu.creator_id = $1
         ORDER BY pu.id DESC LIMIT 20`, [creatorId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT u.id, u.version, u.title, u.slug, u.description, u.changelog, u.release_date, u.created_at,
                COALESCE(cu.is_read, FALSE) AS is_read,
                cu.read_at,
                cu.emailed_at
         FROM updates u
         LEFT JOIN creator_updates cu ON cu.update_id = u.id AND cu.creator_id = $1
         WHERE COALESCE(u.is_published, TRUE) = TRUE
         ORDER BY COALESCE(u.release_date, u.created_at::date) DESC, u.id DESC
         LIMIT 25`, [creatorId]).catch(() =>
                queryDb(`SELECT id, version, title, slug, description, changelog, release_date, created_at, FALSE AS is_read
                 FROM updates
                 WHERE COALESCE(is_published, TRUE) = TRUE
                 ORDER BY COALESCE(release_date, created_at::date) DESC, id DESC
                 LIMIT 25`).catch(() => ({ rows: [] }))
            ),
        ]);
        const now = new Date();
        const rawSubs = allSubsRes.rows || [];
        const allSubscriptions = rawSubs.map((sub: any) => {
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
            return {
                ...sub,
                daysRemaining,
                is_active,
                websitesAllowed,
                websitesUsed,
                websitesRemaining,
                canCreateWebsite: is_active && websitesRemaining > 0,
            };
        });
        const activeSubscriptions = allSubscriptions.filter((s: any) => s.is_active);
        const activeSub = activeSubscriptions[0] || null;
        const pendingSub = pendingSubRes.rows[0] ||
            (pendingPurchaseRes?.rows[0]
                ? {
                    id: pendingPurchaseRes.rows[0].id,
                    package_name: pendingPurchaseRes.rows[0].package_name,
                    package_slug: pendingPurchaseRes.rows[0].package_slug,
                    price_in_cents: pendingPurchaseRes.rows[0].price_in_cents,
                    status: pendingPurchaseRes.rows[0].status || 'pending',
                    currency: pendingPurchaseRes.rows[0].currency || 'BDT',
                    billing_interval: pendingPurchaseRes.rows[0].billing_cycle || 'monthly',
                }
                : null);
        const websites = websitesRes.rows || [];
        const payments = paymentsRes?.rows || [];
        const packages = packagesRes?.rows || [];
        const tickets = ticketsRes?.rows || [];
        const purchases = purchasesRes?.rows || [];
        const updates = updatesRes?.rows || [];
        let totalSpentUsd = 0;
        let totalSpentBdt = 0;
        for (const p of payments) {
            if (['successful', 'completed'].includes(p.status?.toLowerCase())) {
                const amt = Number(p.amount || 0);
                const curr = (p.currency || (p.payment_method === 'BKASH' ? 'BDT' : 'USD')).toUpperCase();
                if (curr === 'BDT') {
                    totalSpentBdt += amt;
                }
                else {
                    totalSpentUsd += amt;
                }
            }
        }
        const maxWebsitesTotal = activeSubscriptions.reduce((acc: any, s: any) => acc + (s.websitesAllowed || 1), 0);
        const availableWebsiteSlots = activeSubscriptions.reduce((acc: any, s: any) => acc + Math.max(0, (s.websitesAllowed || 1) - (s.websitesUsed || 0)), 0);
        const trialState = await getCreatorTrialState(creatorId);
        return NextResponse.json({
            success: true,
            creator,
            trialState,
            redirectUrl,
            activeSubscription: activeSub,
            activeSubscriptions,
            pendingSubscription: pendingSub,
            subscription: activeSub,
            subscriptions: allSubscriptions,
            websites,
            payments,
            purchases,
            packages,
            tickets,
            projects: [],
            updates,
            creators: [],
            stats: {
                totalWebsites: websites.length,
                maxWebsites: maxWebsitesTotal,
                maxWebsitesTotal,
                availableWebsiteSlots,
                totalSubscriptions: allSubscriptions.length,
                totalPurchases: purchases.length,
                activeSubscriptionsCount: activeSubscriptions.length,
                daysRemaining: activeSub?.daysRemaining || 0,
                totalSpentUsd,
                totalSpentBdt,
                hasActivePackage: activeSubscriptions.length > 0,
                hasPendingSubscription: Boolean(pendingSub),
                unreadUpdatesCount: updates.filter((u: any) => !u.is_read).length,
            },
        });
    }
    catch (error: any) {
        console.error('Creator GET API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const body = await request.json();
        const { action } = body;
        const authActions = ['register', 'verify', 'resend_verification', 'login', 'logout', 'me', 'recover', 'reset_password'];
        if (authActions.includes(action)) {
            return await handleAuthAction(body, request);
        }
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
        }
        const websiteActions = [
            'create_website',
            'setup_website',
            'update_website',
            'delete_website',
            'schedule_deletion',
            'cancel_delete_website',
            'upload_document',
            'upload_pdf',
            'upload_verification',
            'delete_uploaded_asset',
            'remove_verification_doc',
            'upload_branding',
            'verify_dns',
            'connect_custom_domain',
            'disconnect_custom_domain',
            'check_domain',
        ];
        if (websiteActions.includes(action)) {
            return await handleWebsitesAction(body, sessionCreator, request);
        }
        const purchaseActions = ['create_order', 'update_status', 'delete_purchase'];
        if (purchaseActions.includes(action)) {
            return await handlePurchasesAction(body, sessionCreator);
        }
        const paymentActions = ['pay_invoice', 'pay'];
        if (paymentActions.includes(action)) {
            return await handlePaymentsAction(body, sessionCreator, request);
        }
        const subscriptionActions = ['purchase_subscription', 'renew', 'renew_subscription', 'cancel'];
        if (subscriptionActions.includes(action)) {
            return await handleSubscriptionsAction(body, sessionCreator);
        }
        const profileActions = ['update_profile', 'change_password', 'toggle_2fa', 'list_sessions', 'list_activities', 'revoke_session', 'revoke_other_sessions'];
        if (profileActions.includes(action)) {
            return await handleProfileAction(body, sessionCreator, request);
        }
        const supportActions = ['create_ticket', 'add_message'];
        if (supportActions.includes(action)) {
            return await handleSupportAction(body, sessionCreator);
        }
        return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
    }
    catch (error: any) {
        console.error('Creator POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
