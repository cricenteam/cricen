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

export interface WebsiteHeadcountLimits {
  websiteId: string | number | null;
  packageName: string;
  maxStudents: number;
  maxTeachers: number;
  maxStaff: number;
  maxOfficers: number;
  totalStudents: number;
  exitedStudents: number;
  activeStudents: number;
  activeTeachers: number;
  activeStaff: number;
  activeOfficers: number;
  studentsRemaining: number;
  teachersRemaining: number;
  staffRemaining: number;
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
      maxStaff: 20,
      maxOfficers: 10,
      totalStudents: 0,
      exitedStudents: 0,
      activeStudents: 0,
      activeTeachers: 0,
      activeStaff: 0,
      activeOfficers: 0,
      studentsRemaining: 500,
      teachersRemaining: 30,
      staffRemaining: 20,
      officersRemaining: 10,
    };
  }

  let packageName = 'Standard Academy';
  let maxStudents = 500;
  let maxTeachers = 30;
  let maxStaff = 20;
  let maxOfficers = 10;

  try {
    const pkgRes = await queryDb(
      `SELECT p.id AS package_id, p.name AS package_name,
              p.max_students, p.max_teachers, p.max_staff, COALESCE(p.max_officers, 10) AS max_officers
       FROM websites w
       LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id OR (s.creator_id = w.creator_id AND s.website_id IS NULL))
         AND LOWER(COALESCE(s.status, '')) IN ('active', 'trailing')
       LEFT JOIN packages p ON p.id = s.package_id
       WHERE w.id = $1
       ORDER BY (CASE WHEN s.website_id = w.id THEN 0 WHEN s.id = w.subscription_id THEN 1 ELSE 2 END) ASC, s.id DESC
       LIMIT 1`,
      [websiteId]
    );

    const pkgRow = pkgRes.rows[0]?.package_id ? pkgRes.rows[0] : null;
    if (pkgRow) {
      packageName = pkgRow.package_name || packageName;
      if (pkgRow.max_students !== null && pkgRow.max_students !== undefined) {
        maxStudents = Math.max(0, parseInt(String(pkgRow.max_students), 10) || 0);
      }
      if (pkgRow.max_teachers !== null && pkgRow.max_teachers !== undefined) {
        maxTeachers = Math.max(0, parseInt(String(pkgRow.max_teachers), 10) || 0);
      }
      if (pkgRow.max_staff !== null && pkgRow.max_staff !== undefined) {
        maxStaff = Math.max(0, parseInt(String(pkgRow.max_staff), 10) || 0);
      }
      if (pkgRow.max_officers !== null && pkgRow.max_officers !== undefined) {
        maxOfficers = Math.max(0, parseInt(String(pkgRow.max_officers), 10) || 0);
      }
    } else {
      const qRes = await queryDb(
        `SELECT max_students, max_teachers, max_staff, max_officers FROM website_usage_quotas WHERE website_id = $1 LIMIT 1`,
        [websiteId]
      ).catch(() => ({ rows: [] as any[] }));
      if (qRes.rows.length > 0) {
        const q = qRes.rows[0];
        if (q.max_students !== null && q.max_students !== undefined) maxStudents = Math.max(0, parseInt(String(q.max_students), 10) || 0);
        if (q.max_teachers !== null && q.max_teachers !== undefined) maxTeachers = Math.max(0, parseInt(String(q.max_teachers), 10) || 0);
        if (q.max_staff !== null && q.max_staff !== undefined) maxStaff = Math.max(0, parseInt(String(q.max_staff), 10) || 0);
        if (q.max_officers !== null && q.max_officers !== undefined) maxOfficers = Math.max(0, parseInt(String(q.max_officers), 10) || 0);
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
    queryDb(`SELECT COUNT(*)::int AS cnt FROM website_staffs WHERE website_id = $1`, [websiteId]).catch(() => ({ rows: [{ cnt: 0 }] })),
    queryDb(`SELECT COUNT(*)::int AS cnt FROM website_officers WHERE website_id = $1`, [websiteId]).catch(() => ({ rows: [{ cnt: 0 }] })),
  ]);

  const totalStudents = Number(stuRes.rows[0]?.total_students || 0);
  const exitedStudents = Number(stuRes.rows[0]?.exited_students || 0);
  const activeStudents = Math.max(0, Number(stuRes.rows[0]?.active_students ?? (totalStudents - exitedStudents)));
  const activeTeachers = Number(teaRes.rows[0]?.cnt || 0);
  const activeStaff = Number(staRes.rows[0]?.cnt || 0);
  const activeOfficers = Number(offRes.rows[0]?.cnt || 0);

  return {
    websiteId,
    packageName,
    maxStudents,
    maxTeachers,
    maxStaff,
    maxOfficers,
    totalStudents,
    exitedStudents,
    activeStudents,
    activeTeachers,
    activeStaff,
    activeOfficers,
    studentsRemaining: Math.max(0, maxStudents - activeStudents),
    teachersRemaining: Math.max(0, maxTeachers - activeTeachers),
    staffRemaining: Math.max(0, maxStaff - activeStaff),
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

export async function checkStaffQuota(websiteId: string | number | null, addingCount = 1) {
  const limits = await getWebsiteHeadcountUsageAndLimits(websiteId);
  const adding = Math.max(1, parseInt(String(addingCount), 10) || 1);
  if (limits.activeStaff + adding > limits.maxStaff) {
    throw buildHeadcountError('Staff', limits.activeStaff, limits.maxStaff, adding, limits.packageName);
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
