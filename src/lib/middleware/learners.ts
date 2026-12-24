import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { queryDb } from '../database/db';
import { JWT_SECRET, getLearnerToken, getWebsiteUrl } from '../database/secret';
import { getCookieStore, resolveTenantCookieName } from './tenantCookie';
import { resolveWebsiteFromRequest } from './websiteResolver';
import { sendEmail, buildStyledEmail } from '../database/mailer';
import { checkRateLimit, extractClientIp } from '../security/shield';
import {
  fetchPanelSession,
  invalidatePanelSessionByToken,
  invalidatePanelSessionsByTag,
  shouldTouchSessionActivity,
} from '../redis/redisClient';

const DEFAULT_JWT_SECRET: string = JWT_SECRET || 'learner_jwt_secret_key_2026';
export const getLearnerCookieName = getLearnerToken;

export async function hashLearnerPassword(password: string): Promise<string> {
  if (!password) throw new Error('Password is required.');
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function compareLearnerPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  try {
    return await bcrypt.compare(String(password), String(hash));
  } catch {
    return false;
  }
}

export function generateRandomPassword(length = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
  let result = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

export function generateLearnerUid(): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LRN-${new Date().getFullYear()}-${rand}`;
}

export function generateEnrollmentCode(): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CRS-${new Date().getFullYear()}-${rand}`;
}

export function generateLearnerToken(payload: any, expiresIn: string | number = '7d'): string {
  const jti = Math.random().toString(36).substring(2) + Date.now().toString(36);
  return jwt.sign({ ...payload, jti, role: 'learner' }, DEFAULT_JWT_SECRET, { expiresIn: expiresIn as any });
}

export function verifyLearnerJWT(token: string): any {
  try {
    return jwt.verify(token, DEFAULT_JWT_SECRET);
  } catch {
    return null;
  }
}

export async function setLearnerSessionCookie(
  response: any,
  token: string,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('learner', requestOrDomain, explicitDomain);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  };

  if (response && response.cookies) {
    response.cookies.set(cookieName, token, cookieOptions);
  } else {
    try {
      const cookieStore = await getCookieStore();
      cookieStore?.set(cookieName, token, cookieOptions);
    } catch {}
  }
}

export async function clearLearnerSessionCookie(
  response: any,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('learner', requestOrDomain, explicitDomain);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };

  if (response && response.cookies) {
    response.cookies.set(cookieName, '', cookieOptions);
    response.cookies.delete?.(cookieName);
  } else {
    try {
      const cookieStore = await getCookieStore();
      cookieStore?.delete(cookieName);
    } catch {}
  }
}

export async function createLearnerLoginSession(learnerId: any, websiteId: any, token: string, request?: any): Promise<void> {
  const ip = extractClientIp(request);
  const ua = request?.headers?.get?.('user-agent') || 'Unknown';
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await queryDb(
    `INSERT INTO website_course_learner_sessions (website_id, learner_id, token, ip_address, user_agent, is_active, expires_at)
     VALUES ($1, $2, $3, $4, $5, TRUE, $6)
     ON CONFLICT (token) DO UPDATE SET is_active = TRUE, expires_at = EXCLUDED.expires_at, last_active_at = CURRENT_TIMESTAMP`,
    [websiteId, learnerId, token, ip, ua, expiresAt]
  );
}

export async function revokeLearnerSession(token: string): Promise<void> {
  try {
    if (!token) return;
    await queryDb(`UPDATE website_course_learner_sessions SET is_active = FALSE WHERE token = $1`, [token]);
    await invalidatePanelSessionByToken('learner', token);
  } catch {}
}

export async function revokeAllLearnerSessions(websiteId: any, learnerId: any): Promise<void> {
  try {
    await queryDb(
      `UPDATE website_course_learner_sessions SET is_active = FALSE WHERE website_id = $1 AND learner_id = $2`,
      [websiteId, learnerId]
    );
    await invalidatePanelSessionsByTag('learner', `learner:${learnerId}`);
  } catch {}
}

export async function authenticateLearner({
  identifier,
  password,
  websiteId,
  request = null,
}: any): Promise<any> {
  const cleanId = String(identifier || '').trim();
  const cleanPassword = String(password || '');
  if (!cleanId || !cleanPassword) {
    throw new Error('Enrollment ID or email address and password are required.');
  }

  const ip = extractClientIp(request);
  const rateCheck = await checkRateLimit({
    ip,
    identifier: cleanId.toLowerCase(),
    action: 'learner_auth',
    maxAttempts: 15,
    windowSeconds: 60,
  });
  if (!rateCheck.allowed) {
    const err: any = new Error('Too many login attempts. Please wait a minute before trying again.');
    err.status = 429;
    err.locked = true;
    throw err;
  }

  const res = await queryDb(
    `SELECT l.*
     FROM website_course_learners l
     WHERE l.website_id = $1 AND (
       LOWER(l.email) = LOWER($2)
       OR LOWER(l.enrollment_uid) = LOWER($2)
       OR EXISTS (
         SELECT 1 FROM website_course_enrollments e
         WHERE e.learner_id = l.id AND e.website_id = l.website_id AND LOWER(e.enrollment_code) = LOWER($2)
       )
     )
     LIMIT 1`,
    [websiteId, cleanId]
  );

  if (res.rows.length === 0) {
    const err: any = new Error('Invalid enrollment ID, email, or password.');
    err.status = 401;
    throw err;
  }

  const learner = res.rows[0];
  if (!learner.is_active) {
    const err: any = new Error('This learner account is suspended or inactive.');
    err.status = 403;
    throw err;
  }

  if (learner.locked_until && new Date(learner.locked_until) > new Date()) {
    const remainingSeconds = Math.max(1, Math.ceil((new Date(learner.locked_until).getTime() - Date.now()) / 1000));
    const err: any = new Error('Account temporarily locked due to failed login attempts. Try again later.');
    err.status = 429;
    err.locked = true;
    err.remainingSeconds = remainingSeconds;
    throw err;
  }

  const valid = await compareLearnerPassword(cleanPassword, learner.password);
  if (!valid) {
    const attempts = (learner.failed_login_attempts || 0) + 1;
    const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await queryDb(
      `UPDATE website_course_learners
       SET failed_login_attempts = $1, locked_until = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [lockedUntil ? 0 : attempts, lockedUntil, learner.id]
    );
    const err: any = new Error(
      lockedUntil
        ? 'Too many failed attempts. Account temporarily locked for 15 minutes.'
        : 'Invalid enrollment ID, email, or password.'
    );
    err.status = lockedUntil ? 429 : 401;
    err.locked = Boolean(lockedUntil);
    throw err;
  }

  await queryDb(
    `UPDATE website_course_learners
     SET failed_login_attempts = 0, locked_until = NULL, last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [learner.id]
  );

  const token = generateLearnerToken({
    id: learner.id,
    website_id: learner.website_id,
    student_id: learner.student_id || null,
    enrollment_uid: learner.enrollment_uid,
    email: learner.email,
    name: learner.name,
  });

  await createLearnerLoginSession(learner.id, learner.website_id, token, request);

  return {
    token,
    learner: {
      id: learner.id,
      website_id: learner.website_id,
      student_id: learner.student_id || null,
      enrollment_uid: learner.enrollment_uid,
      name: learner.name,
      email: learner.email,
      phone: learner.phone,
    },
  };
}

export async function getLearnerSession(request?: any): Promise<any> {
  try {
    let token: string | null = null;
    const cookieName = await resolveTenantCookieName('learner', request);

    if (request && typeof request !== 'string') {
      const authHeader = request.headers?.get?.('authorization') || request.headers?.get?.('Authorization');
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      } else if (request.cookies?.get) {
        token = request.cookies.get(cookieName)?.value || null;
      }
    }

    if (!token) {
      const cookieStore = await getCookieStore();
      if (cookieStore) {
        token = cookieStore.get(cookieName)?.value || null;
      }
    }

    if (!token) return null;
    const decoded = verifyLearnerJWT(token);
    if (!decoded || !decoded.id) return null;

    const cached = await fetchPanelSession<any>(
      'learner',
      token,
      [`learner:${decoded.id}`, `website:${decoded.website_id || 'global'}`],
      async () => {
        const sessRes = await queryDb(
          `SELECT l.id, l.website_id, l.student_id, l.enrollment_uid, l.name, l.email, l.phone,
                  l.is_active, l.is_verified, l.last_login_at,
                  s.id AS session_id
           FROM website_course_learner_sessions s
           JOIN website_course_learners l ON l.id = s.learner_id
           WHERE s.token = $1 AND s.is_active = TRUE AND s.expires_at > CURRENT_TIMESTAMP AND l.is_active = TRUE
           LIMIT 1`,
          [token]
        );
        return sessRes.rows[0] || null;
      },
      120
    );

    if (!cached) {
      return null;
    }
    if (request && typeof request !== 'string') {
      const reqWebsite = await resolveWebsiteFromRequest(request).catch(() => null);
      if (reqWebsite?.id && String(reqWebsite.id) !== String(cached.website_id)) {
        return null;
      }
    }

    if (cached.session_id && (await shouldTouchSessionActivity('learner', token, 300))) {
      queryDb(`UPDATE website_course_learner_sessions SET last_active_at = CURRENT_TIMESTAMP WHERE id = $1`, [cached.session_id]).catch(() => {});
    }
    return cached;
  } catch {
    return null;
  }
}

export async function isLearner(request?: any): Promise<boolean> {
  const session = await getLearnerSession(request);
  return Boolean(session && session.id);
}

export async function sendLearnerCredentialsEmail({
  website,
  learner,
  enrollment,
  course,
  plainPassword = null,
  isNewAccount = false,
  request = null,
}: {
  website: any;
  learner: any;
  enrollment: any;
  course: any;
  plainPassword?: string | null;
  isNewAccount?: boolean;
  request?: any;
}) {
  if (!learner?.email) return { skipped: true };

  const base = getWebsiteUrl(website, request);
  const loginUrl = learner.student_id ? `${base}/student/courses` : `${base}/auth/learner/login`;
  const institutionName = website?.name || 'Educational Institute';

  const bodyParagraphs = [
    `Congratulations! Your enrollment in "${course.title}" is now active.`,
    `Your Enrollment ID is: <strong>${enrollment.enrollment_code}</strong>`,
    `Your Learner Account ID is: <strong>${learner.enrollment_uid}</strong> (or login with ${learner.email})`,
  ];

  if (plainPassword && isNewAccount) {
    bodyParagraphs.push(
      `Your generated password for the Course Learner Portal is: <strong>${plainPassword}</strong>. Please keep it safe and change it after signing in.`
    );
  } else if (learner.student_id) {
    bodyParagraphs.push(
      'Since you enrolled as an institutional student, you can access the course directly inside your Student Portal under Courses.'
    );
  } else {
    bodyParagraphs.push(
      'You already had an existing Learner account. Sign in with your existing password or use Account Recovery on the login screen.'
    );
  }

  const enrollmentSteps = learner.student_id
    ? [
        'Click "Open Student Courses" below to go straight to your enrolled courses inside the Student Portal.',
        'Watch lessons, join live Zoom classes, and download study materials.',
      ]
    : [
        'Click "Login to Learner Portal" below and sign in with your registered email or Learner Account ID.',
        plainPassword && isNewAccount
          ? 'Use the temporary password listed above on first sign-in, then update it in your profile.'
          : 'Enter your existing Learner Portal password (or use Account Recovery if you forgot it).',
      ];

  const html = buildStyledEmail({
    title: `Course Enrollment Confirmed — ${course.title}`,
    subtitle: `${institutionName} • Course Learning Portal`,
    institutionName,
    recipientName: learner.name || 'Learner',
    bodyParagraphs,
    code: enrollment.enrollment_code,
    codeLabel: 'Enrollment ID',
    steps: enrollmentSteps,
    actionUrl: loginUrl,
    actionText: learner.student_id ? 'Open Student Courses' : 'Login to Learner Portal',
    footerNote: `Need a password reset? Visit ${base}/auth/learner/recovery anytime.`,
  });

  try {
    return await sendEmail({
      to: learner.email,
      toName: learner.name || 'Learner',
      fromName: institutionName,
      subject: `${institutionName} — Enrollment Confirmed: ${course.title} (${enrollment.enrollment_code})`,
      html,
      text: `Course Enrollment Confirmed: ${course.title}\nEnrollment ID: ${enrollment.enrollment_code}\nAccount ID: ${learner.enrollment_uid}\n${
        plainPassword && isNewAccount ? `Password: ${plainPassword}\n` : ''
      }Access URL: ${loginUrl}`,
      websiteId: website.id,
      recipientType: learner.student_id ? 'student' : 'learner',
      recipientId: learner.id,
      purpose: 'course_enrollment_credentials',
    });
  } catch (err: any) {
    console.warn('Note: failed sending course enrollment email:', err?.message);
    return { success: false, error: err?.message };
  }
}
