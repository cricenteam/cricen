import { queryDb } from './db';
import { ensureRedisReady, isRedisConnected } from '../redis/redisClient';
import { computeNextCreditsResetAt } from './creditLedger';
export { consumeWebsiteCreditOrQuota } from './creditLedger';

export function getCurrentYearMonth(date: Date | string | number = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export interface WebsiteUsageLimits {
  websiteId: string | number | null;
  subscriptionId: number | null;
  yearMonth: string;
  packageName: string;
  isSmsAllowed: boolean;
  isCourseAllowed: boolean;
  isPaymentGatewayAllowed: boolean;
  isAvailableCustomDomain: boolean;
  maxCourses: number;
  maxStorageMb: number;
  monthlyMail: number;
  monthlySms: number;
  mailCount: number;
  smsCount: number;
  addonMailBalance: number;
  addonSmsBalance: number;
  creditsResetAt: string | null;
  mailRemaining: number;
  smsRemaining: number;
  totalMailRemaining: number;
  totalSmsRemaining: number;
  canSendMail: boolean;
  canSendSms: boolean;
}

export async function getWebsiteMonthlyUsageAndLimits(websiteId: string | number | null): Promise<WebsiteUsageLimits> {
  if (!websiteId) {
    return {
      websiteId: null,
      subscriptionId: null,
      yearMonth: getCurrentYearMonth(),
      packageName: 'Platform Default',
      isSmsAllowed: true,
      isCourseAllowed: true,
      isPaymentGatewayAllowed: true,
      isAvailableCustomDomain: true,
      maxCourses: 100,
      maxStorageMb: 5120,
      monthlyMail: 1000,
      monthlySms: 200,
      mailCount: 0,
      smsCount: 0,
      addonMailBalance: 0,
      addonSmsBalance: 0,
      creditsResetAt: null,
      mailRemaining: 1000,
      smsRemaining: 200,
      totalMailRemaining: 1000,
      totalSmsRemaining: 200,
      canSendMail: true,
      canSendSms: true,
    };
  }

  const yearMonth = getCurrentYearMonth();

  let subscriptionId: number | null = null;
  let monthlyMail = 1000;
  let monthlySms = 200;
  let mailCount = 0;
  let smsCount = 0;
  let isSmsAllowed = true;
  let isCourseAllowed = false;
  let isPaymentGatewayAllowed = true;
  let isAvailableCustomDomain = false;
  let maxCourses = 0;
  let maxStorageMb = 5120;
  let packageName = 'Standard Academy';
  let addonSmsBalance = 0;
  let addonMailBalance = 0;
  let creditsResetAt: string | null = null;

  try {
    const pkgRes = await queryDb(
      `SELECT s.id AS sub_id,
              COALESCE(s.package_id, p.id) AS package_id,
              COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
              s.limits_snapshot,
              s.sms_credits_per_month, s.sms_credits_used,
              s.email_credits_per_month, s.email_credits_used,
              s.credits_reset_at,
              COALESCE(s.addon_sms_balance, 0) AS addon_sms_balance,
              COALESCE(s.addon_mail_balance, 0) AS addon_mail_balance,
              COALESCE(s.addon_storage_mb, 0) AS addon_storage_mb,
              COALESCE(s.is_sms_allowed, (s.limits_snapshot->>'is_sms_allowed')::boolean, p.is_sms_allowed, TRUE) AS is_sms_allowed,
              COALESCE(s.monthly_sms_limit, (s.limits_snapshot->>'monthly_sms_limit')::int, p.monthly_sms_limit) AS monthly_sms_limit,
              COALESCE(s.monthly_mail_limit, (s.limits_snapshot->>'monthly_mail_limit')::int, p.monthly_mail_limit) AS monthly_mail_limit,
              COALESCE(s.is_course_allowed, (s.limits_snapshot->>'is_course_allowed')::boolean, p.is_course_allowed, FALSE) AS is_course_allowed,
              COALESCE(s.max_courses, (s.limits_snapshot->>'max_courses')::int, p.max_courses, 0) AS max_courses,
              COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) AS max_storage_mb,
              COALESCE(s.is_available_custom_domain, (s.limits_snapshot->>'is_available_custom_domain')::boolean, p.is_available_custom_domain, FALSE) AS is_available_custom_domain,
              COALESCE(s.is_payment_gateway_allowed, (s.limits_snapshot->>'is_payment_gateway_allowed')::boolean, p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
       FROM websites w
       LEFT JOIN subscriptions s
         ON (s.id = w.subscription_id OR s.website_id = w.id OR (s.creator_id = w.creator_id AND s.website_id IS NULL))
         AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing', 'completed')
         AND COALESCE(s.is_active, TRUE) = TRUE
       LEFT JOIN packages p ON p.id = s.package_id
       WHERE w.id = $1
       ORDER BY (CASE WHEN s.website_id = w.id THEN 0 WHEN s.id = w.subscription_id THEN 1 ELSE 2 END) ASC, s.id DESC
       LIMIT 1`,
      [websiteId]
    );

    const row = pkgRes.rows[0] || null;
    if (row && (row.sub_id || row.package_id || row.limits_snapshot)) {
      subscriptionId = row.sub_id ? Number(row.sub_id) : null;
      packageName = row.package_name || packageName;
      isSmsAllowed = row.is_sms_allowed !== false;
      if (row.monthly_sms_limit !== null && row.monthly_sms_limit !== undefined && Number.isFinite(Number(row.monthly_sms_limit))) {
        monthlySms = Math.max(0, parseInt(String(row.monthly_sms_limit), 10) || 0);
      } else if (row.sms_credits_per_month !== null && row.sms_credits_per_month !== undefined && Number.isFinite(Number(row.sms_credits_per_month))) {
        monthlySms = Math.max(0, parseInt(String(row.sms_credits_per_month), 10) || 0);
      }
      if (row.monthly_mail_limit !== null && row.monthly_mail_limit !== undefined && Number.isFinite(Number(row.monthly_mail_limit))) {
        monthlyMail = Math.max(0, parseInt(String(row.monthly_mail_limit), 10) || 0);
      } else if (row.email_credits_per_month !== null && row.email_credits_per_month !== undefined && Number.isFinite(Number(row.email_credits_per_month))) {
        monthlyMail = Math.max(0, parseInt(String(row.email_credits_per_month), 10) || 0);
      }
      isCourseAllowed = Boolean(row.is_course_allowed);
      isPaymentGatewayAllowed = row.is_payment_gateway_allowed !== false;
      isAvailableCustomDomain = Boolean(row.is_available_custom_domain);
      maxCourses = Math.max(0, parseInt(String(row.max_courses ?? 0), 10) || 0);
      maxStorageMb = Math.max(0, (parseInt(String(row.max_storage_mb ?? 5120), 10) || 0) + (parseInt(String(row.addon_storage_mb ?? 0), 10) || 0));
      addonSmsBalance = Math.max(0, parseInt(String(row.addon_sms_balance ?? 0), 10) || 0);
      addonMailBalance = Math.max(0, parseInt(String(row.addon_mail_balance ?? 0), 10) || 0);

      if (subscriptionId) {
        const resetAt = row.credits_reset_at ? new Date(row.credits_reset_at) : null;
        if (!resetAt || Number.isNaN(resetAt.getTime()) || resetAt.getTime() <= Date.now()) {
          const nextReset = computeNextCreditsResetAt(resetAt);
          await queryDb(
            `UPDATE subscriptions
             SET sms_credits_used = 0,
                 email_credits_used = 0,
                 credits_reset_at = $1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $2`,
            [nextReset, subscriptionId]
          ).catch(() => {});
          smsCount = 0;
          mailCount = 0;
          creditsResetAt = nextReset.toISOString();
        } else {
          smsCount = Math.max(0, parseInt(String(row.sms_credits_used ?? 0), 10) || 0);
          mailCount = Math.max(0, parseInt(String(row.email_credits_used ?? 0), 10) || 0);
          creditsResetAt = resetAt.toISOString();
        }
      }
    } else {
      const usageRes = await queryDb(
        `SELECT mail_count, sms_count
         FROM website_monthly_usages
         WHERE website_id = $1 AND year_month = $2
         LIMIT 1`,
        [websiteId, yearMonth]
      ).catch(() => ({ rows: [] as any[] }));
      if (usageRes.rows[0]) {
        mailCount = parseInt(String(usageRes.rows[0].mail_count ?? 0), 10) || 0;
        smsCount = parseInt(String(usageRes.rows[0].sms_count ?? 0), 10) || 0;
      }
    }

    try {
      const client = await ensureRedisReady();
      if (client && isRedisConnected()) {
        await Promise.all([
          client.set(`tenant:${websiteId}:mail:${yearMonth}`, String(mailCount), 'EX', 60 * 24 * 60 * 60),
          client.set(`tenant:${websiteId}:sms:${yearMonth}`, String(smsCount), 'EX', 60 * 24 * 60 * 60),
        ]);
      }
    } catch { }
  } catch (err: any) {
    console.warn(`[UsageLimiter] Error resolving package limits for website ${websiteId}:`, err.message);
  }

  const mailRemaining = Math.max(0, monthlyMail - mailCount);
  const smsRemaining = isSmsAllowed ? Math.max(0, monthlySms - smsCount) : 0;
  const totalMailRemaining = mailRemaining + addonMailBalance;
  const totalSmsRemaining = smsRemaining + addonSmsBalance;

  return {
    websiteId,
    subscriptionId,
    yearMonth,
    packageName,
    isSmsAllowed,
    isCourseAllowed,
    isPaymentGatewayAllowed,
    isAvailableCustomDomain,
    maxCourses,
    maxStorageMb,
    monthlyMail,
    monthlySms,
    mailCount,
    smsCount,
    addonMailBalance,
    addonSmsBalance,
    creditsResetAt,
    mailRemaining,
    smsRemaining,
    totalMailRemaining,
    totalSmsRemaining,
    canSendMail: totalMailRemaining > 0,
    canSendSms: (isSmsAllowed && smsRemaining > 0) || addonSmsBalance > 0,
  };
}

export async function checkMailQuota(websiteId: string | number | null, count: number = 1): Promise<any> {
  if (!websiteId) {
    return { allowed: true, unmetered: true };
  }

  const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
  const requested = Math.max(1, parseInt(String(count), 10) || 1);

  if (limits.totalMailRemaining < requested) {
    const err: any = new Error(
      `Monthly email quota exceeded (${limits.mailCount}/${limits.monthlyMail} monthly used, ${limits.addonMailBalance} add-on credits remaining). Please upgrade your subscription or purchase an email add-on pack.`
    );
    err.isQuotaExceeded = true;
    err.type = 'mail';
    err.used = limits.mailCount;
    err.limit = limits.monthlyMail;
    err.addonBalance = limits.addonMailBalance;
    throw err;
  }

  return {
    allowed: true,
    yearMonth: limits.yearMonth,
    mailCount: limits.mailCount,
    monthlyMail: limits.monthlyMail,
    addonMailBalance: limits.addonMailBalance,
    mailRemaining: limits.mailRemaining,
    totalMailRemaining: limits.totalMailRemaining,
  };
}

export async function checkSmsQuota(websiteId: string | number | null, count: number = 1): Promise<any> {
  if (!websiteId) {
    return { allowed: true, unmetered: true };
  }

  const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
  const requested = Math.max(1, parseInt(String(count), 10) || 1);

  if ((!limits.isSmsAllowed || limits.monthlySms <= 0) && limits.addonSmsBalance <= 0) {
    const err: any = new Error(
      `SMS sending is not enabled on the current "${limits.packageName}" package. Upgrade package or purchase an SMS add-on pack to unlock SMS dispatch.`
    );
    err.isQuotaExceeded = true;
    err.smsNotAllowed = true;
    err.type = 'sms';
    err.used = limits.smsCount;
    err.limit = limits.monthlySms;
    throw err;
  }

  if (limits.totalSmsRemaining < requested) {
    const err: any = new Error(
      `Monthly SMS quota exceeded (${limits.smsCount}/${limits.monthlySms} monthly used, ${limits.addonSmsBalance} add-on credits remaining). Please upgrade your package or purchase an SMS add-on pack.`
    );
    err.isQuotaExceeded = true;
    err.type = 'sms';
    err.used = limits.smsCount;
    err.limit = limits.monthlySms;
    err.addonBalance = limits.addonSmsBalance;
    throw err;
  }

  return {
    allowed: true,
    yearMonth: limits.yearMonth,
    smsCount: limits.smsCount,
    monthlySms: limits.monthlySms,
    addonSmsBalance: limits.addonSmsBalance,
    smsRemaining: limits.smsRemaining,
    totalSmsRemaining: limits.totalSmsRemaining,
  };
}

export const checkAndIncrementMailUsage = checkMailQuota;
export const checkAndIncrementSmsUsage = checkSmsQuota;

export interface WebsiteHeadcountLimits {
  websiteId: string | number | null;
  packageName: string;
  maxStudents: number;
  maxTeachers: number;
  maxAdmins: number;
  maxOfficers: number;
  maxStorageMb: number;
  storageUsedMb: number;
  storageRemainingMb: number;
  totalStudents: number;
  exitedStudents: number;
  activeStudents: number;
  activeTeachers: number;
  activeAdmins: number;
  activeOfficers: number;
  studentsRemaining: number;
  teachersRemaining: number;
  adminRemaining: number;
  officersRemaining: number;
}

export async function getWebsiteHeadcountUsageAndLimits(
  websiteId: string | number | null
): Promise<WebsiteHeadcountLimits> {
  if (!websiteId) {
    return {
      websiteId: null,
      packageName: 'Platform Default',
      maxStudents: 500,
      maxTeachers: 30,
      maxAdmins: 20,
      maxOfficers: 10,
      maxStorageMb: 5120,
      storageUsedMb: 0,
      storageRemainingMb: 5120,
      totalStudents: 0,
      exitedStudents: 0,
      activeStudents: 0,
      activeTeachers: 0,
      activeAdmins: 0,
      activeOfficers: 0,
      studentsRemaining: 500,
      teachersRemaining: 30,
      adminRemaining: 20,
      officersRemaining: 10,
    };
  }

  let packageName = 'Standard Academy';
  let maxStudents = 500;
  let maxTeachers = 30;
  let maxAdmins = 20;
  let maxOfficers = 10;
  let maxStorageMb = 5120;
  let storageUsedMb = 0;

  try {
    const pkgRes = await queryDb(
      `SELECT COALESCE(s.package_id, p.id) AS package_id,
              COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
              s.limits_snapshot,
              COALESCE(s.addon_students, 0) AS addon_students,
              COALESCE(s.addon_storage_mb, 0) AS addon_storage_mb,
              COALESCE(w.storage_used_mb, 0) AS website_storage_used_mb,
              COALESCE(s.max_students, (s.limits_snapshot->>'max_students')::int, p.max_students) AS max_students,
              COALESCE(s.max_teachers, (s.limits_snapshot->>'max_teachers')::int, p.max_teachers) AS max_teachers,
              COALESCE(s.max_admins, (s.limits_snapshot->>'max_admins')::int, p.max_admins) AS max_admins,
              COALESCE(s.max_officers, (s.limits_snapshot->>'max_officers')::int, p.max_officers, 10) AS max_officers,
              COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) AS max_storage_mb
       FROM websites w
       LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id OR (s.creator_id = w.creator_id AND s.website_id IS NULL))
         AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing', 'completed')
         AND COALESCE(s.is_active, TRUE) = TRUE
       LEFT JOIN packages p ON p.id = s.package_id
       WHERE w.id = $1
       ORDER BY (CASE WHEN s.website_id = w.id THEN 0 WHEN s.id = w.subscription_id THEN 1 ELSE 2 END) ASC, s.id DESC
       LIMIT 1`,
      [websiteId]
    );

    const pkgRow = pkgRes.rows[0] && (pkgRes.rows[0].package_id || pkgRes.rows[0].limits_snapshot || pkgRes.rows[0].max_students !== null)
      ? pkgRes.rows[0]
      : null;
    if (pkgRes.rows[0]) {
      storageUsedMb = Math.max(0, Number(pkgRes.rows[0].website_storage_used_mb ?? 0) || 0);
    }
    if (pkgRow) {
      packageName = pkgRow.package_name || packageName;
      const baseStudents = pkgRow.max_students;
      const addonStudents = Math.max(0, parseInt(String(pkgRow.addon_students ?? 0), 10) || 0);
      if (baseStudents !== null && baseStudents !== undefined) {
        maxStudents = Math.max(0, (parseInt(String(baseStudents), 10) || 0) + addonStudents);
      }
      if (pkgRow.max_teachers !== null && pkgRow.max_teachers !== undefined) {
        maxTeachers = Math.max(0, parseInt(String(pkgRow.max_teachers), 10) || 0);
      }
      if (pkgRow.max_admins !== null && pkgRow.max_admins !== undefined) {
        maxAdmins = Math.max(0, parseInt(String(pkgRow.max_admins), 10) || 0);
      }
      if (pkgRow.max_officers !== null && pkgRow.max_officers !== undefined) {
        maxOfficers = Math.max(0, parseInt(String(pkgRow.max_officers), 10) || 0);
      }
      const addonStorageMb = Math.max(0, parseInt(String(pkgRow.addon_storage_mb ?? 0), 10) || 0);
      if (pkgRow.max_storage_mb !== null && pkgRow.max_storage_mb !== undefined) {
        maxStorageMb = Math.max(0, (parseInt(String(pkgRow.max_storage_mb), 10) || 0) + addonStorageMb);
      }
    }
  } catch (err: any) {
    console.warn(`[UsageLimiter] Error resolving headcount limits for website ${websiteId}:`, err.message);
  }

  const [stuRes, teaRes, staRes, offRes, storageRes] = await Promise.all([
    queryDb(
      `SELECT
         COUNT(*)::int AS total_students,
         COUNT(*) FILTER (
           WHERE EXISTS (
             SELECT 1 FROM website_student_exits e
             WHERE e.website_id = s.website_id AND e.student_id = s.id
           )
         )::int AS exited_students,
         COUNT(*) FILTER (
           WHERE NOT EXISTS (
             SELECT 1 FROM website_student_exits e
             WHERE e.website_id = s.website_id AND e.student_id = s.id
           )
         )::int AS active_students
       FROM website_students s
       WHERE s.website_id = $1`,
      [websiteId]
    ).catch(() => ({ rows: [{ total_students: 0, exited_students: 0, active_students: 0 }] })),
    queryDb(`SELECT COUNT(*)::int AS cnt FROM website_teachers WHERE website_id = $1`, [websiteId]).catch(() => ({ rows: [{ cnt: 0 }] })),
    queryDb(`SELECT COUNT(*)::int AS cnt FROM website_admins WHERE website_id = $1`, [websiteId]).catch(() => ({ rows: [{ cnt: 0 }] })),
    queryDb(`SELECT COUNT(*)::int AS cnt FROM website_officers WHERE website_id = $1`, [websiteId]).catch(() => ({ rows: [{ cnt: 0 }] })),
    queryDb(`SELECT bytes_used FROM website_storage_usages WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] as any[] })),
  ]);

  if (storageRes.rows[0]?.bytes_used !== undefined && storageRes.rows[0]?.bytes_used !== null) {
    const usedFromBytes = Number(storageRes.rows[0].bytes_used) / (1024 * 1024);
    if (Number.isFinite(usedFromBytes)) {
      storageUsedMb = Math.max(storageUsedMb, Number(usedFromBytes.toFixed(2)));
    }
  }

  const totalStudents = Number(stuRes.rows[0]?.total_students || 0);
  const exitedStudents = Number(stuRes.rows[0]?.exited_students || 0);
  const activeStudents = Math.max(0, Number(stuRes.rows[0]?.active_students ?? (totalStudents - exitedStudents)));
  const activeTeachers = Number(teaRes.rows[0]?.cnt || 0);
  const activeAdmins = Number(staRes.rows[0]?.cnt || 0);
  const activeOfficers = Number(offRes.rows[0]?.cnt || 0);

  return {
    websiteId,
    packageName,
    maxStudents,
    maxTeachers,
    maxAdmins,
    maxOfficers,
    maxStorageMb,
    storageUsedMb,
    storageRemainingMb: Math.max(0, Number((maxStorageMb - storageUsedMb).toFixed(2))),
    totalStudents,
    exitedStudents,
    activeStudents,
    activeTeachers,
    activeAdmins,
    activeOfficers,
    studentsRemaining: Math.max(0, maxStudents - activeStudents),
    teachersRemaining: Math.max(0, maxTeachers - activeTeachers),
    adminRemaining: Math.max(0, maxAdmins - activeAdmins),
    officersRemaining: Math.max(0, maxOfficers - activeOfficers),
  };
}

function buildHeadcountError(label: string, used: number, limit: number, adding: number, packageName: string) {
  const remaining = Math.max(0, limit - used);
  const err: any = new Error(
    `${label} limit reached (${used}/${limit} active under "${packageName}" plan${adding > 1 ? `, remaining slots: ${remaining}` : ''}). Please upgrade your package to add more ${label.toLowerCase()}.`
  );
  err.isQuotaExceeded = true;
  err.type = label.toLowerCase();
  err.used = used;
  err.limit = limit;
  err.remaining = remaining;
  err.status = 403;
  return err;
}

export async function checkStudentQuota(websiteId: string | number | null, addingCount = 1) {
  const limits = await getWebsiteHeadcountUsageAndLimits(websiteId);
  const adding = Math.max(1, parseInt(String(addingCount), 10) || 1);
  if (limits.activeStudents + adding > limits.maxStudents) {
    throw buildHeadcountError('Students', limits.activeStudents, limits.maxStudents, adding, limits.packageName);
  }
  return limits;
}

export async function checkTeacherQuota(websiteId: string | number | null, addingCount = 1) {
  const limits = await getWebsiteHeadcountUsageAndLimits(websiteId);
  const adding = Math.max(1, parseInt(String(addingCount), 10) || 1);
  if (limits.activeTeachers + adding > limits.maxTeachers) {
    throw buildHeadcountError('Teachers', limits.activeTeachers, limits.maxTeachers, adding, limits.packageName);
  }
  return limits;
}

export async function checkAdminQuota(websiteId: string | number | null, addingCount = 1) {
  const limits = await getWebsiteHeadcountUsageAndLimits(websiteId);
  const adding = Math.max(1, parseInt(String(addingCount), 10) || 1);
  if (limits.activeAdmins + adding > limits.maxAdmins) {
    throw buildHeadcountError('Admin', limits.activeAdmins, limits.maxAdmins, adding, limits.packageName);
  }
  return limits;
}

export async function checkOfficerQuota(websiteId: string | number | null, addingCount = 1) {
  const limits = await getWebsiteHeadcountUsageAndLimits(websiteId);
  const adding = Math.max(1, parseInt(String(addingCount), 10) || 1);
  if (limits.activeOfficers + adding > limits.maxOfficers) {
    throw buildHeadcountError('Officers', limits.activeOfficers, limits.maxOfficers, adding, limits.packageName);
  }
  return limits;
}

export async function checkStorageQuota(websiteId: string | number | null, addingBytes = 0) {
  const limits = await getWebsiteHeadcountUsageAndLimits(websiteId);
  const addingMb = Math.max(0, Number(addingBytes || 0) / (1024 * 1024));
  if (limits.maxStorageMb > 0 && limits.storageUsedMb + addingMb > limits.maxStorageMb) {
    const err: any = new Error(
      `Storage limit reached (${limits.storageUsedMb.toFixed(1)}/${limits.maxStorageMb} MB used under "${limits.packageName}" plan). Please upgrade your package or purchase a storage add-on.`
    );
    err.isQuotaExceeded = true;
    err.type = 'storage';
    err.used = limits.storageUsedMb;
    err.limit = limits.maxStorageMb;
    err.remaining = limits.storageRemainingMb;
    err.status = 403;
    throw err;
  }
  return limits;
}
