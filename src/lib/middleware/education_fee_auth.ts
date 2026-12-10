import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getStaffSession, hasStaffModulePermission } from './staff';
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

  const staffSession = await getStaffSession(request);
  if (staffSession) {
    const staffWebsiteId =
      staffSession?.website_id ||
      staffSession?.websiteId ||
      staffSession?.staff?.websiteId ||
      staffSession?.staff?.website_id;

    if (staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    const hasFeePerm =
      hasStaffModulePermission(staffSession, 'fees', normalizedAction) ||
      hasStaffModulePermission(staffSession, 'fee', normalizedAction) ||
      hasStaffModulePermission(staffSession, 'education-fee', normalizedAction) ||
      hasStaffModulePermission(staffSession, 'fees-education', normalizedAction) ||
      hasStaffModulePermission(staffSession, 'payment-education-list', normalizedAction) ||
      hasStaffModulePermission(staffSession, 'finance-counter', normalizedAction) ||
      hasStaffModulePermission(staffSession, 'accounts', normalizedAction) ||
      hasStaffModulePermission(staffSession, 'accounting', normalizedAction);

    if (hasFeePerm) {
      const staffUser = staffSession.staff || staffSession.user || staffSession;
      return {
        website,
        actor: {
          type: 'staff',
          id: staffUser?.id || staffSession?.id,
          name: staffUser?.name || 'Staff Member',
          email: staffUser?.email || null,
          role: staffSession?.role || 'staff',
        },
        staffSession,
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
    error: `Forbidden: Insufficient privileges to ${action} education fees or payments. Staff or officer role required.`,
    status: staffSession || officerSession ? 403 : 401,
  };
}
