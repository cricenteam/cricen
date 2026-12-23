import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';

export async function GET(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Valid creator session required' },
        { status: 401 }
      );
    }

    const creatorId = Number(sessionCreator.id);

    const [addonsRes, subscriptionsRes, websitesRes] = await Promise.all([
      queryDb(
        `SELECT id, name, slug, addon_type, quantity,
                bdt_price, usd_price, eur_price, gbp_price, aud_price, cad_price,
                validity_days, is_active, created_at
         FROM addon_packages
         WHERE is_active = TRUE
         ORDER BY addon_type ASC, quantity ASC, id ASC`
      ),
      queryDb(
        `SELECT s.id,
                COALESCE(s.subscription_id, 'SUB-' || s.id::text) AS subscription_ref,
                s.package_id,
                COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
                s.status,
                s.billing_cycle,
                s.is_trial,
                s.current_period_end,
                COALESCE(s.sms_credits_per_month, 0) AS sms_credits_per_month,
                COALESCE(s.sms_credits_used, 0) AS sms_credits_used,
                COALESCE(s.email_credits_per_month, 0) AS email_credits_per_month,
                COALESCE(s.email_credits_used, 0) AS email_credits_used,
                COALESCE(s.addon_sms_balance, 0) AS addon_sms_balance,
                COALESCE(s.addon_mail_balance, 0) AS addon_mail_balance,
                COALESCE(s.addon_storage_mb, 0) AS addon_storage_mb,
                COALESCE(s.addon_students, 0) AS addon_students,
                COALESCE(s.website_id, w.id) AS website_id,
                w.name AS website_name,
                w.slug AS website_slug,
                COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS primary_domain
         FROM subscriptions s
         LEFT JOIN packages p ON p.id = s.package_id
         LEFT JOIN websites w ON (w.subscription_id = s.id OR w.id = s.website_id)
         WHERE s.creator_id = $1
           AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing', 'completed', 'expired', 'past_due', 'inactive')
         ORDER BY
           CASE WHEN LOWER(COALESCE(s.status, '')) IN ('active', 'trailing', 'completed') THEN 0 ELSE 1 END ASC,
           s.id DESC`,
        [creatorId]
      ),
      queryDb(
        `SELECT w.id, w.name, w.slug, w.status, w.is_verified, w.subscription_id,
                COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS primary_domain,
                COALESCE(s.addon_sms_balance, 0) AS addon_sms_balance,
                COALESCE(s.addon_mail_balance, 0) AS addon_mail_balance,
                COALESCE(s.max_students, (s.limits_snapshot->>'max_students')::int, p.max_students, 500) + COALESCE(s.addon_students, 0) AS max_students,
                (COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) + COALESCE(s.addon_storage_mb, 0))::bigint * 1024 * 1024 AS max_storage_bytes
         FROM websites w
         LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id)
         LEFT JOIN packages p ON p.id = s.package_id
         WHERE w.creator_id = $1
         ORDER BY w.id DESC`,
        [creatorId]
      ),
    ]);

    return NextResponse.json({
      success: true,
      addons: addonsRes.rows || [],
      subscriptions: subscriptionsRes.rows || [],
      websites: websitesRes.rows || [],
    });
  } catch (error: any) {
    console.error('Creator Addons GET API error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load add-on packages.' },
      { status: 500 }
    );
  }
}
