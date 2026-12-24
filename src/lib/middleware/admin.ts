import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { queryDb } from '../database/db';
import { JWT_SECRET, getAdminToken } from '../database/secret';
import { getCookieStore, resolveTenantCookieName } from './tenantCookie';
import { resolveWebsiteFromRequest } from './websiteResolver';
import {
  checkAccountLockout,
  recordFailedLogin,
  recordSuccessfulLogin,
  checkOtpDispatchRateLimit,
  recordOtpDispatch,
  generateSecureOtp,
} from '../security/shield';
import { sendEmail, buildStyledEmail } from '../database/mailer';
import {
  fetchPanelSession,
  fetchAdminModulesCache,
  fetchWebsiteModulesCache,
  invalidatePanelSessionByToken,
  invalidatePanelSessionsByTag,
  invalidateAdminModulesCache,
  shouldTouchSessionActivity,
} from '../redis/redisClient';
import { expandModuleKeys, normalizeAdminPath } from '../modules/moduleMappings';

const DEFAULT_JWT_SECRET: string = JWT_SECRET || 'admin_jwt_secret_key_2026';

export const getAdminCookieName = getAdminToken;

export async function hashPassword(password: string): Promise<string> {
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
  return jwt.sign(payload, DEFAULT_JWT_SECRET, { expiresIn: expiresIn as any });
}

export function generateToken(payload: any, expiresIn: string | number = '7d'): string {
  const jti = Math.random().toString(36).substring(2) + Date.now().toString(36);
  return signJWT({ ...payload, jti }, expiresIn);
}

export function verifyJWT(token: string): any {
  try {
    return jwt.verify(token, DEFAULT_JWT_SECRET);
  } catch {
    return null;
  }
}

export async function setAdminSessionCookie(
  response: any,
  token: string,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('admin', requestOrDomain, explicitDomain);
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

export async function clearAdminSessionCookie(
  response: any,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('admin', requestOrDomain, explicitDomain);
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

export async function getAdminSession(request?: any): Promise<any> {
  try {
    let token: string | null = null;
    const cookieName = await resolveTenantCookieName('admin', request);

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

    const tags = [`admin:${decoded.id}`];
    if (decoded.websiteId) tags.push(`web:${decoded.websiteId}`);

    const sessionPayload = await fetchPanelSession<any>(
      'admin',
      token,
      tags,
      async () => {
        let sessRes = await queryDb(
          `SELECT ss.id AS session_id, ss.website_id, ss.admin_id, ss.is_active, ss.expires_at,
                  ws.id, ws.name, ws.email, ws.number, ws.phone, ws.address, ws.is_active AS admin_active,
                  ws.is_registered, ws.is_two_factor_enabled, ws.image, ws.image_id, ws.grade_id,
                  ws.date_of_birth, ws.nationality, ws.blood_group, ws.gender, ws.nid_number,
                  ws.bio, ws.username,
                  w.name AS website_name,
                  COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
                  (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS website_custom_domain
           FROM admin_sessions ss
           JOIN website_admins ws ON ws.id = ss.admin_id
           JOIN websites w ON w.id = ss.website_id
           WHERE ss.token = $1 AND ss.is_active = TRUE AND ss.expires_at > CURRENT_TIMESTAMP AND ws.is_active = TRUE
           LIMIT 1`,
          [token]
        );

        if (sessRes.rows.length === 0) {
          const adminCheck = await queryDb(
            `SELECT ws.*, w.id AS web_id, w.name AS website_name,
                    COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
                    (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS website_custom_domain
             FROM website_admins ws
             JOIN websites w ON w.id = ws.website_id
             WHERE ws.id = $1 AND ws.is_active = TRUE
             LIMIT 1`,
            [decoded.id]
          );

          if (adminCheck.rows.length > 0) {
            const adminRow = adminCheck.rows[0];
            try {
              await queryDb(
                `INSERT INTO admin_sessions (website_id, admin_id, token, expires_at, is_active)
                 VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '7 days', TRUE)
                 ON CONFLICT (token) DO UPDATE SET is_active = TRUE, expires_at = CURRENT_TIMESTAMP + INTERVAL '7 days'`,
                [adminRow.web_id, adminRow.id, token]
              );

              sessRes = await queryDb(
                `SELECT ss.id AS session_id, ss.website_id, ss.admin_id, ss.is_active, ss.expires_at,
                        ws.id, ws.name, ws.email, ws.number, ws.phone, ws.address, ws.is_active AS admin_active,
                        ws.is_registered, ws.is_two_factor_enabled, ws.image, ws.image_id, ws.grade_id,
                        ws.date_of_birth, ws.nationality, ws.blood_group, ws.gender, ws.nid_number,
                        ws.bio, ws.username,
                        w.name AS website_name,
                  COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
                  (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS website_custom_domain
                 FROM admin_sessions ss
                 JOIN website_admins ws ON ws.id = ss.admin_id
                 JOIN websites w ON w.id = ss.website_id
                 WHERE ss.token = $1 AND ss.is_active = TRUE LIMIT 1`,
                [token]
              );
            } catch {
            }
          }
        }

        if (sessRes.rows.length === 0) return null;
        const row = sessRes.rows[0];

        const adminModuleBundle = await fetchAdminModulesCache(row.website_id, row.id, async () => {
          const websiteModulesBundle = await fetchWebsiteModulesCache(row.website_id, async () => {
            const { resolveWebsite } = await import('./websiteResolver');
            const resolved = await resolveWebsite(row.website_id);
            return resolved
              ? {
                  allowedControlModules: resolved.allowed_control_modules || [],
                  allowedControlModuleSlugs: resolved.allowed_control_module_slugs || [],
                  allowedControlModulePaths: resolved.allowed_control_module_paths || [],
                }
              : null;
          }).catch(() => null);

          const allowedControlIdSet = new Set<number>();
          if (Array.isArray(websiteModulesBundle?.allowedControlModules)) {
            for (const cm of websiteModulesBundle.allowedControlModules) {
              if (cm?.id) allowedControlIdSet.add(Number(cm.id));
            }
          }

          const permsRes = await queryDb(
            `SELECT COALESCE(wmp.control_module_id, wmp.website_module_id) AS control_module_id,
                    wmp.can_view, wmp.can_create, wmp.can_edit, wmp.can_delete,
                    cm.name AS module_name, cm.slug AS module_slug, cm.path AS module_path,
                    cm.category AS module_category, cm.icon AS module_icon
             FROM website_modules_permissions wmp
             JOIN website_control_modules cm ON cm.id = COALESCE(wmp.control_module_id, wmp.website_module_id)
             JOIN websites w ON w.id = wmp.website_id
             LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id)
             WHERE wmp.admin_id = $1 AND wmp.website_id = $2 AND cm.is_active = TRUE
               AND (
                 EXISTS (
                   SELECT 1 FROM package_control_modules pcm 
                   WHERE pcm.package_id = s.package_id AND pcm.control_module_id = cm.id
                 )
                 OR s.package_id IS NULL
               )`,
            [row.id, row.website_id]
          );

          const perms: Record<string, any> = {};
          const modSlugs: string[] = [];
          const modPaths: string[] = [];
          const modItems: any[] = [];

          for (const p of permsRes.rows) {
            const ctrlId = Number(p.control_module_id);
            if (allowedControlIdSet.size > 0 && !allowedControlIdSet.has(ctrlId)) {
              continue;
            }
            const slug = String(p.module_slug || '').trim();
            const normPath = normalizeAdminPath(p.module_path);
            perms[slug] = {
              can_view: Boolean(p.can_view),
              can_create: Boolean(p.can_create),
              can_edit: Boolean(p.can_edit),
              can_delete: Boolean(p.can_delete),
              module_name: p.module_name,
              control_module_id: ctrlId,
              website_module_id: ctrlId,
              module_path: normPath,
              module_category: p.module_category,
              module_icon: p.module_icon,
            };
            if (p.can_view) {
              if (slug) modSlugs.push(slug);
              if (normPath) modPaths.push(normPath);
              modItems.push({
                id: ctrlId,
                slug,
                name: p.module_name,
                path: p.module_path || normPath,
                category: p.module_category,
                icon: p.module_icon,
              });
            }
          }

          return {
            permissions: perms,
            allowedModules: modSlugs,
            allowedModulePaths: Array.from(new Set(modPaths)),
            allowedControlModules: modItems,
          };
        });

        const permissions = adminModuleBundle?.permissions || {};
        const allowedModules = adminModuleBundle?.allowedModules || [];
        const allowedModulePaths = adminModuleBundle?.allowedModulePaths || [];
        const allowedControlModules = adminModuleBundle?.allowedControlModules || [];

        const adminUser = {
          id: row.id,
          admin_id: row.id,
          websiteId: row.website_id,
          website_id: row.website_id,
          name: row.name,
          email: row.email,
          number: row.phone || row.number,
          phone: row.phone || row.number,
          address: row.address,
          isActive: Boolean(row.admin_active),
          isRegistered: Boolean(row.is_registered),
          isTwoFactorEnabled: Boolean(row.is_two_factor_enabled),
          image: row.image,
          imageId: row.image_id,
          gradeId: row.grade_id,
          dateOfBirth: row.date_of_birth,
          nationality: row.nationality,
          bloodGroup: row.blood_group,
          gender: row.gender,
          nidNumber: row.nid_number,
          bio: row.bio,
          username: row.username,
          websiteName: row.website_name,
          websiteSubdomain: row.website_subdomain,
          websiteCustomDomain: row.website_custom_domain,
          permissions,
          allowedModules,
          allowedModulePaths,
          allowedControlModules,
          token,
          sessionId: row.session_id,
        };

        return {
          admin: adminUser,
          user: adminUser,
          website_id: row.website_id,
          websiteId: row.website_id,
          admin_id: row.id,
          adminId: row.id,
          session: {
            id: row.session_id,
            websiteId: row.website_id,
            website_id: row.website_id,
            token,
            expiresAt: row.expires_at,
          },
          permissions,
          allowedModules,
          allowedModulePaths,
          allowedControlModules,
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

    if (sessionPayload?.session?.id && await shouldTouchSessionActivity('admin', token, 300)) {
      queryDb(
        `UPDATE admin_sessions SET last_active_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [sessionPayload.session.id]
      ).catch(() => {});
    }

    return sessionPayload;
  } catch (err) {
    console.error('Error fetching admin session:', err);
    return null;
  }
}

export async function getAdminUser(request?: any): Promise<any> {
  const sessionData = await getAdminSession(request);
  return sessionData ? sessionData.admin : null;
}

export async function isAdmin(request?: any): Promise<boolean> {
  const sessionData = await getAdminSession(request);
  return Boolean(sessionData && sessionData.admin && sessionData.admin.isActive);
}

export function hasAdminModulePermission(adminOrSession: any, moduleSlugOrList: any, action = 'view'): boolean {
  if (!adminOrSession || !moduleSlugOrList) return false;
  const admin = adminOrSession.admin || adminOrSession;
  const permissions = admin.permissions || adminOrSession.permissions || {};
  const slugs = Array.isArray(moduleSlugOrList) ? moduleSlugOrList : [moduleSlugOrList];

  const checkActionAllowed = (modPerm: any) => {
    switch (action) {
      case 'create':
        return Boolean(modPerm.can_create);
      case 'edit':
      case 'update':
        return Boolean(modPerm.can_edit);
      case 'delete':
        return Boolean(modPerm.can_delete);
      case 'view':
      default:
        return Boolean(modPerm.can_view);
    }
  };

  for (const rawSlug of slugs) {
    const cleanRaw = String(rawSlug || '').trim().toLowerCase();
    if (!cleanRaw) continue;
    if (cleanRaw === 'all') {
      if (Object.values(permissions).some((p: any) => checkActionAllowed(p))) {
        return true;
      }
      continue;
    }
    const candidateSlugs = expandModuleKeys(cleanRaw);
    for (const candidate of candidateSlugs) {
      const modPerm = permissions[candidate];
      if (modPerm && checkActionAllowed(modPerm)) {
        return true;
      }
    }
  }

  return false;
}

export async function createAdminSession({ websiteId, adminId, token, request, expiresAt }: any): Promise<any> {
  try {
    let ip: string | null = null;
    let userAgent: string | null = null;

    if (request) {
      ip = request.headers?.get?.('x-forwarded-for') || request.headers?.get?.('x-real-ip') || null;
      if (ip && ip.includes(',')) ip = ip.split(',')[0].trim();
      userAgent = request.headers?.get?.('user-agent') || null;
    }

    const exp = expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const res = await queryDb(
      `INSERT INTO admin_sessions (website_id, admin_id, token, ip_address, user_agent, is_active, expires_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6)
       ON CONFLICT (token) DO UPDATE SET
         is_active = TRUE,
         expires_at = EXCLUDED.expires_at,
         last_active_at = CURRENT_TIMESTAMP
       RETURNING id`,
      [websiteId, adminId, token, ip, userAgent, exp]
    );

    return res.rows[0];
  } catch (err) {
    console.error('Error creating admin session:', err);
    return null;
  }
}

export async function revokeAdminSession(token: string): Promise<boolean> {
  try {
    if (!token) return false;
    await queryDb(`UPDATE admin_sessions SET is_active = FALSE WHERE token = $1`, [token]);
    await invalidatePanelSessionByToken('admin', token);
    return true;
  } catch (err) {
    console.error('Error revoking admin session:', err);
    return false;
  }
}

export async function revokeAllAdminSessions(adminId: any, websiteId: any = null): Promise<boolean> {
  try {
    if (!adminId) return false;
    if (websiteId) {
      await queryDb(
        `UPDATE admin_sessions SET is_active = FALSE WHERE admin_id = $1 AND website_id = $2`,
        [adminId, websiteId]
      );
    } else {
      await queryDb(`UPDATE admin_sessions SET is_active = FALSE WHERE admin_id = $1`, [adminId]);
    }
    await Promise.all([
      invalidatePanelSessionsByTag('admin', `admin:${adminId}`),
      websiteId ? invalidateAdminModulesCache(websiteId, adminId) : Promise.resolve(),
    ]);
    return true;
  } catch (err) {
    console.error('Error revoking all admin sessions:', err);
    return false;
  }
}

export async function isCashier(request?: any): Promise<boolean> {
  const admin = await getAdminUser(request);
  return hasAdminModulePermission(admin, ['fees', 'accounting'], 'view');
}

export async function isRegister(request?: any): Promise<boolean> {
  const admin = await getAdminUser(request);
  return hasAdminModulePermission(admin, ['sis', 'routine'], 'view');
}

export async function isGeneralAdmin(request?: any): Promise<boolean> {
  const admin = await getAdminUser(request);
  return Boolean(admin && (admin.isActive || admin.is_active));
}

export async function isAdminRole(request?: any): Promise<boolean> {
  const admin = await getAdminUser(request);
  return Boolean(admin && (admin.isActive || admin.is_active));
}

export async function verifyAdminModuleAccess(request: any, context: any, moduleSlugOrList: any, action = 'view'): Promise<any> {
  const { resolveWebsiteFromRequest, hasTenantModuleAllowance } = await import('./websiteResolver');
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const { getCreatorSession } = await import('./creator');
  const creatorSession = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
    return {
      website,
      isCreator: true,
      allowed: true,
    };
  }

  const slugs = Array.isArray(moduleSlugOrList) ? moduleSlugOrList : [moduleSlugOrList];
  let hasAllowance = false;
  for (const slug of slugs) {
    if (await hasTenantModuleAllowance(website, slug)) {
      hasAllowance = true;
      break;
    }
  }

  if (!hasAllowance) {
    return {
      error: `The requested module is not included in this institution's subscription plan.`,
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
      website,
    };
  }

  const adminSession = await getAdminSession(request);
  if (!adminSession) {
    return { error: 'Unauthorized: Admin authentication required.', status: 401, code: 'UNAUTHORIZED' };
  }

  const adminWebsiteId =
    adminSession?.website_id ||
    adminSession?.websiteId ||
    adminSession?.admin?.websiteId ||
    adminSession?.admin?.website_id;

  if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
  }

  const hasPerm = hasAdminModulePermission(adminSession, slugs, action);
  if (!hasPerm) {
    return {
      error: `Access Denied: You do not have permission to ${action} records in this module.`,
      status: 403,
      code: 'PERMISSION_DENIED',
      website,
      adminSession,
    };
  }

  return {
    website,
    adminSession,
    admin: adminSession.admin || adminSession.user,
    allowed: true,
  };
}

export function getAdminModuleActionPermissions(auth: any, moduleSlugOrList: any) {
  const isCreatorOrDev = Boolean(auth?.isCreator);
  return {
    canView: true,
    canCreate: isCreatorOrDev || hasAdminModulePermission(auth?.adminSession, moduleSlugOrList, 'create'),
    canEdit: isCreatorOrDev || hasAdminModulePermission(auth?.adminSession, moduleSlugOrList, 'edit'),
    canDelete: isCreatorOrDev || hasAdminModulePermission(auth?.adminSession, moduleSlugOrList, 'delete'),
  };
}

export function checkAdminContactsPermission(adminSession: any, action = 'view'): boolean {
  if (!adminSession) return false;
  const admin = adminSession.admin || adminSession.user || adminSession;
  if (!admin) return false;

  const perms = admin.permissions || adminSession.permissions || {};
  if (Object.keys(perms).length === 0) {
    return false;
  }

  if (hasAdminModulePermission(adminSession, 'communications', action)) {
    return true;
  }

  if (hasAdminModulePermission(adminSession, 'website-builder', action)) {
    return true;
  }

  if (hasAdminModulePermission(adminSession, 'contacts', action)) {
    return true;
  }

  return false;
}

export async function authenticateAdmin({
  websiteId,
  identifier,
  password,
  ip = '127.0.0.1',
  userAgent = 'Unknown',
  twoFactorCode = null,
  channel = 'email',
  request = null,
  website = null,
}: any = {}): Promise<any> {
  const raw = String(identifier || '').trim();
  const cleanEmail = raw.toLowerCase();
  const digits = raw.replace(/\D/g, '');
  const cleanPassword = String(password || '');

  const lockoutCheck = await checkAccountLockout({
    table: 'website_admins',
    identifier: raw,
    websiteId,
  });

  if (lockoutCheck.isLocked) {
    const err: any = new Error(lockoutCheck.error);
    err.status = 429;
    err.locked = true;
    err.remainingMinutes = lockoutCheck.remainingMinutes;
    throw err;
  }

  const adminRes = await queryDb(
    `SELECT ws.id, ws.website_id, ws.name, ws.email, ws.number, COALESCE(ws.phone, ws.number) AS phone,
            ws.address, ws.password, ws.is_active, ws.is_registered, ws.is_two_factor_enabled,
            ws.two_factor_code, ws.two_factor_expires, ws.grade_id, ws.username, ws.bio,
            gp.name AS grade_name, gp.basic_salary, gp.allowance
     FROM website_admins ws
     LEFT JOIN website_admin_pay_scale gp ON gp.id = ws.grade_id
     WHERE ws.website_id = $1 
       AND (
         LOWER(ws.email) = $2 
         OR ws.number = $3 
         OR ws.phone = $3 
         OR (LENGTH($4) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(ws.phone, ws.number, ''), '\\D', '', 'g'), 10) = RIGHT($4, 10))
       )
     LIMIT 1`,
    [websiteId, cleanEmail, raw, digits]
  );

  if (adminRes.rows.length === 0) {
    throw new Error('Invalid email, phone number, or password.');
  }

  const admin = adminRes.rows[0];

  if (!admin.is_active) {
    try {
      await queryDb(
        `INSERT INTO website_admin_login_activities (website_id, admin_id, ip_address, user_agent, status, failure_reason)
         VALUES ($1, $2, $3, $4, 'Failed', 'Account deactivated')`,
        [websiteId, admin.id, ip, userAgent]
      );
    } catch (_) {}
    const err: any = new Error('Your admin account has been deactivated. Please contact campus administration.');
    err.deactivated = true;
    err.status = 403;
    throw err;
  }

  const isMatch = await comparePassword(cleanPassword, admin.password);
  if (!isMatch) {
    const failInfo = await recordFailedLogin({
      table: 'website_admins',
      id: admin.id,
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
      : 'Invalid email, phone number, or password.';
    throw new Error(message);
  }

  if (admin.is_two_factor_enabled) {
    if (!twoFactorCode) {
      const selectedChannel = 'email';

      const rateCheck = await checkOtpDispatchRateLimit({
        identifier: admin.email,
        phone: admin.phone || admin.number,
        email: admin.email,
        ip,
      });

      if (!rateCheck.isAllowed) {
        const err: any = new Error(rateCheck.error);
        err.status = 429;
        err.rateLimited = true;
        err.remainingMinutes = rateCheck.remainingMinutes;
        err.requires2FA = true;
        err.twoFactorRequired = true;
        err.email = admin.email;
        err.phone = admin.phone || admin.number;
        throw err;
      }

      if (!admin.email) {
        const err: any = new Error('No email address is registered for two-factor verification on this admin account.');
        err.status = 400;
        throw err;
      }

      const secureOtp = generateSecureOtp(6);
      await queryDb(
        `UPDATE website_admins 
         SET two_factor_code = $1, 
             two_factor_expires = CURRENT_TIMESTAMP + INTERVAL '10 minutes',
             updated_at = CURRENT_TIMESTAMP 
         WHERE id = $2`,
        [secureOtp, admin.id]
      );

      await recordOtpDispatch({
        identifier: admin.email,
        phone: admin.phone || admin.number,
        email: admin.email,
        channel: selectedChannel,
        purpose: 'admin_2fa',
        ip,
      });

      const institutionName = website?.name || 'Institution Admin Portal';

      try {
        const html = buildStyledEmail({
          title: 'Admin Security Verification',
          subtitle: `${institutionName} — Admin Operations Portal`,
          institutionName,
          recipientName: admin.name,
          bodyParagraphs: [
            'A sign-in attempt was detected for your institutional Admin Portal account.',
          ],
          code: secureOtp,
          codeLabel: '6-Digit Two-Factor Code',
          steps: [
            'Enter the 6-digit code above into the Admin Portal two-factor verification prompt.',
            'Never share this security code with anyone.',
          ],
          expiryText: 'Valid for 10 minutes',
          footerNote: 'If you did not request this login, reset your password and inform your institution administrator.',
        });

        await sendEmail({
          to: admin.email,
          toName: admin.name,
          fromName: institutionName,
          subject: `${institutionName} - Admin Portal Login Verification Code`,
          html,
          text: `Your ${institutionName} admin two-factor verification code is: ${secureOtp}. Valid for 10 minutes.`,
          websiteId,
          recipientType: 'admin',
          recipientId: admin.id,
          purpose: 'admin_2fa',
          ip,
        });
      } catch (mailErr: any) {
        const err: any = new Error(mailErr.message || 'Failed to dispatch 2FA email code.');
        err.dispatchFailed = true;
        throw err;
      }

      const err: any = new Error('Two-factor verification code sent to your registered email address.');
      err.requires2FA = true;
      err.twoFactorRequired = true;
      err.channel = selectedChannel;
      err.hasPhone = Boolean(admin.phone || admin.number);
      err.hasEmail = Boolean(admin.email);
      err.email = admin.email;
      err.phone = admin.phone || admin.number;
      throw err;
    }

    const clean2Fa = String(twoFactorCode).trim();
    if (admin.two_factor_code !== clean2Fa) {
      throw new Error('Invalid two-factor verification code. Please check and try again.');
    }

    if (!admin.two_factor_expires || new Date(admin.two_factor_expires) < new Date()) {
      throw new Error('Two-factor verification code has expired. Please request a new code.');
    }

    await queryDb(
      `UPDATE website_admins 
       SET two_factor_code = NULL, 
           two_factor_expires = NULL,
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1`,
      [admin.id]
    );
  }

  await recordSuccessfulLogin({
    table: 'website_admins',
    id: admin.id,
    websiteId,
    ip,
    userAgent,
  });

  const token = generateToken({
    id: admin.id,
    email: admin.email,
    websiteId,
    name: admin.name,
  });

  await createAdminSession({
    websiteId,
    adminId: admin.id,
    token,
    request,
  });

  const adminData = {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    number: admin.number,
    phone: admin.phone || admin.number,
    address: admin.address,
    username: admin.username,
    gradeId: admin.grade_id,
    gradeName: admin.grade_name || null,
    designation: admin.grade_name || 'Admin Member',
    isTwoFactorEnabled: Boolean(admin.is_two_factor_enabled),
    isActive: Boolean(admin.is_active),
  };

  return {
    admin: adminData,
    token,
  };
}

const AdminMiddleware = {
  getAdminCookieName,
  authenticateAdmin,
  getAdminSession,
  getAdminUser,
  isAdmin,
  isCashier,
  isRegister,
  isGeneralAdmin,
  isAdminRole,
  hasAdminModulePermission,
  checkAdminContactsPermission,
  verifyAdminModuleAccess,
  createAdminSession,
  revokeAdminSession,
  revokeAllAdminSessions,
  hashPassword,
  comparePassword,
  signJWT,
  generateToken,
  verifyJWT,
  setAdminSessionCookie,
  clearAdminSessionCookie,
};

export default AdminMiddleware;
