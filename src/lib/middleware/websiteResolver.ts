import { query, queryDb } from '../database/db';
import { ensureLifecycleSynced, isSubscriptionActiveRecord } from '../database/websiteLifecycle';
import {
  getWebsiteDomain,
  isValidHostname,
  DEFAULT_CACHE_TTL_MS,
  DEFAULT_NEGATIVE_CACHE_TTL_MS,
  DEFAULT_REDIS_TTL_SEC,
  DEFAULT_REDIS_NEGATIVE_TTL_SEC,
  QUERY_TIMEOUT_MS,
} from '../database/secret';
import {
  ensureRedisReady,
  isRedisConnected,
  fetchPackageModulesCache,
  fetchWebsiteModulesCache,
  invalidateWebsiteModulesCache,
  setWebsiteContextCache,
  fetchWebsiteAcademicConfigCache,
  invalidateWebsiteAcademicConfigCache,
  invalidateWebsiteThemeAndPagesCache,
} from '../redis/redisClient';
import { expandModuleKeys } from '../modules/moduleMappings';
import { normalizeAcademicConfig } from '../modules/academicConfig';

interface CacheEntry {
  website: any;
  expiresAt: number;
}

const gResolver = globalThis as typeof globalThis & {
  __platformWebsiteCache?: Map<string, CacheEntry>;
  __platformWebsiteInFlight?: Map<string, Promise<any>>;
};

if (!gResolver.__platformWebsiteCache) {
  gResolver.__platformWebsiteCache = new Map<string, CacheEntry>();
}
if (!gResolver.__platformWebsiteInFlight) {
  gResolver.__platformWebsiteInFlight = new Map<string, Promise<any>>();
}

const websiteCache = gResolver.__platformWebsiteCache;
const inFlightResolutions = gResolver.__platformWebsiteInFlight;

function raceTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function getCachedWebsiteFromRedis(cleanId: string): Promise<any> {
  try {
    const client = await ensureRedisReady();
    if (!client || !isRedisConnected()) return null;
    const raw = await client.get(`website:resolve:${cleanId}`);
    if (!raw) return null;
    if (raw === '__NULL__') return '__NULL__';
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed._resolverVersion !== 2) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function saveWebsiteToRedis(cleanId: string, website: any, ttlSec: number = DEFAULT_REDIS_TTL_SEC): Promise<void> {
  try {
    if (website && website.id) {
      await setWebsiteContextCache({
        websiteId: website.id,
        academicConfig: website.academic_config || null,
        domain: website.domain || website.custom_domain || website.subdomain || null,
        subdomain: website.subdomain || null,
        customDomain: website.custom_domain || null,
        slug: website.slug || null,
        extraAliases: [cleanId],
        ttlSeconds: ttlSec,
      });
    }

    const client = await ensureRedisReady();
    if (!client || !isRedisConnected()) return;
    if (website) {
      const serialized = JSON.stringify(website);
      const aliasKeys = new Set<string>();
      aliasKeys.add(cleanId);
      if (website.id) aliasKeys.add(String(website.id).toLowerCase());
      if (website.slug) aliasKeys.add(String(website.slug).toLowerCase());
      if (website.subdomain) aliasKeys.add(String(website.subdomain).toLowerCase());
      if (website.domain) aliasKeys.add(String(website.domain).toLowerCase());
      if (website.custom_domain) aliasKeys.add(String(website.custom_domain).toLowerCase());

      const pipeline = client.pipeline();
      for (const alias of aliasKeys) {
        pipeline.set(`website:resolve:${alias}`, serialized, 'EX', ttlSec);
      }
      if (website.id) {
        const aliasSetKey = `website:aliases:${website.id}`;
        pipeline.sadd(aliasSetKey, ...Array.from(aliasKeys));
        pipeline.expire(aliasSetKey, ttlSec);
      }
      await pipeline.exec();
    } else {
      await client.set(`website:resolve:${cleanId}`, '__NULL__', 'EX', DEFAULT_REDIS_NEGATIVE_TTL_SEC);
    }
  } catch { }
}

async function removeWebsiteFromRedis(identifier?: string | number | null): Promise<void> {
  try {
    const client = await ensureRedisReady();
    if (!client || !isRedisConnected()) return;

    if (!identifier) {
      const keys = await client.keys('website:resolve:*');
      const aliasSets = await client.keys('website:aliases:*');
      const allKeys = [...keys, ...aliasSets];
      if (allKeys.length > 0) {
        const pipeline = client.pipeline();
        for (const k of allKeys) {
          pipeline.del(k);
        }
        await pipeline.exec();
      }
      return;
    }

    const cleanId = String(identifier).trim().toLowerCase();
    const isNum = /^[0-9]+$/.test(cleanId);
    let targetWebsiteId: string | null = isNum ? cleanId : null;

    if (!targetWebsiteId) {
      const cached = await client.get(`website:resolve:${cleanId}`);
      if (cached && cached !== '__NULL__') {
        try {
          const parsed = JSON.parse(cached);
          if (parsed?.id) targetWebsiteId = String(parsed.id);
        } catch { }
      }
    }

    const keysToDelete = new Set<string>();
    keysToDelete.add(`website:resolve:${cleanId}`);

    if (targetWebsiteId) {
      const aliasSetKey = `website:aliases:${targetWebsiteId}`;
      const aliases = await client.smembers(aliasSetKey);
      if (Array.isArray(aliases)) {
        aliases.forEach((alias: string) => keysToDelete.add(`website:resolve:${alias}`));
      }
      keysToDelete.add(aliasSetKey);
    }

    const toDelArray = Array.from(keysToDelete);
    if (toDelArray.length > 0) {
      await client.del(...toDelArray);
    }
  } catch { }
}

async function removeWebsiteAliasesFromRedis(aliases: string[], websiteId?: string | number | null): Promise<void> {
  try {
    const client = await ensureRedisReady();
    if (!client || !isRedisConnected()) return;
    const keysToDelete = new Set<string>();
    for (const a of aliases) {
      if (a) keysToDelete.add(`website:resolve:${String(a).trim().toLowerCase()}`);
    }
    if (websiteId) {
      const aliasSetKey = `website:aliases:${websiteId}`;
      const members = await client.smembers(aliasSetKey).catch(() => []);
      if (Array.isArray(members)) {
        for (const m of members) keysToDelete.add(`website:resolve:${m}`);
      }
      keysToDelete.add(aliasSetKey);
    }
    const arr = Array.from(keysToDelete);
    if (arr.length > 0) {
      await client.del(...arr);
    }
  } catch { }
}

export async function extractWebsiteIdentifier(request: any, context?: any): Promise<string | null> {
  if (typeof context === 'string' && context.trim()) {
    const raw = context.trim().toLowerCase().split(':')[0];
    return getWebsiteDomain(raw) || raw;
  }

  if (context?.params) {
    try {
      const resolvedParams = typeof context.params.then === 'function'
        ? await context.params
        : context.params;

      const candidate = resolvedParams?.domain || resolvedParams?.slug || resolvedParams?.websiteId || resolvedParams?.tenant;
      if (candidate) {
        const raw = String(candidate).trim().toLowerCase().split(':')[0];
        return getWebsiteDomain(raw) || raw;
      }
    } catch { }
  }

  if (request) {
    const url = request.nextUrl || (request.url ? new URL(request.url, 'http://localhost') : null);
    if (url?.searchParams) {
      const queryParam =
        url.searchParams.get('domain') ||
        url.searchParams.get('slug') ||
        url.searchParams.get('subdomain') ||
        url.searchParams.get('tenant');
      if (queryParam) {
        const raw = queryParam.trim().toLowerCase().split(':')[0];
        return getWebsiteDomain(raw) || raw;
      }
    }

    const headerDomain =
      request.headers?.get?.('x-website-domain') ||
      request.headers?.get?.('x-domain');
    if (headerDomain) {
      const raw = headerDomain.trim().toLowerCase().split(':')[0];
      return getWebsiteDomain(raw) || raw;
    }

    const cookieDomain =
      request.cookies?.get?.('x-website-domain')?.value ||
      request.cookies?.get?.('x-domain')?.value ||
      request.cookies?.get?.('website_slug')?.value;
    if (cookieDomain) {
      const raw = cookieDomain.trim().toLowerCase().split(':')[0];
      return getWebsiteDomain(raw) || raw;
    }

    const referer = request.headers?.get?.('referer');
    if (referer) {
      const refMatch = referer.match(/\/(?:websites|website|webite)\/([^/?#]+)/i);
      if (refMatch && refMatch[1]) {
        return decodeURIComponent(refMatch[1]).trim().toLowerCase().split(':')[0];
      }
      try {
        const refUrl = new URL(referer);
        const refTenant = getWebsiteDomain(refUrl.host);
        if (refTenant) {
          return refTenant;
        }
        const pathParts = refUrl.pathname.split('/').filter(Boolean);
        if (pathParts.length > 0) {
          const first = pathParts[0].toLowerCase();
          const reserved = ['creator', 'api', '_next', 'marketing', 'auth', 'admin', 'developer', 'static', 'favicon.ico'];
          if (!reserved.includes(first)) {
            return first;
          }
        }
      } catch { }
    }

    const hostTenant = getWebsiteDomain(request);
    if (hostTenant) {
      return hostTenant;
    }

    if (url?.pathname) {
      const cleanPath = String(url.pathname).trim();
      const apiMatch = cleanPath.match(/^\/api\/([^/]+)(?:\/|$)/i);
      if (apiMatch && apiMatch[1]) {
        const seg = decodeURIComponent(apiMatch[1]).toLowerCase();
        const reservedApi = new Set(['_next', 'creator', 'developer', 'developers', 'home', 'payment', 'payments', 'marketing', 'auth', 'seed', 'health', 'favicon.ico']);
        if (!reservedApi.has(seg)) {
          return getWebsiteDomain(seg) || seg;
        }
      } else {
        const parts = cleanPath.split('/').filter(Boolean);
        if (parts.length > 0) {
          const first = parts[0].toLowerCase();
          const reservedUi = new Set(['creator', 'developer', 'developer-auth', 'developers', 'api', '_next', 'marketing', 'auth', 'admin', 'about', 'blogs', 'careers', 'contact', 'faqs', 'logo', 'packages', 'payment', 'policies', 'reviews', 'systems', 'themes', 'tutorials', 'updates', 'help', 'terms', 'privacy', 'login', 'register', 'admin-panel', 'staff-panel', 'student', 'teacher', 'officer', 'learner', 'applicant', 'student-verify', 'officer-panel', 'websites', 'website']);
          if (!reservedUi.has(first)) {
            return getWebsiteDomain(first) || first;
          }
        }
      }
    }
  }

  return null;
}

async function fetchWebsiteFromDb(cleanId: string): Promise<any> {
  const isNum = /^[0-9]+$/.test(cleanId);
  const noWww = cleanId.replace(/^www\./, '');
  const subPrefix = cleanId.includes('.') ? cleanId.split('.')[0] : cleanId;

  const sql = `
    SELECT w.id, w.creator_id, w.subscription_id, w.name, w.slug,
           COALESCE(
             (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1),
             (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'subdomain' LIMIT 1),
             w.slug
           ) AS subdomain,
           COALESCE(
             (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1),
             (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'subdomain' LIMIT 1),
             w.slug
           ) AS domain,
           (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain,
           (SELECT COALESCE(wd.is_verified, FALSE) FROM website_domains wd WHERE wd.website_id = w.id AND wd.domain_type = 'custom_domain' LIMIT 1) AS custom_domain_verified,
           w.institution_type, w.eiin_number, w.contact_email, w.contact_phone, w.address,
           w.facebook_url, w.twitter_url, w.instagram_url, w.youtube_url, w.linkedin_url,
           w.primary_color, w.secondary_color, w.theme_id, w.active_custom_theme_id, w.status, w.is_maintenance_mode,
           w.subscription_expires_at,
           COALESCE(w.maintenance_message, 'Our campus portal is temporarily under scheduled maintenance. Please check back shortly.') AS maintenance_message,
           COALESCE(w.currency, 'BDT') AS currency,
           COALESCE(NULLIF(LOWER(TRIM(w.default_language)), ''), 'en') AS default_language,
           COALESCE(NULLIF(TRIM(w.font_family), ''), 'Inter') AS font_family,
           COALESCE(NULLIF(TRIM(w.heading_font), ''), NULLIF(TRIM(w.font_family), ''), 'Inter') AS heading_font,
           w.logo, w.logo_id, w.favicon, w.favicon_id,
           (w.status = 'active') AS is_active,
           (w.status = 'active' AND NOT COALESCE(w.is_maintenance_mode, FALSE)) AS is_published
    FROM websites w
    WHERE LOWER(w.slug) = $1 
       OR LOWER(w.slug) = $2
       OR LOWER(w.slug) = $6
       OR ($4 = true AND w.id = $5::bigint)
       OR EXISTS (
            SELECT 1 FROM website_domains wd 
            WHERE wd.website_id = w.id 
              AND (wd.domain_type != 'custom_domain' OR COALESCE(wd.is_verified, FALSE) = TRUE)
              AND (
                LOWER(wd.domain) = $1 
                OR LOWER(wd.domain) = $2 
                OR LOWER(wd.domain) = $6
                OR SPLIT_PART(LOWER(wd.domain), '.', 1) = $1
                OR SPLIT_PART(LOWER(wd.domain), '.', 1) = $2
                OR SPLIT_PART(LOWER(wd.domain), '.', 1) = $6
                OR LOWER(wd.domain) = 'www.' || $2
                OR LOWER(REPLACE(wd.domain, 'www.', '')) = $2
                OR LOWER(wd.domain) LIKE $3
              )
          )
    ORDER BY (LOWER(w.slug) = $1) DESC, (w.status = 'active') DESC, w.id DESC
    LIMIT 1
  `;
  const params: any[] = [cleanId, noWww, `${cleanId}.%`, isNum, isNum ? Number(cleanId) : -1, subPrefix];

  let timeoutId: any;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`Website resolution timed out after ${QUERY_TIMEOUT_MS}ms for identifier: "${cleanId}"`));
    }, QUERY_TIMEOUT_MS);
  });

  try {
    const res: any = await Promise.race([
      query(sql, params),
      timeoutPromise
    ]);
    clearTimeout(timeoutId);

    if (!res || !res.rows || res.rows.length === 0) {
      return null;
    }

    const website = res.rows[0];

    website.primary_color = website.primary_color || '#1e40af';
    website.secondary_color = website.secondary_color || '#0ea5e9';

    let allowedControlModules: any[] = [];
    let allowedControlModulePaths: string[] = [];
    let allowedControlModuleSlugs: string[] = [];
    let packageInfo: any = null;

    const loadFreshModuleBundle = async () => {
      const pkgRes = await query(
        `SELECT COALESCE(s.package_id, p.id) AS package_id,
                COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
                p.slug AS package_slug,
                p.short_description, p.description, p.tagline,
                p.bdt_per_month, p.usd_per_month, p.eur_per_month, p.gbp_per_month, p.aud_per_month, p.cad_per_month, p.discount_percentage,
                COALESCE(s.max_students, (s.limits_snapshot->>'max_students')::int, p.max_students, 500) AS max_students,
                COALESCE(s.max_teachers, (s.limits_snapshot->>'max_teachers')::int, p.max_teachers, 30) AS max_teachers,
                COALESCE(s.max_admins, (s.limits_snapshot->>'max_admins')::int, p.max_admins, 20) AS max_admins,
                COALESCE(s.max_officers, (s.limits_snapshot->>'max_officers')::int, p.max_officers, 10) AS max_officers,
                COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) AS max_storage_mb,
                COALESCE(s.addon_students, 0) AS addon_students,
                COALESCE(s.addon_storage_mb, 0) AS addon_storage_mb,
                COALESCE(s.is_sms_allowed, (s.limits_snapshot->>'is_sms_allowed')::boolean, p.is_sms_allowed, TRUE) AS is_sms_allowed,
                COALESCE(s.monthly_sms_limit, (s.limits_snapshot->>'monthly_sms_limit')::int, p.monthly_sms_limit, 200) AS monthly_sms_limit,
                COALESCE(s.monthly_mail_limit, (s.limits_snapshot->>'monthly_mail_limit')::int, p.monthly_mail_limit, 1000) AS monthly_mail_limit,
                COALESCE(s.is_course_allowed, (s.limits_snapshot->>'is_course_allowed')::boolean, p.is_course_allowed, FALSE) AS is_course_allowed,
                COALESCE(s.max_courses, (s.limits_snapshot->>'max_courses')::int, p.max_courses, 0) AS max_courses,
                COALESCE(s.is_payment_gateway_allowed, (s.limits_snapshot->>'is_payment_gateway_allowed')::boolean, p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed,
                COALESCE(s.is_available_student_panel, (s.limits_snapshot->>'is_available_student_panel')::boolean, p.is_available_student_panel, TRUE) AS is_available_student_panel,
                COALESCE(s.is_available_teacher_panel, (s.limits_snapshot->>'is_available_teacher_panel')::boolean, p.is_available_teacher_panel, TRUE) AS is_available_teacher_panel,
                COALESCE(s.is_available_admin_panel, (s.limits_snapshot->>'is_available_admin_panel')::boolean, p.is_available_admin_panel, TRUE) AS is_available_admin_panel,
                COALESCE(s.is_available_officer_panel, (s.limits_snapshot->>'is_available_officer_panel')::boolean, p.is_available_officer_panel, TRUE) AS is_available_officer_panel,
                COALESCE(s.is_available_applicant_panel, (s.limits_snapshot->>'is_available_applicant_panel')::boolean, p.is_available_applicant_panel, TRUE) AS is_available_applicant_panel,
                COALESCE(s.is_available_learner_panel, (s.limits_snapshot->>'is_available_learner_panel')::boolean, p.is_available_learner_panel, TRUE) AS is_available_learner_panel,
                COALESCE(s.is_available_custom_domain, (s.limits_snapshot->>'is_available_custom_domain')::boolean, p.is_available_custom_domain, FALSE) AS is_available_custom_domain,
                COALESCE(s.features, CASE WHEN jsonb_typeof(s.limits_snapshot->'features') = 'array' THEN s.limits_snapshot->'features' ELSE NULL END, p.features, '[]'::jsonb) AS features,
                COALESCE(s.is_popular, (s.limits_snapshot->>'is_popular')::boolean, p.is_popular, FALSE) AS is_popular,
                COALESCE(s.is_public, (s.limits_snapshot->>'is_public')::boolean, p.is_public, TRUE) AS is_public,
                COALESCE(s.is_active, (s.limits_snapshot->>'is_active')::boolean, p.is_active, TRUE) AS subscription_is_active_flag,
                COALESCE(s.is_trial, (s.limits_snapshot->>'is_trial')::boolean, p.is_trial, FALSE) AS is_trial,
                COALESCE(s.trial_days, (s.limits_snapshot->>'trial_days')::int, p.trial_days, 0) AS trial_days,
                COALESCE(s.grace_period, (s.limits_snapshot->>'grace_period')::int, p.grace_period, 3) AS grace_period,
                s.id AS subscription_id, s.status AS subscription_status,
                s.billing_cycle AS subscription_billing_cycle, s.current_period_end AS subscription_period_end,
                COALESCE(
                  (
                    SELECT json_agg(
                      json_build_object(
                        'id', cm.id,
                        'slug', cm.slug,
                        'name', cm.name,
                        'path', cm.path,
                        'category', cm.category,
                        'description', cm.description,
                        'icon', cm.icon,
                        'is_active', cm.is_active
                      ) ORDER BY cm.display_order ASC, cm.id ASC
                    )
                    FROM package_control_modules pcm
                    JOIN website_control_modules cm ON cm.id = pcm.control_module_id
                    WHERE pcm.package_id = COALESCE(s.package_id, p.id) AND cm.is_active = TRUE
                  ),
                  '[]'::json
                ) AS allowed_control_modules,
                COALESCE(
                  (
                    SELECT array_agg(DISTINCT cm.path ORDER BY cm.path ASC)
                    FROM package_control_modules pcm
                    JOIN website_control_modules cm ON cm.id = pcm.control_module_id
                    WHERE pcm.package_id = COALESCE(s.package_id, p.id) AND cm.is_active = TRUE
                  ),
                  ARRAY[]::varchar[]
                ) AS allowed_control_module_paths,
                COALESCE(
                  (
                    SELECT array_agg(DISTINCT cm.slug ORDER BY cm.slug ASC)
                    FROM package_control_modules pcm
                    JOIN website_control_modules cm ON cm.id = pcm.control_module_id
                    WHERE pcm.package_id = COALESCE(s.package_id, p.id) AND cm.is_active = TRUE
                  ),
                  ARRAY[]::varchar[]
                ) AS allowed_control_module_slugs
         FROM subscriptions s
         LEFT JOIN packages p ON p.id = s.package_id
         WHERE (
           s.id = $1
           OR s.website_id = $2
           OR (s.creator_id = $3 AND s.website_id IS NULL)
         )
         ORDER BY
           (CASE
             WHEN LOWER(COALESCE(s.status, '')) IN ('active', 'trailing')
               AND COALESCE(s.is_active, TRUE) = TRUE
               AND (
                 s.current_period_end IS NULL
                 OR (s.current_period_end + (COALESCE(s.grace_period, (s.limits_snapshot->>'grace_period')::int, p.grace_period, 0) * INTERVAL '1 day')) > CURRENT_TIMESTAMP
               )
             THEN 0 ELSE 1
           END) ASC,
           (CASE WHEN s.website_id = $2 THEN 0 WHEN s.id = $1 THEN 1 ELSE 2 END) ASC,
           s.id DESC
         LIMIT 1`,
        [website.subscription_id || 0, website.id, website.creator_id || 0]
      );

      if (pkgRes && pkgRes.rows && pkgRes.rows.length > 0) {
        const pRow = pkgRes.rows[0];
        const cachedPkgModules = pRow.package_id
          ? await fetchPackageModulesCache(pRow.package_id, async () => ({
              allowedControlModules: pRow.allowed_control_modules || [],
              allowedControlModulePaths: pRow.allowed_control_module_paths || [],
              allowedControlModuleSlugs: pRow.allowed_control_module_slugs || [],
            }))
          : {
              allowedControlModules: pRow.allowed_control_modules || [],
              allowedControlModulePaths: pRow.allowed_control_module_paths || [],
              allowedControlModuleSlugs: pRow.allowed_control_module_slugs || [],
            };
        const subIsActive = isSubscriptionActiveRecord({
          status: pRow.subscription_status,
          is_active: pRow.subscription_is_active_flag,
          current_period_end: pRow.subscription_period_end,
          grace_period: pRow.grace_period,
        });
        return {
          _moduleVersion: 5,
          hasSubscription: true,
          subIsActive,
          subscription_id: pRow.subscription_id,
          subscription_status: pRow.subscription_status,
          subscription_billing_cycle: pRow.subscription_billing_cycle,
          subscription_period_end: pRow.subscription_period_end,
          packageInfo: {
            id: pRow.package_id,
            name: pRow.package_name,
            slug: pRow.package_slug,
            short_description: pRow.short_description,
            description: pRow.description,
            tagline: pRow.tagline,
            bdt_per_month: pRow.bdt_per_month,
            usd_per_month: pRow.usd_per_month,
            eur_per_month: pRow.eur_per_month,
            gbp_per_month: pRow.gbp_per_month,
            aud_per_month: pRow.aud_per_month,
            cad_per_month: pRow.cad_per_month,
            monthly_price_usd: pRow.usd_per_month,
            yearly_price_usd: Number(pRow.usd_per_month || 0) * 12,
            monthly_price_bdt: pRow.bdt_per_month,
            yearly_price_bdt: Number(pRow.bdt_per_month || 0) * 12,
            monthly_price: pRow.usd_per_month,
            yearly_price: Number(pRow.usd_per_month || 0) * 12,
            discount_percentage: pRow.discount_percentage,
            max_students: Number(pRow.max_students ?? 500) + Number(pRow.addon_students ?? 0),
            max_teachers: Number(pRow.max_teachers ?? 30),
            max_admins: Number(pRow.max_admins ?? 20),
            max_officers: Number(pRow.max_officers ?? 10),
            max_storage_mb: Number(pRow.max_storage_mb ?? 5120) + Number(pRow.addon_storage_mb ?? 0),
            addon_students: Number(pRow.addon_students ?? 0),
            addon_storage_mb: Number(pRow.addon_storage_mb ?? 0),
            is_sms_allowed: pRow.is_sms_allowed !== false,
            monthly_sms_limit: Number(pRow.monthly_sms_limit ?? 200),
            monthly_mail_limit: Number(pRow.monthly_mail_limit ?? 1000),
            is_course_allowed: Boolean(pRow.is_course_allowed),
            max_courses: Number(pRow.max_courses ?? 0),
            is_available_student_panel: pRow.is_available_student_panel ?? true,
            is_available_teacher_panel: pRow.is_available_teacher_panel ?? true,
            is_available_admin_panel: pRow.is_available_admin_panel ?? true,
            is_available_officer_panel: pRow.is_available_officer_panel ?? true,
            is_available_applicant_panel: pRow.is_available_applicant_panel ?? true,
            is_available_learner_panel: pRow.is_available_learner_panel ?? true,
            is_available_custom_domain: pRow.is_available_custom_domain ?? false,
            is_payment_gateway_allowed: pRow.is_payment_gateway_allowed !== false,
            features: pRow.features || [],
            is_popular: Boolean(pRow.is_popular),
            is_public: pRow.is_public !== false,
            is_active: pRow.subscription_is_active_flag !== false,
            is_trial: Boolean(pRow.is_trial),
            trial_days: Number(pRow.trial_days ?? 0),
            grace_period: Number(pRow.grace_period ?? 3),
            subscription_id: pRow.subscription_id,
            subscription_status: pRow.subscription_status,
            subscription_billing_cycle: pRow.subscription_billing_cycle,
            subscription_period_end: pRow.subscription_period_end,
          },
          allowedControlModules: cachedPkgModules.allowedControlModules || pRow.allowed_control_modules || [],
          allowedControlModulePaths: cachedPkgModules.allowedControlModulePaths || pRow.allowed_control_module_paths || [],
          allowedControlModuleSlugs: cachedPkgModules.allowedControlModuleSlugs || pRow.allowed_control_module_slugs || [],
        };
      }

      const fallbackControl: any = await query(
        `SELECT id, slug, name, path, category, description, icon, is_active FROM website_control_modules WHERE is_active = TRUE ORDER BY display_order ASC, id ASC`
      ).catch(() => ({ rows: [] }));
      const fbControlRows = fallbackControl.rows || [];
      return {
        _moduleVersion: 5,
        hasSubscription: false,
        subIsActive: false,
        subscription_id: null,
        subscription_status: 'inactive',
        subscription_billing_cycle: null,
        subscription_period_end: null,
        packageInfo: null,
        allowedControlModules: fbControlRows,
        allowedControlModulePaths: fbControlRows.map((m: any) => m.path).filter(Boolean),
        allowedControlModuleSlugs: fbControlRows.map((m: any) => m.slug).filter(Boolean),
      };
    };

    const moduleTimeoutMs = Math.max(5000, QUERY_TIMEOUT_MS);
    const [moduleBundleResult, cfgResult] = await Promise.allSettled([
      raceTimeout(
        fetchWebsiteModulesCache(website.id, loadFreshModuleBundle),
        moduleTimeoutMs,
        `Website modules load (${website.id})`
      ),
      raceTimeout(
        fetchWebsiteAcademicConfigCache(website.id, async () => {
          const cfgRes = await query(`SELECT * FROM website_academic_configs WHERE website_id = $1 LIMIT 1`, [website.id]);
          return cfgRes?.rows?.[0] ? normalizeAcademicConfig(cfgRes.rows[0]) : normalizeAcademicConfig(null);
        }),
        moduleTimeoutMs,
        `Website academic config load (${website.id})`
      ),
    ]);

    let moduleBundle = moduleBundleResult.status === 'fulfilled' ? moduleBundleResult.value : null;
    if (moduleBundle && moduleBundle._moduleVersion !== 5) {
      await invalidateWebsiteModulesCache(website.id).catch(() => {});
      moduleBundle = await raceTimeout(
        fetchWebsiteModulesCache(website.id, loadFreshModuleBundle),
        moduleTimeoutMs,
        `Website modules refresh (${website.id})`
      ).catch(() => moduleBundle);
    }

    const websiteExpiresAt = website.subscription_expires_at ? new Date(website.subscription_expires_at) : null;
    const hasValidWebsiteExpiry = Boolean(
      websiteExpiresAt && !Number.isNaN(websiteExpiresAt.getTime()) && websiteExpiresAt.getTime() > Date.now()
    );
    const isWebsiteExpiryExpired = Boolean(
      websiteExpiresAt && !Number.isNaN(websiteExpiresAt.getTime()) && websiteExpiresAt.getTime() <= Date.now()
    );
    const isWebsiteStatusActive = String(website.status || '').toLowerCase() === 'active';
    website.is_maintenance_mode = Boolean(website.is_maintenance_mode);

    if (moduleBundle) {
      if (moduleBundle.hasSubscription) {
        const effectiveSubActive = Boolean(moduleBundle.subIsActive) || hasValidWebsiteExpiry;
        if (!effectiveSubActive) {
          website.is_maintenance_mode = true;
          website.is_published = false;
        }
        website.subscription_id = moduleBundle.subscription_id;
        website.subscription_status = moduleBundle.subscription_status;
        website.subscription_billing_cycle = moduleBundle.subscription_billing_cycle;
        website.subscription_period_end = moduleBundle.subscription_period_end;
        website.subscription_is_active = effectiveSubActive;
      } else {
        if (!isWebsiteStatusActive || isWebsiteExpiryExpired) {
          website.is_maintenance_mode = true;
          website.is_published = false;
          website.subscription_is_active = false;
          website.subscription_status = isWebsiteExpiryExpired ? 'expired' : 'inactive';
        } else {
          website.subscription_status = hasValidWebsiteExpiry ? 'active' : 'none';
          website.subscription_is_active = true;
        }
      }
      packageInfo = moduleBundle.packageInfo || null;
      allowedControlModules = moduleBundle.allowedControlModules || [];
      allowedControlModulePaths = moduleBundle.allowedControlModulePaths || [];
      allowedControlModuleSlugs = moduleBundle.allowedControlModuleSlugs || [];
    } else if (moduleBundleResult.status === 'rejected') {
      console.warn('[websiteResolver] Error loading package modules:', moduleBundleResult.reason?.message || moduleBundleResult.reason);
      if (isWebsiteExpiryExpired || !isWebsiteStatusActive) {
        website.is_maintenance_mode = true;
      }
    }

    website.package = packageInfo;
    website.subscription = packageInfo;
    website.package_id = packageInfo?.id || null;
    website.package_name = packageInfo?.name || null;
    website.package_slug = packageInfo?.slug || null;

    website.max_students = packageInfo ? Number(packageInfo.max_students ?? 500) : 500;
    website.max_teachers = packageInfo ? Number(packageInfo.max_teachers ?? 30) : 30;
    website.max_admins = packageInfo ? Number(packageInfo.max_admins ?? 20) : 20;
    website.max_officers = packageInfo ? Number(packageInfo.max_officers ?? 10) : 10;
    website.max_storage_mb = packageInfo ? Number(packageInfo.max_storage_mb ?? 5120) : 5120;
    website.is_sms_allowed = packageInfo ? (packageInfo.is_sms_allowed !== false) : true;
    website.monthly_sms_limit = packageInfo ? Number(packageInfo.monthly_sms_limit ?? 200) : 200;
    website.monthly_mail_limit = packageInfo ? Number(packageInfo.monthly_mail_limit ?? 1000) : 1000;
    website.is_course_allowed = packageInfo ? Boolean(packageInfo.is_course_allowed) : true;
    website.max_courses = packageInfo ? Number(packageInfo.max_courses ?? 0) : 0;
    website.is_available_student_panel = packageInfo ? (packageInfo.is_available_student_panel !== false) : true;
    website.is_available_teacher_panel = packageInfo ? (packageInfo.is_available_teacher_panel !== false) : true;
    website.is_available_admin_panel = packageInfo ? (packageInfo.is_available_admin_panel !== false) : true;
    website.is_available_officer_panel = packageInfo ? (packageInfo.is_available_officer_panel !== false) : true;
    website.is_available_applicant_panel = packageInfo ? (packageInfo.is_available_applicant_panel !== false) : true;
    website.is_available_learner_panel = packageInfo ? (packageInfo.is_available_learner_panel !== false) : true;
    website.is_available_custom_domain = packageInfo ? Boolean(packageInfo.is_available_custom_domain) : false;
    website.is_payment_gateway_allowed = packageInfo ? (packageInfo.is_payment_gateway_allowed !== false) : true;
    website.features = packageInfo ? (packageInfo.features || []) : [];
    website.is_popular = packageInfo ? Boolean(packageInfo.is_popular) : false;
    website.is_public = packageInfo ? (packageInfo.is_public !== false) : true;
    website.is_trial = packageInfo ? Boolean(packageInfo.is_trial) : false;
    website.trial_days = packageInfo ? Number(packageInfo.trial_days ?? 0) : 0;
    website.grace_period = packageInfo ? Number(packageInfo.grace_period ?? 3) : 3;

    if (website.is_payment_gateway_allowed === false) {
      const isGwMod = (slugOrPath: any) => {
        const s = String(slugOrPath || '').toLowerCase();
        return s.includes('configure-payments') || s.includes('payment-gateways') || s.includes('/configure-payments');
      };
      allowedControlModules = (allowedControlModules || []).filter((m: any) => !isGwMod(m?.slug) && !isGwMod(m?.path));
      allowedControlModulePaths = (allowedControlModulePaths || []).filter((p: any) => !isGwMod(p));
      allowedControlModuleSlugs = (allowedControlModuleSlugs || []).filter((s: any) => !isGwMod(s));
    }

    if (website.is_course_allowed === false) {
      const isCourseMod = (slugOrPath: any) => {
        const s = String(slugOrPath || '').toLowerCase();
        return s === 'courses' || s === 'lms' || s.startsWith('lms-') || s.startsWith('course') || s.includes('/courses');
      };
      allowedControlModules = (allowedControlModules || []).filter((m: any) => !isCourseMod(m?.slug) && !isCourseMod(m?.path));
      allowedControlModulePaths = (allowedControlModulePaths || []).filter((p: any) => !isCourseMod(p));
      allowedControlModuleSlugs = (allowedControlModuleSlugs || []).filter((s: any) => !isCourseMod(s));
    }

    website._resolverVersion = 4;
    website.is_published = isWebsiteStatusActive && !website.is_maintenance_mode;
    ensureLifecycleSynced().catch(() => {});

    website.allowed_control_modules = allowedControlModules;
    website.allowed_control_module_paths = allowedControlModulePaths;
    website.allowed_control_module_slugs = allowedControlModuleSlugs;

    website.allowed_modules = allowedControlModules;
    website.allowed_module_slugs = allowedControlModuleSlugs;
    website.allowedModules = allowedControlModuleSlugs;

    const rawCfg = cfgResult.status === 'fulfilled' ? cfgResult.value : null;
    website.academic_config = normalizeAcademicConfig(rawCfg);
    website.academicConfig = website.academic_config;

    const settingsCopy = { ...website };
    website.settings = settingsCopy;
    website.website_settings = settingsCopy;

    return website;
  } catch (err: any) {
    clearTimeout(timeoutId);
    console.error(`[websiteResolver] Error querying website for "${cleanId}":`, err.message || err);
    return null;
  }
}

export async function resolveWebsite(identifier: string | number, options: any = {}): Promise<any> {
  if (!identifier) return null;

  const cleanId = String(identifier).trim().toLowerCase().split(':')[0];
  if (!cleanId || !isValidHostname(cleanId)) return null;

  const now = Date.now();
  const bypassCache = options.bypassCache === true;

  if (!bypassCache && websiteCache.has(cleanId)) {
    const cached = websiteCache.get(cleanId);
    if (cached && now < cached.expiresAt) {
      return cached.website;
    }
    websiteCache.delete(cleanId);
  }

  if (!bypassCache) {
    const redisData = await getCachedWebsiteFromRedis(cleanId);
    if (redisData === '__NULL__') {
      websiteCache.set(cleanId, {
        website: null,
        expiresAt: now + DEFAULT_NEGATIVE_CACHE_TTL_MS,
      });
      return null;
    }
    if (redisData && typeof redisData === 'object') {
      const ttl = options.ttlMs || DEFAULT_CACHE_TTL_MS;
      const entry = { website: redisData, expiresAt: now + ttl };
      websiteCache.set(cleanId, entry);
      if (redisData.slug) websiteCache.set(String(redisData.slug).toLowerCase(), entry);
      if (redisData.subdomain) websiteCache.set(String(redisData.subdomain).toLowerCase(), entry);
      if (redisData.custom_domain) websiteCache.set(String(redisData.custom_domain).toLowerCase(), entry);
      if (redisData.id) websiteCache.set(String(redisData.id), entry);
      return redisData;
    }
  }

  if (!bypassCache && inFlightResolutions.has(cleanId)) {
    const existing = inFlightResolutions.get(cleanId)!;
    return raceTimeout(existing, QUERY_TIMEOUT_MS + 5000, `In-flight website resolution (${cleanId})`).catch(() => {
      if (inFlightResolutions.get(cleanId) === existing) {
        inFlightResolutions.delete(cleanId);
      }
      return resolveWebsite(cleanId, { ...options, bypassCache: true });
    });
  }

  let resolutionPromise: Promise<any> | null = null;
  resolutionPromise = raceTimeout((async () => {
    try {
      const website = await fetchWebsiteFromDb(cleanId);
      const ttl = website
        ? (options.ttlMs || DEFAULT_CACHE_TTL_MS)
        : DEFAULT_NEGATIVE_CACHE_TTL_MS;

      const cacheEntry: CacheEntry = {
        website,
        expiresAt: Date.now() + ttl,
      };

      websiteCache.set(cleanId, cacheEntry);

      if (website) {
        if (website.slug) websiteCache.set(String(website.slug).toLowerCase(), cacheEntry);
        if (website.subdomain) websiteCache.set(String(website.subdomain).toLowerCase(), cacheEntry);
        if (website.custom_domain) websiteCache.set(String(website.custom_domain).toLowerCase(), cacheEntry);
        if (website.id) websiteCache.set(String(website.id), cacheEntry);
        const redisTtl = Math.max(30, Math.floor((options.ttlMs || DEFAULT_CACHE_TTL_MS * 5) / 1000));
        await saveWebsiteToRedis(cleanId, website, redisTtl);
      } else {
        await saveWebsiteToRedis(cleanId, null);
      }

      return website;
    } finally {
      if (inFlightResolutions.get(cleanId) === resolutionPromise) {
        inFlightResolutions.delete(cleanId);
      }
    }
  })(), QUERY_TIMEOUT_MS + 5000, `Resolve website (${cleanId})`).finally(() => {
    if (inFlightResolutions.get(cleanId) === resolutionPromise) {
      inFlightResolutions.delete(cleanId);
    }
  });

  inFlightResolutions.set(cleanId, resolutionPromise);
  return resolutionPromise;
}

export async function resolveWebsiteFromRequest(request: any, context?: any, options: any = {}): Promise<any> {
  try {
    const identifier = await extractWebsiteIdentifier(request, context);
    if (!identifier) return null;
    return await resolveWebsite(identifier, options);
  } catch (error) {
    console.error('[websiteResolver] resolveWebsiteFromRequest error:', error);
    return null;
  }
}

export async function getWebsiteById(id: string | number, options: any = {}): Promise<any> {
  if (!id) return null;
  return resolveWebsite(id, options);
}

export async function getWebsiteBySlug(slug: string, options: any = {}): Promise<any> {
  if (!slug) return null;
  return resolveWebsite(slug, options);
}

export async function getWebsiteByDomain(domain: string, options: any = {}): Promise<any> {
  if (!domain) return null;
  return resolveWebsite(domain, options);
}

export function getWebsiteFromCache(identifier: string | number): any {
  if (!identifier) return null;
  const cleanId = String(identifier).trim().toLowerCase().split(':')[0];
  const cached = websiteCache.get(cleanId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.website;
  }
  return null;
}

export async function getWebsiteFromCacheAsync(identifier: string | number): Promise<any> {
  const fromMemory = getWebsiteFromCache(identifier);
  if (fromMemory) return fromMemory;
  if (!identifier) return null;
  const cleanId = String(identifier).trim().toLowerCase().split(':')[0];
  const fromRedis = await getCachedWebsiteFromRedis(cleanId);
  if (fromRedis && fromRedis !== '__NULL__') {
    return fromRedis;
  }
  return null;
}

export async function invalidateWebsiteCache(identifier?: string | number | null): Promise<void> {
  if (!identifier) {
    websiteCache.clear();
    await Promise.all([
      removeWebsiteFromRedis(),
      invalidateWebsiteModulesCache(),
      invalidateWebsiteAcademicConfigCache(),
      invalidateWebsiteThemeAndPagesCache(),
    ]);
    return;
  }
  const cleanId = String(identifier).trim().toLowerCase();
  const aliases = new Set<string>([cleanId]);
  websiteCache.delete(cleanId);

  let matchedWebsiteId: any = /^[0-9]+$/.test(cleanId) ? Number(cleanId) : null;
  for (const [key, entry] of websiteCache.entries()) {
    const w = entry?.website;
    if (
      w &&
      (String(w.id) === cleanId ||
        String(w.slug).toLowerCase() === cleanId ||
        String(w.subdomain).toLowerCase() === cleanId ||
        String(w.custom_domain).toLowerCase() === cleanId)
    ) {
      matchedWebsiteId = w.id;
      aliases.add(key);
      if (w.id) aliases.add(String(w.id));
      if (w.slug) aliases.add(String(w.slug).toLowerCase());
      if (w.subdomain) aliases.add(String(w.subdomain).toLowerCase());
      if (w.custom_domain) aliases.add(String(w.custom_domain).toLowerCase());
      websiteCache.delete(key);
    } else if (!w && key === cleanId) {
      websiteCache.delete(key);
    }
  }

  try {
    const isNum = /^[0-9]+$/.test(cleanId);
    const dbAliases = await query(
      `SELECT w.id, w.slug, wd.domain
       FROM websites w
       LEFT JOIN website_domains wd ON wd.website_id = w.id
       WHERE ($1 = true AND w.id = $2::bigint)
          OR LOWER(w.slug) = $3
          OR EXISTS (SELECT 1 FROM website_domains wd2 WHERE wd2.website_id = w.id AND LOWER(wd2.domain) = $3)`,
      [isNum, isNum ? Number(cleanId) : -1, cleanId]
    );
    for (const row of dbAliases.rows || []) {
      if (row.id) {
        matchedWebsiteId = row.id;
        aliases.add(String(row.id));
      }
      if (row.slug) aliases.add(String(row.slug).toLowerCase());
      if (row.domain) aliases.add(String(row.domain).toLowerCase());
    }
  } catch { }

  for (const a of aliases) {
    websiteCache.delete(a);
    inFlightResolutions.delete(a);
  }

  await Promise.all([
    removeWebsiteFromRedis(matchedWebsiteId || cleanId),
    removeWebsiteAliasesFromRedis(Array.from(aliases), matchedWebsiteId),
    invalidateWebsiteModulesCache(matchedWebsiteId || cleanId),
    invalidateWebsiteAcademicConfigCache(matchedWebsiteId || cleanId),
    invalidateWebsiteThemeAndPagesCache(matchedWebsiteId || cleanId),
  ]);
}

export async function clearWebsiteCache(): Promise<void> {
  websiteCache.clear();
  inFlightResolutions.clear();
  await Promise.all([
    removeWebsiteFromRedis(),
    invalidateWebsiteModulesCache(),
    invalidateWebsiteAcademicConfigCache(),
  ]);
}

export async function hasTenantModuleAllowance(websiteOrId: any, moduleSlug: string): Promise<boolean> {
  if (!websiteOrId || !moduleSlug) return false;

  const targetSlug = String(moduleSlug).trim().toLowerCase();
  if (
    typeof websiteOrId === 'object' &&
    websiteOrId?.is_payment_gateway_allowed === false &&
    (targetSlug === 'configure-payments' || targetSlug === 'payment-gateways')
  ) {
    return false;
  }
  if (
    typeof websiteOrId === 'object' &&
    websiteOrId?.is_course_allowed === false &&
    (targetSlug === 'courses' || targetSlug.startsWith('course'))
  ) {
    return false;
  }
  const candidates = expandModuleKeys(targetSlug);

  const checkWebsite = (w: any): boolean => {
    if (w?.is_payment_gateway_allowed === false && (targetSlug === 'configure-payments' || targetSlug === 'payment-gateways')) {
      return false;
    }
    if (w?.is_course_allowed === false && (targetSlug === 'courses' || targetSlug.startsWith('course'))) {
      return false;
    }
    const controlSlugs = Array.isArray(w?.allowed_control_module_slugs)
      ? w.allowed_control_module_slugs
      : (Array.isArray(w?.allowed_module_slugs) ? w.allowed_module_slugs : []);
    const slugSet = new Set(
      controlSlugs.map((s: any) => String(s || '').trim().toLowerCase()).filter(Boolean)
    );
    if (slugSet.size === 0 && Array.isArray(w?.allowed_control_modules)) {
      for (const m of w.allowed_control_modules) {
        if (m?.slug) slugSet.add(String(m.slug).trim().toLowerCase());
      }
    }
    return candidates.some((c) => slugSet.has(c));
  };

  if (typeof websiteOrId === 'object' && (Array.isArray(websiteOrId.allowed_module_slugs) || Array.isArray(websiteOrId.allowed_control_modules))) {
    return checkWebsite(websiteOrId);
  }

  const website = typeof websiteOrId === 'object' ? websiteOrId : await resolveWebsite(websiteOrId);
  if (!website) return false;

  return checkWebsite(website);
}

export async function getTenantAllowedModules(websiteOrId: any): Promise<any> {
  const website = typeof websiteOrId === 'object' ? websiteOrId : await resolveWebsite(websiteOrId);
  if (!website) {
    return { package: null, allowed_modules: [], allowed_module_slugs: [] };
  }
  return {
    package: website.package || null,
    allowed_modules: website.allowed_modules || [],
    allowed_module_slugs: website.allowed_module_slugs || [],
  };
}

const websiteResolver = {
  extractWebsiteIdentifier,
  resolveWebsite,
  resolveWebsiteFromRequest,
  getWebsiteById,
  getWebsiteBySlug,
  getWebsiteByDomain,
  getWebsiteFromCache,
  getWebsiteFromCacheAsync,
  invalidateWebsiteCache,
  clearWebsiteCache,
  hasTenantModuleAllowance,
  getTenantAllowedModules,
};

export default websiteResolver;
