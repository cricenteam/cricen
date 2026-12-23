import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getAdminSession, getAdminModuleActionPermissions, hasAdminModulePermission } from './admin';
import { getOfficerSession, hasOfficerModulePermission } from './officer';

export const HOSTEL_SECTION_MODULES = [
  'hostel',
  'hostels',
  'management-hostels',
  'fees-hostels',
  'payment-hostels-list',
  'payment-hostels-paid',
  'payment-hostels-unpaid',
  'hostels-list',
  'hostels-rooms',
  'hostels-allocations',
  'hostels-applicants',
  'hostels-unallocations',
  'hostels-report',
  'hostels-report-vacancy',
  'hostels-report-fees',
];

export async function verifyHostelAdminAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const creatorSession = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
    return {
      website,
      isCreator: true,
      actor: {
        type: 'creator',
        id: null,
        name: creatorSession.name || 'Administrator',
      },
      allowed: true,
    };
  }

  let hasAllowance = false;
  for (const slug of ['hostels', 'hostel', 'management-hostels', 'fees-hostels', 'hostels-list']) {
    if (await hasTenantModuleAllowance(website, slug)) {
      hasAllowance = true;
      break;
    }
  }

  if (!hasAllowance) {
    return {
      error: "The Hostels module is not included in this institution's subscription plan. Please upgrade your package.",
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

    const hasPerm = hasAdminModulePermission(adminSession, HOSTEL_SECTION_MODULES, normalizedAction);
    if (!hasPerm) {
      return {
        error: `Forbidden: Insufficient privileges to ${normalizedAction} hostel records.`,
        status: 403,
        code: 'PERMISSION_DENIED',
        website,
        adminSession,
      };
    }

    const adminUser = adminSession.admin || adminSession.user || adminSession;
    return {
      website,
      adminSession,
      admin: adminUser,
      actor: {
        type: 'admin',
        id: adminUser.id || adminUser.admin_id || null,
        name: adminUser.name || adminUser.full_name || 'Admin Member',
      },
      allowed: true,
    };
  }

  const officerSession = await getOfficerSession(request);
  if (officerSession) {
    const officerUser = officerSession.officer || officerSession.user || officerSession;
    const officerWebsiteId =
      officerSession.website_id ||
      officerSession.websiteId ||
      officerUser.website_id ||
      officerUser.websiteId;

    if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant officer access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    const dept = String(officerUser.department || '').trim().toLowerCase();
    const isHostelDept = dept === 'hostel' || dept === 'hostels';
    const hasActionPerm =
      isHostelDept ||
      HOSTEL_SECTION_MODULES.some((slug) => hasOfficerModulePermission(officerSession, slug, normalizedAction));

    if (!hasActionPerm) {
      return {
        error: `Forbidden: Officer does not have permission to ${normalizedAction} hostel records.`,
        status: 403,
        code: 'PERMISSION_DENIED',
      };
    }

    return {
      website,
      officerSession,
      adminSession: null,
      isHostelOfficer: isHostelDept,
      actor: {
        type: 'officer',
        id: officerUser.id || officerSession.officer_id || null,
        name: officerUser.name || 'Hostel Officer',
      },
      allowed: true,
    };
  }

  return { error: 'Unauthorized: Admin or Hostel Officer access required.', status: 401, code: 'UNAUTHORIZED' };
}

export function getHostelActionPermissions(auth: any) {
  if (auth?.isCreator || auth?.isHostelOfficer) {
    return { canView: true, canCreate: true, canEdit: true, canDelete: true };
  }
  if (auth?.officerSession) {
    return {
      canView: HOSTEL_SECTION_MODULES.some((s) => hasOfficerModulePermission(auth.officerSession, s, 'view')),
      canCreate: HOSTEL_SECTION_MODULES.some((s) => hasOfficerModulePermission(auth.officerSession, s, 'create')),
      canEdit: HOSTEL_SECTION_MODULES.some((s) => hasOfficerModulePermission(auth.officerSession, s, 'edit')),
      canDelete: HOSTEL_SECTION_MODULES.some((s) => hasOfficerModulePermission(auth.officerSession, s, 'delete')),
    };
  }
  if (auth?.adminSession) {
    return getAdminModuleActionPermissions(auth.adminSession, HOSTEL_SECTION_MODULES);
  }
  return { canView: false, canCreate: false, canEdit: false, canDelete: false };
}

export function resolveHostelAdminActorId(auth: any): number | null {
  if (auth?.actor?.type === 'admin' && auth?.actor?.id) {
    const n = parseInt(String(auth.actor.id), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}
