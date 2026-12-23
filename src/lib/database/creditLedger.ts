import { withTransaction } from './db';
import { ensureRedisReady, isRedisConnected } from '../redis/redisClient';

export interface ConsumeQuotaParams {
  websiteId: string | number;
  metric: 'sms' | 'mail';
  count: number;
  yearMonth: string;
  referenceId?: string | null;
  notes?: string | null;
}

export interface ConsumeQuotaResult {
  subscriptionId: number | null;
  monthlyLimit: number;
  monthlyUsedBefore: number;
  monthlyBurn: number;
  addonDeducted: number;
  addonBalanceAfter: number;
}

/**
 * Computes the next monthly credit reset timestamp (>= now) by advancing from an anchor.
 */
export function computeNextCreditsResetAt(anchor?: Date | string | null): Date {
  const now = new Date();
  let next = anchor ? new Date(anchor) : new Date(now.getTime());
  if (Number.isNaN(next.getTime())) {
    next = new Date(now.getTime());
  }
  while (next.getTime() <= now.getTime()) {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
}

/**
 * Atomically burns the website subscription's monthly plan allowance
 * (`subscriptions.{sms|email}_credits_per_month` minus `{sms|email}_credits_used`,
 * auto-resetting on `credits_reset_at` billing-month boundaries) FIRST, then deducts
 * any overflow from `subscriptions.addon_{sms|mail}_balance` and records a negative
 * delta row in `website_credit_ledger`. Also keeps `website_monthly_usages` & Redis in sync.
 */
export async function consumeWebsiteCreditOrQuota({
  websiteId,
  metric,
  count,
  yearMonth,
  referenceId = null,
  notes = null,
}: ConsumeQuotaParams): Promise<ConsumeQuotaResult> {
  const requested = Math.max(1, parseInt(String(count), 10) || 1);
  const limitField = metric === 'sms' ? 'monthly_sms_limit' : 'monthly_mail_limit';
  const subPerMonthCol = metric === 'sms' ? 'sms_credits_per_month' : 'email_credits_per_month';
  const subUsedCol = metric === 'sms' ? 'sms_credits_used' : 'email_credits_used';
  const addonBalCol = metric === 'sms' ? 'addon_sms_balance' : 'addon_mail_balance';
  const usageCol = metric === 'sms' ? 'sms_count' : 'mail_count';
  const fallbackLimit = metric === 'sms' ? 200 : 1000;
  const reason = metric === 'sms' ? 'sms_sent' : 'mail_sent';

  let postTxSmsUsed: number | null = null;
  let postTxMailUsed: number | null = null;

  const result = await withTransaction(async (txQuery) => {
    const subRes = await txQuery(
      `SELECT
         s.id AS subscription_id,
         s.status AS sub_status,
         s.sms_credits_per_month,
         s.sms_credits_used,
         s.email_credits_per_month,
         s.email_credits_used,
         s.credits_reset_at,
         s.addon_sms_balance,
         s.addon_mail_balance,
         s.limits_snapshot,
         COALESCE(s.monthly_sms_limit, (s.limits_snapshot->>'monthly_sms_limit')::int, p.monthly_sms_limit) AS resolved_monthly_sms_limit,
         COALESCE(s.monthly_mail_limit, (s.limits_snapshot->>'monthly_mail_limit')::int, p.monthly_mail_limit) AS resolved_monthly_mail_limit,
         COALESCE(
           s.is_sms_allowed,
           (s.limits_snapshot->>'is_sms_allowed')::boolean,
           p.is_sms_allowed,
           TRUE
         ) AS is_sms_allowed
       FROM websites w
       LEFT JOIN subscriptions s
         ON (s.id = w.subscription_id OR s.website_id = w.id OR (s.creator_id = w.creator_id AND s.website_id IS NULL))
         AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing', 'completed')
         AND COALESCE(s.is_active, TRUE) = TRUE
       LEFT JOIN packages p ON p.id = s.package_id
       WHERE w.id = $1
       ORDER BY (CASE WHEN s.website_id = w.id THEN 0 WHEN s.id = w.subscription_id THEN 1 ELSE 2 END) ASC, s.id DESC
       LIMIT 1
       FOR UPDATE OF s`,
      [websiteId]
    );

    const subRow = subRes.rows[0] || null;
    const subscriptionId = subRow?.subscription_id ? Number(subRow.subscription_id) : null;

    let monthlyLimit = fallbackLimit;
    let monthlyUsedBefore = 0;
    let currentAddonBalance = 0;

    if (subscriptionId && subRow) {
      const resolvedField = metric === 'sms' ? subRow.resolved_monthly_sms_limit : subRow.resolved_monthly_mail_limit;
      const colLimit = subRow[subPerMonthCol];
      if (resolvedField !== null && resolvedField !== undefined && Number.isFinite(Number(resolvedField))) {
        monthlyLimit = Math.max(0, parseInt(String(resolvedField), 10) || 0);
      } else if (colLimit !== null && colLimit !== undefined && Number.isFinite(Number(colLimit))) {
        monthlyLimit = Math.max(0, parseInt(String(colLimit), 10) || 0);
      }

      if (metric === 'sms' && subRow.is_sms_allowed === false) {
        monthlyLimit = 0;
      }

      currentAddonBalance = Math.max(0, parseInt(String(subRow[addonBalCol] ?? 0), 10) || 0);

      // Reset monthly credits cleanly whenever billing month reset boundary passes
      const resetAt = subRow.credits_reset_at ? new Date(subRow.credits_reset_at) : null;
      if (!resetAt || Number.isNaN(resetAt.getTime()) || resetAt.getTime() <= Date.now()) {
        const nextReset = computeNextCreditsResetAt(resetAt);
        await txQuery(
          `UPDATE subscriptions
           SET sms_credits_used = 0,
               email_credits_used = 0,
               credits_reset_at = $1,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [nextReset, subscriptionId]
        );
        monthlyUsedBefore = 0;
      } else {
        monthlyUsedBefore = Math.max(0, parseInt(String(subRow[subUsedCol] ?? 0), 10) || 0);
      }
    } else {
      await txQuery(
        `INSERT INTO website_monthly_usages (website_id, year_month, mail_count, sms_count)
         VALUES ($1, $2, 0, 0)
         ON CONFLICT (website_id, year_month) DO NOTHING`,
        [websiteId, yearMonth]
      );
      const usageRes = await txQuery(
        `SELECT mail_count, sms_count
         FROM website_monthly_usages
         WHERE website_id = $1 AND year_month = $2
         FOR UPDATE`,
        [websiteId, yearMonth]
      );
      monthlyUsedBefore = Math.max(0, parseInt(String(usageRes.rows[0]?.[usageCol] ?? 0), 10) || 0);
    }

    const monthlyRemaining = Math.max(0, monthlyLimit - monthlyUsedBefore);
    const monthlyBurn = Math.min(requested, monthlyRemaining);
    const overflow = requested - monthlyBurn;
    const addonDeducted = Math.min(overflow, currentAddonBalance);
    const addonBalanceAfter = Math.max(0, currentAddonBalance - addonDeducted);

    if (subscriptionId) {
      if (monthlyBurn > 0 || addonDeducted > 0) {
        await txQuery(
          `UPDATE subscriptions
           SET ${subUsedCol} = ${subUsedCol} + $1,
               ${addonBalCol} = GREATEST(0, ${addonBalCol} - $2),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $3`,
          [monthlyBurn, addonDeducted, subscriptionId]
        );
      }
      if (addonDeducted > 0) {
        await txQuery(
          `INSERT INTO website_credit_ledger (
             website_id, subscription_id, metric, delta, reason, reference_id, notes
           ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            websiteId,
            subscriptionId,
            metric,
            -addonDeducted,
            reason,
            referenceId ? String(referenceId).slice(0, 120) : null,
            notes || `Consumed ${addonDeducted} ${metric.toUpperCase()} add-on credit(s) beyond monthly plan quota`,
          ]
        );
      }
    }

    // Keep calendar monthly usage audit table aligned for dashboards/analytics
    if (monthlyBurn > 0) {
      await txQuery(
        `INSERT INTO website_monthly_usages (website_id, year_month, mail_count, sms_count)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (website_id, year_month) DO UPDATE SET
           ${usageCol} = website_monthly_usages.${usageCol} + EXCLUDED.${usageCol},
           updated_at = CURRENT_TIMESTAMP`,
        [websiteId, yearMonth, metric === 'mail' ? monthlyBurn : 0, metric === 'sms' ? monthlyBurn : 0]
      );
    }

    if (metric === 'sms') postTxSmsUsed = monthlyUsedBefore + monthlyBurn;
    if (metric === 'mail') postTxMailUsed = monthlyUsedBefore + monthlyBurn;

    return {
      subscriptionId,
      monthlyLimit,
      monthlyUsedBefore,
      monthlyBurn,
      addonDeducted,
      addonBalanceAfter,
    };
  });

  // Keep Redis usage cache synchronized so no stale counts remain after credit burn
  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      if (metric === 'sms' && postTxSmsUsed !== null) {
        await client.set(`tenant:${websiteId}:sms:${yearMonth}`, String(postTxSmsUsed), 'EX', 60 * 24 * 60 * 60);
      }
      if (metric === 'mail' && postTxMailUsed !== null) {
        await client.set(`tenant:${websiteId}:mail:${yearMonth}`, String(postTxMailUsed), 'EX', 60 * 24 * 60 * 60);
      }
    }
  } catch { }

  return result;
}
