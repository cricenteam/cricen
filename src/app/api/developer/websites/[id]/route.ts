import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { ALL_SUBSCRIPTION_STATUSES, ensureLifecycleSynced, enforceSubscriptionMaintenanceForWebsite, scheduleWebsiteDeletion, cancelWebsiteDeletion } from 'src/lib/database/websiteLifecycle';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { ensureWebsiteCustomThemeExtracted } from 'src/lib/themes/themeService';
import { normalizeLocale } from 'src/lib/i18n/dictionaries';
import { notifyCreator } from 'src/lib/notifications/service';
async function fetchFullWebsite(websiteId: any) {
    const res = await queryDb(`SELECT w.*,
            (CASE WHEN w.status = 'active' AND NOT COALESCE(w.is_maintenance_mode, FALSE) THEN true ELSE false END) AS is_published,
            COALESCE(
              (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1),
              (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'subdomain' LIMIT 1),
              w.slug
            ) AS subdomain,
            (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type IN ('custom_domain', 'custom') LIMIT 1) AS custom_domain,
            (SELECT COALESCE(wd.is_verified, FALSE) FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type IN ('custom_domain', 'custom') LIMIT 1) AS custom_domain_verified,
            (SELECT row_to_json(wi.*) FROM website_information wi WHERE wi.website_id = w.id LIMIT 1) AS website_information,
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
            c.created_at AS creator_created_at,
            COALESCE(s.package_id, p.id) AS package_id,
            COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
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
            COALESCE(s.max_students, (s.limits_snapshot->>'max_students')::int, p.max_students, 500) + COALESCE(s.addon_students, 0) AS max_students,
            COALESCE(s.max_teachers, (s.limits_snapshot->>'max_teachers')::int, p.max_teachers, 30) AS max_teachers,
            COALESCE(s.max_admins, (s.limits_snapshot->>'max_admins')::int, p.max_admins, 20) AS max_admins,
            COALESCE(s.max_officers, (s.limits_snapshot->>'max_officers')::int, p.max_officers, 10) AS max_officers,
            COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) + COALESCE(s.addon_storage_mb, 0) AS max_storage_mb,
            1 AS max_websites,
            COALESCE(s.features, CASE WHEN jsonb_typeof(s.limits_snapshot->'features') = 'array' THEN s.limits_snapshot->'features' ELSE NULL END, p.features, '[]'::jsonb) AS package_features,
            COALESCE(s.is_active, p.is_active, TRUE) AS package_is_active,
            s.id AS subscription_id,
            s.status AS subscription_status,
            s.billing_cycle AS subscription_billing_cycle,
            s.current_period_start AS subscription_period_start,
            s.current_period_end AS subscription_period_end,
            s.cancel_at_period_end AS subscription_cancel_at_period_end
     FROM websites w
     LEFT JOIN creators c ON w.creator_id = c.id
     LEFT JOIN LATERAL (
       SELECT sub.* FROM subscriptions sub 
       WHERE (sub.id = w.subscription_id OR sub.website_id = w.id OR (sub.creator_id = w.creator_id AND sub.status = 'active'))
       ORDER BY (CASE WHEN sub.id = w.subscription_id THEN 1 WHEN sub.website_id = w.id THEN 2 ELSE 3 END) ASC, sub.id DESC LIMIT 1
     ) s ON true
     LEFT JOIN packages p ON s.package_id = p.id
     WHERE w.id = $1
     LIMIT 1`, [websiteId]).catch(() => ({ rows: [] }));
    return res.rows[0] || null;
}
export async function GET(request: any, { params }: any) {
    try {
        const auth = await hasModulePermission(request, 'websites');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const resolvedParams = await params;
        const websiteId = Number(resolvedParams?.id);
        if (!websiteId || isNaN(websiteId)) {
            return NextResponse.json({ success: false, error: 'Invalid Website ID' }, { status: 400 });
        }
        const website = await fetchFullWebsite(websiteId);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        const creatorId = Number(website.creator_id);
        const [controlModulesRes, allControlModsRes, packagesRes, purchasesRes, creatorsRes, subscriptionsRes, domainsRes] = await Promise.all([
            queryDb(`SELECT cm.id, cm.name, cm.slug, cm.path, cm.category, cm.description, cm.icon, cm.is_active, TRUE AS is_enabled
         FROM website_control_modules cm
         JOIN package_control_modules pcm ON pcm.control_module_id = cm.id
         JOIN subscriptions s ON s.package_id = pcm.package_id
         JOIN websites w ON (w.subscription_id = s.id OR s.website_id = w.id)
         WHERE w.id = $1 AND cm.is_active = TRUE
         ORDER BY cm.id ASC`, [websiteId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT id, name, slug, path, category, description, icon, is_active FROM website_control_modules WHERE is_active = TRUE ORDER BY category ASC, id ASC`).catch(() => ({ rows: [] })),
            queryDb(`SELECT id, name, slug, tagline, description,
                bdt_per_month, usd_per_month, eur_per_month, gbp_per_month, aud_per_month, cad_per_month,
                COALESCE(usd_per_month, 0) AS monthly_price_usd, (COALESCE(usd_per_month, 0) * 12) AS yearly_price_usd,
                COALESCE(bdt_per_month, 0) AS monthly_price_bdt, (COALESCE(bdt_per_month, 0) * 12) AS yearly_price_bdt,
                max_students, max_teachers, max_admins, max_storage_mb, 1 AS max_websites,
                features, is_active
         FROM packages
         WHERE is_active = TRUE
         ORDER BY id ASC`).catch(() => ({ rows: [] })),
            queryDb(`SELECT pu.*, 
                p.name AS package_name, 
                pay.transaction_id, 
                pay.payment_method, 
                pay.status AS payment_status,
                pay.amount AS payment_amount,
                pay.currency AS payment_currency
         FROM purchases pu
         LEFT JOIN packages p ON pu.package_id = p.id
         LEFT JOIN LATERAL (
           SELECT * FROM payments WHERE purchase_id = pu.id ORDER BY id DESC LIMIT 1
         ) pay ON true
         WHERE pu.website_id = $1 OR (pu.creator_id = $2 AND $2 IS NOT NULL)
         ORDER BY pu.id DESC LIMIT 15`, [websiteId, creatorId || 0]).catch(() => ({ rows: [] })),
            queryDb(`SELECT id, name, email, phone, is_active, city, country FROM creators ORDER BY id DESC LIMIT 100`).catch(() => ({ rows: [] })),
            queryDb(`SELECT s.*, 
                COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name, 
                p.slug AS package_slug, 
                COALESCE(p.usd_per_month, 0) AS monthly_price_usd, 
                (COALESCE(p.usd_per_month, 0) * 12) AS yearly_price_usd,
                COALESCE(p.bdt_per_month, 0) AS bdt_per_month,
                COALESCE(p.usd_per_month, 0) AS usd_per_month
         FROM subscriptions s
         LEFT JOIN packages p ON s.package_id = p.id
         WHERE s.creator_id = $1 OR s.website_id = $2 OR s.id = $3
         ORDER BY s.id DESC`, [creatorId || 0, websiteId, website.subscription_id || 0]).catch(() => ({ rows: [] })),
            queryDb(`SELECT * FROM website_domains WHERE website_id = $1 ORDER BY is_primary DESC, id ASC`, [websiteId]).catch(() => ({ rows: [] }))
        ]);
        let daysRemaining = null;
        if (website.subscription_expires_at) {
            const diff = new Date(website.subscription_expires_at).getTime() - Date.now();
            daysRemaining = Math.ceil(diff / (1000 * 60 * 60 * 24));
        }
        return NextResponse.json({
            success: true,
            website: {
                ...website,
                days_remaining: daysRemaining,
                is_expired: daysRemaining !== null && daysRemaining < 0,
            },
            website_information: website.website_information || null,
            domains: domainsRes.rows,
            creator: {
                id: website.creator_id,
                name: website.creator_name,
                email: website.creator_email,
                phone: website.creator_phone,
                institution: website.creator_institution,
                country: website.creator_country,
                city: website.creator_city,
                address: website.creator_address,
                is_active: website.creator_is_active,
                email_verified: website.creator_email_verified,
                created_at: website.creator_created_at,
            },
            package: website.package_id ? {
                id: website.package_id,
                name: website.package_name,
                slug: website.package_slug,
                tagline: website.package_tagline,
                description: website.package_description,
                bdt_per_month: website.bdt_per_month,
                usd_per_month: website.usd_per_month,
                eur_per_month: website.eur_per_month,
                gbp_per_month: website.gbp_per_month,
                aud_per_month: website.aud_per_month,
                cad_per_month: website.cad_per_month,
                monthly_price_usd: website.usd_per_month,
                yearly_price_usd: Number(website.usd_per_month || 0) * 12,
                monthly_price_bdt: website.bdt_per_month,
                yearly_price_bdt: Number(website.bdt_per_month || 0) * 12,
                max_students: website.max_students,
                max_teachers: website.max_teachers,
                max_admins: website.max_admins,
                max_storage_mb: website.max_storage_mb,
                max_websites: website.max_websites,
                features: website.package_features,
                is_active: website.package_is_active,
            } : null,
            subscription: website.subscription_id ? {
                id: website.subscription_id,
                status: website.subscription_status,
                billing_cycle: website.subscription_billing_cycle,
                current_period_start: website.subscription_period_start,
                current_period_end: website.subscription_period_end,
                cancel_at_period_end: website.subscription_cancel_at_period_end,
            } : null,
            control_modules: controlModulesRes.rows,
            all_control_modules: allControlModsRes.rows,
            available_packages: packagesRes.rows,
            purchases: purchasesRes.rows,
            creators: creatorsRes.rows,
            creator_subscriptions: subscriptionsRes.rows,
        });
    }
    catch (error: any) {
        console.error(error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, { params }: any) {
    try {
        const auth = await hasModulePermission(request, 'websites', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const resolvedParams = await params;
        const websiteId = Number(resolvedParams?.id);
        if (!websiteId || isNaN(websiteId)) {
            return NextResponse.json({ success: false, error: 'Invalid Website ID' }, { status: 400 });
        }
        const currentWebsite = await fetchFullWebsite(websiteId);
        if (!currentWebsite) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        const body = await request.json();
        if (body.action === 'cancel_deletion') {
            const cancelled = await cancelWebsiteDeletion(websiteId);
            if (!cancelled)
                return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
            const refreshed = await fetchFullWebsite(websiteId);
            return NextResponse.json({
                success: true,
                message: 'Scheduled deletion cancelled.',
                record: refreshed,
                website: refreshed,
            });
        }
        if (body.action === 'schedule_deletion') {
            const scheduled = await scheduleWebsiteDeletion(websiteId, 'developer');
            if (!scheduled)
                return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
            const refreshed = await fetchFullWebsite(websiteId);
            return NextResponse.json({
                success: true,
                scheduled: true,
                message: `Website scheduled for deletion in 30 days (${new Date(scheduled.deletion_scheduled_at).toLocaleDateString()}).`,
                record: refreshed,
                website: refreshed,
            });
        }
        const rawData = body.data || body;
        const creatorPayload = rawData.creator_data || rawData.creator || null;
        let targetCreatorId = Number(rawData.creator_id || currentWebsite.creator_id);
        if (creatorPayload && targetCreatorId) {
            const allowedCreatorKeys = [
                'name', 'phone', 'country', 'city', 'address', 'is_active', 'email_verified'
            ];
            const creatorKeys = Object.keys(creatorPayload).filter((k: any) => allowedCreatorKeys.includes(k));
            if (creatorKeys.length > 0) {
                const creatorValues = creatorKeys.map((k: any) => creatorPayload[k]);
                const setClauses = creatorKeys.map((k: any, i: any) => `"${k}" = $${i + 1}`);
                creatorValues.push(targetCreatorId);
                await queryDb(`UPDATE creators SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${creatorValues.length}`, creatorValues);
            }
        }
        if (rawData.website_information) {
            const wi = rawData.website_information;
            const validStatuses = ['pending', 'approved', 'rejected', 'suspended'];
            const vStatus = validStatuses.includes(String(wi.verification_status).toLowerCase())
                ? String(wi.verification_status).toLowerCase()
                : 'pending';
            const rejectionReason = wi.rejection_reason ?? wi.verification_notes ?? null;
            const devId = auth.developer?.id ? Number(auth.developer.id) : null;

            await withTransaction(async (txQuery) => {
                await txQuery(`INSERT INTO website_information (
              website_id, creator_nid, creator_nid_url,
              creator_nid_front_image, creator_nid_front_image_id,
              creator_nid_back_image, creator_nid_back_image_id,
              eiin_certificate, eiin_certificate_url,
              eiin_certificate_image, eiin_certificate_image_id,
              ugc_certificate, ugc_certificate_id,
              additional_certificate, additional_certificate_id,
              address, other_details, verification_status,
              rejection_reason, reviewed_by_developer_id, reviewed_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17::jsonb, $18, $19, $20, CURRENT_TIMESTAMP)
            ON CONFLICT (website_id) DO UPDATE SET
              creator_nid = COALESCE(EXCLUDED.creator_nid, website_information.creator_nid),
              creator_nid_url = COALESCE(EXCLUDED.creator_nid_url, website_information.creator_nid_url),
              creator_nid_front_image = COALESCE(EXCLUDED.creator_nid_front_image, website_information.creator_nid_front_image),
              creator_nid_front_image_id = COALESCE(EXCLUDED.creator_nid_front_image_id, website_information.creator_nid_front_image_id),
              creator_nid_back_image = COALESCE(EXCLUDED.creator_nid_back_image, website_information.creator_nid_back_image),
              creator_nid_back_image_id = COALESCE(EXCLUDED.creator_nid_back_image_id, website_information.creator_nid_back_image_id),
              eiin_certificate = COALESCE(EXCLUDED.eiin_certificate, website_information.eiin_certificate),
              eiin_certificate_url = COALESCE(EXCLUDED.eiin_certificate_url, website_information.eiin_certificate_url),
              eiin_certificate_image = COALESCE(EXCLUDED.eiin_certificate_image, website_information.eiin_certificate_image),
              eiin_certificate_image_id = COALESCE(EXCLUDED.eiin_certificate_image_id, website_information.eiin_certificate_image_id),
              ugc_certificate = COALESCE(EXCLUDED.ugc_certificate, website_information.ugc_certificate),
              ugc_certificate_id = COALESCE(EXCLUDED.ugc_certificate_id, website_information.ugc_certificate_id),
              additional_certificate = COALESCE(EXCLUDED.additional_certificate, website_information.additional_certificate),
              additional_certificate_id = COALESCE(EXCLUDED.additional_certificate_id, website_information.additional_certificate_id),
              address = COALESCE(EXCLUDED.address, website_information.address),
              other_details = COALESCE(EXCLUDED.other_details, website_information.other_details),
              verification_status = EXCLUDED.verification_status,
              rejection_reason = CASE WHEN EXCLUDED.verification_status = 'approved' THEN NULL ELSE EXCLUDED.rejection_reason END,
              reviewed_by_developer_id = EXCLUDED.reviewed_by_developer_id,
              reviewed_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP`, [
                    websiteId,
                    wi.creator_nid || null,
                    wi.creator_nid_url || wi.creator_nid_front_image || null,
                    wi.creator_nid_front_image || null,
                    wi.creator_nid_front_image_id || null,
                    wi.creator_nid_back_image || null,
                    wi.creator_nid_back_image_id || null,
                    wi.eiin_certificate || null,
                    wi.eiin_certificate_url || wi.eiin_certificate_image || null,
                    wi.eiin_certificate_image || null,
                    wi.eiin_certificate_image_id || null,
                    wi.ugc_certificate || null,
                    wi.ugc_certificate_id || null,
                    wi.additional_certificate || null,
                    wi.additional_certificate_id || null,
                    wi.address || null,
                    typeof wi.other_details === 'object' && wi.other_details !== null ? JSON.stringify(wi.other_details) : '{}',
                    vStatus,
                    rejectionReason,
                    devId,
                ]);

                if (vStatus === 'approved') {
                    await txQuery(
                        `UPDATE websites
                         SET is_verified = TRUE,
                             verified_by_developer_id = $1,
                             verified_at = CURRENT_TIMESTAMP,
                             verification_notes = NULL,
                             status = 'active',
                             is_maintenance_mode = FALSE,
                             updated_at = CURRENT_TIMESTAMP
                         WHERE id = $2`,
                        [devId, websiteId]
                    );
                    await txQuery(
                        `UPDATE subscriptions
                         SET status = 'active', updated_at = CURRENT_TIMESTAMP
                         WHERE (id = $1 OR website_id = $2)
                           AND LOWER(COALESCE(status, '')) IN ('suspended', 'inactive')
                           AND (current_period_end IS NULL OR current_period_end > CURRENT_TIMESTAMP)`,
                        [currentWebsite.subscription_id || 0, websiteId]
                    );
                } else if (vStatus === 'rejected' || vStatus === 'suspended') {
                    await txQuery(
                        `UPDATE websites
                         SET is_verified = FALSE,
                             verified_by_developer_id = $1,
                             verified_at = CURRENT_TIMESTAMP,
                             verification_notes = $2,
                             status = 'inactive',
                             is_maintenance_mode = TRUE,
                             updated_at = CURRENT_TIMESTAMP
                         WHERE id = $3`,
                        [devId, rejectionReason, websiteId]
                    );
                    await txQuery(
                        `UPDATE subscriptions
                         SET status = 'suspended', updated_at = CURRENT_TIMESTAMP
                         WHERE id = $1 OR website_id = $2`,
                        [currentWebsite.subscription_id || 0, websiteId]
                    );
                }
            });

            if (vStatus === 'approved' || vStatus === 'rejected' || vStatus === 'suspended') {
                await notifyCreator({
                    creatorId: Number(currentWebsite.creator_id),
                    websiteId,
                    type: `website_verification_${vStatus}`,
                    title: vStatus === 'approved' ? `Website Approved: ${currentWebsite.name}` : `Website Verification ${vStatus === 'suspended' ? 'Suspended' : 'Rejected'}: ${currentWebsite.name}`,
                    message: vStatus === 'approved'
                        ? `Your institution website "${currentWebsite.name}" has been verified and activated.`
                        : `Verification for "${currentWebsite.name}" was marked ${vStatus}${rejectionReason ? `: ${rejectionReason}` : '. Please update documents and resubmit.'}`,
                    link: `/creator/{creatorId}/workspace/${currentWebsite.slug}`,
                    referenceType: 'website_verification',
                    referenceId: `${websiteId}:${vStatus}`,
                }).catch(() => {});
            }
        }
        const websiteData = { ...rawData };
        delete websiteData.creator_data;
        delete websiteData.creator;
        delete websiteData.website_information;
        delete websiteData.toggle_module_id;
        delete websiteData.module_ids;
        delete websiteData.package_id;
        if (websiteData.subscription_id !== undefined) {
            const targetSubId = websiteData.subscription_id ? Number(websiteData.subscription_id) : null;
            if (targetSubId) {
                const subRes = await queryDb(`SELECT * FROM subscriptions WHERE id = $1`, [targetSubId]);
                if (subRes.rows.length === 0) {
                    return NextResponse.json({ success: false, error: 'Selected subscription not found.' }, { status: 404 });
                }
                const sub = subRes.rows[0];
                const expectedCreatorId = Number(websiteData.creator_id || currentWebsite.creator_id);
                if (Number(sub.creator_id) !== expectedCreatorId) {
                    return NextResponse.json({ success: false, error: 'Selected subscription belongs to a different creator.' }, { status: 400 });
                }
                websiteData.subscription_id = targetSubId;
                if (sub.current_period_end) {
                    websiteData.subscription_expires_at = sub.current_period_end;
                }
                await queryDb(`UPDATE websites SET subscription_id = NULL WHERE subscription_id = $1 AND id != $2`, [targetSubId, websiteId]);
                await queryDb(`UPDATE subscriptions SET website_id = NULL WHERE website_id = $1 AND id != $2`, [websiteId, targetSubId]);
                await queryDb(`UPDATE subscriptions SET website_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [websiteId, targetSubId]);
            }
            else {
                websiteData.subscription_id = null;
                await queryDb(`UPDATE subscriptions SET website_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE website_id = $1`, [websiteId]);
            }
        }
        const requestedSubStatus = rawData.subscription_status !== undefined ? String(rawData.subscription_status).toLowerCase().trim() : undefined;
        if (requestedSubStatus && ALL_SUBSCRIPTION_STATUSES.includes(requestedSubStatus as any)) {
            const targetSubIdForStatus = websiteData.subscription_id !== undefined
                ? (websiteData.subscription_id ? Number(websiteData.subscription_id) : null)
                : currentWebsite.subscription_id;
            if (targetSubIdForStatus) {
                await queryDb(`UPDATE subscriptions SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [requestedSubStatus, targetSubIdForStatus]);
                if (requestedSubStatus !== 'active') {
                    websiteData.is_maintenance_mode = true;
                }
            }
        }
        delete websiteData.subscription_status;
        if (websiteData.is_published !== undefined) {
            const isPub = Boolean(websiteData.is_published);
            websiteData.is_maintenance_mode = !isPub;
            delete websiteData.is_published;
        }
        if (websiteData.status) {
            websiteData.status = String(websiteData.status).toLowerCase();
            if (!['active', 'pending', 'suspended', 'expired', 'archived'].includes(websiteData.status)) {
                websiteData.status = 'active';
            }
        }
        if (websiteData.subdomain) {
            const cleanSub = String(websiteData.subdomain).toLowerCase().trim().replace(/[^a-z0-9-]+/g, '');
            if (cleanSub) {
                await queryDb(`INSERT INTO website_domains (website_id, domain_type, domain, domain_name, is_primary, is_verified, dns_record_type, dns_record_value)
           VALUES ($1, 'subdomain', $2, $2, TRUE, TRUE, 'CNAME', 'domains.cricen.com')
           ON CONFLICT (domain) DO UPDATE SET is_primary = TRUE, updated_at = CURRENT_TIMESTAMP`, [websiteId, cleanSub]).catch((e: any) => console.error(e));
            }
        }
        if (websiteData.custom_domain !== undefined) {
            const rawCustom = String(websiteData.custom_domain || '').trim().toLowerCase();
            const isVerified = Boolean(rawData.custom_domain_verified);
            if (!rawCustom) {
                await queryDb(`DELETE FROM website_domains WHERE website_id = $1 AND domain_type IN ('custom_domain', 'custom')`, [websiteId]).catch(() => { });
            }
            else {
                await queryDb(`INSERT INTO website_domains (website_id, domain_type, domain, domain_name, is_primary, is_verified, dns_record_type, dns_record_value, verified_at)
           VALUES ($1, 'custom_domain', $2, $2, FALSE, $3, 'CNAME', 'domains.cricen.com', (CASE WHEN $3 THEN CURRENT_TIMESTAMP ELSE NULL END))
           ON CONFLICT (domain) DO UPDATE SET is_verified = $3, verified_at = (CASE WHEN $3 THEN CURRENT_TIMESTAMP ELSE NULL END), updated_at = CURRENT_TIMESTAMP`, [websiteId, rawCustom, isVerified]).catch((e: any) => console.error(e));
            }
        }
        else if (rawData.custom_domain_verified !== undefined) {
            const isVerified = Boolean(rawData.custom_domain_verified);
            await queryDb(`UPDATE website_domains SET is_verified = $1, verified_at = (CASE WHEN $1 THEN CURRENT_TIMESTAMP ELSE NULL END), updated_at = CURRENT_TIMESTAMP WHERE website_id = $2 AND domain_type IN ('custom_domain', 'custom')`, [isVerified, websiteId]).catch((e: any) => console.error(e));
        }
        if (websiteData.default_language !== undefined) {
            websiteData.default_language = normalizeLocale(websiteData.default_language);
        }
        const allowedWebsiteKeys = [
            'creator_id', 'subscription_id', 'name', 'slug',
            'institution_type', 'eiin_number', 'currency', 'default_language', 'font_family', 'heading_font',
            'status', 'is_verified', 'verification_notes', 'theme_id', 'active_custom_theme_id', 'primary_color', 'secondary_color', 'logo', 'logo_id', 'favicon', 'favicon_id',
            'contact_email', 'contact_phone', 'address', 'subscription_expires_at',
            'storage_used_mb', 'is_maintenance_mode', 'maintenance_message',
            'facebook_url', 'twitter_url', 'instagram_url', 'youtube_url', 'linkedin_url'
        ];
        if (websiteData.creator_id !== undefined && Number(websiteData.creator_id) !== Number(currentWebsite.creator_id)) {
            const newCreatorId = Number(websiteData.creator_id);
            await withTransaction(async (txQuery) => {
                const targetCreatorRes = await txQuery(
                    `SELECT id, is_active FROM creators WHERE id = $1 FOR UPDATE`,
                    [newCreatorId]
                );
                if (targetCreatorRes.rows.length === 0) {
                    throw new Error('Target creator account not found for ownership transfer.');
                }
                const siteLockRes = await txQuery(
                    `SELECT id, subscription_id FROM websites WHERE id = $1 FOR UPDATE`,
                    [websiteId]
                );
                const linkedSubId = siteLockRes.rows[0]?.subscription_id ? Number(siteLockRes.rows[0].subscription_id) : null;
                await txQuery(
                    `UPDATE websites SET creator_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
                    [newCreatorId, websiteId]
                );
                await txQuery(
                    `UPDATE subscriptions SET creator_id = $1, updated_at = CURRENT_TIMESTAMP WHERE website_id = $2 OR ($3::bigint IS NOT NULL AND id = $3::bigint)`,
                    [newCreatorId, websiteId, linkedSubId]
                );
                await txQuery(
                    `UPDATE custom_themes SET creator_id = $1, updated_at = CURRENT_TIMESTAMP WHERE website_id = $2`,
                    [newCreatorId, websiteId]
                );
                await txQuery(
                    `UPDATE purchases SET creator_id = $1, updated_at = CURRENT_TIMESTAMP WHERE website_id = $2`,
                    [newCreatorId, websiteId]
                );
            });
            delete websiteData.creator_id;
        }
        const keys = Object.keys(websiteData).filter((k: any) => allowedWebsiteKeys.includes(k));
        if (keys.length > 0) {
            const values = keys.map((k: any) => (typeof websiteData[k] === 'object' && websiteData[k] !== null ? JSON.stringify(websiteData[k]) : websiteData[k]));
            const setClauses = keys.map((k: any, i: any) => `"${k}" = $${i + 1}`);
            values.push(websiteId);
            await queryDb(`UPDATE websites SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length}`, values);
        }
        if (websiteData.theme_id) {
            const ownerRes = await queryDb(`SELECT creator_id FROM websites WHERE id = $1 LIMIT 1`, [websiteId]);
            const ownerCreatorId = Number(ownerRes.rows[0]?.creator_id || 0);
            if (ownerCreatorId) {
                await ensureWebsiteCustomThemeExtracted({
                    websiteId,
                    creatorId: ownerCreatorId,
                    themeId: Number(websiteData.theme_id),
                }).catch(() => {});
            }
        }
        await enforceSubscriptionMaintenanceForWebsite(websiteId);
        await invalidateWebsiteCache(websiteId).catch(() => { });
        const refreshed = await fetchFullWebsite(websiteId);
        return NextResponse.json({
            success: true,
            message: 'Website data and status updated successfully.',
            record: refreshed,
            website: refreshed,
        });
    }
    catch (error: any) {
        console.error(error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export const PATCH = PUT;
export async function DELETE(request: any, { params }: any) {
    try {
        const auth = await hasModulePermission(request, 'websites', 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const resolvedParams = await params;
        const websiteId = Number(resolvedParams?.id);
        if (!websiteId || isNaN(websiteId)) {
            return NextResponse.json({ success: false, error: 'Invalid Website ID' }, { status: 400 });
        }
        const scheduled = await scheduleWebsiteDeletion(websiteId, 'developer');
        if (!scheduled) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            scheduled: true,
            deletion_scheduled_at: scheduled.deletion_scheduled_at,
            website: scheduled,
            message: `Website scheduled for permanent deletion in 30 days (${new Date(scheduled.deletion_scheduled_at).toLocaleDateString()}).`,
        });
    }
    catch (error: any) {
        console.error(error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
