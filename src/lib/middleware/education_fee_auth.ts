import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getAdminSession, hasAdminModulePermission } from './admin';
import { getOfficerSession, hasOfficerModulePermission } from './officer';

export async function verifyEducationFeeAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const creatorSession: any = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id || creatorSession.creator?.id) === String(website.creator_id) || creatorSession.is_admin || creatorSession.isDeveloper)) {
    return {
      website,
      actor: {
        type: 'creator',
        id: Number(creatorSession.id || creatorSession.creator?.id || 0) || null,
        name: creatorSession.name || creatorSession.creator?.name || 'Administrator',
        role: 'creator',
      },
      allowed: true,
    };
  }

  const hasAllowance = (await hasTenantModuleAllowance(website, 'fees')) || (await hasTenantModuleAllowance(website, 'accounting'));
  if (!hasAllowance) {
    return {
      error: "The 'fees' / 'accounting' module is not included in this institution's subscription plan.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
      website,
    };
  }

  const normalizedAction = action === 'update' ? 'edit' : action;

  const adminSession = await getAdminSession(request);
  if (adminSession) {
    const adminWebsiteId =
      adminSession?.website_id ||
      adminSession?.websiteId ||
      adminSession?.admin?.websiteId ||
      adminSession?.admin?.website_id;

    if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    const hasFeePerm =
      hasAdminModulePermission(adminSession, 'fees', normalizedAction) ||
      hasAdminModulePermission(adminSession, 'fee', normalizedAction) ||
      hasAdminModulePermission(adminSession, 'education-fee', normalizedAction) ||
      hasAdminModulePermission(adminSession, 'fees-education', normalizedAction) ||
      hasAdminModulePermission(adminSession, 'payment-education-list', normalizedAction) ||
      hasAdminModulePermission(adminSession, 'finance-counter', normalizedAction) ||
      hasAdminModulePermission(adminSession, 'accounts', normalizedAction) ||
      hasAdminModulePermission(adminSession, 'accounting', normalizedAction);

    if (hasFeePerm) {
      const adminUser = adminSession.admin || adminSession.user || adminSession;
      return {
        website,
        actor: {
          type: 'admin',
          id: adminUser?.id || adminSession?.id,
          name: adminUser?.name || 'Admin Member',
          email: adminUser?.email || null,
          role: adminSession?.role || 'admin',
        },
        adminSession,
        allowed: true,
      };
    }
  }

  const officerSession = await getOfficerSession(request);
  if (officerSession && officerSession.officer) {
    const officer = officerSession.officer;
    if (officer.website_id && String(officer.website_id) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }

    const dept = (officer.department || '').toLowerCase();
    const isAccountsOrAdmin =
      dept.includes('account') ||
      dept.includes('finance') ||
      dept.includes('admin') ||
      dept.includes('academic') ||
      dept.includes('general');

    const hasOfficerPerm =
      ['fees', 'fees-education-configure', 'fees-education-make', 'payment-education-list', 'payment-education-paid', 'payment-education-unpaid', 'finance-counter', 'accounting'].some((slug) =>
        hasOfficerModulePermission(officerSession, slug, normalizedAction)
      ) || isAccountsOrAdmin;

    if (hasOfficerPerm) {
      return {
        website,
        actor: {
          type: 'officer',
          id: officer.id,
          name: officer.name || 'Officer',
          email: officer.email,
          designation: officer.designation,
          department: officer.department,
        },
        officerSession,
        allowed: true,
      };
    }
  }

  return {
    error: `Forbidden: Insufficient privileges to ${action} education fees or payments. Admin or officer role required.`,
    status: adminSession || officerSession ? 403 : 401,
  };
}
