import { queryDb } from './db';
import { purgeWebsite } from './websitePurge';
import { invalidateWebsiteCache } from '../middleware/websiteResolver';
import { notifyCreator, notifyDeveloperAllowed } from '../notifications/service';

export const ALL_SUBSCRIPTION_STATUSES = [
  'active',
  'inactive',
  'suspended',
  'trailing',
  'past_due',
  'cancelled',
  'expired',
] as const;

let lastSyncMs = 0;
let activeSyncPromise: Promise<any> | null = null;

export function isSubscriptionActiveRecord(sub: any): boolean {
  if (!sub) return false;
  if (sub.is_active === false || sub.subscription_is_active === false) return false;
  const st = String(sub.status || sub.subscription_status || '').toLowerCase().trim();
  if (st !== 'active' && st !== 'trailing') return false;
  const periodEnd = sub.current_period_end || sub.subscription_period_end;
  if (periodEnd) {
    const endDate = new Date(periodEnd);
    if (!Number.isNaN(endDate.getTime())) {
      const graceDays = Math.max(0, Number(sub.grace_period ?? sub.subscription_grace_period ?? sub.package_grace_period ?? 0) || 0);
      const effectiveEndMs = endDate.getTime() + graceDays * 24 * 60 * 60 * 1000;
      if (effectiveEndMs <= Date.now()) {
        return false;
      }
    }
  }
  return true;
}

export async function syncExpiredSubscriptionsAndMaintenance() {
  try {
    const expiredRes = await queryDb(
      `UPDATE subscriptions s
       SET status = 'expired', updated_at = CURRENT_TIMESTAMP
       FROM (
         SELECT s2.id,
                COALESCE(s2.grace_period, (s2.limits_snapshot->>'grace_period')::int, p2.grace_period, 0) AS eff_grace
         FROM subscriptions s2
         LEFT JOIN packages p2 ON p2.id = s2.package_id
       ) cfg
       WHERE s.id = cfg.id
         AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing')
         AND s.current_period_end IS NOT NULL
         AND (s.current_period_end + (cfg.eff_grace * INTERVAL '1 day')) <= CURRENT_TIMESTAMP
       RETURNING s.id, s.creator_id, s.website_id, s.package_id, s.billing_cycle, s.current_period_end`
    );

    if (expiredRes.rows.length > 0) {
      const subIds = expiredRes.rows.map((r: any) => Number(r.id));
      await queryDb(
        `UPDATE websites
         SET status = 'inactive',
             is_maintenance_mode = TRUE,
             updated_at = CURRENT_TIMESTAMP
         WHERE (subscription_id = ANY($1::bigint[])
                OR id IN (SELECT website_id FROM subscriptions WHERE id = ANY($1::bigint[]) AND website_id IS NOT NULL))
           AND LOWER(COALESCE(status, 'active')) IN ('active', 'pending')`,
        [subIds]
      ).catch(() => {});
    }

    await queryDb(
      `UPDATE package_trials pt
       SET status = 'expired',
           updated_at = CURRENT_TIMESTAMP
       WHERE pt.status = 'active'
         AND (
           pt.expires_at <= CURRENT_TIMESTAMP
           OR EXISTS (
             SELECT 1 FROM subscriptions s
             WHERE s.id = pt.subscription_id
               AND LOWER(COALESCE(s.status, '')) IN ('inactive', 'expired', 'cancelled')
           )
         )`
    ).catch(() => {});

    for (const sub of expiredRes.rows || []) {
      const endDateStr = sub.current_period_end
        ? new Date(sub.current_period_end).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      await notifyCreator({
        creatorId: sub.creator_id,
        websiteId: sub.website_id,
        type: 'subscription_over',
        title: 'Subscription Period Ended',
        message: `Your subscription #${sub.id} ended on ${endDateStr}. Please renew to keep your portals active.`,
        link: '/creator/{creatorId}/subscription',
        referenceType: 'subscription_over',
        referenceId: `${sub.id}:${endDateStr}`,
        metadata: { subscriptionId: sub.id, expiredAt: sub.current_period_end },
        dedupeByRef: true,
      });
      await notifyDeveloperAllowed({
        moduleSlug: 'subscriptions',
        type: 'subscription_over',
        title: `Subscription Expired (#${sub.id})`,
        message: `Creator #${sub.creator_id} subscription #${sub.id} expired on ${endDateStr}.`,
        link: `/developer/subscriptions/${sub.id}`,
        referenceType: 'subscription',
        referenceId: sub.id,
      });
    }

    const expiringRes = await queryDb(
      `SELECT id, creator_id, website_id, current_period_end
       FROM subscriptions
       WHERE LOWER(COALESCE(status, '')) = 'active'
         AND current_period_end IS NOT NULL
         AND current_period_end > CURRENT_TIMESTAMP
         AND current_period_end <= CURRENT_TIMESTAMP + INTERVAL '3 days'`
    ).catch(() => ({ rows: [] }));

    for (const sub of expiringRes.rows || []) {
      const endDateStr = new Date(sub.current_period_end).toISOString().slice(0, 10);
      await notifyCreator({
        creatorId: sub.creator_id,
        websiteId: sub.website_id,
        type: 'subscription_expiring',
        title: 'Subscription Expiring Soon',
        message: `Your subscription #${sub.id} will expire on ${endDateStr}. Renew ahead of time to prevent downtime.`,
        link: '/creator/{creatorId}/subscription',
        referenceType: 'subscription_expiring',
        referenceId: `${sub.id}:${endDateStr}`,
        metadata: { subscriptionId: sub.id, expiresAt: sub.current_period_end },
        dedupeByRef: true,
      });
    }

    const lockedSites = await queryDb(
      `UPDATE websites w
       SET status = CASE WHEN LOWER(COALESCE(w.status, 'active')) = 'active' THEN 'inactive' ELSE w.status END,
           is_maintenance_mode = TRUE,
           updated_at = CURRENT_TIMESTAMP
       WHERE NOT COALESCE(w.is_maintenance_mode, FALSE)
         AND (
           LOWER(COALESCE(w.status, 'active')) <> 'active'
           OR (
             NOT EXISTS (
               SELECT 1
               FROM subscriptions s
               LEFT JOIN packages p ON p.id = s.package_id
               WHERE (
                 s.id = w.subscription_id
                 OR s.website_id = w.id
                 OR (s.creator_id = w.creator_id AND s.website_id IS NULL)
               )
               AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing')
               AND COALESCE(s.is_active, TRUE) = TRUE
               AND (
                 s.current_period_end IS NULL
                 OR (s.current_period_end + (COALESCE(s.grace_period, (s.limits_snapshot->>'grace_period')::int, p.grace_period, 0) * INTERVAL '1 day')) > CURRENT_TIMESTAMP
               )
             )
             AND (
               (w.subscription_expires_at IS NOT NULL AND w.subscription_expires_at <= CURRENT_TIMESTAMP)
               OR EXISTS (
                 SELECT 1 FROM subscriptions s_any
                 WHERE s_any.id = w.subscription_id
                    OR s_any.website_id = w.id
                    OR (s_any.creator_id = w.creator_id AND s_any.website_id IS NULL)
               )
             )
           )
         )
       RETURNING w.id`
    );

    for (const row of lockedSites.rows || []) {
      await invalidateWebsiteCache(row.id).catch(() => {});
    }
    return { lockedCount: lockedSites.rows?.length || 0 };
  } catch (err) {
    console.error('Lifecycle subscription sync error:', err);
    return { lockedCount: 0 };
  }
}

export async function processExpiredScheduledDeletions() {
  try {
    const dueSites = await queryDb(
      `SELECT id FROM websites
       WHERE deletion_scheduled_at IS NOT NULL
         AND deletion_scheduled_at <= CURRENT_TIMESTAMP
       ORDER BY deletion_scheduled_at ASC
       LIMIT 20`
    );

    let purgedCount = 0;
    for (const site of dueSites.rows || []) {
      try {
        await purgeWebsite(null, { websiteId: Number(site.id) });
        await invalidateWebsiteCache(site.id).catch(() => {});
        purgedCount++;
      } catch (purgeErr) {
        console.error(`Failed scheduled purge for website #${site.id}:`, purgeErr);
      }
    }
    return { purgedCount };
  } catch (err) {
    console.error('Lifecycle scheduled deletion error:', err);
    return { purgedCount: 0 };
  }
}

export async function ensureLifecycleSynced(force: boolean = false) {
  const now = Date.now();
  if (!force && activeSyncPromise) {
    return activeSyncPromise;
  }
  if (!force && now - lastSyncMs < 60_000) {
    return { skipped: true };
  }
  lastSyncMs = now;
  activeSyncPromise = (async () => {
    const subRes = await syncExpiredSubscriptionsAndMaintenance();
    const delRes = await processExpiredScheduledDeletions();
    return { ...subRes, ...delRes };
  })().finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

export async function enforceSubscriptionMaintenanceForWebsite(websiteId: number) {
  const res = await queryDb(
    `SELECT w.id, w.status, w.is_maintenance_mode, w.subscription_id, w.subscription_expires_at,
            s.id AS matched_subscription_id,
            s.status AS sub_status, s.is_active AS sub_is_active, s.current_period_end AS sub_period_end,
            COALESCE(s.grace_period, (s.limits_snapshot->>'grace_period')::int, p.grace_period, 0) AS package_grace_period
     FROM websites w
     LEFT JOIN LATERAL (
       SELECT sub.*
       FROM subscriptions sub
       LEFT JOIN packages pkg ON pkg.id = sub.package_id
       WHERE sub.id = w.subscription_id
          OR sub.website_id = w.id
          OR (sub.creator_id = w.creator_id AND sub.website_id IS NULL)
       ORDER BY
         (CASE
           WHEN LOWER(COALESCE(sub.status, '')) IN ('active', 'trailing')
             AND COALESCE(sub.is_active, TRUE) = TRUE
             AND (sub.current_period_end IS NULL OR (sub.current_period_end + (COALESCE(sub.grace_period, (sub.limits_snapshot->>'grace_period')::int, pkg.grace_period, 0) * INTERVAL '1 day')) > CURRENT_TIMESTAMP)
           THEN 0 ELSE 1
         END) ASC,
         (CASE WHEN sub.website_id = w.id THEN 0 WHEN sub.id = w.subscription_id THEN 1 ELSE 2 END) ASC,
         sub.id DESC
       LIMIT 1
     ) s ON true
     LEFT JOIN packages p ON p.id = s.package_id
     WHERE w.id = $1
     LIMIT 1`,
    [websiteId]
  );
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  const websiteStatusActive = String(row.status || 'active').toLowerCase() === 'active';
  const expiresAt = row.subscription_expires_at ? new Date(row.subscription_expires_at) : null;
  const hasValidWebsiteExpiry = Boolean(expiresAt && !Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() > Date.now());
  const isExpiredByWebsiteTimestamp = Boolean(expiresAt && !Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() <= Date.now());
  const hasAnySubscription = Boolean(row.matched_subscription_id);
  const activeSub = isSubscriptionActiveRecord({
    status: row.sub_status,
    is_active: row.sub_is_active,
    current_period_end: row.sub_period_end,
    grace_period: row.package_grace_period,
  });
  const active =
    websiteStatusActive &&
    (activeSub || hasValidWebsiteExpiry || (!hasAnySubscription && !isExpiredByWebsiteTimestamp));

  if (!active && !row.is_maintenance_mode) {
    await queryDb(
      `UPDATE websites SET is_maintenance_mode = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [websiteId]
    );
    await invalidateWebsiteCache(websiteId).catch(() => {});
  }
  return { websiteId, isSubscriptionActive: active };
}

export async function scheduleWebsiteDeletion(
  websiteId: number,
  requestedBy: 'creator' | 'developer',
  creatorId?: number
) {
  const params: any[] = [requestedBy, websiteId];
  let whereSql = `id = $2`;
  if (creatorId !== undefined) {
    params.push(creatorId);
    whereSql += ` AND creator_id = $3`;
  }
  const upd = await queryDb(
    `UPDATE websites
     SET deletion_requested_at = COALESCE(deletion_requested_at, CURRENT_TIMESTAMP),
         deletion_scheduled_at = COALESCE(deletion_scheduled_at, CURRENT_TIMESTAMP + INTERVAL '30 days'),
         deletion_requested_by = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE ${whereSql}
     RETURNING *`,
    params
  );
  if (upd.rows.length === 0) {
    return null;
  }
  await invalidateWebsiteCache(websiteId).catch(() => {});
  return upd.rows[0];
}

export async function cancelWebsiteDeletion(websiteId: number, creatorId?: number) {
  const params: any[] = [websiteId];
  let whereSql = `id = $1`;
  if (creatorId !== undefined) {
    params.push(creatorId);
    whereSql += ` AND creator_id = $2`;
  }
  const upd = await queryDb(
    `UPDATE websites
     SET deletion_requested_at = NULL,
         deletion_scheduled_at = NULL,
         deletion_requested_by = NULL,
         updated_at = CURRENT_TIMESTAMP
     WHERE ${whereSql}
     RETURNING *`,
    params
  );
  if (upd.rows.length === 0) {
    return null;
  }
  await invalidateWebsiteCache(websiteId).catch(() => {});
  return upd.rows[0];
}
