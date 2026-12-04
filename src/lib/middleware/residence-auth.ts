import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getStaffSession, hasStaffModulePermission } from './staff';
import { getOfficerSession } from './officer';

export async function verifyResidenceStaffAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const hasAllowance =
    (await hasTenantModuleAllowance(website, 'hostel')) ||
    (await hasTenantModuleAllowance(website, 'residence')) ||
    (await hasTenantModuleAllowance(website, 'hall'));

  if (!hasAllowance) {
    return {
      error: "The Residence & Hostel module is not included in this institution's subscription plan. Please upgrade your package.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
    };
  }

  const staffSession = await getStaffSession(request);
  if (staffSession) {
    const staffWebsiteId =
      staffSession?.website_id ||
      staffSession?.websiteId ||
      staffSession?.staff?.websiteId ||
      staffSession?.staff?.website_id;

    if (staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }

    const permAction = action === 'update' ? 'edit' : action;
    const hasResidencePerm =
      hasStaffModulePermission(staffSession, 'hostel', permAction) ||
      hasStaffModulePermission(staffSession, 'residence', permAction) ||
      hasStaffModulePermission(staffSession, 'hall', permAction) ||
      hasStaffModulePermission(staffSession, 'management-hall', permAction) ||
      hasStaffModulePermission(staffSession, 'fees-residence', permAction) ||
      hasStaffModulePermission(staffSession, 'payment-residence-list', permAction);

    if (!hasResidencePerm) {
      return { error: `Forbidden: Insufficient privileges to ${action} residence/hall records.`, status: 403 };
    }

    const staffUser = staffSession.staff || staffSession.user || staffSession;
    return {
      website,
      staffSession,
      actor: {
        type: 'staff',
        id: staffUser.id || staffUser.staff_id || null,
        name: staffUser.name || staffUser.full_name || 'Staff Member',
      },
      allowed: true,
    };
  }

  const officerSession = await getOfficerSession(request);
  if (officerSession) {
    const officerUser = officerSession.officer || officerSession.user || officerSession;
    const officerWebsiteId = officerSession.website_id || officerSession.websiteId || officerUser.website_id || officerUser.websiteId;
    if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant officer access denied.', status: 403 };
    }

    const dept = String(officerUser.department || '').toLowerCase();
    const isHallDept = dept === 'hall' || dept === 'residence' || dept === 'hostel';
    const officerPerms = officerSession.permissions || officerUser.permissions || {};
    const resPerm =
      officerPerms['hostel'] ||
      officerPerms['residence'] ||
      officerPerms['hall'] ||
      officerPerms['management-hall'] ||
      officerPerms['fees-residence'];

    let hasActionPerm = isHallDept;
    if (!hasActionPerm && resPerm) {
      if (action === 'view') hasActionPerm = Boolean(resPerm.can_view);
      else if (action === 'create') hasActionPerm = Boolean(resPerm.can_create);
      else if (action === 'edit' || action === 'update') hasActionPerm = Boolean(resPerm.can_edit);
      else if (action === 'delete') hasActionPerm = Boolean(resPerm.can_delete);
    }

    if (!hasActionPerm) {
      return { error: `Forbidden: Officer does not have permission to ${action} residence/hall records.`, status: 403 };
    }

    return {
      website,
      officerSession,
      staffSession: null,
      actor: {
        type: 'officer',
        id: officerUser.id || officerSession.officer_id,
        name: officerUser.name || 'Hall Officer',
      },
      allowed: true,
    };
  }

  return { error: 'Unauthorized: Staff or Hall Officer access required.', status: 401 };
}
