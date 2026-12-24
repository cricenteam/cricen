export const MODULE_GROUP_SLUGS: Record<string, string[]> = {
  routine: [
    'departments',
    'department-information',
    'department-head',
    'class-information',
    'academic-year',
    'semesters',
    'class-setup',
    'class-section',
    'subjects',
    'academic-subject',
    'academic-expenses',
    'educational-expenses',
    'class-routine',
    'class-teacher',
    'class-days',
    'class-periods',
  ],
  departments: ['departments', 'department-information', 'department-head'],
  subjects: ['subjects', 'academic-subject'],
  'class-setup': ['class-setup', 'class-information', 'academic-year', 'semesters'],
  semesters: ['semesters', 'academic-year', 'class-setup'],
  'class-section': ['class-section'],
  'educational-expenses': ['educational-expenses', 'academic-expenses', 'class-setup', 'routine'],
  'academic-expenses': ['academic-expenses', 'educational-expenses', 'class-setup', 'routine'],
  classes: ['class-setup', 'class-information', 'class-section', 'educational-expenses', 'academic-expenses', 'classrooms'],
  classroom: ['classrooms', 'class-setup'],
  classrooms: ['classrooms'],
  lms: ['classrooms', 'lms-courses', 'courses', 'course-contents', 'course-payments', 'course-transactions', 'course-chat', 'zoom-settings'],
  courses: ['courses', 'lms-courses', 'course-contents', 'course-payments', 'course-transactions', 'course-chat', 'zoom-settings'],
  sis: [
    'student-data',
    'student-registration',
    'student-verify',
    'student-basic-info',
    'student-academic-info',
    'student-address-info',
    'student-guardian-data',
    'student-images',
    'student-general-migration',
    'student-merit-migration',
    'student-delete',
    'student-drop-out',
    'student-transferred',
    'student-rusticated',
    'student-exits',
    'graduated-students',
    'student-id-card-templates',
    'student-id-card-download',
    'search-single-student',
    'search-filtered-students',
    'alumni',
    'alumni-list',
    'alumni-create',
  ],
  student: ['student-data', 'student-registration', 'student-verify', 'student-basic-info', 'graduated-students', 'student-transferred', 'student-rusticated'],
  'graduated-students': ['graduated-students', 'alumni', 'sis'],
  'student-transferred': ['student-transferred', 'student-exits', 'tc', 'sis'],
  'student-rusticated': ['student-rusticated', 'student-exits', 'sis'],
  'student-management': ['student-data', 'student-registration', 'student-verify', 'student-academic-info'],
  admissions: [
    'admission-circulars',
    'admission-admit-card-templates',
    'admission-circular-update',
    'admission-applicants',
    'admission-incomplete',
    'admission-exam-marks-upload',
    'admission-exam-marks-process',
    'admission-result',
    'admission-enrollment',
    'admission-spams',
    'admission-spam',
  ],
  attendance: [
    'class-days',
    'class-periods',
    'student-attendance-take',
    'student-attendance-update',
    'student-attendance-leave',
    'student-daily-attendance-report',
    'student-monthly-attendance-report',
    'student-yearly-attendance-report',
    'teacher-attendance-take',
    'teacher-attendance-update',
    'teacher-attendance-leave',
    'teacher-daily-attendance-report',
    'teacher-monthly-attendance-report',
    'teacher-yearly-attendance-report',
  ],
  'admin-payroll': [
    'teacher-designations',
    'teacher-registration',
    'teacher-assign',
    'teacher-update',
    'teacher-payroll',
    'teacher-qualifications',
    'teacher-id-card-templates',
    'teacher-id-card-download',
    'teacher-list',
    'teacher-settings',
    'salary-payrolls',
    'salary-teacher',
    'salary-teacher-payments',
    'salary-officers',
    'salary-officer-payments',
    'management-payrolls',
  ],
  teachers: ['teacher-list', 'teacher-registration', 'teacher-assign', 'teacher-update', 'teacher-designations', 'teacher-qualifications'],
  'teacher-management': ['teacher-list', 'teacher-registration', 'teacher-assign', 'teacher-update', 'teacher-payroll'],
  officers: [
    'officer-registration',
    'officer-list',
    'officer-update',
    'officer-payroll',
    'officer-id-card-templates',
    'officer-id-card-download',
    'management-hostels',
    'management-library',
    'management-club',
    'management-others',
  ],
  exams: [
    'exam-list',
    'exam-grade',
    'exam-configuration',
    'exam-admit-cards',
    'exam-admit-card-download',
    'exam-mark-input',
    'exam-mark-update',
    'exam-result-list',
    'exam-result-process',
    'exam-result-publish',
    'exam-mark-sheet',
    'exam-mark-sheet-download',
    'exam-attendance-submit',
    'exam-attendance-list',
    'cbt-exams',
  ],
  exam: ['exam-list', 'exam-grade', 'exam-configuration', 'exam-result-list'],
  examination: ['exam-list', 'exam-grade', 'exam-configuration', 'exam-result-list'],
  documents: [
    'documents',
    'student-id-card-templates',
    'student-id-card-download',
    'teacher-id-card-templates',
    'teacher-id-card-download',
    'officer-id-card-templates',
    'officer-id-card-download',
    'club-member-card-templates',
    'club-member-card-download',
    'admit-card-templates',
    'admission-admit-card-templates',
    'exam-admit-cards',
    'exam-admit-card-download',
    'tc-templates',
    'tc',
    'testimonial-templates',
    'testimonials',
    'certificate-templates',
    'certificates',
    'payment-receipt-templates',
    'payment-receipt',
  ],
  library: [
    'library-book-category',
    'library-book-writer',
    'library-books',
    'library-books-publishers',
    'library-bookshelf',
    'library-student-issue',
    'library-student-return',
    'library-teacher-issue',
    'library-teacher-return',
  ],
  'management-library': ['library-books', 'library-student-issue', 'management-library'],
  hostel: [
    'hostels-list',
    'hostels-room',
    'hostels-allocations',
    'hostels-applicants',
    'hostels-report-vacancy',
    'hostels-report-fees',
    'hostels-report',
    'hostels-unallocations',
  ],
  hostels: [
    'hostels-list',
    'hostels-room',
    'hostels-allocations',
    'hostels-applicants',
    'hostels-report-vacancy',
    'hostels-report-fees',
    'hostels-report',
    'hostels-unallocations',
    'management-hostels',
  ],
  notices: ['notices', 'announcements'],
  announcements: ['announcements', 'notices'],
  events: ['events'],
  clubs: [
    'club-category',
    'club-create',
    'club-list',
    'club-moderator',
    'club-members',
    'club-news',
    'club-notices',
    'club-images',
  ],
  'website-builder': [
    'about',
    'institutional',
    'institution',
    'institutional-about',
    'institutional-missions',
    'institutional-visions',
    'institutional-milestones',
    'histories',
    'institutional-infrastructure',
    'campus-data',
    'facilities',
    'board-members',
    'institutional-board-members',
    'institution-head',
    'institution-board',
    'news',
    'news-list',
    'news-create',
    'awards',
    'awards-list',
    'awards-create',
    'events',
    'page-builder',
  ],
  communications: [
    'communication-themes',
    'sms-balance',
    'mail-balance',
    'contacts',
    'message-facebook',
    'message-whatsapp',
    'message-instagram',
  ],
  contacts: ['contacts'],
  fees: [
    'fees-education-configure',
    'fees-education-make',
    'fees-exam',
    'fees-admissions',
    'fees-courses',
    'fees-hostels',
    'fees-others',
    'fee-accounting',
    'finance-funds',
    'finance-counter',
    'payment-education-list',
    'payment-education-paid',
    'payment-education-unpaid',
    'payment-admission-list',
    'payment-admission-paid',
    'payment-admission-unpaid',
    'payment-exam-list',
    'payment-exam-paid',
    'payment-exam-unpaid',
    'payment-hostels-list',
    'payment-hostels-paid',
    'payment-hostels-unpaid',
    'payment-other-list',
    'payment-other-paid',
    'payment-other-unpaid',
    'course-payments',
    'course-transactions',
    'transactions',
    'finance-withdraw',
    'finance-withdraw-transactions',
    'transaction-fee',
  ],
  finance: [
    'fees',
    'fees-education-configure',
    'fees-education-make',
    'fees-exam',
    'fees-admissions',
    'fees-courses',
    'fees-hostels',
    'fees-others',
    'fee-accounting',
    'finance-funds',
    'finance-counter',
    'payment-education-list',
    'payment-admission-list',
    'payment-exam-list',
    'payment-hostels-list',
    'payment-other-list',
    'course-payments',
    'course-transactions',
    'transactions',
    'finance-withdraw',
    'finance-withdraw-transactions',
    'transaction-fee',
  ],
  'finance-counter': ['finance-counter', 'finance-funds', 'fees', 'accounting'],
  'finance-funds': ['finance-funds', 'finance-counter', 'fees', 'accounting'],
  'finance-withdraw': ['finance-withdraw', 'finance-withdraw-transactions', 'fees', 'transactions'],
  'finance-withdraw-transactions': ['finance-withdraw-transactions', 'finance-withdraw', 'fees', 'transactions'],
  fee: ['fees-education-configure', 'fees-education-make', 'payment-education-list', 'finance-counter'],
  'fees-education': ['fees-education-configure', 'fees-education-make', 'payment-education-list'],
  'education-fee': ['fees-education-configure', 'fees-education-make', 'payment-education-list'],
  accounting: [
    'inventory-list',
    'inventory-new',
    'inventory-supplier',
    'inventory-expenses',
    'inventory-transactions',
    'inventory-unpaid',
    'fee-accounting',
    'finance-funds',
    'finance-counter',
    'finance-withdraw',
    'finance-withdraw-transactions',
    'transactions',
  ],
  accounts: ['inventory-expenses', 'inventory-transactions', 'fee-accounting', 'finance-counter', 'finance-withdraw', 'finance-withdraw-transactions', 'transactions'],
  settings: ['system', 'configure-meta', 'modules', 'settings', 'zoom-settings', 'admins'],
  system: ['system', 'system-architecture', 'system-settings', 'academic-config', 'zoom-settings', 'admins'],
  admins: ['admins', 'admin-management', 'manage_admins'],
  'admin-management': ['admins', 'admin-management', 'manage_admins'],
};

export const PATH_ALIAS_SLUGS: Record<string, string[]> = {
  '/admin-panel/academic-expenses': ['academic-expenses', 'educational-expenses', 'class-setup', 'routine'],
  '/admin-panel/admins': ['admins', 'admin-management', 'manage_admins', 'system', 'settings'],
  '/admin-panel/finance-funds': ['finance-funds', 'finance-counter', 'fees', 'accounting', 'transactions'],
  '/admin-panel/zoom-settings': ['system', 'settings', 'configure-meta', 'lms', 'courses', 'classrooms'],
  '/admin-panel/system': ['system', 'settings', 'system-architecture', 'system-settings', 'academic-config'],
  '/admin-panel/fees-courses': ['fees-courses', 'courses', 'fees', 'lms'],
  '/admin-panel/fee-accounting': ['fee-accounting', 'fees', 'accounting'],
  '/admin-panel/finance-counter': ['finance-counter', 'fees', 'accounting', 'transactions'],
  '/admin-panel/payment-admission-list': ['payment-admission-list', 'fees-admissions', 'fees', 'transactions'],
  '/admin-panel/payment-admission-paid': ['payment-admission-paid', 'fees-admissions', 'fees', 'transactions'],
  '/admin-panel/payment-admission-unpaid': ['payment-admission-unpaid', 'fees-admissions', 'fees', 'transactions'],
  '/admin-panel/payment-other-list': ['payment-other-list', 'fees-others', 'fees', 'transactions'],
  '/admin-panel/payment-other-paid': ['payment-other-paid', 'fees-others', 'fees', 'transactions'],
  '/admin-panel/payment-other-unpaid': ['payment-other-unpaid', 'fees-others', 'fees', 'transactions'],
  '/admin-panel/finance-withdraw': ['finance-withdraw', 'fees', 'transactions'],
  '/admin-panel/finance-withdraw-transactions': ['finance-withdraw-transactions', 'finance-withdraw', 'fees', 'transactions'],
  '/admin-panel/admission-spam': ['admission-spams', 'admission-spam'],
  '/admin-panel/graduated-students': ['graduated-students', 'sis', 'alumni'],
  '/admin-panel/student-transferred': ['student-transferred', 'student-exits', 'tc', 'sis'],
  '/admin-panel/student-rusticated': ['student-rusticated', 'student-exits', 'sis'],
  '/admin-panel/admission-admit-card-templates': ['admit-card-templates', 'admission-admit-card-templates', 'documents'],
  '/admin-panel/admit-card-templates': ['admit-card-templates', 'admission-admit-card-templates', 'documents'],
  '/admin-panel/exam-admit-card-download': ['exam-admit-card-download', 'exam-admit-cards', 'documents', 'exams'],
  '/admin-panel/exam-admit-cards': ['exam-admit-cards', 'exam-admit-card-download', 'documents', 'exams'],
  '/admin-panel/club-member-card-templates': ['club-member-card-templates', 'documents', 'clubs'],
  '/admin-panel/club-member-card-download': ['club-member-card-download', 'documents', 'clubs'],
  '/admin-panel/inverntory-transactions': ['inventory-transactions', 'inverntory-transactions'],
  '/admin-panel/library-studnet-issue': ['library-student-issue', 'library-studnet-issue'],
  '/admin-panel/student-id-card-templates': ['student-id-card-templates', 'documents', 'sis'],
  '/admin-panel/student-id-card-download': ['student-id-card-download', 'documents', 'sis'],
  '/admin-panel/officer-id-card': ['officer-id-card-templates', 'officer-id-card', 'documents'],
  '/admin-panel/officer-id-card-templates': ['officer-id-card-templates', 'documents', 'officers'],
  '/admin-panel/officer-id-card-download': ['officer-id-card-download', 'documents', 'officers'],
  '/admin-panel/teacher-id-card': ['teacher-id-card-templates', 'teacher-id-card', 'documents'],
  '/admin-panel/teacher-id-card-templates': ['teacher-id-card-templates', 'documents', 'admin-payroll'],
  '/admin-panel/teacher-id-card-download': ['teacher-id-card-download', 'documents', 'admin-payroll'],
  '/admin-panel/institutional-board-members': ['board-members', 'institutional-board-members', 'institution-board'],
  '/admin-panel/institution-head': ['institution-head', 'institutional', 'website-builder', 'board-members'],
  '/admin-panel/institution-board': ['institution-board', 'board-members', 'institutional-board-members', 'website-builder'],
  '/admin-panel/about': ['institutional-about', 'about'],
  '/admin-panel/club-images': ['club-list', 'club-images'],
  '/admin-panel/management-payrolls': ['salary-payrolls', 'management-payrolls'],
  '/admin-panel/courses': ['courses', 'lms-courses', 'lms', 'classrooms'],
  '/admin-panel/lms-courses': ['lms-courses', 'courses', 'lms', 'classrooms'],
  '/admin-panel/course-contents': ['course-contents', 'courses', 'lms-courses', 'lms', 'classrooms'],
  '/admin-panel/course-payments': ['course-payments', 'courses', 'lms-courses', 'lms', 'fees', 'transactions'],
  '/admin-panel/course-transactions': ['course-transactions', 'courses', 'lms-courses', 'lms', 'transactions'],
  '/admin-panel/course-chat': ['course-chat', 'courses', 'lms-courses', 'lms'],
  '/admin-panel/templates': [
    'tc-templates',
    'testimonial-templates',
    'certificate-templates',
    'payment-receipt-templates',
    'student-id-card-templates',
    'teacher-id-card-templates',
    'officer-id-card-templates',
    'admission-admit-card-templates',
    'documents',
  ],
};

export const ALWAYS_ALLOWED_ADMIN_PATHS = new Set<string>([
  '/admin-panel',
  '/admin-panel/notifications',
  '/admin-panel/admin-profile',
  '/admin-panel/admin-settings',
]);

export function normalizeAdminPath(rawPath: string | null | undefined): string {
  if (!rawPath) return '';
  let clean = String(rawPath).trim().split('?')[0].split('#')[0].replace(/\/+$/, '');
  if (!clean) return '';
  if (!clean.startsWith('/')) clean = `/${clean}`;
  if (clean === '/') return '/admin-panel';
  if (!clean.startsWith('/admin-panel')) {
    clean = `/admin-panel${clean}`;
  }
  return clean.toLowerCase();
}

export function extractSlugFromAdminPath(rawPath: string | null | undefined): string {
  const norm = normalizeAdminPath(rawPath);
  if (!norm || norm === '/admin-panel') return '';
  return norm.replace(/^\/admin-panel\//, '').split('/')[0] || '';
}

export function expandModuleKeys(moduleKeyOrList: string | string[]): string[] {
  const rawList = Array.isArray(moduleKeyOrList) ? moduleKeyOrList : [moduleKeyOrList];
  const expanded = new Set<string>();
  for (const raw of rawList) {
    if (!raw) continue;
    for (const part of String(raw).split(',')) {
      const clean = part.trim().toLowerCase();
      if (!clean) continue;
      expanded.add(clean);
      const groupMembers = MODULE_GROUP_SLUGS[clean];
      if (groupMembers) {
        for (const m of groupMembers) {
          expanded.add(m.toLowerCase());
        }
      }
    }
  }
  return Array.from(expanded);
}

export function hasSlugOrPathInWebsite(
  rawPath: string,
  allowedControlSlugs: string[] = [],
  allowedControlPaths: string[] = [],
  explicitModuleKey?: string | null
): boolean {
  const normPath = normalizeAdminPath(rawPath);
  if (!normPath) return false;
  if (ALWAYS_ALLOWED_ADMIN_PATHS.has(normPath)) return true;

  const slugSet = new Set(allowedControlSlugs.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean));
  const pathSet = new Set(allowedControlPaths.map((p) => String(p || '').trim().toLowerCase().replace(/\/+$/, '')).filter(Boolean));

  if (pathSet.has(normPath)) return true;

  const prefixPath = normPath.split('/').slice(0, 3).join('/');
  if (prefixPath && pathSet.has(prefixPath)) return true;

  const pathSlug = extractSlugFromAdminPath(normPath);
  if (pathSlug && slugSet.has(pathSlug)) return true;

  const aliasCandidates = PATH_ALIAS_SLUGS[normPath] || PATH_ALIAS_SLUGS[prefixPath];
  if (aliasCandidates) {
    for (const candidate of aliasCandidates) {
      if (slugSet.has(candidate) || pathSet.has(`/admin-panel/${candidate}`)) {
        return true;
      }
    }
  }

  if (explicitModuleKey && !MODULE_GROUP_SLUGS[String(explicitModuleKey).trim().toLowerCase()]) {
    for (const candidate of expandModuleKeys(explicitModuleKey)) {
      if (slugSet.has(candidate)) return true;
    }
  }

  return false;
}

export function isAdminAuthorizedForNavItem(
  rawPath: string,
  adminAllowedSlugs: string[] = [],
  adminAllowedPaths: string[] = [],
  explicitModuleKey?: string | null
): boolean {
  const normPath = normalizeAdminPath(rawPath);
  if (!normPath) return false;
  if (ALWAYS_ALLOWED_ADMIN_PATHS.has(normPath)) return true;

  const adminSlugSet = new Set(adminAllowedSlugs.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean));
  const adminPathSet = new Set(adminAllowedPaths.map((p) => String(p || '').trim().toLowerCase().replace(/\/+$/, '')).filter(Boolean));

  if (adminPathSet.has(normPath)) return true;
  const prefixPath = normPath.split('/').slice(0, 3).join('/');
  if (prefixPath && adminPathSet.has(prefixPath)) return true;

  const pathSlug = extractSlugFromAdminPath(normPath);
  if (pathSlug && adminSlugSet.has(pathSlug)) return true;

  const aliasCandidates = PATH_ALIAS_SLUGS[normPath] || PATH_ALIAS_SLUGS[prefixPath];
  if (aliasCandidates) {
    for (const candidate of aliasCandidates) {
      if (adminSlugSet.has(candidate) || adminPathSet.has(`/admin-panel/${candidate}`)) {
        return true;
      }
    }
  }

  if (explicitModuleKey) {
    const cleanExplicit = String(explicitModuleKey).trim().toLowerCase();
    if (!MODULE_GROUP_SLUGS[cleanExplicit] && adminSlugSet.has(cleanExplicit)) {
      return true;
    }
  }

  return false;
}

export type AcademicDimensionKey = 'department' | 'class' | 'session' | 'semester' | 'section';

const ACADEMIC_DIMENSION_PATHS: Record<string, AcademicDimensionKey> = {
  '/admin-panel/departments': 'department',
  '/admin-panel/department-information': 'department',
  '/admin-panel/class-information': 'class',
  '/admin-panel/class-setup': 'class',
  '/admin-panel/academic-year': 'session',
  '/admin-panel/semesters': 'semester',
  '/admin-panel/class-section': 'section',
};

const ACADEMIC_DIMENSION_LABELS: Record<AcademicDimensionKey, string> = {
  department: 'Department',
  class: 'Class',
  session: 'Academic Year',
  semester: 'Semester',
  section: 'Section',
};

export function getAcademicDimensionForPath(rawPath: string | null | undefined): AcademicDimensionKey | null {
  const normPath = normalizeAdminPath(rawPath);
  if (!normPath) return null;
  if (ACADEMIC_DIMENSION_PATHS[normPath]) {
    return ACADEMIC_DIMENSION_PATHS[normPath];
  }
  const prefixPath = normPath.split('/').slice(0, 3).join('/');
  return ACADEMIC_DIMENSION_PATHS[prefixPath] || null;
}

export function getAcademicDimensionLockInfo(
  rawPath: string | null | undefined,
  academicConfig: any
): { locked: boolean; dimension?: AcademicDimensionKey; label?: string } {
  const dimension = getAcademicDimensionForPath(rawPath);
  if (!dimension) {
    return { locked: false };
  }
  const label = academicConfig?.labels?.[dimension] || ACADEMIC_DIMENSION_LABELS[dimension];
  if (!academicConfig || typeof academicConfig !== 'object') {
    return { locked: false, dimension, label };
  }
  const flagMap: Record<AcademicDimensionKey, boolean> = {
    department: Boolean(academicConfig.use_department),
    class: academicConfig.use_class === undefined ? true : Boolean(academicConfig.use_class),
    session: academicConfig.use_session === undefined ? true : Boolean(academicConfig.use_session),
    semester: Boolean(academicConfig.use_semester),
    section: academicConfig.use_section === undefined ? true : Boolean(academicConfig.use_section),
  };
  return {
    locked: !flagMap[dimension],
    dimension,
    label,
  };
}

export function getAdminModuleAccessLevel(
  rawPath: string | null | undefined,
  adminPermissions: Record<string, any> | null | undefined,
  isOwnerOrBypass = false,
  explicitModuleKey?: string | null
): string {
  if (isOwnerOrBypass) return 'Owner';
  const normPath = normalizeAdminPath(rawPath);
  if (!normPath) return '';
  if (!adminPermissions || typeof adminPermissions !== 'object') {
    return ALWAYS_ALLOWED_ADMIN_PATHS.has(normPath) ? 'View' : '';
  }

  const candidateKeys: string[] = [];
  const pathSlug = extractSlugFromAdminPath(normPath);
  if (pathSlug) candidateKeys.push(pathSlug);
  const aliases = PATH_ALIAS_SLUGS[normPath];
  if (aliases) candidateKeys.push(...aliases);
  if (explicitModuleKey) {
    const cleanExplicit = String(explicitModuleKey).trim().toLowerCase();
    if (cleanExplicit && !MODULE_GROUP_SLUGS[cleanExplicit]) {
      candidateKeys.push(cleanExplicit);
    }
  }

  let matchedPerm: any = null;
  for (const key of candidateKeys) {
    if (adminPermissions[key]) {
      matchedPerm = adminPermissions[key];
      break;
    }
  }

  if (!matchedPerm) {
    for (const perm of Object.values(adminPermissions)) {
      if (perm && normalizeAdminPath(perm.module_path) === normPath) {
        matchedPerm = perm;
        break;
      }
    }
  }

  if (!matchedPerm) {
    return ALWAYS_ALLOWED_ADMIN_PATHS.has(normPath) ? 'View' : '';
  }
  if (matchedPerm.can_view && matchedPerm.can_create && matchedPerm.can_edit && matchedPerm.can_delete) {
    return '';
  }
  if (matchedPerm.can_edit || matchedPerm.can_create || matchedPerm.can_delete) {
    return 'Edit';
  }
  if (matchedPerm.can_view) {
    return 'View';
  }
  return '';
}
