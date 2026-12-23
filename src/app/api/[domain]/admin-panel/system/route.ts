import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasAdminModulePermission, verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig, normalizeAcademicConfig } from 'src/lib/modules/academicConfig';
import { setWebsiteContextCache } from 'src/lib/redis/redisClient';
import { setWebsiteBaseCurrency } from 'src/lib/database/paymentGateways';
import { ensureWebsiteCustomThemeExtracted } from 'src/lib/themes/themeService';
import { normalizeLocale } from 'src/lib/i18n/dictionaries';
import { normalizeWebsiteFont } from 'src/lib/themes/fonts';
import { getWebsiteHeadcountUsageAndLimits } from 'src/lib/database/usageLimiter';

const SYSTEM_MODULES = ['system', 'settings', 'routine'];
const ACADEMIC_WRITE_MODULES = ['system', 'settings', 'routine', 'class-setup'];

async function verifyAdminAccess(request: any, context: any, action: any = 'view') {
  if (action === 'view') {
    return verifyAdminModuleAccess(request, context, SYSTEM_MODULES, 'view');
  }
  const editAuth = await verifyAdminModuleAccess(request, context, SYSTEM_MODULES, 'edit');
  if (!editAuth.error || editAuth.code !== 'PERMISSION_DENIED') {
    return editAuth;
  }
  return verifyAdminModuleAccess(request, context, SYSTEM_MODULES, 'create');
}

function resolveCanWrite(auth: any, modules: string[]): boolean {
  return Boolean(
    auth.isCreator ||
      hasAdminModulePermission(auth.adminSession, modules, 'edit') ||
      hasAdminModulePermission(auth.adminSession, modules, 'create')
  );
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const [siteRes, domainsRes, cachedAcademicConfig, modulesRes] = await Promise.all([
      queryDb(
        `SELECT w.*,
                s.id AS subscription_id,
                s.status AS subscription_status,
                s.billing_cycle AS subscription_billing_cycle,
                s.current_period_end AS subscription_period_end,
                COALESCE(s.package_id, p.id) AS package_id,
                COALESCE(NULLIF(s.package_name_snapshot, ''), p.name) AS package_name,
                COALESCE(s.max_students, (s.limits_snapshot->>'max_students')::int, p.max_students, 500) + COALESCE(s.addon_students, 0) AS package_max_students,
                COALESCE(s.max_teachers, (s.limits_snapshot->>'max_teachers')::int, p.max_teachers, 30) AS package_max_teachers,
                COALESCE(s.max_admins, (s.limits_snapshot->>'max_admins')::int, p.max_admins, 20) AS package_max_admins,
                COALESCE(s.max_officers, (s.limits_snapshot->>'max_officers')::int, p.max_officers, 10) AS package_max_officers,
                COALESCE(s.max_storage_mb, (s.limits_snapshot->>'max_storage_mb')::bigint, p.max_storage_mb, 5120) + COALESCE(s.addon_storage_mb, 0) AS package_max_storage_mb,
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
                COALESCE(s.features, CASE WHEN jsonb_typeof(s.limits_snapshot->'features') = 'array' THEN s.limits_snapshot->'features' ELSE NULL END, p.features, '[]'::jsonb) AS package_features
         FROM websites w
         LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id)
         LEFT JOIN packages p ON p.id = s.package_id
         WHERE w.id = $1
         ORDER BY (s.id = w.subscription_id) DESC, (s.status = 'active') DESC, s.id DESC
         LIMIT 1`,
        [websiteId]
      ),
      queryDb(`SELECT * FROM website_domains WHERE website_id = $1 ORDER BY is_primary DESC, id ASC`, [websiteId]),
      getWebsiteAcademicConfig(auth.website),
      Array.isArray(auth.website?.allowed_control_modules) && auth.website.allowed_control_modules.length > 0
        ? Promise.resolve({ rows: auth.website.allowed_control_modules })
        : queryDb(
            `SELECT cm.id, cm.slug, cm.name, cm.path, cm.category, cm.description, cm.icon
             FROM package_control_modules pcm
             JOIN website_control_modules cm ON cm.id = pcm.control_module_id
             JOIN websites w ON w.id = $1
             LEFT JOIN subscriptions s ON (s.id = w.subscription_id OR s.website_id = w.id)
             WHERE pcm.package_id = COALESCE(s.package_id, 1) AND cm.is_active = TRUE
             ORDER BY cm.display_order ASC, cm.id ASC`,
            [websiteId]
          ).catch(() => ({ rows: [] })),
    ]);

    if (siteRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    const website = siteRes.rows[0];
    const baseUrl = getWebsiteUrl(auth.website, request);
    const portals = {
      student: `${baseUrl}/auth/student`,
      teacher: `${baseUrl}/auth/access/teacher/login`,
      admin: `${baseUrl}/auth/access/admin/login`,
      officer: `${baseUrl}/auth/access/officer/login`,
    };

    const canEdit = resolveCanWrite(auth, SYSTEM_MODULES);
    const canEditAcademic = resolveCanWrite(auth, ACADEMIC_WRITE_MODULES);

    const primaryDomain = domainsRes.rows.find((d: any) => d.is_primary)?.domain || auth.website?.domain || null;
    const subDomain = domainsRes.rows.find((d: any) => d.domain_type === 'subdomain')?.domain || auth.website?.subdomain || website.slug || null;
    const customDomain = domainsRes.rows.find((d: any) => d.domain_type === 'custom_domain' || d.domain_type === 'custom')?.domain || auth.website?.custom_domain || null;

    const [headcount, normalizedConfig] = await Promise.all([
      getWebsiteHeadcountUsageAndLimits(websiteId),
      Promise.resolve(normalizeAcademicConfig(cachedAcademicConfig)),
    ]);

    const enrichedWebsite = {
      ...website,
      domain: primaryDomain,
      subdomain: subDomain,
      custom_domain: customDomain,
      package_max_students: headcount.maxStudents,
      package_max_teachers: headcount.maxTeachers,
      package_max_admins: headcount.maxAdmins,
      package_max_officers: headcount.maxOfficers,
      package_max_storage_mb: headcount.maxStorageMb,
      storage_used_mb: headcount.storageUsedMb,
      headcount,
    };

    await setWebsiteContextCache({
      websiteId,
      academicConfig: normalizedConfig,
      domain: primaryDomain,
      subdomain: subDomain,
      customDomain,
      slug: website.slug || null,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      website: enrichedWebsite,
      domains: domainsRes.rows,
      academicConfig: normalizedConfig,
      modules: modulesRes.rows || [],
      portals,
      permissions: {
        canEdit,
        canEditAcademic,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const {
      name,
      institution_type,
      eiin_number,
      currency,
      contact_email,
      contact_phone,
      address,
      facebook_url,
      twitter_url,
      instagram_url,
      youtube_url,
      linkedin_url,
      primary_color,
      secondary_color,
      theme_id,
      default_language,
      font_family,
      heading_font,
      logo,
      logo_id,
      favicon,
      favicon_id,
      is_maintenance_mode,
      maintenance_message,
    } = body;

    if (name !== undefined && !String(name).trim()) {
      return NextResponse.json({ success: false, error: 'Institution name cannot be empty.' }, { status: 400 });
    }
    if (contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(contact_email).trim())) {
      return NextResponse.json({ success: false, error: 'Please enter a valid contact email address.' }, { status: 400 });
    }

    const cleanCurrency = currency !== undefined && String(currency).trim()
      ? String(currency).trim().toUpperCase()
      : null;
    const nextLang = default_language !== undefined && String(default_language).trim()
      ? normalizeLocale(default_language)
      : null;
    const nextBodyFont = font_family !== undefined ? normalizeWebsiteFont(font_family, 'Inter') : null;
    const nextHeadingFont = heading_font !== undefined ? normalizeWebsiteFont(heading_font, nextBodyFont || 'Inter') : null;
    const parsedThemeId = theme_id ? Number(theme_id) : null;

    const updateRes = await queryDb(
      `UPDATE websites
       SET name = COALESCE($1, name),
           institution_type = COALESCE($2, institution_type),
           eiin_number = COALESCE($3, eiin_number),
           currency = COALESCE($4, currency),
           contact_email = COALESCE($5, contact_email),
           contact_phone = COALESCE($6, contact_phone),
           address = COALESCE($7, address),
           facebook_url = COALESCE($8, facebook_url),
           twitter_url = COALESCE($9, twitter_url),
           instagram_url = COALESCE($10, instagram_url),
           youtube_url = COALESCE($11, youtube_url),
           linkedin_url = COALESCE($12, linkedin_url),
           primary_color = COALESCE($13, primary_color),
           secondary_color = COALESCE($14, secondary_color),
           theme_id = COALESCE($15, theme_id),
           default_language = COALESCE($16, default_language),
           font_family = COALESCE($17, font_family),
           heading_font = COALESCE($18, heading_font),
           logo = CASE WHEN $19::text IS NOT NULL THEN $19::text ELSE logo END,
           logo_id = CASE WHEN $20::text IS NOT NULL THEN $20::text ELSE logo_id END,
           favicon = CASE WHEN $21::text IS NOT NULL THEN $21::text ELSE favicon END,
           favicon_id = CASE WHEN $22::text IS NOT NULL THEN $22::text ELSE favicon_id END,
           is_maintenance_mode = CASE WHEN $23::text IS NOT NULL THEN $24::boolean ELSE is_maintenance_mode END,
           maintenance_message = COALESCE($25, maintenance_message),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $26
       RETURNING *`,
      [
        name ? String(name).trim() : null,
        institution_type ? String(institution_type).trim() : null,
        eiin_number !== undefined ? String(eiin_number).trim() : null,
        cleanCurrency,
        contact_email !== undefined ? String(contact_email).trim() : null,
        contact_phone !== undefined ? String(contact_phone).trim() : null,
        address !== undefined ? String(address).trim() : null,
        facebook_url !== undefined ? String(facebook_url).trim() : null,
        twitter_url !== undefined ? String(twitter_url).trim() : null,
        instagram_url !== undefined ? String(instagram_url).trim() : null,
        youtube_url !== undefined ? String(youtube_url).trim() : null,
        linkedin_url !== undefined ? String(linkedin_url).trim() : null,
        primary_color ? String(primary_color).trim() : null,
        secondary_color ? String(secondary_color).trim() : null,
        parsedThemeId,
        nextLang,
        nextBodyFont,
        nextHeadingFont,
        logo !== undefined ? logo : null,
        logo_id !== undefined ? logo_id : null,
        favicon !== undefined ? favicon : null,
        favicon_id !== undefined ? favicon_id : null,
        is_maintenance_mode !== undefined ? 'set' : null,
        Boolean(is_maintenance_mode),
        maintenance_message !== undefined ? String(maintenance_message).trim() : null,
        auth.website.id,
      ]
    );

    if (parsedThemeId && updateRes.rows[0]?.creator_id) {
      await ensureWebsiteCustomThemeExtracted({
        websiteId: Number(auth.website.id),
        creatorId: Number(updateRes.rows[0].creator_id),
        themeId: parsedThemeId,
      }).catch(() => {});
    }

    if (cleanCurrency) {
      await setWebsiteBaseCurrency(auth.website.id, cleanCurrency).catch(() => {});
    }

    await invalidateWebsiteCache(auth.website.id);
    const updatedWebsite = updateRes.rows[0];
    let latestAcademicConfig = auth.website?.academic_config || null;
    if (!latestAcademicConfig) {
      latestAcademicConfig = await getWebsiteAcademicConfig(auth.website.id).catch(() => null);
    }
    await setWebsiteContextCache({
      websiteId: auth.website.id,
      academicConfig: latestAcademicConfig,
      domain: auth.website?.domain || auth.website?.custom_domain || auth.website?.subdomain || null,
      subdomain: auth.website?.subdomain || updatedWebsite?.slug || null,
      customDomain: auth.website?.custom_domain || null,
      slug: updatedWebsite?.slug || auth.website?.slug || null,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      website: updatedWebsite,
      message: 'System configuration updated successfully.',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
