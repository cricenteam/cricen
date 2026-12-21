import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasAdminModulePermission, verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import {
  fetchWebsiteAcademicConfigCache,
  getWebsiteContextFromCache,
  invalidateInstitutionCache,
  invalidateWebsiteModulesCache,
  safeRevalidateWebsiteTags,
  setWebsiteAcademicConfigCache,
  setWebsiteContextCache,
} from 'src/lib/redis/redisClient';
import {
  buildAcademicConfigPayload,
  DEFAULT_ACADEMIC_CONFIG,
  normalizeAcademicConfig,
} from 'src/lib/modules/academicConfig';

const VIEW_MODULES = ['system', 'settings', 'routine', 'class-setup', 'students', 'student-registration', 'admissions'];
const WRITE_MODULES = ['system', 'settings', 'routine', 'class-setup'];

async function verifyAdminAccess(request: any, context: any, action: any = 'view') {
  if (action === 'view') {
    return verifyAdminModuleAccess(request, context, VIEW_MODULES, 'view');
  }
  const editAuth = await verifyAdminModuleAccess(request, context, WRITE_MODULES, 'edit');
  if (!editAuth.error || editAuth.code !== 'PERMISSION_DENIED') {
    return editAuth;
  }
  return verifyAdminModuleAccess(request, context, WRITE_MODULES, 'create');
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const canEdit = Boolean(
      auth.isCreator ||
        hasAdminModulePermission(auth.adminSession, WRITE_MODULES, 'edit') ||
        hasAdminModulePermission(auth.adminSession, WRITE_MODULES, 'create')
    );

    const cachedContext = await getWebsiteContextFromCache(websiteId).catch(() => null);
    if (cachedContext?.academicConfig && (cachedContext.academicConfig.id || cachedContext.academicConfig.website_id)) {
      return NextResponse.json({
        success: true,
        canEdit,
        config: normalizeAcademicConfig(cachedContext.academicConfig),
      });
    }

    const config = await fetchWebsiteAcademicConfigCache(websiteId, async () => {
      const existingRes = await queryDb(`SELECT * FROM website_academic_configs WHERE website_id = $1 LIMIT 1`, [websiteId]);
      if (existingRes.rows.length > 0) {
        return normalizeAcademicConfig(existingRes.rows[0]);
      }

      const seedRes = await queryDb(
        `INSERT INTO website_academic_configs (
           website_id,
           hierarchy_type,
           primary_col,
           use_department,
           use_session,
           use_semester,
           use_class,
           use_section,
           require_department,
           require_session,
           require_semester,
           require_class,
           require_section,
           labels,
           updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, NOW())
         ON CONFLICT (website_id) DO UPDATE SET updated_at = NOW()
         RETURNING *`,
        [
          websiteId,
          DEFAULT_ACADEMIC_CONFIG.hierarchy_type,
          DEFAULT_ACADEMIC_CONFIG.primary_col,
          DEFAULT_ACADEMIC_CONFIG.use_department,
          DEFAULT_ACADEMIC_CONFIG.use_session,
          DEFAULT_ACADEMIC_CONFIG.use_semester,
          DEFAULT_ACADEMIC_CONFIG.use_class,
          DEFAULT_ACADEMIC_CONFIG.use_section,
          DEFAULT_ACADEMIC_CONFIG.require_department,
          DEFAULT_ACADEMIC_CONFIG.require_session,
          DEFAULT_ACADEMIC_CONFIG.require_semester,
          DEFAULT_ACADEMIC_CONFIG.require_class,
          DEFAULT_ACADEMIC_CONFIG.require_section,
          JSON.stringify(DEFAULT_ACADEMIC_CONFIG.labels),
        ]
      );
      return normalizeAcademicConfig(seedRes.rows[0]);
    });

    await setWebsiteContextCache({
      websiteId,
      academicConfig: config,
      domain: auth.website.domain || auth.website.custom_domain || auth.website.subdomain || null,
      subdomain: auth.website.subdomain || null,
      customDomain: auth.website.custom_domain || null,
      slug: auth.website.slug || null,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      canEdit,
      config: normalizeAcademicConfig(config),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const body = await request.json().catch(() => ({}));
    const rawHasAny =
      Boolean(body?.use_department) ||
      Boolean(body?.use_session) ||
      Boolean(body?.use_semester) ||
      Boolean(body?.use_class) ||
      Boolean(body?.use_section);
    if (String(body?.hierarchy_type || '').toUpperCase() === 'CUSTOM' && !rawHasAny) {
      return NextResponse.json(
        { success: false, error: 'At least one academic dimension must remain enabled.' },
        { status: 400 }
      );
    }

    const resolved = buildAcademicConfigPayload(body);

    const upsertRes = await queryDb(
      `INSERT INTO website_academic_configs (
         website_id,
         hierarchy_type,
         primary_col,
         use_department,
         use_session,
         use_semester,
         use_class,
         use_section,
         require_department,
         require_session,
         require_semester,
         require_class,
         require_section,
         labels,
         updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, NOW())
       ON CONFLICT (website_id) DO UPDATE SET
         hierarchy_type = EXCLUDED.hierarchy_type,
         primary_col = EXCLUDED.primary_col,
         use_department = EXCLUDED.use_department,
         use_session = EXCLUDED.use_session,
         use_semester = EXCLUDED.use_semester,
         use_class = EXCLUDED.use_class,
         use_section = EXCLUDED.use_section,
         require_department = EXCLUDED.require_department,
         require_session = EXCLUDED.require_session,
         require_semester = EXCLUDED.require_semester,
         require_class = EXCLUDED.require_class,
         require_section = EXCLUDED.require_section,
         labels = EXCLUDED.labels,
         updated_at = NOW()
       RETURNING *`,
      [
        auth.website.id,
        resolved.hierarchy_type,
        resolved.primary_col,
        resolved.use_department,
        resolved.use_session,
        resolved.use_semester,
        resolved.use_class,
        resolved.use_section,
        resolved.require_department,
        resolved.require_session,
        resolved.require_semester,
        resolved.require_class,
        resolved.require_section,
        JSON.stringify(resolved.labels),
      ]
    );
    const savedConfig = normalizeAcademicConfig(upsertRes.rows[0]);
    await Promise.all([
      invalidateWebsiteCache(auth.website.id),
      invalidateWebsiteModulesCache(auth.website.id),
      invalidateInstitutionCache(auth.website.id),
    ]).catch(() => {});
    safeRevalidateWebsiteTags(auth.website.id);
    await Promise.all([
      setWebsiteAcademicConfigCache(auth.website.id, savedConfig),
      setWebsiteContextCache({
        websiteId: auth.website.id,
        academicConfig: savedConfig,
        domain: auth.website.domain || auth.website.custom_domain || auth.website.subdomain || null,
        subdomain: auth.website.subdomain || null,
        customDomain: auth.website.custom_domain || null,
        slug: auth.website.slug || null,
      }),
    ]).catch(() => {});
    return NextResponse.json({
      success: true,
      canEdit: true,
      config: savedConfig,
      message: 'Academic hierarchy configuration saved successfully.',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
