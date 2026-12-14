import { pool, query } from './db';

export const SEED_PACKAGES = [
  {
    name: 'Starter Academy',
    slug: 'starter-academy',
    short_description: 'Essential student records, public school portal, class routine, and counter tuition fees collection.',
    description: 'Designed for primary schools, coaching centers, and emerging private academies getting started with digital automation.',
    bdt_per_month: 2200.00,
    usd_per_month: 19.00,
    eur_per_month: 17.48,
    gbp_per_month: 15.01,
    aud_per_month: 28.88,
    cad_per_month: 26.22,
    discount_percentage: 15.00,
    max_students: 500,
    max_teachers: 30,
    max_staff: 15,
    max_storage_mb: 5120,
    is_available_student_panel: true,
    is_available_teacher_panel: true,
    is_available_staff_panel: true,
    is_available_officer_panel: false,
    is_available_applicant_panel: true,
    is_available_learner_panel: false,
    is_available_custom_domain: false,
    is_sms_allowed: false,
    monthly_sms_limit: 0,
    monthly_mail_limit: 500,
    is_course_allowed: false,
    max_courses: 0,
    grace_period: 3,
    sort_order: 1,
    is_popular: false,
    is_public: true,
    is_active: true,
    include_all_home: false,
    include_all_control: false,
  },
  {
    name: 'Pro School & Campus',
    slug: 'pro-school-campus',
    short_description: 'Full school ERP with CBT exams, online payment gateways, report cards, hostel, and digital library.',
    description: 'Comprehensive academic workstation suite for high schools, colleges, and madrasahs requiring automated marksheets and online fee gateways.',
    bdt_per_month: 5800.00,
    usd_per_month: 49.00,
    eur_per_month: 45.08,
    gbp_per_month: 38.71,
    aud_per_month: 74.48,
    cad_per_month: 67.62,
    discount_percentage: 20.00,
    max_students: 2500,
    max_teachers: 100,
    max_staff: 50,
    max_storage_mb: 20480,
    is_available_student_panel: true,
    is_available_teacher_panel: true,
    is_available_staff_panel: true,
    is_available_officer_panel: true,
    is_available_applicant_panel: true,
    is_available_learner_panel: true,
    is_available_custom_domain: true,
    is_sms_allowed: true,
    monthly_sms_limit: 1000,
    monthly_mail_limit: 5000,
    is_course_allowed: true,
    max_courses: 25,
    grace_period: 5,
    sort_order: 2,
    is_popular: true,
    is_public: true,
    is_active: true,
    include_all_home: true,
    include_all_control: false,
  },
  {
    name: 'Enterprise University Chain',
    slug: 'enterprise-university-chain',
    short_description: 'Unlimited capacity multi-campus suite with True LMS, live classes, biometric hardware sync, and custom domains (*.edu.bd).',
    description: 'Mission-critical institutional infrastructure with multi-campus routing, double-entry financial ledger, video streaming LMS, and dedicated SLA.',
    bdt_per_month: 11800.00,
    usd_per_month: 99.00,
    eur_per_month: 91.08,
    gbp_per_month: 78.21,
    aud_per_month: 150.48,
    cad_per_month: 136.62,
    discount_percentage: 25.00,
    max_students: 15000,
    max_teachers: 500,
    max_staff: 200,
    max_storage_mb: 102400,
    is_available_student_panel: true,
    is_available_teacher_panel: true,
    is_available_staff_panel: true,
    is_available_officer_panel: true,
    is_available_applicant_panel: true,
    is_available_learner_panel: true,
    is_available_custom_domain: true,
    is_sms_allowed: true,
    monthly_sms_limit: 10000,
    monthly_mail_limit: 25000,
    is_course_allowed: true,
    max_courses: 500,
    grace_period: 7,
    sort_order: 3,
    is_popular: false,
    is_public: true,
    is_active: true,
    include_all_home: true,
    include_all_control: true,
  },
];

export async function seedPackages(): Promise<{ success: boolean; packages_seeded: number }> {
  console.log('\n======================================================');
  console.log('6. SEEDING PACKAGES & LINKING HOME / CONTROL MODULES');
  console.log('======================================================');

  const [homeModsRes, ctrlModsRes] = await Promise.all([
    query('SELECT id, slug FROM website_home_modules ORDER BY display_order ASC, id ASC'),
    query('SELECT id, slug, category FROM website_control_modules ORDER BY category ASC, id ASC'),
  ]);

  const allHomeMods = homeModsRes.rows || [];
  const allCtrlMods = ctrlModsRes.rows || [];

  console.log(`-> Loaded ${allHomeMods.length} home modules and ${allCtrlMods.length} control modules for package allocation.`);

  let seededCount = 0;
  for (const pkg of SEED_PACKAGES) {
    const pkgRes = await query(
      `INSERT INTO packages (
         name, slug, short_description, description,
         bdt_per_month, usd_per_month, eur_per_month, gbp_per_month, aud_per_month, cad_per_month,
         discount_percentage,
         max_students, max_teachers, max_staff, max_storage_mb,
         is_available_student_panel, is_available_teacher_panel,
         is_available_staff_panel, is_available_officer_panel, is_available_applicant_panel, is_available_learner_panel,
         is_available_custom_domain,
         is_sms_allowed, monthly_sms_limit, monthly_mail_limit, is_course_allowed, max_courses,
         grace_period, sort_order, is_popular, is_public, is_active,
         updated_at
       ) VALUES (
         $1, $2, $3, $4,
         $5, $6, $7, $8, $9, $10,
         $11,
         $12, $13, $14, $15,
         $16, $17,
         $18, $19, $20, $21,
         $22,
         $23, $24, $25, $26, $27,
         $28, $29, $30, $31, $32,
         CURRENT_TIMESTAMP
       )
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         short_description = EXCLUDED.short_description,
         description = EXCLUDED.description,
         bdt_per_month = EXCLUDED.bdt_per_month,
         usd_per_month = EXCLUDED.usd_per_month,
         eur_per_month = EXCLUDED.eur_per_month,
         gbp_per_month = EXCLUDED.gbp_per_month,
         aud_per_month = EXCLUDED.aud_per_month,
         cad_per_month = EXCLUDED.cad_per_month,
         discount_percentage = EXCLUDED.discount_percentage,
         max_students = EXCLUDED.max_students,
         max_teachers = EXCLUDED.max_teachers,
         max_staff = EXCLUDED.max_staff,
         max_storage_mb = EXCLUDED.max_storage_mb,
         is_available_student_panel = EXCLUDED.is_available_student_panel,
         is_available_teacher_panel = EXCLUDED.is_available_teacher_panel,
         is_available_staff_panel = EXCLUDED.is_available_staff_panel,
         is_available_officer_panel = EXCLUDED.is_available_officer_panel,
         is_available_applicant_panel = EXCLUDED.is_available_applicant_panel,
         is_available_learner_panel = EXCLUDED.is_available_learner_panel,
         is_available_custom_domain = EXCLUDED.is_available_custom_domain,
         is_sms_allowed = EXCLUDED.is_sms_allowed,
         monthly_sms_limit = EXCLUDED.monthly_sms_limit,
         monthly_mail_limit = EXCLUDED.monthly_mail_limit,
         is_course_allowed = EXCLUDED.is_course_allowed,
         max_courses = EXCLUDED.max_courses,
         grace_period = EXCLUDED.grace_period,
         sort_order = EXCLUDED.sort_order,
         is_popular = EXCLUDED.is_popular,
         is_public = EXCLUDED.is_public,
         is_active = EXCLUDED.is_active,
         updated_at = CURRENT_TIMESTAMP
       RETURNING id, name, slug`,
      [
        pkg.name, pkg.slug, pkg.short_description, pkg.description,
        pkg.bdt_per_month, pkg.usd_per_month, pkg.eur_per_month, pkg.gbp_per_month, pkg.aud_per_month, pkg.cad_per_month,
        pkg.discount_percentage,
        pkg.max_students, pkg.max_teachers, pkg.max_staff, pkg.max_storage_mb,
        pkg.is_available_student_panel, pkg.is_available_teacher_panel,
        pkg.is_available_staff_panel ?? true,
        pkg.is_available_officer_panel ?? true,
        pkg.is_available_applicant_panel ?? true,
        pkg.is_available_learner_panel ?? true,
        pkg.is_available_custom_domain,
        pkg.is_sms_allowed, pkg.monthly_sms_limit, pkg.monthly_mail_limit, pkg.is_course_allowed, pkg.max_courses,
        pkg.grace_period, pkg.sort_order, pkg.is_popular, pkg.is_public, pkg.is_active
      ]
    );

    const packageId = pkgRes.rows[0].id;

    let homeToLink: any[] = [];
    if (pkg.include_all_home) {
      homeToLink = allHomeMods;
    } else {
      const starterSlugs = ['home', 'about', 'admission', 'contact', 'notices', 'policies', 'results', 'teachers', 'verify-student'];
      homeToLink = allHomeMods.filter((m: any) => starterSlugs.includes(m.slug));
    }

    for (const hm of homeToLink) {
      await query(
        `INSERT INTO package_home_modules (package_id, home_module_id)
         VALUES ($1, $2)
         ON CONFLICT (package_id, home_module_id) DO NOTHING`,
        [packageId, hm.id]
      );
    }

    let ctrlToLink: any[] = [];
    if (pkg.include_all_control) {
      ctrlToLink = allCtrlMods;
    } else if (pkg.slug === 'pro-school-campus') {
      ctrlToLink = allCtrlMods.filter((m: any) =>
        !['True LMS & Live Classes', 'Academic Progression', 'Security & Audit Logs'].includes(m.category)
      );
    } else {
      const allowedCategories = ['Student Information', 'Class & Routine', 'Fees & Accounting', 'Staff & System Settings'];
      if (pkg.is_available_teacher_panel) allowedCategories.push('Teacher Panel');
      if (pkg.is_available_student_panel) allowedCategories.push('Student Panel');
      ctrlToLink = allCtrlMods.filter((m: any) => allowedCategories.includes(m.category));
    }

    for (const cm of ctrlToLink) {
      await query(
        `INSERT INTO package_control_modules (package_id, control_module_id)
         VALUES ($1, $2)
         ON CONFLICT (package_id, control_module_id) DO NOTHING`,
        [packageId, cm.id]
      );
    }

    console.log(`✓ Package "${pkg.name}" configured: linked ${homeToLink.length} home modules and ${ctrlToLink.length} control modules.`);
    seededCount++;
  }

  return {
    success: true,
    packages_seeded: seededCount,
  };
}

if (typeof require !== 'undefined' && require.main === module) {
  seedPackages()
    .then((res) => {
      console.log('\nPackages successfully seeded!', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('\n✗ Error seeding packages:', err);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
