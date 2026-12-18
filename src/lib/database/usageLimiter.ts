import { queryDb } from './db';
import { ensureRedisReady, isRedisConnected } from '../redis/redisClient';

export function getCurrentYearMonth(date: Date | string | number = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export interface WebsiteUsageLimits {
  websiteId: string | number | null;
  yearMonth: string;
  packageName: string;
  isSmsAllowed: boolean;
  isCourseAllowed: boolean;
  isPaymentGatewayAllowed: boolean;
  maxCourses: number;
  monthlyMail: number;
  monthlySms: number;
  mailCount: number;
  smsCount: number;
  mailRemaining: number;
  smsRemaining: number;
  canSendMail: boolean;
  canSendSms: boolean;
}

export async function getWebsiteMonthlyUsageAndLimits(websiteId: string | number | null): Promise<WebsiteUsageLimits> {
  if (!websiteId) {
    return {
      websiteId: null,
      yearMonth: getCurrentYearMonth(),
      packageName: 'Platform Default',
      isSmsAllowed: true,
      isCourseAllowed: true,
      isPaymentGatewayAllowed: true,
      maxCourses: 100,
      monthlyMail: 1000,
      monthlySms: 200,
      mailCount: 0,
      smsCount: 0,
      mailRemaining: 1000,
      smsRemaining: 200,
      canSendMail: true,
      canSendSms: true,
    };
  }

  const yearMonth = getCurrentYearMonth();

  let monthlyMail = 1000;
  let monthlySms = 200;
  let isSmsAllowed = true;
  let isCourseAllowed = false;
  let isPaymentGatewayAllowed = true;
  let maxCourses = 0;
  let packageName = 'Standard Academy';

  try {
    const pkgRes = await queryDb(
      `SELECT p.id AS package_id, p.name AS package_name,
              p.is_sms_allowed, p.monthly_sms_limit, p.monthly_mail_limit,
              p.is_course_allowed, p.max_courses,
              COALESCE(p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
       FROM websites w
       LEFT JOIN subscriptions s ON s.website_id = w.id AND s.status = 'active'
       LEFT JOIN packages p ON p.id = s.package_id
       WHERE w.id = $1
       ORDER BY s.id DESC
       LIMIT 1`,
      [websiteId]
    );

    let pkgRow = pkgRes.rows[0]?.package_id ? pkgRes.rows[0] : null;
    if (!pkgRow) {
      const creatorSubRes = await queryDb(
        `SELECT p.id AS package_id, p.name AS package_name,
                p.is_sms_allowed, p.monthly_sms_limit, p.monthly_mail_limit,
                p.is_course_allowed, p.max_courses,
                COALESCE(p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
         FROM websites w
         JOIN subscriptions s ON s.creator_id = w.creator_id AND s.status = 'active'
         JOIN packages p ON p.id = s.package_id
         WHERE w.id = $1
         ORDER BY s.id DESC
         LIMIT 1`,
        [websiteId]
      );
      if (creatorSubRes.rows[0]?.package_id) {
        pkgRow = creatorSubRes.rows[0];
      }
    }

    if (pkgRow) {
      packageName = pkgRow.package_name || packageName;
      isSmsAllowed = pkgRow.is_sms_allowed !== false;
      monthlySms = pkgRow.monthly_sms_limit !== null && pkgRow.monthly_sms_limit !== undefined
        ? Math.max(0, parseInt(pkgRow.monthly_sms_limit, 10) || 0)
        : 200;
      monthlyMail = pkgRow.monthly_mail_limit !== null && pkgRow.monthly_mail_limit !== undefined
        ? Math.max(0, parseInt(pkgRow.monthly_mail_limit, 10) || 0)
        : 1000;
      isCourseAllowed = Boolean(pkgRow.is_course_allowed);
      isPaymentGatewayAllowed = pkgRow.is_payment_gateway_allowed !== false;
      maxCourses = Math.max(0, parseInt(pkgRow.max_courses, 10) || 0);
    } else {
      const quotaRes = await queryDb(
        `SELECT sms_credits_total, email_credits_total FROM website_usage_quotas WHERE website_id = $1 LIMIT 1`,
        [websiteId]
      ).catch(() => ({ rows: [] as any[] }));
      if (quotaRes.rows.length > 0) {
        const qSms = parseInt(quotaRes.rows[0].sms_credits_total, 10);
        const qMail = parseInt(quotaRes.rows[0].email_credits_total, 10);
        if (Number.isFinite(qSms) && qSms >= 0) {
          monthlySms = qSms;
          isSmsAllowed = qSms > 0;
        }
        if (Number.isFinite(qMail) && qMail > 0) {
          monthlyMail = qMail;
        }
      }
    }
  } catch (err: any) {
    console.warn(`[UsageLimiter] Error resolving package limits for website ${websiteId}:`, err.message);
  }

  let mailCount: number | null = null;
  let smsCount: number | null = null;

  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const [rMail, rSms] = await Promise.all([
        client.get(`tenant:${websiteId}:mail:${yearMonth}`),
        client.get(`tenant:${websiteId}:sms:${yearMonth}`),
      ]);
      if (rMail !== null) mailCount = parseInt(rMail, 10) || 0;
      if (rSms !== null) smsCount = parseInt(rSms, 10) || 0;
    }
  } catch { }

  if (mailCount === null || smsCount === null) {
    try {
      const usageRes = await queryDb(
        `SELECT mail_count, sms_count
         FROM website_monthly_usages
         WHERE website_id = $1 AND year_month = $2
         LIMIT 1`,
        [websiteId, yearMonth]
      );
      const dbMail = usageRes.rows.length > 0 ? parseInt(usageRes.rows[0].mail_count, 10) || 0 : 0;
      const dbSms = usageRes.rows.length > 0 ? parseInt(usageRes.rows[0].sms_count, 10) || 0 : 0;
      if (mailCount === null) mailCount = dbMail;
      if (smsCount === null) smsCount = dbSms;

      try {
        const client = await ensureRedisReady();
        if (client && isRedisConnected()) {
          await Promise.all([
            client.set(`tenant:${websiteId}:mail:${yearMonth}`, String(mailCount), 'EX', 60 * 24 * 60 * 60, 'NX'),
            client.set(`tenant:${websiteId}:sms:${yearMonth}`, String(smsCount), 'EX', 60 * 24 * 60 * 60, 'NX'),
          ]);
        }
      } catch { }
    } catch (err: any) {
      console.warn(`[UsageLimiter] Error querying monthly usage for website ${websiteId}:`, err.message);
      mailCount = mailCount ?? 0;
      smsCount = smsCount ?? 0;
    }
  }

  const finalMail = mailCount || 0;
  const finalSms = smsCount || 0;

  return {
    websiteId,
    yearMonth,
    packageName,
    isSmsAllowed,
    isCourseAllowed,
    isPaymentGatewayAllowed,
    maxCourses,
    monthlyMail,
    monthlySms,
    mailCount: finalMail,
    smsCount: finalSms,
    mailRemaining: Math.max(0, monthlyMail - finalMail),
    smsRemaining: isSmsAllowed ? Math.max(0, monthlySms - finalSms) : 0,
    canSendMail: monthlyMail > 0 && finalMail < monthlyMail,
    canSendSms: isSmsAllowed && monthlySms > 0 && finalSms < monthlySms,
  };
}

export async function checkMailQuota(websiteId: string | number | null, count: number = 1): Promise<any> {
  if (!websiteId) {
    return { allowed: true, unmetered: true };
  }

  const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
  const requested = Math.max(1, parseInt(String(count), 10) || 1);

  if (limits.monthlyMail <= 0 || limits.mailCount + requested > limits.monthlyMail) {
    const err: any = new Error(
      `Monthly email quota exceeded (${limits.mailCount}/${limits.monthlyMail} emails used). Please upgrade your subscription package to send more emails.`
    );
    err.isQuotaExceeded = true;
    err.type = 'mail';
    err.used = limits.mailCount;
    err.limit = limits.monthlyMail;
    throw err;
  }

  return {
    allowed: true,
    yearMonth: limits.yearMonth,
    mailCount: limits.mailCount,
    monthlyMail: limits.monthlyMail,
    mailRemaining: Math.max(0, limits.monthlyMail - limits.mailCount),
  };
}

export async function checkSmsQuota(websiteId: string | number | null, count: number = 1): Promise<any> {
  if (!websiteId) {
    return { allowed: true, unmetered: true };
  }

  const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
  const requested = Math.max(1, parseInt(String(count), 10) || 1);

  if (!limits.isSmsAllowed || limits.monthlySms <= 0) {
    const err: any = new Error(
      `SMS sending is not enabled on the current "${limits.packageName}" package. Upgrade package to unlock SMS dispatch.`
    );
    err.isQuotaExceeded = true;
    err.smsNotAllowed = true;
    err.type = 'sms';
    err.used = limits.smsCount;
    err.limit = limits.monthlySms;
    throw err;
  }

  if (limits.smsCount + requested > limits.monthlySms) {
    const err: any = new Error(
      `Monthly SMS quota exceeded (${limits.smsCount}/${limits.monthlySms} SMS used). Please upgrade your subscription package to send more messages.`
    );
    err.isQuotaExceeded = true;
    err.type = 'sms';
    err.used = limits.smsCount;
    err.limit = limits.monthlySms;
    throw err;
  }

  return {
    allowed: true,
    yearMonth: limits.yearMonth,
    smsCount: limits.smsCount,
    monthlySms: limits.monthlySms,
    smsRemaining: Math.max(0, limits.monthlySms - limits.smsCount),
  };
}

export const checkAndIncrementMailUsage = checkMailQuota;
export const checkAndIncrementSmsUsage = checkSmsQuota;
