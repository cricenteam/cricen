import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { queryDb } from '../database/db';
import { JWT_SECRET, getApplicantToken } from '../database/secret';
import { getCookieStore, resolveTenantCookieName } from './tenantCookie';
import { resolveWebsiteFromRequest } from './websiteResolver';
import {
  fetchPanelSession,
  invalidatePanelSessionByToken,
  invalidatePanelSessionsByTag,
} from '../redis/redisClient';
import { extractClientIp } from '../security/shield';

function getSigningSecret(): string {
  if (JWT_SECRET) return JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production.');
  }
  return 'applicant_dev_secret_key_only';
}

export const getApplicantCookieName = getApplicantToken;

export async function hashApplicantPassword(password: string): Promise<string> {
  if (!password) throw new Error('Password is required for hashing.');
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function compareApplicantPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  try {
    return await bcrypt.compare(String(password), String(hash));
  } catch {
    return false;
  }
}

export function generateApplicantToken(payload: any, expiresIn: string | number = '7d'): string {
  const jti = Math.random().toString(36).substring(2) + Date.now().toString(36);
  return jwt.sign({ ...payload, jti, role: 'applicant' }, getSigningSecret(), {
    expiresIn: expiresIn as any,
  });
}

export function verifyApplicantJWT(token: string): any {
  try {
    return jwt.verify(token, getSigningSecret());
  } catch {
    return null;
  }
}

export async function setApplicantSessionCookie(
  response: any,
  token: string,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('applicant', requestOrDomain, explicitDomain);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  };
  if (response?.cookies) {
    response.cookies.set(cookieName, token, cookieOptions);
  } else {
    try {
      const store = await getCookieStore();
      store?.set(cookieName, token, cookieOptions);
    } catch {}
  }
}

export async function clearApplicantSessionCookie(
  response: any,
  requestOrDomain?: any,
  explicitDomain?: string | null
): Promise<void> {
  const cookieName = await resolveTenantCookieName('applicant', requestOrDomain, explicitDomain);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
  if (response?.cookies) {
    response.cookies.set(cookieName, '', cookieOptions);
    response.cookies.delete?.(cookieName);
  } else {
    try {
      const store = await getCookieStore();
      store?.delete(cookieName);
    } catch {}
  }
}

export async function createApplicantLoginSession(
  applicantAccountId: number,
  websiteId: number,
  token: string,
  request?: any
): Promise<void> {
  const ip = extractClientIp(request);
  const ua = request?.headers?.get?.('user-agent') || 'Unknown';
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await queryDb(
    `INSERT INTO website_applicant_sessions (website_id, applicant_account_id, token, ip_address, user_agent, is_active, expires_at)
     VALUES ($1, $2, $3, $4, $5, TRUE, $6)`,
    [websiteId, applicantAccountId, token, ip, ua, expiresAt]
  );
}

export async function invalidateApplicantSession(token?: string | null, applicantAccountId?: number | null): Promise<void> {
  if (token) {
    await queryDb(`UPDATE website_applicant_sessions SET is_active = FALSE WHERE token = $1`, [token]).catch(() => {});
    await invalidatePanelSessionByToken('applicant', token).catch(() => {});
  }
  if (applicantAccountId) {
    await invalidatePanelSessionsByTag('applicant', `applicant:${applicantAccountId}`).catch(() => {});
  }
}

export async function authenticateApplicant(
  request?: any,
  websiteId?: number | string | null,
  explicitDomain?: string | null
) {
  try {
    let token = request?.headers?.get?.('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) {
      const cookieName = await resolveTenantCookieName('applicant', request, explicitDomain);
      token = request?.cookies?.get?.(cookieName)?.value;
      if (!token) {
        const store = await getCookieStore();
        token = store?.get(cookieName)?.value;
      }
    }
    if (!token) return null;

    const decoded = verifyApplicantJWT(token);
    if (!decoded?.id || decoded?.role !== 'applicant') return null;

    const targetWebsiteId = websiteId ? Number(websiteId) : Number(decoded.websiteId || 0);
    if (websiteId && decoded.websiteId && Number(decoded.websiteId) !== Number(websiteId)) {
      return null;
    }

    const cached = await fetchPanelSession(
      'applicant',
      token,
      [
        `w:${targetWebsiteId || decoded.websiteId || 0}`,
        `applicant:${decoded.id}`,
      ],
      async () => {
        const res = await queryDb(
          `SELECT a.id, a.website_id, a.name, a.email, a.phone, a.email_verified,
                  a.is_active, a.profile_data, a.last_login_at, a.created_at
           FROM website_applicant_accounts a
           JOIN website_applicant_sessions s ON s.applicant_account_id = a.id
           WHERE s.token = $1
             AND s.is_active = TRUE
             AND s.expires_at > NOW()
             AND a.id = $2
             AND a.is_active = TRUE
             ${targetWebsiteId ? 'AND a.website_id = $3' : ''}
           LIMIT 1`,
          targetWebsiteId ? [token, decoded.id, targetWebsiteId] : [token, decoded.id]
        );
        if (res.rows.length === 0) return null;
        return res.rows[0];
      }
    );

    return cached || null;
  } catch (err: any) {
    console.error('Error authenticating applicant:', err.message);
    return null;
  }
}

export async function requireApplicant(
  request: any,
  context: any
): Promise<
  | { error: string; status: number; website: any; applicant: null }
  | { error: null; status: 200; website: any; applicant: Record<string, any> }
> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Institution portal not found.', status: 404, website: null, applicant: null };
  }
  const applicant = await authenticateApplicant(request, website.id);
  if (!applicant) {
    return { error: 'Applicant authentication required.', status: 401, website, applicant: null };
  }
  return { website, applicant, error: null, status: 200 };
}
