import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getStaffSession, hasStaffModulePermission } from './staff';
import { getCreatorSession } from './creator';

export async function verifyPayrollStaffAccess(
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
      ? ['officers', 'officer-payroll', 'salary-officers', 'salary-officer-payments', 'staff-payroll', 'management-payrolls', 'all']
      : roleScope === 'teacher'
      ? ['staff-payroll', 'teachers', 'teacher-management', 'teacher-payroll', 'salary-teacher', 'salary-teacher-payments', 'all']
      : ['staff-payroll', 'teachers', 'teacher-management', 'officers', 'officer-payroll', 'all'];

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

  const staffSession = await getStaffSession(request);
  if (!staffSession) {
    return { error: 'Unauthorized: Staff credentials required.', status: 401, code: 'UNAUTHORIZED' };
  }

  const staffWebsiteId =
    staffSession?.website_id ||
    staffSession?.websiteId ||
    staffSession?.staff?.websiteId ||
    staffSession?.staff?.website_id;

  if (staffSession && staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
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
    'staff-payroll',
    'all',
  ];
  const teacherSlugs = [
    'staff-payroll',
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

  const hasPerm = candidateSlugs.some((slug) => hasStaffModulePermission(staffSession, slug, action));
  const hasViewFallback =
    action === 'view' &&
    candidateSlugs.some(
      (slug) =>
        hasStaffModulePermission(staffSession, slug, 'view') ||
        hasStaffModulePermission(staffSession, slug, 'create') ||
        hasStaffModulePermission(staffSession, slug, 'edit')
    );

  if (!hasPerm && !hasViewFallback) {
    return {
      error: `Forbidden: Insufficient privileges to ${action} payroll and salary records.`,
      status: 403,
      code: 'PERMISSION_DENIED',
      website,
      staffSession,
    };
  }

  return {
    website,
    staffSession,
    staff: staffSession.staff || staffSession.user,
    allowed: true,
  };
}
