import crypto from 'crypto';
import { queryDb } from '../database/db';

interface MemoryRecord {
  expiresAt: number;
  reason?: string;
}

interface RateLimitRecord {
  count: number;
  windowEnd: number;
  blockedUntil: number | null;
}

const memoryStore = new Map<string, any>();

function cleanMemoryStore(): void {
  const now = Date.now();
  for (const [key, record] of memoryStore.entries()) {
    if (record.expiresAt && record.expiresAt < now) {
      memoryStore.delete(key);
    }
  }
}

setInterval(cleanMemoryStore, 60000).unref();

export function getClientIp(request: any): string {
  if (!request) return '127.0.0.1';
  const headers = request.headers;
  const forwarded = typeof headers?.get === 'function'
    ? headers.get('x-forwarded-for') || headers.get('x-real-ip') || headers.get('cf-connecting-ip')
    : headers?.['x-forwarded-for'] || headers?.['x-real-ip'] || headers?.['cf-connecting-ip'];
  if (forwarded) {
    const parts = String(forwarded).split(',');
    return parts[0].trim();
  }
  return '127.0.0.1';
}

export const extractClientIp = getClientIp;

export function getUserAgent(request: any): string {
  if (!request) return 'Unknown';
  const headers = request.headers;
  const ua = typeof headers?.get === 'function' ? headers.get('user-agent') : headers?.['user-agent'];
  return String(ua || 'Unknown').slice(0, 500);
}

export function generateSecureOtp(length: number = 6): string {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return String(crypto.randomInt(min, max + 1));
}

export function sanitizeInput(str: unknown): string {
  if (typeof str !== 'string') return '';
  return str.replace(/\0/g, '').trim();
}

const ATTACK_PATTERNS: RegExp[] = [
  /(\b(union(\s+all)?\s+select|select\s+.*\s+from\s+information_schema|waitfor\s+delay|pg_sleep)\b)/i,
  /(--|;(\s*drop\s+table|\s*delete\s+from|\s*truncate\s+table))/i,
  /('\s*or\s*'?[0-9]+'?\s*=\s*'?[0-9]+)/i,
  /(<script\b[^>]*>|javascript:\s*|onload\s*=|onerror\s*=|document\.cookie)/i,
  /(\b(cmd\.exe|powershell(\.exe)?|\/bin\/sh|\/bin\/bash)\b|;\s*rm\s+-rf)/i,
  /(\.\.[\/\\]\.\.[\/\\]|\/etc\/passwd|c:\\windows\\system32)/i,
  /(jndi:(ldap|rmi|dns):)/i,
];

export interface AttackCheckResult {
  isBlocked: boolean;
  blocked: boolean;
  allowed: boolean;
  isAllowed: boolean;
  status?: number;
  error?: string;
  retryAfterSeconds?: number;
}

export async function inspectMalwareAndAttacks(request: any, body: any = {}): Promise<AttackCheckResult> {
  const ip = getClientIp(request);
  const userAgent = getUserAgent(request);
  const url = request?.url || '';

  const scanTargets: string[] = [url, userAgent];

  function extractStrings(obj: any, depth: number = 0): void {
    if (!obj || depth > 4) return;
    if (typeof obj === 'string') {
      scanTargets.push(obj);
    } else if (typeof obj === 'object') {
      for (const key of Object.keys(obj)) {
        scanTargets.push(key);
        extractStrings(obj[key], depth + 1);
      }
    }
  }

  extractStrings(body);

  for (const text of scanTargets) {
    if (!text || typeof text !== 'string') continue;
    for (const pattern of ATTACK_PATTERNS) {
      if (pattern.test(text)) {
        const sample = text.slice(0, 300);
        const endpoint = request?.nextUrl?.pathname || url.slice(0, 200);

        try {
          await queryDb(
            `INSERT INTO security_attack_logs (ip_address, user_agent, endpoint, attack_type, severity, payload_sample, blocked_until)
             VALUES ($1, $2, $3, 'malicious_signature', 'CRITICAL', $4, CURRENT_TIMESTAMP + INTERVAL '2 hours')`,
            [ip, userAgent, endpoint, sample]
          );

          await queryDb(
            `INSERT INTO security_rate_limits (rate_key, hit_count, window_start, blocked_until, updated_at)
             VALUES ($1, 999, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '2 hours', CURRENT_TIMESTAMP)
             ON CONFLICT (rate_key) DO UPDATE SET blocked_until = CURRENT_TIMESTAMP + INTERVAL '2 hours', updated_at = CURRENT_TIMESTAMP`,
            [`ip_blocked:${ip}`]
          );
        } catch (_) {}

        memoryStore.set(`blocked:${ip}`, {
          expiresAt: Date.now() + 7200000,
          reason: 'Automated exploit attempt detected',
        });

        return {
          isBlocked: true,
          blocked: true,
          allowed: false,
          isAllowed: false,
          status: 403,
          error: 'Security alert: Request was blocked by enterprise firewall protection.',
        };
      }
    }
  }

  const memBlocked = memoryStore.get(`blocked:${ip}`);
  if (memBlocked && memBlocked.expiresAt > Date.now()) {
    const remainingSeconds = Math.ceil((memBlocked.expiresAt - Date.now()) / 1000);
    return {
      isBlocked: true,
      blocked: true,
      allowed: false,
      isAllowed: false,
      status: 429,
      error: `Access temporarily suspended due to security violations. Try again in ${remainingSeconds} seconds.`,
      retryAfterSeconds: remainingSeconds,
    };
  }

  return { isBlocked: false, blocked: false, allowed: true, isAllowed: true };
}

export interface RateLimitOptions {
  ip: string;
  identifier?: string;
  action?: string;
  maxAttempts?: number;
  windowSeconds?: number;
  blockDurationSeconds?: number;
}

export interface RateLimitResult {
  isAllowed: boolean;
  allowed: boolean;
  limited: boolean;
  retryAfterSeconds?: number;
  error?: string;
}

export async function checkRateLimit(
  firstArg: string | RateLimitOptions,
  maybeOptions: { windowMs?: number; max?: number } = {}
): Promise<RateLimitResult> {
  let ip = '127.0.0.1';
  let identifier = '';
  let action = 'default';
  let maxAttempts = 5;
  let windowSeconds = 900;
  let blockDurationSeconds = 900;

  if (typeof firstArg === 'string') {
    const parts = firstArg.split(':');
    action = parts[0] || 'default';
    ip = parts[1] || '127.0.0.1';
    if (maybeOptions.max) maxAttempts = maybeOptions.max;
    if (maybeOptions.windowMs) windowSeconds = Math.ceil(maybeOptions.windowMs / 1000);
  } else if (firstArg && typeof firstArg === 'object') {
    ip = firstArg.ip || '127.0.0.1';
    identifier = firstArg.identifier || '';
    action = firstArg.action || 'default';
    if (firstArg.maxAttempts) maxAttempts = firstArg.maxAttempts;
    if (firstArg.windowSeconds) windowSeconds = firstArg.windowSeconds;
    if (firstArg.blockDurationSeconds) blockDurationSeconds = firstArg.blockDurationSeconds;
  }

  const now = Date.now();
  const keys = [`ip:${ip}:${action}`];
  if (identifier) {
    keys.push(`id:${identifier.toLowerCase()}:${action}`);
  }

  for (const key of keys) {
    const mem = memoryStore.get(key);
    if (mem && mem.blockedUntil && mem.blockedUntil > now) {
      const remainingSeconds = Math.ceil((mem.blockedUntil - now) / 1000);
      return {
        isAllowed: false,
        allowed: false,
        limited: true,
        retryAfterSeconds: remainingSeconds,
        error: `Too many ${action} attempts. Please wait ${remainingSeconds} seconds before trying again.`,
      };
    }
  }

  const primaryKey = keys[0];
  let record = memoryStore.get(primaryKey);

  if (!record || record.windowEnd < now) {
    record = {
      count: 1,
      windowEnd: now + windowSeconds * 1000,
      blockedUntil: null,
    };
    memoryStore.set(primaryKey, record);
  } else {
    record.count += 1;
    if (record.count > maxAttempts) {
      record.blockedUntil = now + blockDurationSeconds * 1000;
      memoryStore.set(primaryKey, record);

      try {
        await queryDb(
          `INSERT INTO security_rate_limits (rate_key, hit_count, window_start, blocked_until, updated_at)
           VALUES ($1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + ($3 || ' seconds')::INTERVAL, CURRENT_TIMESTAMP)
           ON CONFLICT (rate_key) DO UPDATE 
           SET hit_count = security_rate_limits.hit_count + 1,
               blocked_until = CURRENT_TIMESTAMP + ($3 || ' seconds')::INTERVAL,
               updated_at = CURRENT_TIMESTAMP`,
          [primaryKey, record.count, blockDurationSeconds]
        );

        await queryDb(
          `INSERT INTO security_attack_logs (ip_address, user_agent, endpoint, attack_type, severity, payload_sample, blocked_until)
           VALUES ($1, 'RateLimiter', $2, 'rate_limit_exceeded', 'MEDIUM', $3, CURRENT_TIMESTAMP + ($4 || ' seconds')::INTERVAL)`,
          [ip, action, `Threshold exceeded: ${record.count} attempts in ${windowSeconds}s`, blockDurationSeconds]
        );
      } catch (_) {}

      return {
        isAllowed: false,
        allowed: false,
        limited: true,
        retryAfterSeconds: blockDurationSeconds,
        error: `Too many requests. For security reasons, please wait ${Math.ceil(blockDurationSeconds / 60)} minutes before trying again.`,
      };
    }
  }

  return { isAllowed: true, allowed: true, limited: false };
}

export interface CheckAccountLockoutParams {
  table: string;
  id?: string | number | null;
  identifier?: string;
  websiteId?: string | number | null;
}

export async function checkAccountLockout({ table, id, identifier, websiteId = null }: CheckAccountLockoutParams): Promise<{
  isLocked: boolean;
  lockedUntil?: Date;
  remainingSeconds?: number;
  remainingMinutes?: number;
  error?: string;
  accountId?: any;
  failedAttempts?: number;
}> {
  try {
    let res: any;
    if (id) {
      if (table === 'website_students') {
        if (websiteId) {
          res = await queryDb(
            `SELECT s.id, COALESCE(i.failed_login_attempts, 0) AS failed_login_attempts, i.locked_until
             FROM website_students s
             LEFT JOIN website_student_info i ON i.student_id = s.id
             WHERE s.id = $1 AND s.website_id = $2 LIMIT 1`,
            [id, websiteId]
          );
        } else {
          res = await queryDb(
            `SELECT s.id, COALESCE(i.failed_login_attempts, 0) AS failed_login_attempts, i.locked_until
             FROM website_students s
             LEFT JOIN website_student_info i ON i.student_id = s.id
             WHERE s.id = $1 LIMIT 1`,
            [id]
          );
        }
      } else if (websiteId && (table === 'website_admins' || table === 'website_teachers')) {
        res = await queryDb(
          `SELECT id, failed_login_attempts, locked_until FROM ${table} WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [id, websiteId]
        );
      } else {
        res = await queryDb(
          `SELECT id, failed_login_attempts, locked_until FROM ${table} WHERE id = $1 LIMIT 1`,
          [id]
        );
      }
    } else if (identifier) {
      const cleanEmail = identifier.toLowerCase().trim();
      const raw = identifier.trim();
      const phoneDigits = raw.replace(/\D/g, '');
      if (table === 'website_admins' || table === 'website_teachers') {
        if (websiteId) {
          res = await queryDb(
            `SELECT id, failed_login_attempts, locked_until FROM ${table} 
             WHERE website_id = $4 AND (
               LOWER(email) = $1 
               OR number = $2 
               OR phone = $2 
               OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(phone, number, ''), '\\D', '', 'g'), 10) = RIGHT($3, 10))
             )
             LIMIT 1`,
            [cleanEmail, raw, phoneDigits, websiteId]
          );
        } else {
          res = await queryDb(
            `SELECT id, failed_login_attempts, locked_until FROM ${table} 
             WHERE LOWER(email) = $1 
                OR number = $2 
                OR phone = $2 
                OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(phone, number, ''), '\\D', '', 'g'), 10) = RIGHT($3, 10))
             LIMIT 1`,
            [cleanEmail, raw, phoneDigits]
          );
        }
      } else if (table === 'website_students') {
        if (websiteId) {
          res = await queryDb(
            `SELECT s.id, COALESCE(i.failed_login_attempts, 0) AS failed_login_attempts, i.locked_until
             FROM website_students s
             LEFT JOIN website_student_info i ON i.student_id = s.id
             WHERE s.website_id = $4 AND (
               LOWER(i.email) = $1 
               OR i.number = $2 
               OR i.phone = $2 
               OR LOWER(s.registration_no) = $1
               OR LOWER(i.student_unique_id) = $1
               OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(i.phone, i.number, ''), '\\D', '', 'g'), 10) = RIGHT($3, 10))
             )
             LIMIT 1`,
            [cleanEmail, raw, phoneDigits, websiteId]
          );
        } else {
          res = await queryDb(
            `SELECT s.id, COALESCE(i.failed_login_attempts, 0) AS failed_login_attempts, i.locked_until
             FROM website_students s
             LEFT JOIN website_student_info i ON i.student_id = s.id
             WHERE LOWER(i.email) = $1 
                OR i.number = $2 
                OR i.phone = $2 
                OR LOWER(s.registration_no) = $1
                OR LOWER(i.student_unique_id) = $1
                OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(i.phone, i.number, ''), '\\D', '', 'g'), 10) = RIGHT($3, 10))
             LIMIT 1`,
            [cleanEmail, raw, phoneDigits]
          );
        }
      } else {
        res = await queryDb(
          `SELECT id, failed_login_attempts, locked_until FROM ${table} 
           WHERE LOWER(email) = $1 
              OR phone = $2 
              OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($3, 10))
           LIMIT 1`,
          [cleanEmail, raw, phoneDigits]
        );
      }
    }

    if (!res || res.rows.length === 0) {
      return { isLocked: false };
    }

    const account = res.rows[0];
    if (account.locked_until) {
      const lockedUntilDate = new Date(account.locked_until);
      const now = new Date();
      if (lockedUntilDate > now) {
        const remainingSeconds = Math.ceil((lockedUntilDate.getTime() - now.getTime()) / 1000);
        const remainingMinutes = Math.ceil(remainingSeconds / 60);
        return {
          isLocked: true,
          lockedUntil: lockedUntilDate,
          remainingSeconds,
          remainingMinutes,
          error: `Account is temporarily locked due to multiple failed login attempts. Please wait ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''} or reset your password.`,
        };
      } else {
        if (table === 'website_students') {
          await queryDb(
            `UPDATE website_student_info SET locked_until = NULL, failed_login_attempts = 0 WHERE student_id = $1`,
            [account.id]
          );
        } else {
          await queryDb(
            `UPDATE ${table} SET locked_until = NULL, failed_login_attempts = 0 WHERE id = $1`,
            [account.id]
          );
        }
      }
    }

    return { isLocked: false, accountId: account.id, failedAttempts: account.failed_login_attempts || 0 };
  } catch (err) {
    return { isLocked: false };
  }
}

export interface RecordFailedLoginParams {
  table: string;
  id: string | number;
  websiteId?: string | number | null;
  ip?: string;
  userAgent?: string;
  reason?: string;
  maxFailedAttempts?: number;
  lockoutMinutes?: number;
}

export async function recordFailedLogin({
  table,
  id,
  websiteId = null,
  ip = '127.0.0.1',
  userAgent = 'Unknown',
  reason = 'Incorrect password',
  maxFailedAttempts = 5,
  lockoutMinutes = 15,
}: RecordFailedLoginParams): Promise<any> {
  try {
    let activityTable = 'developer_login_activities';
    let fkColumn = 'developer_id';
    if (table === 'creators') {
      activityTable = 'creator_login_activities';
      fkColumn = 'creator_id';
    } else if (table === 'website_admins') {
      activityTable = 'website_admin_login_activities';
      fkColumn = 'admin_id';
    } else if (table === 'website_teachers') {
      activityTable = 'website_teacher_login_activities';
      fkColumn = 'teacher_id';
    } else if (table === 'website_students') {
      activityTable = 'website_student_login_activities';
      fkColumn = 'student_id';
    }

    const updateRes = table === 'website_students'
      ? await queryDb(
          `UPDATE website_student_info 
           SET failed_login_attempts = COALESCE(failed_login_attempts, 0) + 1,
               locked_until = CASE 
                 WHEN COALESCE(failed_login_attempts, 0) + 1 >= $1 
                 THEN CURRENT_TIMESTAMP + ($2 || ' minutes')::INTERVAL 
                 ELSE locked_until 
               END,
               updated_at = CURRENT_TIMESTAMP
           WHERE student_id = $3
           RETURNING failed_login_attempts, locked_until`,
          [maxFailedAttempts, lockoutMinutes, id]
        )
      : await queryDb(
          `UPDATE ${table} 
           SET failed_login_attempts = COALESCE(failed_login_attempts, 0) + 1,
               locked_until = CASE 
                 WHEN COALESCE(failed_login_attempts, 0) + 1 >= $1 
                 THEN CURRENT_TIMESTAMP + ($2 || ' minutes')::INTERVAL 
                 ELSE locked_until 
               END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $3
           RETURNING failed_login_attempts, locked_until`,
          [maxFailedAttempts, lockoutMinutes, id]
        );

    const attempts = updateRes.rows[0]?.failed_login_attempts || 1;
    const isLockedNow = attempts >= maxFailedAttempts;

    if (websiteId && (table === 'website_admins' || table === 'website_teachers' || table === 'website_students')) {
      await queryDb(
        `INSERT INTO ${activityTable} (website_id, ${fkColumn}, ip_address, user_agent, status, failure_reason)
         VALUES ($1, $2, $3, $4, 'Failed', $5)`,
        [websiteId, id, ip, userAgent, isLockedNow ? `Account locked (${lockoutMinutes} min) - ${reason}` : reason]
      );
    } else {
      await queryDb(
        `INSERT INTO ${activityTable} (${fkColumn}, ip_address, user_agent, status, failure_reason)
         VALUES ($1, $2, $3, 'Failed', $4)`,
        [id, ip, userAgent, isLockedNow ? `Account locked (${lockoutMinutes} min) - ${reason}` : reason]
      );
    }

    if (isLockedNow) {
      await queryDb(
        `INSERT INTO security_attack_logs (ip_address, user_agent, endpoint, attack_type, severity, payload_sample, blocked_until)
         VALUES ($1, $2, '${table}_login', 'account_lockout', 'HIGH', $3, CURRENT_TIMESTAMP + ($4 || ' minutes')::INTERVAL)`,
        [ip, userAgent, `Account #${id} locked after ${attempts} failed attempts`, lockoutMinutes]
      );

      return {
        isLockedNow: true,
        remainingMinutes: lockoutMinutes,
        error: `Account is now temporarily locked for ${lockoutMinutes} minutes due to ${attempts} consecutive failed attempts.`,
      };
    }

    const remaining = maxFailedAttempts - attempts;
    return {
      isLockedNow: false,
      remainingAttempts: remaining,
      warning: remaining <= 2 ? `${remaining} attempt${remaining === 1 ? '' : 's'} remaining before account lockout.` : undefined,
    };
  } catch (err) {
    return { isLockedNow: false };
  }
}

export interface RecordSuccessfulLoginParams {
  table: string;
  id: string | number;
  websiteId?: string | number | null;
  ip?: string;
  userAgent?: string;
}

export async function recordSuccessfulLogin({
  table,
  id,
  websiteId = null,
  ip = '127.0.0.1',
  userAgent = 'Unknown'
}: RecordSuccessfulLoginParams): Promise<void> {
  try {
    let activityTable = 'developer_login_activities';
    let fkColumn = 'developer_id';
    if (table === 'creators') {
      activityTable = 'creator_login_activities';
      fkColumn = 'creator_id';
    } else if (table === 'website_admins') {
      activityTable = 'website_admin_login_activities';
      fkColumn = 'admin_id';
    } else if (table === 'website_teachers') {
      activityTable = 'website_teacher_login_activities';
      fkColumn = 'teacher_id';
    } else if (table === 'website_students') {
      activityTable = 'website_student_login_activities';
      fkColumn = 'student_id';
    }

    if (table === 'website_students') {
      await queryDb(
        `UPDATE website_student_info 
         SET failed_login_attempts = 0, 
             locked_until = NULL, 
             last_login_at = CURRENT_TIMESTAMP,
             last_login = CURRENT_TIMESTAMP 
         WHERE student_id = $1`,
        [id]
      );
    } else {
      await queryDb(
        `UPDATE ${table} 
         SET failed_login_attempts = 0, 
             locked_until = NULL, 
             last_login_at = CURRENT_TIMESTAMP 
         WHERE id = $1`,
        [id]
      );
    }

    if (websiteId && (table === 'website_admins' || table === 'website_teachers' || table === 'website_students')) {
      await queryDb(
        `INSERT INTO ${activityTable} (website_id, ${fkColumn}, ip_address, user_agent, status)
         VALUES ($1, $2, $3, $4, 'Success')`,
        [websiteId, id, ip, userAgent]
      );
    } else {
      await queryDb(
        `INSERT INTO ${activityTable} (${fkColumn}, ip_address, user_agent, status)
         VALUES ($1, $2, $3, 'Success')`,
        [id, ip, userAgent]
      );
    }
  } catch (_) {}
}

export interface CheckOtpDispatchRateLimitParams {
  identifier?: string;
  phone?: string;
  email?: string;
  ip?: string;
}

export async function checkOtpDispatchRateLimit({
  identifier = '',
  phone = '',
  email = '',
  ip = '127.0.0.1'
}: CheckOtpDispatchRateLimitParams): Promise<any> {
  const cleanId = String(identifier || '').toLowerCase().trim();
  const cleanEmail = String(email || '').toLowerCase().trim() || (cleanId.includes('@') ? cleanId : '');
  const rawPhone = String(phone || '').trim() || (!cleanId.includes('@') ? cleanId : '');
  const phoneDigits = rawPhone.replace(/\D/g, '');

  const now = Date.now();
  const rapidKey = `rapid_otp:${ip}:${cleanId || cleanEmail || phoneDigits}`;
  const rapidRecord = memoryStore.get(rapidKey);
  if (rapidRecord && rapidRecord.expiresAt > now) {
    const waitSeconds = Math.ceil((rapidRecord.expiresAt - now) / 1000);
    return {
      isAllowed: false,
      allowed: false,
      waitSeconds,
      error: `Please wait ${waitSeconds} seconds before requesting another code.`,
    };
  }

  try {
    const res = await queryDb(
      `SELECT COUNT(*) AS total_count, MIN(created_at) AS oldest_in_window
       FROM otp_dispatch_logs
       WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '1 hour'
         AND (
           LOWER(identifier) = $1
           OR ($2 <> '' AND LOWER(email) = $2)
           OR ($3 <> '' AND phone = $3)
           OR (LENGTH($4) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 10) = RIGHT($4, 10))
         )`,
      [cleanId, cleanEmail, rawPhone, phoneDigits]
    );

    const count = parseInt(res.rows[0]?.total_count || '0', 10);
    if (count >= 3) {
      const oldest = res.rows[0]?.oldest_in_window ? new Date(res.rows[0].oldest_in_window) : new Date();
      const resetTime = oldest.getTime() + 3600000;
      const remainingMs = Math.max(0, resetTime - now);
      const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
      return {
        isAllowed: false,
        allowed: false,
        count,
        remainingMinutes,
        error: `You have reached the limit of 3 verification codes per hour (across Email & SMS). Please try again in ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.`,
      };
    }
  } catch (err: any) {
    console.error('OTP rate check database error:', err.message);
  }

  return { isAllowed: true, allowed: true };
}

export interface RecordOtpDispatchParams {
  identifier?: string;
  phone?: string;
  email?: string;
  channel?: string;
  purpose?: string;
  ip?: string;
}

export async function recordOtpDispatch({
  identifier = '',
  phone = '',
  email = '',
  channel = 'email',
  purpose = 'otp',
  ip = '127.0.0.1'
}: RecordOtpDispatchParams): Promise<void> {
  const cleanId = String(identifier || '').toLowerCase().trim();
  const cleanEmail = String(email || '').toLowerCase().trim() || (cleanId.includes('@') ? cleanId : '');
  const rawPhone = String(phone || '').trim() || (!cleanId.includes('@') ? cleanId : '');

  const rapidKey = `rapid_otp:${ip}:${cleanId || cleanEmail || rawPhone}`;
  memoryStore.set(rapidKey, { expiresAt: Date.now() + 45000 });

  try {
    await queryDb(
      `INSERT INTO otp_dispatch_logs (identifier, phone, email, channel, purpose, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [cleanId || cleanEmail || rawPhone, rawPhone, cleanEmail, channel, purpose, ip]
    );
  } catch (err: any) {
    console.error('Failed to log OTP dispatch:', err.message);
  }
}

export const enforceOtpCooldown = checkOtpDispatchRateLimit;
