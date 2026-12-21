import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, queryDb } from '../database/db';
import { JWT_SECRET, getStudentToken } from '../database/secret';
import { getCookieStore, resolveTenantCookieName } from './tenantCookie';
import { resolveWebsiteFromRequest } from './websiteResolver';
import {
  fetchPanelSession,
  invalidatePanelSessionByToken,
  invalidatePanelSessionsByTag,
} from '../redis/redisClient';
import { sendEmail, buildStyledEmail } from '../database/mailer';
import {
  checkAccountLockout,
  recordFailedLogin,
  recordSuccessfulLogin,
  checkOtpDispatchRateLimit,
  recordOtpDispatch,
  generateSecureOtp,
  checkRateLimit,
  extractClientIp,
} from '../security/shield';

function getStudentJwtSecret(): string {
  if (JWT_SECRET) return JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable must be configured in production.');
  }
  return 'student_dev_secret_only';
}
export const getStudentCookieName = getStudentToken;

export async function hashPassword(password: string): Promise<string> {
  if (!password) throw new Error('Password is required for hashing.');
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  try {
    return await bcrypt.compare(String(password), String(hash));
  } catch {
    return false;
  }
}

export function signJWT(payload: any, expiresIn: string | number = '7d'): string {
  return jwt.sign(payload, getStudentJwtSecret(), { expiresIn: expiresIn as any });
}

export function generateToken(payload: any, expiresIn: string | number = '7d'): string {
  const jti = Math.random().toString(36).substring(2) + Date.now().toString(36);
  return signJWT({ ...payload, jti }, expiresIn);
}

export function verifyJWT(token: string): any {
  try {
    return jwt.verify(token, getStudentJwtSecret());
  } catch {
    return null;
  }
}

export async function setStudentSessionCookie(
  response: any,
  token: string,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('student', requestOrDomain, explicitDomain);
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

export async function clearStudentSessionCookie(
  response: any,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('student', requestOrDomain, explicitDomain);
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

export async function createStudentLoginSession(studentId: any, websiteId: any, token: string, request?: any): Promise<void> {
  try {
    const ip = extractClientIp(request);
    const ua = request?.headers?.get?.('user-agent') || 'Unknown';
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await queryDb(
      `INSERT INTO website_student_login_sessions (student_id, website_id, token, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [studentId, websiteId, token, ip, ua, expiresAt]
    );
  } catch (err) {
  }
}

export async function revokeStudentLoginSession(token: string): Promise<void> {
  try {
    if (!token) return;
    await queryDb(
      `UPDATE website_student_login_sessions SET is_revoked = TRUE WHERE token = $1`,
      [token]
    );
    await invalidatePanelSessionByToken('student', token);
  } catch (err) {
  }
}

export async function revokeAllStudentSessions(websiteId: any, studentId: any): Promise<void> {
  try {
    await queryDb(
      `UPDATE website_student_login_sessions
       SET is_revoked = TRUE
       WHERE website_id = $1 AND student_id = $2`,
      [websiteId, studentId]
    );
    await invalidatePanelSessionsByTag('student', `student:${studentId}`);
  } catch (err) {
  }
}

export async function authenticateStudent({
  identifier,
  password,
  websiteId,
  channel = 'email',
  twoFactorCode = null,
  request = null,
  website = null,
}: any): Promise<any> {
  const cleanId = String(identifier || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanId || !cleanPassword) {
    throw new Error('Registration number, email, or phone number and password are required.');
  }

  if (!websiteId) {
    throw new Error('Website ID context is required for authentication.');
  }

  const ip = extractClientIp(request);
  const userAgent = request?.headers?.get?.('user-agent') || 'Unknown';

  const rateCheck = await checkRateLimit({
    ip,
    identifier: cleanId,
    action: 'student_auth',
    maxAttempts: 15,
    windowSeconds: 60,
  });
  if (!rateCheck.isAllowed) {
    const err: any = new Error(rateCheck.error || 'Too many login attempts. Please wait a moment.');
    err.status = 429;
    throw err;
  }

  const lockoutCheck = await checkAccountLockout({
    table: 'website_students',
    identifier: cleanId,
    websiteId,
  });
  if (lockoutCheck.isLocked) {
    const err: any = new Error(lockoutCheck.error);
    err.status = 429;
    err.locked = true;
    err.remainingSeconds = lockoutCheck.remainingSeconds;
    err.remainingMinutes = lockoutCheck.remainingMinutes;
    throw err;
  }

  const cleanLower = cleanId.toLowerCase();
  const raw = cleanId;
  const digits = raw.replace(/\D/g, '');

  let res = await queryDb(
    `SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.is_completed,
            s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id,
            COALESCE(s.student_type, 'regular') AS student_type,
            COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
            COALESCE(s.admission_fee_amount, 0) AS admission_fee_amount,
            COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
            s.admission_fee_payment_id,
            i.student_unique_id, i.is_active, i.password,
            COALESCE(i.phone, i.number) AS phone, i.number,
            COALESCE(i.is_verified, FALSE) AS is_verified,
            COALESCE(i.is_registered, FALSE) AS is_registered,
            COALESCE(i.verification_status, 'pending_setup') AS verification_status,
            COALESCE(i.name, i.data->>'name', 'Student') AS name,
            COALESCE(i.email, i.data->>'email') AS email,
            i.two_factor_code, i.two_factor_expires,
            c.name AS class_name,
            sec.name AS section_name,
            ses.name AS session_name,
            sem.name AS semester_name,
            wse.id AS exit_id,
            wse.exit_type,
            wse.exit_date,
            wse.graduation_year,
            COALESCE(wse.is_login_allowed, TRUE) AS exit_login_allowed,
            wse.login_allowed_until AS exit_login_until,
            wse.login_limit_label AS exit_login_label
     FROM website_students s
     LEFT JOIN website_student_info i ON s.id = i.student_id
     LEFT JOIN website_classes c ON s.class_id = c.id
     LEFT JOIN website_sections sec ON s.section_id = sec.id
     LEFT JOIN website_sessions ses ON s.session_id = ses.id
     LEFT JOIN website_semesters sem ON s.semester_id = sem.id
     LEFT JOIN website_student_exits wse ON wse.student_id = s.id AND wse.website_id = s.website_id
     WHERE s.website_id = $1 AND (
       LOWER(s.registration_no) = $2
       OR LOWER(COALESCE(i.email, i.data->>'email')) = $2
       OR LOWER(i.student_unique_id) = $2
       OR i.number = $3
       OR i.phone = $3
       OR (LENGTH($4) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(i.phone, i.number, ''), '\\D', '', 'g'), 10) = RIGHT($4, 10))
     )
     LIMIT 1`,
    [websiteId, cleanLower, raw, digits]
  );

  if (res.rows.length === 0) {
    throw new Error('Invalid registration credentials. Please check your details.');
  }

  const student = res.rows[0];

  if (student.admission_fee_required && !student.admission_fee_paid) {
    const err: any = new Error('Admission fee payment is required before logging in to your student account.');
    err.admissionFeePending = true;
    err.status = 403;
    throw err;
  }

  if (!student.is_completed || !student.password) {
    const err: any = new Error('Your account setup is incomplete. Please complete your registration profile first.');
    err.verification_status = 'pending_setup';
    err.status = 403;
    throw err;
  }

  const passwordMatch = await comparePassword(cleanPassword, student.password);
  if (!passwordMatch) {
    const failInfo = await recordFailedLogin({
      table: 'website_students',
      id: student.id,
      websiteId,
      ip,
      userAgent,
      reason: 'Incorrect password',
      maxFailedAttempts: 5,
      lockoutMinutes: 15,
    });

    if (failInfo.isLockedNow) {
      const err: any = new Error(failInfo.error);
      err.status = 429;
      err.locked = true;
      throw err;
    }

    const message = failInfo.warning
      ? `Invalid password. ${failInfo.warning}`
      : 'Invalid registration credentials or password.';
    throw new Error(message);
  }

  if (!student.is_registered || student.verification_status === 'pending_setup') {
    const err: any = new Error('Your account setup is incomplete. Please complete your registration profile first.');
    err.verification_status = 'pending_setup';
    err.status = 403;
    throw err;
  }

  if (student.verification_status === 'submitted' || !student.is_verified) {
    const err: any = new Error('Your enrollment profile has been submitted and is currently pending institutional administration review.');
    err.verification_status = 'submitted';
    err.status = 403;
    throw err;
  }

  if (student.verification_status === 'rejected') {
    const err: any = new Error('Your enrollment profile was reviewed and rejected by campus administration. Please contact registrar support.');
    err.verification_status = 'rejected';
    err.status = 403;
    throw err;
  }

  if (!student.is_active) {
    try {
      await queryDb(
        `INSERT INTO website_student_login_activities (website_id, student_id, ip_address, user_agent, status, failure_reason)
         VALUES ($1, $2, $3, $4, 'Failed', 'Account deactivated')`,
        [websiteId, student.id, ip, userAgent]
      );
    } catch (_) {}
    const err: any = new Error('Your student account is currently deactivated. Please contact the campus administration.');
    err.status = 403;
    throw err;
  }

  if (student.exit_id) {
    const exitUntil = student.exit_login_until ? new Date(student.exit_login_until) : null;
    const isExitExpired = Boolean(exitUntil && exitUntil.getTime() <= Date.now());
    if (!student.exit_login_allowed || isExitExpired) {
      const reason = isExitExpired
        ? `Post-${student.exit_type || 'exit'} portal access expired`
        : `Post-${student.exit_type || 'exit'} portal login disabled`;
      try {
        await queryDb(
          `INSERT INTO website_student_login_activities (website_id, student_id, ip_address, user_agent, status, failure_reason)
           VALUES ($1, $2, $3, $4, 'Failed', $5)`,
          [websiteId, student.id, ip, userAgent, reason]
        );
      } catch (_) {}
      const err: any = new Error(
        isExitExpired
          ? 'Your post-exit portal access window has expired. Please contact campus administration.'
          : 'Your post-exit portal access is disabled. Please contact campus administration.'
      );
      err.status = 403;
      err.exitAccessExpired = true;
      err.graduationAccessExpired = true;
      throw err;
    }
  }

  await recordSuccessfulLogin({
    table: 'website_students',
    id: student.id,
    websiteId,
    ip,
    userAgent,
  });

  const token = generateToken({
    id: student.id,
    email: student.email,
    registration_no: student.registration_no,
    websiteId,
    name: student.name,
  });

  await createStudentLoginSession(student.id, websiteId, token, request);

  const studentData = {
    id: student.id,
    websiteId: student.website_id,
    website_id: student.website_id,
    name: student.name,
    email: student.email,
    registrationNumber: student.registration_no,
    registration_no: student.registration_no,
    roll_no: student.roll_no,
    student_unique_id: student.student_unique_id,
    phone: student.phone || student.number,
    number: student.phone || student.number,
    class_id: student.class_id,
    section_id: student.section_id,
    session_id: student.session_id,
    class_name: student.class_name,
    section_name: student.section_name,
    session_name: student.session_name,
    isActive: Boolean(student.is_active),
    isRegistered: Boolean(student.is_registered),
    isVerified: Boolean(student.is_verified),
    isGraduated: Boolean(student.graduated_id),
    graduation_date: student.graduation_date || null,
    login_allowed_until: student.grad_login_until || null,
    verification_status: student.verification_status,
  };

  return {
    student: studentData,
    token,
  };
}

export async function getStudentSession(request?: any): Promise<any> {
  try {
    let token: string | null = null;
    const cookieName = await resolveTenantCookieName('student', request);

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

    const decoded = verifyJWT(token);
    if (!decoded || !decoded.id) return null;

    const tags = [`student:${decoded.id}`];
    if (decoded.websiteId) tags.push(`web:${decoded.websiteId}`);

    const sessionPayload = await fetchPanelSession<any>(
      'student',
      token,
      tags,
      async () => {
        const sessRes = await queryDb(
          `SELECT id, is_revoked, expires_at 
           FROM website_student_login_sessions 
           WHERE token = $1 LIMIT 1`,
          [token]
        );
        if (sessRes.rows.length === 0) return null;
        const sess = sessRes.rows[0];
        if (sess.is_revoked) return null;
        if (sess.expires_at && new Date(sess.expires_at) < new Date()) return null;

        const res = await queryDb(
          `SELECT s.id, s.website_id,
                  COALESCE(s.registration_no, i.student_unique_id, i.data->>'registration_no', i.data->>'registration_number') AS registration_no,
                  s.roll_no, s.is_completed, s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id,
                  COALESCE(s.student_type, 'regular') AS student_type,
                  i.student_unique_id, COALESCE(i.is_active, FALSE) AS is_active,
                  COALESCE(i.phone, i.number) AS phone, i.number,
                  COALESCE(i.name, i.data->>'name', 'Student') AS name,
                  COALESCE(i.email, i.data->>'email') AS email,
                  COALESCE(i.gender, i.data->>'gender') AS gender,
                  COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
                  COALESCE(i.date_of_birth, CASE WHEN i.data->>'date_of_birth' ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN (i.data->>'date_of_birth')::date ELSE NULL END) AS date_of_birth,
                  COALESCE(i.religion, i.data->>'religion') AS religion,
                  COALESCE(i.admission_date, CASE WHEN i.data->>'admission_date' ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN (i.data->>'admission_date')::date ELSE NULL END) AS admission_date,
                  COALESCE(i.is_registered, FALSE) AS is_registered,
                  COALESCE(i.is_verified, FALSE) AS is_verified,
                  COALESCE(i.verification_status, 'pending_setup') AS verification_status,
                  COALESCE(c.name, i.data->>'class_name', 'General Enrollment') AS class_name,
                  sec.name AS section_name, ses.name AS session_name, sem.name AS semester_name,
                  wse.id AS exit_id, wse.exit_type, wse.exit_date, wse.graduation_year,
                  COALESCE(wse.is_login_allowed, TRUE) AS exit_login_allowed,
                  wse.login_allowed_until AS exit_login_until,
                  wse.login_limit_label AS exit_login_label
           FROM website_students s
           LEFT JOIN website_student_info i ON s.id = i.student_id
           LEFT JOIN website_classes c ON s.class_id = c.id
           LEFT JOIN website_sections sec ON s.section_id = sec.id
           LEFT JOIN website_sessions ses ON s.session_id = ses.id
           LEFT JOIN website_semesters sem ON s.semester_id = sem.id
           LEFT JOIN website_student_exits wse ON wse.student_id = s.id AND wse.website_id = s.website_id
           WHERE s.id = $1 LIMIT 1`,
          [decoded.id]
        );

        if (res.rows.length === 0) return null;
        const student = res.rows[0];

        if (!student.is_active || !student.is_registered || !student.is_verified) return null;
        if (student.exit_id) {
          const exitUntil = student.exit_login_until ? new Date(student.exit_login_until) : null;
          if (!student.exit_login_allowed || (exitUntil && exitUntil.getTime() <= Date.now())) {
            return null;
          }
        }

        const studentData = {
          id: student.id,
          websiteId: student.website_id,
          website_id: student.website_id,
          name: student.name,
          email: student.email,
          registrationNumber: student.registration_no,
          registration_no: student.registration_no,
          roll_no: student.roll_no,
          student_unique_id: student.student_unique_id,
          phone: student.phone || student.number,
          number: student.phone || student.number,
          department_id: student.department_id,
          class_id: student.class_id,
          section_id: student.section_id,
          session_id: student.session_id,
          semester_id: student.semester_id,
          student_type: student.student_type || 'regular',
          class_name: student.class_name,
          section_name: student.section_name,
          session_name: student.session_name,
          semester_name: student.semester_name,
          isActive: Boolean(student.is_active),
          isRegistered: Boolean(student.is_registered),
          isVerified: Boolean(student.is_verified),
          verification_status: student.verification_status,
          exit_id: student.exit_id || null,
          exit_type: student.exit_type || null,
          exit_date: student.exit_date || null,
          graduation_year: student.graduation_year || null,
          is_login_allowed: student.exit_id ? Boolean(student.exit_login_allowed) : true,
          login_allowed_until: student.exit_login_until || null,
          login_limit_label: student.exit_login_label || null,
          token,
        };

        return {
          student: studentData,
          user: studentData,
          id: student.id,
          email: student.email,
          name: student.name,
          registrationNumber: student.registration_no,
          registration_no: student.registration_no,
          website_id: student.website_id,
          websiteId: student.website_id,
          isActive: Boolean(student.is_active),
          isRegistered: Boolean(student.is_registered),
          isVerified: Boolean(student.is_verified),
          token,
        };
      },
      180
    );
    if (!sessionPayload) return null;
    if (request && typeof request !== 'string') {
      const reqWebsite = await resolveWebsiteFromRequest(request).catch(() => null);
      if (reqWebsite?.id && String(reqWebsite.id) !== String(sessionPayload.website_id || sessionPayload.websiteId)) {
        return null;
      }
    }
    return sessionPayload;
  } catch (error) {
    return null;
  }
}

export const getStudentUser = async (request?: any): Promise<any> => {
  const session = await getStudentSession(request);
  return session?.student || null;
};

export async function isStudent(request?: any): Promise<boolean> {
  try {
    const session = await getStudentSession(request);
    return Boolean(session && session.isActive && session.isRegistered && session.isVerified);
  } catch {
    return false;
  }
}

export async function requireStudent(request?: any): Promise<any> {
  const session = await getStudentSession(request);
  if (!session || !session.isActive || !session.isVerified) {
    return { error: 'Unauthorized: Verified student authentication required.', status: 401 };
  }
  return { student: session.student, session };
}

const StudentMiddleware = {
  getStudentCookieName,
  authenticateStudent,
  hashPassword,
  comparePassword,
  signJWT,
  generateToken,
  verifyJWT,
  setStudentSessionCookie,
  clearStudentSessionCookie,
  getStudentSession,
  getStudentUser,
  isStudent,
  requireStudent,
  createStudentLoginSession,
  revokeStudentLoginSession,
  revokeAllStudentSessions,
};

export default StudentMiddleware;
