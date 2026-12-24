export function normalizePackageLimit(
  val: any,
  defaultIfMissing: number | null = null
): number | null {
  if (val === undefined) return defaultIfMissing;
  if (val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return defaultIfMissing;
  if (num < 0) return -1;
  return num;
}

export function isUnlimitedLimit(val: any): boolean {
  if (val === null || val === undefined || val === '') return true;
  const num = Number(val);
  return Number.isFinite(num) && num < 0;
}

export function formatPackageLimitCount(val: any, unit = ''): string {
  if (isUnlimitedLimit(val)) {
    return unit ? `Unlimited ${unit}` : 'Unlimited';
  }
  const formatted = Math.max(0, Number(val || 0)).toLocaleString();
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatPackageStorage(mb: any): string {
  if (isUnlimitedLimit(mb)) return 'Unlimited';
  const num = Number(mb || 0);
  if (num <= 0) return '0 MB';
  if (num >= 1024) {
    return num % 1024 === 0 ? `${num / 1024} GB` : `${(num / 1024).toFixed(1)} GB`;
  }
  return `${num} MB`;
}

export function formatPackageRecord(p: any) {
  if (!p) return null;

  let features: any[] = [];
  if (Array.isArray(p.features)) {
    features = p.features;
  } else if (typeof p.features === 'string') {
    try {
      const parsed = JSON.parse(p.features);
      features = Array.isArray(parsed) ? parsed : [];
    } catch {
      features = [];
    }
  }

  const maxStudents = normalizePackageLimit(p.max_students, 500);
  const maxTeachers = normalizePackageLimit(p.max_teachers, 30);
  const maxAdmins = normalizePackageLimit(p.max_admins, 20);
  const maxOfficers = normalizePackageLimit(p.max_officers, 10);
  const maxStorageMb = normalizePackageLimit(p.max_storage_mb, 5120);
  const maxCourses = normalizePackageLimit(p.max_courses, 0);
  const maxWebsites = normalizePackageLimit(p.max_websites, 1);

  const monthlySmsLimit = normalizePackageLimit(
    p.sms_credits_per_month ?? p.monthly_sms_limit,
    200
  );
  const monthlyMailLimit = normalizePackageLimit(
    p.email_credits_per_month ?? p.monthly_mail_limit,
    1000
  );

  const controlModules: any[] = Array.isArray(p.control_modules) ? p.control_modules : [];
  const moduleSlugs = new Set<string>(
    controlModules.map((m: any) => String(m?.slug || '').toLowerCase().trim()).filter(Boolean)
  );

  const hasHostelModule =
    moduleSlugs.size === 0 ? true : Array.from(moduleSlugs).some((s) => s.includes('hostel'));
  const hasExamModule =
    moduleSlugs.size === 0 ? true : Array.from(moduleSlugs).some((s) => s.includes('exam'));
  const hasLibraryModule =
    moduleSlugs.size === 0 ? true : Array.from(moduleSlugs).some((s) => s.includes('library'));
  const hasZoomModule =
    moduleSlugs.size === 0
      ? p.is_available_teacher_panel !== false
      : Array.from(moduleSlugs).some((s) => s.includes('zoom') || s.includes('live'));
  const hasThemeBuilder =
    moduleSlugs.size === 0
      ? true
      : Array.from(moduleSlugs).some((s) => s.includes('theme') || s.includes('website') || s.includes('page'));

  return {
    ...p,
    id: Number(p.id),
    name: p.name || '',
    slug: p.slug || `package-${p.id}`,
    short_description: p.short_description || '',
    tagline: p.tagline || '',
    description: p.description || '',
    bdt_per_month: Number(p.bdt_per_month ?? 0),
    usd_per_month: Number(p.usd_per_month ?? 0),
    eur_per_month: Number(p.eur_per_month ?? 0),
    gbp_per_month: Number(p.gbp_per_month ?? 0),
    aud_per_month: Number(p.aud_per_month ?? 0),
    cad_per_month: Number(p.cad_per_month ?? 0),
    discount_percentage: Number(p.discount_percentage || 0),
    max_students: maxStudents,
    max_teachers: maxTeachers,
    max_admins: maxAdmins,
    max_officers: maxOfficers,
    max_storage_mb: maxStorageMb,
    max_storage: formatPackageStorage(maxStorageMb),
    max_courses: maxCourses,
    max_websites: maxWebsites,
    is_sms_allowed: p.is_sms_allowed !== false,
    monthly_sms_limit: monthlySmsLimit,
    sms_credits_per_month: monthlySmsLimit,
    monthly_mail_limit: monthlyMailLimit,
    email_credits_per_month: monthlyMailLimit,
    is_course_allowed: Boolean(p.is_course_allowed),
    is_payment_gateway_allowed: p.is_payment_gateway_allowed !== false,
    is_available_student_panel: p.is_available_student_panel !== false,
    is_available_teacher_panel: p.is_available_teacher_panel !== false,
    is_available_admin_panel: p.is_available_admin_panel !== false,
    is_available_officer_panel: p.is_available_officer_panel !== false,
    is_available_applicant_panel: p.is_available_applicant_panel !== false,
    is_available_learner_panel: p.is_available_learner_panel !== false,
    is_available_custom_domain: Boolean(p.is_available_custom_domain),
    has_hostel_module: hasHostelModule,
    has_exam_module: hasExamModule,
    has_library_module: hasLibraryModule,
    has_zoom_module: hasZoomModule,
    has_theme_builder: hasThemeBuilder,
    is_popular: Boolean(p.is_popular),
    is_public: p.is_public !== false,
    is_active: Boolean(p.is_active),
    is_trial: Boolean(p.is_trial),
    trial_days: Number(p.trial_days ?? 0),
    grace_period: Number(p.grace_period ?? 3),
    sort_order: Number(p.sort_order ?? 0),
    features,
    package_features: Array.isArray(p.package_features) ? p.package_features : [],
    control_modules: controlModules,
    control_module_ids: Array.isArray(p.control_module_ids) ? p.control_module_ids : [],
  };
}
