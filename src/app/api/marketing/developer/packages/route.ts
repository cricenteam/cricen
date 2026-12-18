import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { requireDeveloperPermission } from 'src/lib/middleware/developer';
import { invalidatePackagesCache, invalidatePackageModulesCache } from 'src/lib/redis/redisClient';
import { clearWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { generateUniquePackageSlug, syncPackageFeatures } from 'src/lib/packages/packageFeatures';
async function fetchPackageById(id: any) {
    const res = await queryDb(`SELECT p.*,
            COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'id', pf.id,
                    'package_id', pf.package_id,
                    'title', pf.title,
                    'slug', pf.slug,
                    'display_order', pf.display_order,
                    'is_active', pf.is_active
                  ) ORDER BY pf.display_order ASC, pf.id ASC
                )
                FROM package_features pf
                WHERE pf.package_id = p.id
              ),
              '[]'::json
            ) AS package_features,
            COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'id', hm.id,
                    'name', hm.name,
                    'slug', hm.slug,
                    'path', hm.path,
                    'category', hm.category,
                    'description', hm.description,
                    'icon', hm.icon,
                    'is_active', hm.is_active
                  ) ORDER BY hm.display_order ASC, hm.id ASC
                )
                FROM package_home_modules phm
                JOIN website_home_modules hm ON phm.home_module_id = hm.id
                WHERE phm.package_id = p.id
              ),
              '[]'::json
            ) AS home_modules,
            COALESCE(
              (
                SELECT json_agg(phm.home_module_id ORDER BY phm.home_module_id ASC)
                FROM package_home_modules phm
                WHERE phm.package_id = p.id
              ),
              '[]'::json
            ) AS home_module_ids,
            COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'id', cm.id,
                    'name', cm.name,
                    'slug', cm.slug,
                    'path', cm.path,
                    'category', cm.category,
                    'description', cm.description,
                    'icon', cm.icon,
                    'is_active', cm.is_active
                  ) ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC
                )
                FROM package_control_modules pcm
                JOIN website_control_modules cm ON pcm.control_module_id = cm.id
                WHERE pcm.package_id = p.id
              ),
              '[]'::json
            ) AS control_modules,
            COALESCE(
              (
                SELECT json_agg(pcm.control_module_id ORDER BY pcm.control_module_id ASC)
                FROM package_control_modules pcm
                WHERE pcm.package_id = p.id
              ),
              '[]'::json
            ) AS control_module_ids
     FROM packages p
     WHERE p.id = $1
     LIMIT 1`, [Number(id)]);
    return res.rows[0] || null;
}
export async function GET(request: any) {
    try {
        const auth = await requireDeveloperPermission(request, ['packages', 'package'], 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.error || auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const [homeModsRes, controlModsRes] = await Promise.all([
            queryDb('SELECT * FROM website_home_modules WHERE is_active = TRUE ORDER BY display_order ASC, id ASC').catch(() => ({ rows: [] })),
            queryDb('SELECT * FROM website_control_modules WHERE is_active = TRUE ORDER BY category ASC, display_order ASC, id ASC').catch(() => ({ rows: [] })),
        ]);
        if (id) {
            const record = await fetchPackageById(id);
            if (!record) {
                return NextResponse.json({ success: false, error: 'Package not found' }, { status: 404 });
            }
            return NextResponse.json({
                success: true,
                record,
                package: record,
                available_home_modules: homeModsRes.rows,
                available_control_modules: controlModsRes.rows,
            });
        }
        const res = await queryDb(`SELECT p.*,
              COALESCE(
                (
                  SELECT json_agg(
                    json_build_object(
                      'id', pf.id,
                      'package_id', pf.package_id,
                      'title', pf.title,
                      'slug', pf.slug,
                      'display_order', pf.display_order,
                      'is_active', pf.is_active
                    ) ORDER BY pf.display_order ASC, pf.id ASC
                  )
                  FROM package_features pf
                  WHERE pf.package_id = p.id
                ),
                '[]'::json
              ) AS package_features,
              COALESCE(
                (
                  SELECT json_agg(
                    json_build_object(
                      'id', hm.id,
                      'name', hm.name,
                      'slug', hm.slug,
                      'path', hm.path,
                      'category', hm.category,
                      'description', hm.description,
                      'icon', hm.icon,
                      'is_active', hm.is_active
                    ) ORDER BY hm.display_order ASC, hm.id ASC
                  )
                  FROM package_home_modules phm
                  JOIN website_home_modules hm ON phm.home_module_id = hm.id
                  WHERE phm.package_id = p.id
                ),
                '[]'::json
              ) AS home_modules,
              COALESCE(
                (
                  SELECT json_agg(phm.home_module_id ORDER BY phm.home_module_id ASC)
                  FROM package_home_modules phm
                  WHERE phm.package_id = p.id
                ),
                '[]'::json
              ) AS home_module_ids,
              COALESCE(
                (
                  SELECT json_agg(
                    json_build_object(
                      'id', cm.id,
                      'name', cm.name,
                      'slug', cm.slug,
                      'path', cm.path,
                      'category', cm.category,
                      'description', cm.description,
                      'icon', cm.icon,
                      'is_active', cm.is_active
                    ) ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC
                  )
                  FROM package_control_modules pcm
                  JOIN website_control_modules cm ON pcm.control_module_id = cm.id
                  WHERE pcm.package_id = p.id
                ),
                '[]'::json
              ) AS control_modules,
              COALESCE(
                (
                  SELECT json_agg(pcm.control_module_id ORDER BY pcm.control_module_id ASC)
                  FROM package_control_modules pcm
                  WHERE pcm.package_id = p.id
                ),
                '[]'::json
              ) AS control_module_ids
       FROM packages p
       ORDER BY p.sort_order ASC, COALESCE(p.bdt_per_month, p.usd_per_month, 0) ASC, p.id ASC`).catch(() => ({ rows: [] }));
        return NextResponse.json({
            success: true,
            table: 'packages',
            records: res.rows,
            available_home_modules: homeModsRes.rows,
            available_control_modules: controlModsRes.rows,
        });
    }
    catch (error: any) {
        console.error('Error fetching packages:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const auth = await requireDeveloperPermission(request, ['packages', 'package'], 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.error || auth.message || 'Access denied' }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const data = body.data || body;
        const name = (data.name || '').trim() || 'Untitled Package';
        const slug = await generateUniquePackageSlug(name);
        const shortDescription = (data.short_description || '').trim();
        const tagline = (data.tagline || '').trim();
        const description = (data.description || '').trim();
        const bdtPerMonth = Math.max(0, Number(data.bdt_per_month !== undefined ? data.bdt_per_month : (data.monthly_price_bdt ?? 0)) || 0);
        const usdPerMonth = Math.max(0, Number(data.usd_per_month !== undefined ? data.usd_per_month : (data.monthly_price_usd ?? data.monthly_price ?? 0)) || 0);
        const eurPerMonth = Math.max(0, Number(data.eur_per_month !== undefined ? data.eur_per_month : (usdPerMonth * 0.92)) || 0);
        const gbpPerMonth = Math.max(0, Number(data.gbp_per_month !== undefined ? data.gbp_per_month : (usdPerMonth * 0.79)) || 0);
        const audPerMonth = Math.max(0, Number(data.aud_per_month !== undefined ? data.aud_per_month : (usdPerMonth * 1.52)) || 0);
        const cadPerMonth = Math.max(0, Number(data.cad_per_month !== undefined ? data.cad_per_month : (usdPerMonth * 1.38)) || 0);
        const discountPercentage = Math.min(100, Math.max(0, Number(data.discount_percentage) || 0));
        const maxStudents = data.max_students !== undefined ? Math.max(0, Number(data.max_students)) : 500;
        const maxTeachers = data.max_teachers !== undefined ? Math.max(0, Number(data.max_teachers)) : 30;
        const maxStaff = data.max_staff !== undefined ? Math.max(0, Number(data.max_staff)) : 20;
        const maxOfficers = data.max_officers !== undefined ? Math.max(0, Number(data.max_officers)) : 10;
        const maxStorageMb = data.max_storage_mb !== undefined ? Math.max(100, Number(data.max_storage_mb)) : 5120;
        const isAvailableStudentPanel = data.is_available_student_panel !== undefined ? Boolean(data.is_available_student_panel) : true;
        const isAvailableTeacherPanel = data.is_available_teacher_panel !== undefined ? Boolean(data.is_available_teacher_panel) : true;
        const isAvailableStaffPanel = data.is_available_staff_panel !== undefined ? Boolean(data.is_available_staff_panel) : true;
        const isAvailableOfficerPanel = data.is_available_officer_panel !== undefined ? Boolean(data.is_available_officer_panel) : true;
        const isAvailableApplicantPanel = data.is_available_applicant_panel !== undefined ? Boolean(data.is_available_applicant_panel) : true;
        const isAvailableLearnerPanel = data.is_available_learner_panel !== undefined ? Boolean(data.is_available_learner_panel) : true;
        const isAvailableCustomDomain = data.is_available_custom_domain !== undefined ? Boolean(data.is_available_custom_domain) : false;
        const isSmsAllowed = data.is_sms_allowed !== undefined ? Boolean(data.is_sms_allowed) : false;
        const monthlySmsLimit = isSmsAllowed ? Math.max(0, Number(data.monthly_sms_limit ?? 0) || 0) : 0;
        const monthlyMailLimit = data.monthly_mail_limit !== undefined ? Math.max(0, Number(data.monthly_mail_limit) || 0) : 1000;
        const isCourseAllowed = data.is_course_allowed !== undefined ? Boolean(data.is_course_allowed) : false;
        const maxCourses = isCourseAllowed ? Math.max(0, Number(data.max_courses ?? 0) || 0) : 0;
        const isPopular = Boolean(data.is_popular);
        const isPublic = data.is_public !== undefined ? Boolean(data.is_public) : true;
        const isActive = data.is_active !== undefined ? Boolean(data.is_active) : true;
        const isTrial = Boolean(data.is_trial);
        const isPaymentGatewayAllowed = data.is_payment_gateway_allowed !== undefined
            ? Boolean(data.is_payment_gateway_allowed)
            : !isTrial;
        const trialDays = isTrial ? Math.max(1, Number(data.trial_days ?? 14) || 14) : Math.max(0, Number(data.trial_days ?? 0) || 0);
        const gracePeriod = data.grace_period !== undefined ? Math.max(0, Number(data.grace_period)) : 3;
        const sortOrder = Number(data.sort_order) || 0;
        const rawFeaturesInput = data.package_features !== undefined ? data.package_features : data.features;
        const features = '[]';
        let homeModuleIds: any[] = [];
        if (Array.isArray(data.home_module_ids)) {
            homeModuleIds = data.home_module_ids.map(Number).filter((n: any) => !isNaN(n) && n > 0);
        }
        else if (Array.isArray(data.home_modules)) {
            homeModuleIds = data.home_modules
                .map((m: any) => (typeof m === 'object' && m !== null ? Number(m.id) : Number(m)))
                .filter((n: any) => !isNaN(n) && n > 0);
        }
        let controlModuleIds: any[] = [];
        if (Array.isArray(data.control_module_ids)) {
            controlModuleIds = data.control_module_ids.map(Number).filter((n: any) => !isNaN(n) && n > 0);
        }
        else if (Array.isArray(data.control_modules)) {
            controlModuleIds = data.control_modules
                .map((m: any) => (typeof m === 'object' && m !== null ? Number(m.id) : Number(m)))
                .filter((n: any) => !isNaN(n) && n > 0);
        }
        if (homeModuleIds.length === 0 || controlModuleIds.length === 0) {
            return NextResponse.json({
                success: false,
                error: 'Package must have at least one home module and one control module attached.',
            }, { status: 400 });
        }
        const res = await queryDb(`INSERT INTO packages (
        name, slug, short_description, tagline, description,
        bdt_per_month, usd_per_month, eur_per_month, gbp_per_month, aud_per_month, cad_per_month,
        discount_percentage,
        max_students, max_teachers, max_staff, max_officers, max_storage_mb,
        is_available_student_panel, is_available_teacher_panel,
        is_available_staff_panel, is_available_officer_panel, is_available_applicant_panel, is_available_learner_panel,
        is_available_custom_domain,
        is_sms_allowed, monthly_sms_limit, monthly_mail_limit, is_course_allowed, max_courses,
        is_payment_gateway_allowed,
        features, is_popular, is_public, is_active, is_trial, trial_days, grace_period, sort_order
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10, $11,
        $12,
        $13, $14, $15, $16, $17,
        $18, $19,
        $20, $21, $22, $23,
        $24,
        $25, $26, $27, $28, $29,
        $30,
        $31::jsonb, $32, $33, $34, $35, $36, $37, $38
      )
      RETURNING *`, [
            name, slug, shortDescription, tagline, description,
            isTrial ? 0 : bdtPerMonth,
            isTrial ? 0 : usdPerMonth,
            isTrial ? 0 : eurPerMonth,
            isTrial ? 0 : gbpPerMonth,
            isTrial ? 0 : audPerMonth,
            isTrial ? 0 : cadPerMonth,
            discountPercentage,
            maxStudents, maxTeachers, maxStaff, maxOfficers, maxStorageMb,
            isAvailableStudentPanel, isAvailableTeacherPanel,
            isAvailableStaffPanel, isAvailableOfficerPanel, isAvailableApplicantPanel, isAvailableLearnerPanel,
            isAvailableCustomDomain,
            isSmsAllowed, monthlySmsLimit, monthlyMailLimit, isCourseAllowed, maxCourses,
            isPaymentGatewayAllowed,
            features, isPopular, isPublic, isActive, isTrial, trialDays, gracePeriod, sortOrder
        ]);
        const newPackage = res.rows[0];
        if (homeModuleIds.length > 0) {
            await queryDb(`INSERT INTO package_home_modules (package_id, home_module_id)
         SELECT $1, unnest($2::bigint[])
         ON CONFLICT (package_id, home_module_id) DO NOTHING`, [newPackage.id, homeModuleIds]).catch((e: any) => console.warn('Error linking package_home_module batch:', e.message));
        }
        if (controlModuleIds.length > 0) {
            await queryDb(`INSERT INTO package_control_modules (package_id, control_module_id)
         SELECT $1, unnest($2::bigint[])
         ON CONFLICT (package_id, control_module_id) DO NOTHING`, [newPackage.id, controlModuleIds]).catch((e: any) => console.warn('Error linking package_control_module batch:', e.message));
        }
        if (rawFeaturesInput !== undefined) {
            await syncPackageFeatures(newPackage.id, rawFeaturesInput);
        }
        const fullPackage = await fetchPackageById(newPackage.id);
        await invalidatePackagesCache();
        return NextResponse.json({
            success: true,
            message: 'Package created successfully',
            record: fullPackage || newPackage,
            package: fullPackage || newPackage,
        }, { status: 201 });
    }
    catch (error: any) {
        console.error('Error processing package POST request:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function PUT(request: any) {
    try {
        const auth = await requireDeveloperPermission(request, ['packages', 'package'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.error || auth.message || 'Access denied' }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id') || body.id || body.packageId || body.data?.id;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Package ID is required' }, { status: 400 });
        }
        const existingRes = await queryDb('SELECT * FROM packages WHERE id = $1', [Number(id)]);
        if (existingRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Package not found' }, { status: 404 });
        }
        const current = existingRes.rows[0];
        const data = body.data || body;
        const name = data.name !== undefined ? (data.name || '').trim() : current.name;
        if (!name) {
            return NextResponse.json({ success: false, error: 'Package name cannot be empty' }, { status: 400 });
        }
        let slug = current.slug;
        if (name && name !== current.name) {
            slug = await generateUniquePackageSlug(name, Number(id));
        }
        const shortDescription = data.short_description !== undefined ? data.short_description : current.short_description;
        const tagline = data.tagline !== undefined ? (data.tagline || '').trim() : (current.tagline || '');
        const description = data.description !== undefined ? data.description : current.description;
        const bdtPerMonth = data.bdt_per_month !== undefined
            ? Math.max(0, Number(data.bdt_per_month) || 0)
            : Number(current.bdt_per_month ?? 0);
        const usdPerMonth = data.usd_per_month !== undefined
            ? Math.max(0, Number(data.usd_per_month) || 0)
            : Number(current.usd_per_month ?? 0);
        const eurPerMonth = data.eur_per_month !== undefined
            ? Math.max(0, Number(data.eur_per_month) || 0)
            : Number(current.eur_per_month ?? (usdPerMonth * 0.92));
        const gbpPerMonth = data.gbp_per_month !== undefined
            ? Math.max(0, Number(data.gbp_per_month) || 0)
            : Number(current.gbp_per_month ?? (usdPerMonth * 0.79));
        const audPerMonth = data.aud_per_month !== undefined
            ? Math.max(0, Number(data.aud_per_month) || 0)
            : Number(current.aud_per_month ?? (usdPerMonth * 1.52));
        const cadPerMonth = data.cad_per_month !== undefined
            ? Math.max(0, Number(data.cad_per_month) || 0)
            : Number(current.cad_per_month ?? (usdPerMonth * 1.38));
        const discountPercentage = data.discount_percentage !== undefined
            ? Math.min(100, Math.max(0, Number(data.discount_percentage) || 0))
            : Number(current.discount_percentage || 0);
        const maxStudents = data.max_students !== undefined
            ? Math.max(0, Number(data.max_students))
            : (current.max_students ?? 500);
        const maxTeachers = data.max_teachers !== undefined
            ? Math.max(0, Number(data.max_teachers))
            : (current.max_teachers ?? 30);
        const maxStaff = data.max_staff !== undefined
            ? Math.max(0, Number(data.max_staff))
            : (current.max_staff ?? 20);
        const maxOfficers = data.max_officers !== undefined
            ? Math.max(0, Number(data.max_officers))
            : (current.max_officers ?? 10);
        const maxStorageMb = data.max_storage_mb !== undefined
            ? Math.max(100, Number(data.max_storage_mb))
            : (current.max_storage_mb || 5120);
        const isAvailableStudentPanel = data.is_available_student_panel !== undefined
            ? Boolean(data.is_available_student_panel)
            : (current.is_available_student_panel !== undefined ? Boolean(current.is_available_student_panel) : true);
        const isAvailableTeacherPanel = data.is_available_teacher_panel !== undefined
            ? Boolean(data.is_available_teacher_panel)
            : (current.is_available_teacher_panel !== undefined ? Boolean(current.is_available_teacher_panel) : true);
        const isAvailableStaffPanel = data.is_available_staff_panel !== undefined
            ? Boolean(data.is_available_staff_panel)
            : (current.is_available_staff_panel !== undefined ? Boolean(current.is_available_staff_panel) : true);
        const isAvailableOfficerPanel = data.is_available_officer_panel !== undefined
            ? Boolean(data.is_available_officer_panel)
            : (current.is_available_officer_panel !== undefined ? Boolean(current.is_available_officer_panel) : true);
        const isAvailableApplicantPanel = data.is_available_applicant_panel !== undefined
            ? Boolean(data.is_available_applicant_panel)
            : (current.is_available_applicant_panel !== undefined ? Boolean(current.is_available_applicant_panel) : true);
        const isAvailableLearnerPanel = data.is_available_learner_panel !== undefined
            ? Boolean(data.is_available_learner_panel)
            : (current.is_available_learner_panel !== undefined ? Boolean(current.is_available_learner_panel) : true);
        const isAvailableCustomDomain = data.is_available_custom_domain !== undefined
            ? Boolean(data.is_available_custom_domain)
            : (current.is_available_custom_domain !== undefined ? Boolean(current.is_available_custom_domain) : false);
        const isSmsAllowed = data.is_sms_allowed !== undefined
            ? Boolean(data.is_sms_allowed)
            : Boolean(current.is_sms_allowed);
        const monthlySmsLimit = data.monthly_sms_limit !== undefined
            ? (isSmsAllowed ? Math.max(0, Number(data.monthly_sms_limit) || 0) : 0)
            : (isSmsAllowed ? Number(current.monthly_sms_limit ?? 0) : 0);
        const monthlyMailLimit = data.monthly_mail_limit !== undefined
            ? Math.max(0, Number(data.monthly_mail_limit) || 0)
            : Number(current.monthly_mail_limit ?? 1000);
        const isCourseAllowed = data.is_course_allowed !== undefined
            ? Boolean(data.is_course_allowed)
            : Boolean(current.is_course_allowed);
        const maxCourses = data.max_courses !== undefined
            ? (isCourseAllowed ? Math.max(0, Number(data.max_courses) || 0) : 0)
            : (isCourseAllowed ? Number(current.max_courses ?? 0) : 0);
        const isPopular = data.is_popular !== undefined ? Boolean(data.is_popular) : Boolean(current.is_popular);
        const isPublic = data.is_public !== undefined ? Boolean(data.is_public) : (current.is_public !== undefined ? Boolean(current.is_public) : true);
        const isActive = data.is_active !== undefined ? Boolean(data.is_active) : Boolean(current.is_active);
        const isTrial = data.is_trial !== undefined ? Boolean(data.is_trial) : Boolean(current.is_trial);
        const isPaymentGatewayAllowed = data.is_payment_gateway_allowed !== undefined
            ? Boolean(data.is_payment_gateway_allowed)
            : (current.is_payment_gateway_allowed !== false);
        const trialDays = data.trial_days !== undefined
            ? (isTrial ? Math.max(1, Number(data.trial_days) || 14) : Math.max(0, Number(data.trial_days) || 0))
            : (isTrial ? Math.max(1, Number(current.trial_days ?? 14) || 14) : Math.max(0, Number(current.trial_days ?? 0) || 0));
        const gracePeriod = data.grace_period !== undefined ? Math.max(0, Number(data.grace_period)) : (current.grace_period !== undefined ? Number(current.grace_period) : 3);
        const sortOrder = data.sort_order !== undefined ? Number(data.sort_order) || 0 : (current.sort_order || 0);
        let featuresJson = current.features ? JSON.stringify(current.features) : '[]';
        if (data.features !== undefined) {
            featuresJson = Array.isArray(data.features)
                ? JSON.stringify(data.features)
                : (typeof data.features === 'object' && data.features !== null ? JSON.stringify(data.features) : '[]');
        }
        await queryDb(`UPDATE packages
       SET name = $1,
           slug = $2,
           short_description = $3,
           tagline = $4,
           description = $5,
           bdt_per_month = $6,
           usd_per_month = $7,
           eur_per_month = $8,
           gbp_per_month = $9,
           aud_per_month = $10,
           cad_per_month = $11,
           discount_percentage = $12,
           max_students = $13,
           max_teachers = $14,
           max_staff = $15,
           max_officers = $16,
           max_storage_mb = $17,
           is_available_student_panel = $18,
           is_available_teacher_panel = $19,
           is_available_staff_panel = $20,
           is_available_officer_panel = $21,
           is_available_applicant_panel = $22,
           is_available_learner_panel = $23,
           is_available_custom_domain = $24,
           is_sms_allowed = $25,
           monthly_sms_limit = $26,
           monthly_mail_limit = $27,
           is_course_allowed = $28,
           max_courses = $29,
           is_payment_gateway_allowed = $30,
           features = $31::jsonb,
           is_popular = $32,
           is_public = $33,
           is_active = $34,
           is_trial = $35,
           trial_days = $36,
           grace_period = $37,
           sort_order = $38,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $39`, [
            name, slug, shortDescription, tagline, description,
            isTrial ? 0 : bdtPerMonth,
            isTrial ? 0 : usdPerMonth,
            isTrial ? 0 : eurPerMonth,
            isTrial ? 0 : gbpPerMonth,
            isTrial ? 0 : audPerMonth,
            isTrial ? 0 : cadPerMonth,
            discountPercentage,
            maxStudents, maxTeachers, maxStaff, maxOfficers, maxStorageMb,
            isAvailableStudentPanel, isAvailableTeacherPanel,
            isAvailableStaffPanel, isAvailableOfficerPanel, isAvailableApplicantPanel, isAvailableLearnerPanel,
            isAvailableCustomDomain,
            isSmsAllowed, monthlySmsLimit, monthlyMailLimit, isCourseAllowed, maxCourses,
            isPaymentGatewayAllowed,
            featuresJson, isPopular, isPublic, isActive, isTrial, trialDays, gracePeriod, sortOrder,
            Number(id)
        ]);
        if (data.home_module_ids !== undefined || data.home_modules !== undefined) {
            let homeIds: any[] = [];
            if (Array.isArray(data.home_module_ids)) {
                homeIds = data.home_module_ids.map(Number).filter((n: any) => !isNaN(n) && n > 0);
            }
            else if (Array.isArray(data.home_modules)) {
                homeIds = data.home_modules
                    .map((m: any) => (typeof m === 'object' && m !== null ? Number(m.id) : Number(m)))
                    .filter((n: any) => !isNaN(n) && n > 0);
            }
            if (homeIds.length === 0) {
                return NextResponse.json({ success: false, error: 'Package must have at least one home module attached.' }, { status: 400 });
            }
            await queryDb('DELETE FROM package_home_modules WHERE package_id = $1', [Number(id)]).catch(() => { });
            await queryDb(`INSERT INTO package_home_modules (package_id, home_module_id)
         SELECT $1, unnest($2::bigint[])
         ON CONFLICT (package_id, home_module_id) DO NOTHING`, [Number(id), homeIds]).catch((e: any) => console.warn('Error linking package_home_module batch:', e.message));
        }
        if (data.control_module_ids !== undefined || data.control_modules !== undefined) {
            let controlIds: any[] = [];
            if (Array.isArray(data.control_module_ids)) {
                controlIds = data.control_module_ids.map(Number).filter((n: any) => !isNaN(n) && n > 0);
            }
            else if (Array.isArray(data.control_modules)) {
                controlIds = data.control_modules
                    .map((m: any) => (typeof m === 'object' && m !== null ? Number(m.id) : Number(m)))
                    .filter((n: any) => !isNaN(n) && n > 0);
            }
            if (controlIds.length === 0) {
                return NextResponse.json({ success: false, error: 'Package must have at least one control module attached.' }, { status: 400 });
            }
            await queryDb('DELETE FROM package_control_modules WHERE package_id = $1', [Number(id)]).catch(() => { });
            await queryDb(`INSERT INTO package_control_modules (package_id, control_module_id)
         SELECT $1, unnest($2::bigint[])
         ON CONFLICT (package_id, control_module_id) DO NOTHING`, [Number(id), controlIds]).catch((e: any) => console.warn('Error linking package_control_module batch:', e.message));
        }
        if (data.package_features !== undefined || data.features !== undefined) {
            const rawFeatList = data.package_features !== undefined ? data.package_features : data.features;
            await syncPackageFeatures(Number(id), rawFeatList);
        }
        const fullPackage = await fetchPackageById(Number(id));
        await Promise.all([invalidatePackagesCache(), invalidatePackageModulesCache(Number(id)), clearWebsiteCache()]);
        return NextResponse.json({
            success: true,
            message: 'Package updated successfully',
            record: fullPackage,
            package: fullPackage,
        });
    }
    catch (error: any) {
        console.error('Error updating package PUT:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function DELETE(request: any) {
    try {
        const auth = await requireDeveloperPermission(request, ['packages', 'package'], 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.error || auth.message || 'Access denied' }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        let id = searchParams.get('id') || searchParams.get('packageId');
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = body.id || body.packageId;
        }
        if (!id) {
            return NextResponse.json({ success: false, error: 'Package ID is required' }, { status: 400 });
        }
        const res = await queryDb('DELETE FROM packages WHERE id = $1 RETURNING id, name', [Number(id)]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Package not found or already deleted' }, { status: 404 });
        }
        await Promise.all([invalidatePackagesCache(), invalidatePackageModulesCache(Number(id))]);
        return NextResponse.json({ success: true, message: 'Package deleted successfully', deleted: res.rows[0] });
    }
    catch (error: any) {
        console.error('Error deleting package:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PATCH(request: any) {
    try {
        const auth = await requireDeveloperPermission(request, ['packages', 'package'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.error || auth.message || 'Access denied' }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const id = body.id || body.packageId;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Package ID is required' }, { status: 400 });
        }
        const res = await queryDb(`UPDATE packages
       SET is_active = NOT is_active, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`, [Number(id)]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Package not found' }, { status: 404 });
        }
        await invalidatePackagesCache();
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        console.error('Error toggling package status:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
