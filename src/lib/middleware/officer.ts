import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { queryDb } from '../database/db';
import { JWT_SECRET, getOfficerToken } from '../database/secret';
import { getCookieStore, resolveTenantCookieName } from './tenantCookie';

const DEFAULT_JWT_SECRET = JWT_SECRET || 'developer_superadmin_jwt_secret_key_2026';

export const getOfficerCookieName = getOfficerToken;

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

export async function setOfficerSessionCookie(
  response: any,
  token: string,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('officer', requestOrDomain, explicitDomain);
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

export async function clearOfficerSessionCookie(
  response: any,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('officer', requestOrDomain, explicitDomain);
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

export async function ensureOfficerSchema(): Promise<void> {
  return Promise.resolve();
}

export async function createOfficerSession({ websiteId, officerId, token, request, expiresAt }: any): Promise<any> {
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
      `INSERT INTO website_officer_login_sessions (website_id, officer_id, token, ip_address, user_agent, is_active, expires_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6)
       ON CONFLICT (token) DO UPDATE SET
         is_active = TRUE,
         expires_at = EXCLUDED.expires_at,
         last_active_at = CURRENT_TIMESTAMP
       RETURNING id`,
      [websiteId, officerId, token, ip, userAgent, exp]
    );

    return res.rows[0];
  } catch (err) {
    console.error('Error creating officer session:', err);
    return null;
  }
}

export async function getOfficerSession(request?: any): Promise<any> {
  try {
    let token: string | null = null;
    const cookieName = await resolveTenantCookieName('officer', request);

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

    const { fetchPanelSession, shouldTouchSessionActivity } = await import('../redis/redisClient');
    const cached = await fetchPanelSession<any>(
      'officer',
      token,
      [`id:${decoded.id}`],
      async () => {
        let sessRes = await queryDb(
          `SELECT os.id AS session_id, os.website_id, os.officer_id, os.is_active, os.expires_at,
                  wo.id, wo.name, wo.email, wo.phone, wo.department, wo.designation, wo.address,
                  wo.permanent_address, wo.is_active AS officer_active, wo.is_registered,
                  wo.is_two_factor_enabled, wo.photo_url, wo.nid_number, wo.gender, wo.blood_group,
                  wo.date_of_birth, wo.joining_date, wo.salary, wo.bio, wo.username,
                  w.name AS website_name,
                  COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
                  (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS website_custom_domain
           FROM website_officer_login_sessions os
           JOIN website_officers wo ON wo.id = os.officer_id
           JOIN websites w ON w.id = os.website_id
           WHERE os.token = $1 AND os.is_active = TRUE AND os.expires_at > CURRENT_TIMESTAMP AND wo.is_active = TRUE
           LIMIT 1`,
          [token]
        );

        if (sessRes.rows.length === 0) {
          const officerCheck = await queryDb(
            `SELECT wo.*, w.id AS web_id, w.name AS website_name,
                    COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
                    (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS website_custom_domain
             FROM website_officers wo
             JOIN websites w ON w.id = wo.website_id
             WHERE wo.id = $1 AND wo.is_active = TRUE
             LIMIT 1`,
            [decoded.id]
          );

          if (officerCheck.rows.length > 0) {
            const oRow = officerCheck.rows[0];
            try {
              await queryDb(
                `INSERT INTO website_officer_login_sessions (website_id, officer_id, token, expires_at, is_active)
                 VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '7 days', TRUE)
                 ON CONFLICT (token) DO UPDATE SET is_active = TRUE, expires_at = CURRENT_TIMESTAMP + INTERVAL '7 days'`,
                [oRow.web_id, oRow.id, token]
              );

              sessRes = await queryDb(
                `SELECT os.id AS session_id, os.website_id, os.officer_id, os.is_active, os.expires_at,
                        wo.id, wo.name, wo.email, wo.phone, wo.department, wo.designation, wo.address,
                        wo.permanent_address, wo.is_active AS officer_active, wo.is_registered,
                        wo.is_two_factor_enabled, wo.photo_url, wo.nid_number, wo.gender, wo.blood_group,
                        wo.date_of_birth, wo.joining_date, wo.salary, wo.bio, wo.username,
                        w.name AS website_name,
                  COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS website_subdomain,
                  (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS website_custom_domain
                 FROM website_officer_login_sessions os
                 JOIN website_officers wo ON wo.id = os.officer_id
                 JOIN websites w ON w.id = os.website_id
                 WHERE os.token = $1 AND os.is_active = TRUE LIMIT 1`,
                [token]
              );
            } catch {}
          }
        }

        if (sessRes.rows.length === 0) return null;
        const row = sessRes.rows[0];

        const permsRes = await queryDb(
          `SELECT COALESCE(wop.control_module_id, wop.website_module_id) AS control_module_id,
                  wop.can_view, wop.can_create, wop.can_edit, wop.can_delete,
                  cm.name AS module_name, cm.slug AS module_slug, cm.icon AS module_icon
           FROM website_officer_permissions wop
           JOIN website_control_modules cm ON cm.id = COALESCE(wop.control_module_id, wop.website_module_id)
           JOIN websites w ON w.id = wop.website_id
           LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id)
           WHERE wop.officer_id = $1 AND wop.website_id = $2 AND cm.is_active = TRUE
             AND (
               EXISTS (
                 SELECT 1 FROM package_control_modules pcm 
                 WHERE pcm.package_id = s.package_id AND pcm.control_module_id = cm.id
               )
               OR s.package_id IS NULL
             )`,
          [row.id, row.website_id]
        );

        const permissions: Record<string, any> = {};
        const allowedModules: string[] = [];

        for (const p of permsRes.rows) {
          permissions[p.module_slug] = {
            can_view: Boolean(p.can_view),
            can_create: Boolean(p.can_create),
            can_edit: Boolean(p.can_edit),
            can_delete: Boolean(p.can_delete),
            module_name: p.module_name,
            website_module_id: p.control_module_id,
            module_icon: p.module_icon,
          };
          if (p.can_view) {
            allowedModules.push(p.module_slug);
          }
        }

        return { row, permissions, allowedModules };
      },
      120
    );

    if (!cached || !cached.row) return null;
    const { row, permissions, allowedModules } = cached;

    if (await shouldTouchSessionActivity('officer', row.session_id)) {
      queryDb(
        `UPDATE website_officer_login_sessions SET last_active_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [row.session_id]
      ).catch(() => {});
    }

    const officerUser = {
      id: row.id,
      officer_id: row.id,
      websiteId: row.website_id,
      website_id: row.website_id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      number: row.phone,
      department: row.department,
      designation: row.designation,
      address: row.address,
      permanentAddress: row.permanent_address,
      isActive: Boolean(row.officer_active),
      isRegistered: Boolean(row.is_registered),
      isTwoFactorEnabled: Boolean(row.is_two_factor_enabled),
      photoUrl: row.photo_url,
      nidNumber: row.nid_number,
      gender: row.gender,
      bloodGroup: row.blood_group,
      dateOfBirth: row.date_of_birth,
      joiningDate: row.joining_date,
      salary: row.salary,
      bio: row.bio,
      username: row.username,
      websiteName: row.website_name,
      websiteSubdomain: row.website_subdomain,
      websiteCustomDomain: row.website_custom_domain,
      permissions,
      allowedModules,
      token,
      sessionId: row.session_id,
    };

    return {
      officer: officerUser,
      user: officerUser,
      website_id: row.website_id,
      websiteId: row.website_id,
      officer_id: row.id,
      officerId: row.id,
      session: {
        id: row.session_id,
        websiteId: row.website_id,
        website_id: row.website_id,
        token,
        expiresAt: row.expires_at,
      },
      permissions,
      allowedModules,
    };
  } catch (err) {
    console.error('Error fetching officer session:', err);
    return null;
  }
}

export async function getOfficerUser(request?: any): Promise<any> {
  const sessionData = await getOfficerSession(request);
  return sessionData ? sessionData.officer : null;
}

export async function isOfficer(request?: any): Promise<boolean> {
  const sessionData = await getOfficerSession(request);
  return Boolean(sessionData && sessionData.officer && sessionData.officer.isActive);
}

export function hasOfficerModulePermission(officerOrSession: any, moduleSlug: string, action = 'view'): boolean {
  if (!officerOrSession || !moduleSlug) return false;
  const officer = officerOrSession.officer || officerOrSession;
  const permissions = officer.permissions || {};
  const modPerm = permissions[moduleSlug];
  if (!modPerm) return false;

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
}

export async function revokeOfficerSession(token: string): Promise<boolean> {
  try {
    if (!token) return false;
    await queryDb(`UPDATE website_officer_login_sessions SET is_active = FALSE WHERE token = $1`, [token]);
    return true;
  } catch (err) {
    console.error('Error revoking officer session:', err);
    return false;
  }
}

export async function revokeAllOfficerSessions(officerId: any, websiteId: any = null): Promise<boolean> {
  try {
    if (!officerId) return false;
    if (websiteId) {
      await queryDb(
        `UPDATE website_officer_login_sessions SET is_active = FALSE WHERE officer_id = $1 AND website_id = $2`,
        [officerId, websiteId]
      );
    } else {
      await queryDb(`UPDATE website_officer_login_sessions SET is_active = FALSE WHERE officer_id = $1`, [officerId]);
    }
    return true;
  } catch (err) {
    console.error('Error revoking all officer sessions:', err);
    return false;
  }
}

const OfficerMiddleware = {
  getOfficerCookieName,
  ensureOfficerSchema,
  getOfficerSession,
  getOfficerUser,
  isOfficer,
  hasOfficerModulePermission,
  createOfficerSession,
  revokeOfficerSession,
  revokeAllOfficerSessions,
  hashPassword,
  comparePassword,
  signJWT,
  generateToken,
  verifyJWT,
  setOfficerSessionCookie,
  clearOfficerSessionCookie,
};

export default OfficerMiddleware;
