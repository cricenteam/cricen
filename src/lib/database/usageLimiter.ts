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
  maxCourses: number;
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
      maxCourses: 100,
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
  let maxCourses = 0;
  let packageName = 'Standard Academy';
  let addonSmsBalance = 0;
  let addonMailBalance = 0;
  let creditsResetAt: string | null = null;

  try {
    const pkgRes = await queryDb(
      `SELECT s.id AS sub_id,
              p.id AS package_id,
              COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
              s.limits_snapshot,
              s.sms_credits_per_month, s.sms_credits_used,
              s.email_credits_per_month, s.email_credits_used,
              s.credits_reset_at,
              COALESCE(s.addon_sms_balance, 0) AS addon_sms_balance,
              COALESCE(s.addon_mail_balance, 0) AS addon_mail_balance,
              p.is_sms_allowed, p.monthly_sms_limit, p.monthly_mail_limit,
              p.is_course_allowed, p.max_courses,
              COALESCE(p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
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

    const row = pkgRes.rows[0] || null;
    if (row && (row.sub_id || row.package_id || row.limits_snapshot)) {
      subscriptionId = row.sub_id ? Number(row.sub_id) : null;
      const snap = row.limits_snapshot && typeof row.limits_snapshot === 'object' ? row.limits_snapshot : {};
      packageName = row.package_name || packageName;
      isSmsAllowed = snap.is_sms_allowed !== undefined ? Boolean(snap.is_sms_allowed) : row.is_sms_allowed !== false;
      const snapSms = snap.monthly_sms_limit ?? row.monthly_sms_limit;
      const snapMail = snap.monthly_mail_limit ?? row.monthly_mail_limit;
      monthlySms = row.sms_credits_per_month !== null && row.sms_credits_per_month !== undefined && Number(row.sms_credits_per_month) > 0
        ? Math.max(0, parseInt(String(row.sms_credits_per_month), 10) || 0)
        : (snapSms !== null && snapSms !== undefined ? Math.max(0, parseInt(String(snapSms), 10) || 0) : 200);
      monthlyMail = row.email_credits_per_month !== null && row.email_credits_per_month !== undefined && Number(row.email_credits_per_month) > 0
        ? Math.max(0, parseInt(String(row.email_credits_per_month), 10) || 0)
        : (snapMail !== null && snapMail !== undefined ? Math.max(0, parseInt(String(snapMail), 10) || 0) : 1000);
      isCourseAllowed = snap.is_course_allowed !== undefined ? Boolean(snap.is_course_allowed) : Boolean(row.is_course_allowed);
      isPaymentGatewayAllowed = snap.is_payment_gateway_allowed !== undefined
        ? Boolean(snap.is_payment_gateway_allowed)
        : row.is_payment_gateway_allowed !== false;
      const snapCourses = snap.max_courses ?? row.max_courses;
      maxCourses = Math.max(0, parseInt(String(snapCourses ?? 0), 10) || 0);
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
    maxCourses,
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

  try {
    const pkgRes = await queryDb(
      `SELECT p.id AS package_id,
              COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
              s.limits_snapshot,
              COALESCE(s.addon_students, 0) AS addon_students,
              p.max_students, p.max_teachers, p.max_admins, COALESCE(p.max_officers, 10) AS max_officers
       FROM websites w
       LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id OR (s.creator_id = w.creator_id AND s.website_id IS NULL))
         AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing', 'completed')
       LEFT JOIN packages p ON p.id = s.package_id
       WHERE w.id = $1
       ORDER BY (CASE WHEN s.website_id = w.id THEN 0 WHEN s.id = w.subscription_id THEN 1 ELSE 2 END) ASC, s.id DESC
       LIMIT 1`,
      [websiteId]
    );

    const pkgRow = pkgRes.rows[0] && (pkgRes.rows[0].package_id || pkgRes.rows[0].limits_snapshot) ? pkgRes.rows[0] : null;
    if (pkgRow) {
      const snap = pkgRow.limits_snapshot && typeof pkgRow.limits_snapshot === 'object' ? pkgRow.limits_snapshot : {};
      packageName = pkgRow.package_name || packageName;
      const baseStudents = snap.max_students ?? pkgRow.max_students;
      const addonStudents = Math.max(0, parseInt(String(pkgRow.addon_students ?? 0), 10) || 0);
      if (baseStudents !== null && baseStudents !== undefined) {
        maxStudents = Math.max(0, (parseInt(String(baseStudents), 10) || 0) + addonStudents);
      }
      const rawTeachers = snap.max_teachers ?? pkgRow.max_teachers;
      if (rawTeachers !== null && rawTeachers !== undefined) {
        maxTeachers = Math.max(0, parseInt(String(rawTeachers), 10) || 0);
      }
      const rawAdmins = snap.max_admins ?? pkgRow.max_admins;
      if (rawAdmins !== null && rawAdmins !== undefined) {
        maxAdmins = Math.max(0, parseInt(String(rawAdmins), 10) || 0);
      }
      const rawOfficers = snap.max_officers ?? pkgRow.max_officers;
      if (rawOfficers !== null && rawOfficers !== undefined) {
        maxOfficers = Math.max(0, parseInt(String(rawOfficers), 10) || 0);
      }
    }
  } catch (err: any) {
    console.warn(`[UsageLimiter] Error resolving headcount limits for website ${websiteId}:`, err.message);
  }

  const [stuRes, teaRes, staRes, offRes] = await Promise.all([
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
  ]);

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
