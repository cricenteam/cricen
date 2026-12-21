import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getAdminSession, hasAdminModulePermission } from './admin';
import { getCreatorSession } from './creator';

export async function verifyPayrollAdminAccess(
  request: any,
  context?: any,
  action = 'view',
  roleScope: 'all' | 'teacher' | 'officer' = 'all'
): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const creatorSession = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
    return {
      website,
      isCreator: true,
      allowed: true,
    };
  }

  const allowanceSlugs =
    roleScope === 'officer'
      ? ['officers', 'officer-payroll', 'salary-officers', 'salary-officer-payments', 'admin-payroll', 'management-payrolls', 'all']
      : roleScope === 'teacher'
      ? ['admin-payroll', 'teachers', 'teacher-management', 'teacher-payroll', 'salary-teacher', 'salary-teacher-payments', 'all']
      : ['admin-payroll', 'teachers', 'teacher-management', 'officers', 'officer-payroll', 'all'];

  let hasAllowance = false;
  for (const slug of allowanceSlugs) {
    if (await hasTenantModuleAllowance(website, slug)) {
      hasAllowance = true;
      break;
    }
  }

  if (!hasAllowance) {
    return {
      error: "The required module is not included in this institution's subscription plan.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
      website,
    };
  }

  const adminSession = await getAdminSession(request);
  if (!adminSession) {
    return { error: 'Unauthorized: Admin credentials required.', status: 401, code: 'UNAUTHORIZED' };
  }

  const adminWebsiteId =
    adminSession?.website_id ||
    adminSession?.websiteId ||
    adminSession?.admin?.websiteId ||
    adminSession?.admin?.website_id;

  if (adminSession && adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
  }

  const officerSlugs = [
    'officers',
    'officer-payroll',
    'officer-list',
    'salary-officers',
    'salary-officer-payments',
    'salary-payrolls',
    'management-payrolls',
    'admin-payroll',
    'all',
  ];
  const teacherSlugs = [
    'admin-payroll',
    'teachers',
    'teacher-management',
    'teacher-payroll',
    'salary-teacher',
    'salary-teacher-payments',
    'salary-payrolls',
    'management-payrolls',
    'all',
  ];

  const candidateSlugs =
    roleScope === 'officer'
      ? officerSlugs
      : roleScope === 'teacher'
      ? teacherSlugs
      : Array.from(new Set([...teacherSlugs, ...officerSlugs]));

  const hasPerm = candidateSlugs.some((slug) => hasAdminModulePermission(adminSession, slug, action));
  const hasViewFallback =
    action === 'view' &&
    candidateSlugs.some(
      (slug) =>
        hasAdminModulePermission(adminSession, slug, 'view') ||
        hasAdminModulePermission(adminSession, slug, 'create') ||
        hasAdminModulePermission(adminSession, slug, 'edit')
    );

  if (!hasPerm && !hasViewFallback) {
    return {
      error: `Forbidden: Insufficient privileges to ${action} payroll and salary records.`,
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
