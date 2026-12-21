import { withTransaction } from './db';

export interface ConsumeQuotaParams {
  websiteId: string | number;
  metric: 'sms' | 'mail';
  count: number;
  yearMonth: string;
  referenceId?: string | null;
  notes?: string | null;
}

export interface ConsumeQuotaResult {
  monthlyLimit: number;
  monthlyUsedBefore: number;
  monthlyBurn: number;
  addonDeducted: number;
  addonBalanceAfter: number;
}

/**
 * Atomically burns monthly plan quota (limits_snapshot / package limit minus website_monthly_usages)
 * FIRST, then deducts any overflow from website_usage_quotas.addon_{sms|mail}_balance and records
 * a negative delta row in website_credit_ledger.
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
  const usageCol = metric === 'sms' ? 'sms_count' : 'mail_count';
  const balanceCol = metric === 'sms' ? 'addon_sms_balance' : 'addon_mail_balance';
  const fallbackLimit = metric === 'sms' ? 200 : 1000;
  const reason = metric === 'sms' ? 'sms_sent' : 'mail_sent';

  return await withTransaction(async (txQuery) => {
    const subRes = await txQuery(
      `SELECT
         COALESCE(
           NULLIF(s.limits_snapshot->>'${limitField}', '')::int,
           p.${limitField}
         ) AS monthly_limit,
         COALESCE(
           (s.limits_snapshot->>'is_sms_allowed')::boolean,
           p.is_sms_allowed,
           TRUE
         ) AS is_sms_allowed
       FROM websites w
       LEFT JOIN subscriptions s
         ON (s.id = w.subscription_id OR s.website_id = w.id OR (s.creator_id = w.creator_id AND s.website_id IS NULL))
         AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing', 'completed')
       LEFT JOIN packages p ON p.id = s.package_id
       WHERE w.id = $1
       ORDER BY (CASE WHEN s.website_id = w.id THEN 0 WHEN s.id = w.subscription_id THEN 1 ELSE 2 END) ASC, s.id DESC
       LIMIT 1`,
      [websiteId]
    );

    const subRow = subRes.rows[0];
    let monthlyLimit = fallbackLimit;
    if (subRow && subRow.monthly_limit !== null && subRow.monthly_limit !== undefined) {
      monthlyLimit = Math.max(0, parseInt(String(subRow.monthly_limit), 10) || 0);
    }
    if (metric === 'sms' && subRow && subRow.is_sms_allowed === false) {
      monthlyLimit = 0;
    }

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

    const monthlyUsedBefore = Math.max(0, parseInt(String(usageRes.rows[0]?.[usageCol] ?? 0), 10) || 0);
    const monthlyRemaining = Math.max(0, monthlyLimit - monthlyUsedBefore);
    const monthlyBurn = Math.min(requested, monthlyRemaining);
    const overflow = requested - monthlyBurn;

    if (monthlyBurn > 0) {
      await txQuery(
        `UPDATE website_monthly_usages
         SET ${usageCol} = ${usageCol} + $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $2 AND year_month = $3`,
        [monthlyBurn, websiteId, yearMonth]
      );
    }

    let addonDeducted = 0;
    let addonBalanceAfter = 0;

    if (overflow > 0) {
      await txQuery(
        `INSERT INTO website_usage_quotas (website_id)
         VALUES ($1)
         ON CONFLICT (website_id) DO NOTHING`,
        [websiteId]
      );

      const quotaRes = await txQuery(
        `SELECT ${balanceCol} AS addon_balance
         FROM website_usage_quotas
         WHERE website_id = $1
         FOR UPDATE`,
        [websiteId]
      );

      const currentAddonBalance = Math.max(
        0,
        parseInt(String(quotaRes.rows[0]?.addon_balance ?? 0), 10) || 0
      );
      addonDeducted = Math.min(overflow, currentAddonBalance);
      addonBalanceAfter = Math.max(0, currentAddonBalance - addonDeducted);

      if (addonDeducted > 0) {
        await txQuery(
          `UPDATE website_usage_quotas
           SET ${balanceCol} = GREATEST(0, ${balanceCol} - $1),
               updated_at = CURRENT_TIMESTAMP
           WHERE website_id = $2`,
          [addonDeducted, websiteId]
        );

        await txQuery(
          `INSERT INTO website_credit_ledger (
             website_id, metric, delta, reason, reference_id, notes
           ) VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            websiteId,
            metric,
            -addonDeducted,
            reason,
            referenceId ? String(referenceId).slice(0, 120) : null,
            notes || `Consumed ${addonDeducted} ${metric.toUpperCase()} credit(s) beyond monthly plan quota`,
          ]
        );
      }
    } else {
      const balRes = await txQuery(
        `SELECT ${balanceCol} AS addon_balance FROM website_usage_quotas WHERE website_id = $1 LIMIT 1`,
        [websiteId]
      ).catch(() => ({ rows: [] as any[] }));
      addonBalanceAfter = Math.max(0, parseInt(String(balRes.rows[0]?.addon_balance ?? 0), 10) || 0);
    }

    return {
      monthlyLimit,
      monthlyUsedBefore,
      monthlyBurn,
      addonDeducted,
      addonBalanceAfter,
    };
  });
}
