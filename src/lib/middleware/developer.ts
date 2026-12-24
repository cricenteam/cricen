import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET, DEVELOPER_TOKEN, SITE_NAME } from '../database/secret';
import { query, queryDb } from '../database/db';
import { sendEmail, buildStyledEmail } from '../database/mailer';
import { recordDeveloperHttpActivity } from '../database/activity_logger';
import {
  checkAccountLockout,
  recordFailedLogin,
  recordSuccessfulLogin,
  generateSecureOtp,
  checkOtpDispatchRateLimit,
  recordOtpDispatch,
} from '../security/shield';
import {
  fetchDeveloperCredential,
  fetchDeveloperSessionById,
  fetchDeveloperPermissions,
  fetchDeveloperLoginSessionActive,
  fetchActiveModuleSlugs,
  shouldTouchSessionActivity,
  invalidateDeveloperCache,
  invalidateDeveloperPermissionsCache,
} from '../redis/redisClient';

function getJwtSecret(): string {
  if (JWT_SECRET) return JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }
  return 'developer_jwt_secret_key_2026';
}
export const DEVELOPER_COOKIE_NAME = DEVELOPER_TOKEN || 'developer_token';
export const ADMIN_COOKIE_NAME = DEVELOPER_COOKIE_NAME;

async function getCookieStore() {
  try {
    const nextHeaders = await import('next/headers');
    if (nextHeaders && typeof nextHeaders.cookies === 'function') {
      return await nextHeaders.cookies();
    }
  } catch {
  }
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  if (!password) {
    throw new Error('Password is required for hashing.');
  }
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  try {
    return await bcrypt.compare(String(password), String(hash));
  } catch (err: any) {
    console.warn('Password comparison notice:', err.message);
    return false;
  }
}

export function signJWT(payload: any, expiresIn: string | number = '7d'): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: expiresIn as any });
}

export function generateToken(payload: any, expiresIn: string | number = '7d'): string {
  const jti = Math.random().toString(36).substring(2) + Date.now().toString(36);
  return signJWT({ ...payload, jti }, expiresIn);
}

export function verifyJWT(token: string): any {
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
}

export async function getDeveloperRequestToken(request?: any): Promise<string | null> {
  if (request) {
    const authHeader = request.headers?.get?.('authorization') || request.headers?.get?.('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }
    if (request.cookies?.get) {
      const cookieVal = request.cookies.get(DEVELOPER_COOKIE_NAME)?.value || null;
      if (cookieVal) return cookieVal;
    }
  }
  try {
    const cookieStore = await getCookieStore();
    if (cookieStore) {
      return cookieStore.get(DEVELOPER_COOKIE_NAME)?.value || null;
    }
  } catch {
  }
  return null;
}

export async function setDeveloperSessionCookie(response: any, token: string): Promise<void> {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  };

  if (response && response.cookies) {
    response.cookies.set(DEVELOPER_COOKIE_NAME, token, cookieOptions);
  } else {
    try {
      const cookieStore = await getCookieStore();
      if (cookieStore) {
        cookieStore.set(DEVELOPER_COOKIE_NAME, token, cookieOptions);
      }
    } catch {
    }
  }
}

export async function clearDeveloperSessionCookie(response: any): Promise<void> {
  if (response && response.cookies) {
    response.cookies.delete(DEVELOPER_COOKIE_NAME);
  } else {
    try {
      const cookieStore = await getCookieStore();
      if (cookieStore) {
        cookieStore.delete(DEVELOPER_COOKIE_NAME);
      }
    } catch {
    }
  }
}

export const setAdminSessionCookie = setDeveloperSessionCookie;
export const clearAdminSessionCookie = clearDeveloperSessionCookie;

export async function getDeveloperSession(request?: any): Promise<any> {
  try {
    const token = await getDeveloperRequestToken(request);

    if (!token) return null;

    const decoded = verifyJWT(token);
    if (!decoded || !decoded.id) return null;

    const dev = await fetchDeveloperSessionById(decoded.id, async () => {
      const res = await query(
        `SELECT d.id, d.name, d.email, d.phone, d.role_id, d.bio,
                d.github_profile, d.linkedin_profile, d.is_active, d.email_verified,
                r.name AS role_name, r.slug AS role_slug
         FROM developers d
         LEFT JOIN developer_roles r ON d.role_id = r.id
         WHERE d.id = $1 LIMIT 1`,
        [decoded.id]
      );
      return res.rows[0] || null;
    });

    if (!dev || !dev.is_active) return null;

    try {
      const sessionState = await fetchDeveloperLoginSessionActive(dev.id, token, async () => {
        const sessRes = await query(
          `SELECT is_active, expires_at FROM developer_login_sessions WHERE token = $1 AND developer_id = $2 LIMIT 1`,
          [token, dev.id]
        );

        if (sessRes.rows.length === 0) {
          return { active: false };
        }

        const s = sessRes.rows[0];
        if (s.is_active === false) return { active: false };
        if (s.expires_at && new Date(s.expires_at) < new Date()) return { active: false };
        return { active: true };
      });

      if (!sessionState || sessionState.active === false) return null;

      if (await shouldTouchSessionActivity('dev', token, 300)) {
        query(
          `UPDATE developer_login_sessions SET last_active_at = CURRENT_TIMESTAMP WHERE token = $1`,
          [token]
        ).catch(() => {});
      }
    } catch (e: any) {
      console.warn('Notice verifying developer session against database:', e.message);
      return null;
    }

    const permBundle = await fetchDeveloperPermissions(dev.id, dev.role_id, async () => {
      let roleRes: { rows: any[] } = { rows: [] };
      if (dev.role_id) {
        roleRes = await queryDb(
          `SELECT m.slug AS module_slug, drp.can_view, drp.can_create, drp.can_edit, drp.can_delete
           FROM developer_role_permissions drp
           JOIN modules m ON drp.module_id = m.id
           WHERE drp.role_id = $1 AND m.is_active = TRUE`,
          [dev.role_id]
        ).catch(() => ({ rows: [] }));
      }

      const directRes = await queryDb(
        `SELECT m.slug AS module_slug, mp.can_view, mp.can_create, mp.can_edit, mp.can_delete
         FROM module_permissions mp
         JOIN modules m ON mp.module_id = m.id
         WHERE mp.developer_id = $1 AND m.is_active = TRUE`,
        [dev.id]
      ).catch(() => ({ rows: [] }));

      return {
        roleRows: roleRes.rows || [],
        directRows: directRes.rows || [],
      };
    });

    const roleRows = Array.isArray(permBundle) ? permBundle : (permBundle?.roleRows || []);
    const directRows = Array.isArray(permBundle) ? [] : (permBundle?.directRows || []);
    const primaryRows = roleRows.length > 0 ? roleRows : directRows;

    let permissions = primaryRows
      .filter((r: any) => r.can_view)
      .map((r: any) => r.module_slug);

    const isOwner = Number(dev.id) === 1 || String(dev.email).toLowerCase() === 'tanvir004006@gmail.com';
    const permissionsMap: Record<string, any> = {};
    for (const r of primaryRows) {
      permissionsMap[r.module_slug] = {
        can_view: Boolean(r.can_view),
        can_create: Boolean(r.can_create),
        can_edit: Boolean(r.can_edit),
        can_delete: Boolean(r.can_delete),
      };
    }

    const directPermissionsMap: Record<string, any> = {};
    for (const r of directRows) {
      directPermissionsMap[r.module_slug] = {
        can_view: Boolean(r.can_view),
        can_create: Boolean(r.can_create),
        can_edit: Boolean(r.can_edit),
        can_delete: Boolean(r.can_delete),
      };
      if (r.can_view && !permissions.includes(r.module_slug)) {
        permissions.push(r.module_slug);
      }
    }

    if (isOwner) {
      const allSlugs = await fetchActiveModuleSlugs(async () => {
        const allMods = await queryDb(`SELECT slug FROM modules WHERE is_active = TRUE`).catch(() => ({ rows: [] }));
        return (allMods.rows || []).map((r: any) => r.slug);
      });
      permissions = Array.from(new Set([...permissions, ...allSlugs]));
      for (const slug of allSlugs) {
        permissionsMap[slug] = {
          can_view: true,
          can_create: true,
          can_edit: true,
          can_delete: true,
        };
      }
    }

    const sessionPayload = {
      id: dev.id,
      name: dev.name,
      email: dev.email,
      phone: dev.phone,
      roleId: dev.role_id,
      role: dev.role_slug || null,
      roleName: dev.role_name || null,
      bio: dev.bio,
      githubProfile: dev.github_profile,
      linkedinProfile: dev.linkedin_profile,
      isActive: dev.is_active,
      isVerified: Boolean(dev.email_verified),
      permissions,
      permissionsMap,
      directPermissionsMap,
    };

    if (request) {
      recordDeveloperHttpActivity(request, sessionPayload);
    }

    return sessionPayload;
  } catch (error) {
    console.error('Error fetching developer session:', error);
    return null;
  }
}

export const getAdminSession = getDeveloperSession;
export const getAuthenticatedUser = getDeveloperSession;

export async function isDeveloper(request?: any): Promise<boolean> {
  try {
    const session = await getDeveloperSession(request);
    return Boolean(session && session.isActive);
  } catch {
    return false;
  }
}

export const getDeveloperUser = getDeveloperSession;

export async function isStaff(request?: any): Promise<any> {
  const session = await getDeveloperSession(request);
  if (!session || !session.isActive) {
    return { success: false, user: null, staff: null };
  }
  return { success: true, user: session, staff: session };
}
export const authenticateStaff = isStaff;

export function expandModuleAliases(slugs: string[]): string[] {
  const result = new Set<string>();
  for (const s of slugs) {
    const clean = String(s || '').toLowerCase().trim();
    if (!clean) continue;
    result.add(clean);
    if (clean === 'faqs' || clean === 'faq') {
      result.add('faqs');
      result.add('faq');
    } else if (clean === 'policies' || clean === 'policy') {
      result.add('policies');
      result.add('policy');
    } else if (clean === 'packages' || clean === 'package') {
      result.add('packages');
      result.add('package');
    } else if (clean === 'promos' || clean === 'promo' || clean === 'promo-codes' || clean === 'promo_usages') {
      result.add('promos');
      result.add('promo');
      result.add('promo-codes');
      result.add('promo_usages');
    } else if (clean === 'blogs' || clean === 'blog') {
      result.add('blogs');
      result.add('blog');
    } else if (clean === 'support' || clean === 'supports') {
      result.add('support');
      result.add('supports');
    } else if (clean === 'live-chats' || clean === 'live_chats' || clean === 'live-chat' || clean === 'live_chat') {
      result.add('live-chats');
      result.add('live_chats');
      result.add('live-chat');
      result.add('live_chat');
    } else if (clean === 'contacts' || clean === 'contact') {
      result.add('contacts');
      result.add('contact');
    } else if (clean === 'reports' || clean === 'report') {
      result.add('reports');
      result.add('report');
    } else if (clean === 'reviews' || clean === 'review') {
      result.add('reviews');
      result.add('review');
    } else if (clean === 'chats' || clean === 'chat') {
      result.add('chats');
      result.add('chat');
    } else if (clean === 'facebook-messages' || clean === 'facebook_messages' || clean === 'facebook') {
      result.add('facebook-messages');
      result.add('facebook_messages');
      result.add('facebook');
      result.add('meta');
    } else if (clean === 'instagram-messages' || clean === 'instagram_messages' || clean === 'instagram') {
      result.add('instagram-messages');
      result.add('instagram_messages');
      result.add('instagram');
      result.add('meta');
    } else if (clean === 'whatsapp-messages' || clean === 'whatsapp_messages' || clean === 'whatsapp') {
      result.add('whatsapp-messages');
      result.add('whatsapp_messages');
      result.add('whatsapp');
      result.add('meta');
    } else if (clean === 'meta') {
      result.add('facebook-messages');
      result.add('facebook_messages');
      result.add('facebook');
      result.add('instagram-messages');
      result.add('instagram_messages');
      result.add('instagram');
      result.add('whatsapp-messages');
      result.add('whatsapp_messages');
      result.add('whatsapp');
      result.add('meta');
    } else if (clean === 'websites' || clean === 'website') {
      result.add('websites');
      result.add('website');
    } else if (clean === 'creators' || clean === 'creator') {
      result.add('creators');
      result.add('creator');
    } else if (clean === 'leads' || clean === 'lead') {
      result.add('leads');
      result.add('lead');
    } else if (clean === 'subscribers' || clean === 'subscriber') {
      result.add('subscribers');
      result.add('subscriber');
    } else if (clean === 'shareholders' || clean === 'shareholder' || clean === 'equity') {
      result.add('shareholders');
      result.add('shareholder');
      result.add('equity');
    } else if (clean === 'withdraws' || clean === 'withdraw' || clean === 'withdrawals') {
      result.add('withdraws');
      result.add('withdraw');
      result.add('withdrawals');
    } else if (clean === 'cashflow' || clean === 'cashflows' || clean === 'cash-flow') {
      result.add('cashflow');
      result.add('cashflows');
      result.add('cash-flow');
    } else if (clean === 'expenses' || clean === 'expense' || clean === 'expense-transactions') {
      result.add('expenses');
      result.add('expense');
      result.add('expense-transactions');
    } else if (clean === 'investments' || clean === 'investment' || clean === 'shares') {
      result.add('investments');
      result.add('investment');
      result.add('shares');
    } else if (clean === 'monthly-accounting' || clean === 'accounting' || clean === 'financial-reports') {
      result.add('monthly-accounting');
      result.add('accounting');
      result.add('financial-reports');
    } else if (clean === 'email-creators' || clean === 'email-subscribers' || clean === 'email-developers' || clean === 'email-leads' || clean === 'emails') {
      result.add('email-creators');
      result.add('email-subscribers');
      result.add('email-developers');
      result.add('email-leads');
      result.add('emails');
    } else if (clean === 'custom-email' || clean === 'custom_email' || clean === 'custom-emails') {
      result.add('custom-email');
      result.add('custom_email');
      result.add('custom-emails');
    } else if (clean === 'allocations' || clean === 'disbursements') {
      result.add('allocations');
      result.add('disbursements');
    } else if (clean === 'roles' || clean === 'developers') {
      result.add('roles');
      result.add('developers');
    } else if (clean === 'themes' || clean === 'theme' || clean === 'custom-themes') {
      result.add('themes');
      result.add('theme');
      result.add('custom-themes');
    } else if (clean === 'add_admin') {
      result.add('add_admin');
    } else if (clean === 'manage_admins') {
      result.add('manage_admins');
    } else if (clean === 'admins') {
      result.add('add_admin');
      result.add('manage_admins');
      result.add('admins');
    } else if (clean === 'database-backup' || clean === 'db-backup' || clean === 'backup') {
      result.add('database-backup');
      result.add('db-backup');
    }
  }
  return Array.from(result);
}

export async function hasModulePermission(request: any, moduleSlug: any, action = 'view'): Promise<any> {
  try {
    const session = await getDeveloperSession(request);
    if (!session || !session.isActive) {
      return { success: false, user: null, staff: null, developer: null, message: 'Unauthenticated', status: 401, canEdit: false, canCreate: false, canDelete: false, canView: false };
    }

    if (!moduleSlug || moduleSlug === 'profile') {
      return { success: true, user: session, staff: session, developer: session, canView: true, canCreate: true, canEdit: true, canDelete: true, canManage: true };
    }

    const isOwner = Number(session.id) === 1 || String(session.email).toLowerCase() === 'tanvir004006@gmail.com';
    if (isOwner) {
      return { success: true, user: session, staff: session, developer: session, canView: true, canCreate: true, canEdit: true, canDelete: true, canManage: true, isOwner: true };
    }

    const rawSlugs = (Array.isArray(moduleSlug) ? moduleSlug : [moduleSlug])
      .map((s) => String(s || '').toLowerCase().trim())
      .filter(Boolean);

    if (rawSlugs.length === 0) {
      return { success: true, user: session, staff: session, developer: session, canView: true, canCreate: true, canEdit: true, canDelete: true, canManage: true };
    }

    const slugs = expandModuleAliases(rawSlugs);
    let deniedCandidate: any = null;

    for (const slug of slugs) {
      const p = session.permissionsMap?.[slug];
      if (p) {
        const allowed = action === 'edit' || action === 'update'
          ? Boolean(p.can_edit)
          : action === 'create'
          ? Boolean(p.can_create)
          : action === 'delete'
          ? Boolean(p.can_delete)
          : Boolean(p.can_view);

        if (allowed) {
          return {
            success: true,
            user: session,
            staff: session,
            developer: session,
            canView: Boolean(p.can_view),
            canCreate: Boolean(p.can_create),
            canEdit: Boolean(p.can_edit),
            canDelete: Boolean(p.can_delete),
            canManage: Boolean(p.can_create && p.can_edit && p.can_delete),
          };
        }
        if (!deniedCandidate) {
          deniedCandidate = {
            success: false,
            user: session,
            staff: session,
            developer: session,
            message: `Permission denied: ${action} privilege required for module.`,
            status: 403,
            canView: Boolean(p.can_view),
            canCreate: Boolean(p.can_create),
            canEdit: Boolean(p.can_edit),
            canDelete: Boolean(p.can_delete),
          };
        }
      }
    }

    for (const slug of slugs) {
      const p = session.directPermissionsMap?.[slug];
      if (p) {
        const hasAction = action === 'edit' || action === 'update'
          ? Boolean(p.can_edit)
          : action === 'create'
          ? Boolean(p.can_create)
          : action === 'delete'
          ? Boolean(p.can_delete)
          : Boolean(p.can_view);

        if (hasAction) {
          return {
            success: true,
            user: session,
            staff: session,
            developer: session,
            canView: Boolean(p.can_view),
            canCreate: Boolean(p.can_create),
            canEdit: Boolean(p.can_edit),
            canDelete: Boolean(p.can_delete),
            canManage: Boolean(p.can_create && p.can_edit && p.can_delete),
          };
        }
        if (!deniedCandidate) {
          deniedCandidate = {
            success: false,
            user: session,
            staff: session,
            developer: session,
            message: `Permission denied: ${action} privilege required for module.`,
            status: 403,
            canView: Boolean(p.can_view),
            canCreate: Boolean(p.can_create),
            canEdit: Boolean(p.can_edit),
            canDelete: Boolean(p.can_delete),
          };
        }
      }
    }

    if (action === 'view') {
      const userPerms = (session.permissions || []).map((p: any) => String(p).toLowerCase().trim());
      const hasPerm = slugs.some((slug) => userPerms.includes(slug));
      if (hasPerm) {
        return {
          success: true,
          user: session,
          staff: session,
          developer: session,
          canView: true,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canManage: false,
        };
      }
    }

    if (deniedCandidate) {
      return deniedCandidate;
    }

    return {
      success: false,
      user: session,
      staff: session,
      developer: session,
      message: 'Permission denied for this module',
      status: 403,
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canManage: false,
    };
  } catch (error: any) {
    console.error('Permission validation error:', error);
    return { success: false, user: null, staff: null, developer: null, message: error.message, status: 500, canEdit: false, canCreate: false, canDelete: false, canView: false };
  }
}

export const hasDeveloperPermission = hasModulePermission;

export async function requireDeveloperPermission(request: any, moduleSlug: any, action = 'view'): Promise<any> {
  const check = await hasModulePermission(request, moduleSlug, action);
  if (!check.success) {
    return {
      ...check,
      status: check.status || (check.message === 'Unauthenticated' ? 401 : 403),
      error: check.message,
    };
  }
  return check;
}

export async function authenticateDeveloper(identifier: string, password: string, { ip = '127.0.0.1', userAgent = 'Unknown', twoFactorCode = null, channel = 'email' }: any = {}): Promise<any> {
  const raw = String(identifier || '').trim();
  const cleanEmail = raw.toLowerCase();
  const digits = raw.replace(/\D/g, '');
  const cleanPassword = String(password || '');

  const lockoutCheck = await checkAccountLockout({ table: 'developers', identifier: raw });
  if (lockoutCheck.isLocked) {
    const err: any = new Error(lockoutCheck.error);
    err.status = 429;
    err.locked = true;
    err.remainingMinutes = lockoutCheck.remainingMinutes;
    throw err;
  }

  const dev = await fetchDeveloperCredential(raw, async () => {
    const devRes = await queryDb(
      `SELECT d.*
       FROM developers d
       WHERE LOWER(d.email) = $1 
          OR d.phone = $2 
          OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(d.phone, '\\D', '', 'g'), 10) = RIGHT($3, 10))
       LIMIT 1`,
      [cleanEmail, raw, digits]
    );
    return devRes.rows[0] || null;
  });

  if (!dev) {
    throw new Error('Invalid email, phone number, or password.');
  }

  if (!dev.is_active) {
    try {
      await queryDb(
        `INSERT INTO developer_login_activities (developer_id, ip_address, user_agent, status, failure_reason)
         VALUES ($1, $2, $3, 'Failed', 'Account deactivated')`,
        [dev.id, ip, userAgent]
      );
    } catch (_) {}
    const err: any = new Error('Your developer account has been deactivated.');
    err.deactivated = true;
    err.status = 403;
    throw err;
  }

  const isMatch = await comparePassword(cleanPassword, dev.password);
  if (!isMatch) {
    const failInfo = await recordFailedLogin({
      table: 'developers',
      id: dev.id,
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
      : 'Invalid email, phone number, or password.';
    throw new Error(message);
  }

  if (dev.two_factor_enabled) {
    if (!twoFactorCode) {
      const selectedChannel = 'email';

      const rateCheck = await checkOtpDispatchRateLimit({
        identifier: dev.email,
        phone: dev.phone,
        email: dev.email,
        ip
      });

      if (!rateCheck.isAllowed) {
        const err: any = new Error(rateCheck.error);
        err.status = 429;
        err.rateLimited = true;
        err.remainingMinutes = rateCheck.remainingMinutes;
        err.requires2FA = true;
        err.twoFactorRequired = true;
        err.email = dev.email;
        err.phone = dev.phone;
        throw err;
      }

      const secureOtp = generateSecureOtp(6);
      await queryDb(
        `UPDATE developers 
         SET two_factor_code = $1, 
             two_factor_expires = CURRENT_TIMESTAMP + INTERVAL '10 minutes',
             updated_at = CURRENT_TIMESTAMP 
         WHERE id = $2`,
        [secureOtp, dev.id]
      );
      await invalidateDeveloperCache(dev.id, raw);

      try {
        const emailHtml = buildStyledEmail({
          title: `${SITE_NAME} Security Verification`,
          subtitle: 'Two-Factor Authentication Code',
          recipientName: dev.name || 'Developer',
          bodyParagraphs: [
            'A login request was initiated for your administrator account.',
            'Enter the 6-digit verification code below to authorize your session.'
          ],
          code: secureOtp,
          codeLabel: 'Security Code',
          footerNote: 'This code is valid for 10 minutes. If you did not initiate this login, please secure your password immediately.'
        });

        await sendEmail({
          to: dev.email,
          toName: dev.name || 'Developer',
          subject: `Two-Factor Security Code: ${secureOtp} - ${SITE_NAME}`,
          html: emailHtml,
          text: `Your ${SITE_NAME} two-factor code is: ${secureOtp}. Valid for 10 minutes.`,
          recipientType: 'developer',
          recipientId: dev.id,
          purpose: 'developer_2fa',
          ip,
        });
        await recordOtpDispatch({
          identifier: dev.email,
          phone: dev.phone,
          email: dev.email,
          channel: 'email',
          purpose: '2fa',
          ip
        });
      } catch (mailErr: any) {
        console.error('Developer 2FA email error:', mailErr.message);
        const err: any = new Error(`Failed to send verification email: ${mailErr.message || 'Email delivery failed.'}`);
        err.dispatchFailed = true;
        err.status = 500;
        throw err;
      }

      const err: any = new Error('Two-factor verification code sent via email to your registered email address.');
      err.requires2FA = true;
      err.twoFactorRequired = true;
      err.channel = selectedChannel;
      err.hasPhone = Boolean(dev.phone);
      err.hasEmail = Boolean(dev.email);
      err.status = 401;
      throw err;
    }

    const isCodeValid =
      dev.two_factor_code &&
      dev.two_factor_expires &&
      new Date(dev.two_factor_expires) > new Date() &&
      String(dev.two_factor_code).trim() === String(twoFactorCode).trim();

    if (!isCodeValid) {
      const failInfo = await recordFailedLogin({
        table: 'developers',
        id: dev.id,
        ip,
        userAgent,
        reason: 'Invalid 2FA code',
        maxFailedAttempts: 5,
        lockoutMinutes: 15,
      });

      if (failInfo.isLockedNow) {
        const err: any = new Error(failInfo.error);
        err.status = 429;
        err.locked = true;
        throw err;
      }

      const err: any = new Error('Invalid or expired two-factor authentication code.');
      err.requires2FA = true;
      err.twoFactorRequired = true;
      err.twoFactorInvalid = true;
      err.status = 401;
      throw err;
    }

    await queryDb(
      `UPDATE developers SET two_factor_code = NULL, two_factor_expires = NULL WHERE id = $1`,
      [dev.id]
    );
    await invalidateDeveloperCache(dev.id, raw);
  }

  if (dev.email_verified === false) {
    const err: any = new Error('Your developer account has not been verified yet. Please check your email for the activation link.');
    err.unverified = true;
    err.email = dev.email;
    err.status = 403;
    throw err;
  }

  if (dev.verification_token) {
    queryDb(`UPDATE developers SET verification_token = NULL, verification_token_expires = NULL WHERE id = $1`, [dev.id]).catch(() => {});
  }

  const token = generateToken({
    id: dev.id,
    email: dev.email,
  });

  await recordSuccessfulLogin({
    table: 'developers',
    id: dev.id,
    ip,
    userAgent,
  });

  try {
    await queryDb(
      `INSERT INTO developer_login_sessions (developer_id, token, ip_address, user_agent, expires_at, is_active)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP + INTERVAL '7 days', TRUE)
       ON CONFLICT (token) DO UPDATE SET is_active = TRUE, expires_at = CURRENT_TIMESTAMP + INTERVAL '7 days', last_active_at = CURRENT_TIMESTAMP`,
      [dev.id, token, ip, userAgent]
    );
  } catch (e: any) {
    console.warn('Notice saving login session:', e.message);
  }

  const developerProfile = {
    id: dev.id,
    name: dev.name,
    email: dev.email,
    phone: dev.phone,
    roleId: dev.role_id,
  };

  return {
    developer: developerProfile,
    admin: developerProfile,
    token,
  };
}

export const authenticateAdmin = authenticateDeveloper;

const DeveloperMiddleware = {
  hashPassword,
  comparePassword,
  signJWT,
  generateToken,
  verifyJWT,
  setDeveloperSessionCookie,
  clearDeveloperSessionCookie,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  authenticateDeveloper,
  authenticateAdmin,
  getDeveloperSession,
  getAdminSession,
  getAuthenticatedUser,
  getDeveloperUser,
  isDeveloper,
  isStaff,
  authenticateStaff,
  hasModulePermission,
  hasDeveloperPermission,
  requireDeveloperPermission,
};

export default DeveloperMiddleware;
