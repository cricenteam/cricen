import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getStaffSession, getStaffModuleActionPermissions, hasStaffModulePermission } from './staff';
import { getOfficerSession, hasOfficerModulePermission } from './officer';

export const RESIDENCE_SECTION_MODULES = [
  'hostel',
  'residence',
  'hall',
  'management-hall',
  'fees-residence',
  'payment-residence-list',
  'payment-residence-paid',
  'payment-residence-unpaid',
  'residence-list',
  'residence-room',
  'residence-allocations',
  'residence-applicants',
  'residence-disallocations',
  'residence-report',
  'residence-report-vacancy',
  'residence-report-fees',
];

export async function verifyResidenceStaffAccess(request: any, context?: any, action = 'view'): Promise<any> {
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
  for (const slug of ['hostel', 'residence', 'hall', 'management-hall', 'fees-residence']) {
    if (await hasTenantModuleAllowance(website, slug)) {
      hasAllowance = true;
      break;
    }
  }

  if (!hasAllowance) {
    return {
      error: "The Residence & Hostel module is not included in this institution's subscription plan. Please upgrade your package.",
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

    const hasResidencePerm = hasStaffModulePermission(staffSession, RESIDENCE_SECTION_MODULES, normalizedAction);
    if (!hasResidencePerm) {
      return {
        error: `Forbidden: Insufficient privileges to ${normalizedAction} residence/hall records.`,
        status: 403,
        code: 'PERMISSION_DENIED',
        website,
        staffSession,
      };
    }

    const staffUser = staffSession.staff || staffSession.user || staffSession;
    return {
      website,
      staffSession,
      staff: staffUser,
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
    const officerWebsiteId =
      officerSession.website_id ||
      officerSession.websiteId ||
      officerUser.website_id ||
      officerUser.websiteId;

    if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant officer access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    const dept = String(officerUser.department || '').trim().toLowerCase();
    const isHallDept = dept === 'hall' || dept === 'residence' || dept === 'hostel';
    const hasActionPerm =
      isHallDept ||
      RESIDENCE_SECTION_MODULES.some((slug) => hasOfficerModulePermission(officerSession, slug, normalizedAction));

    if (!hasActionPerm) {
      return {
        error: `Forbidden: Officer does not have permission to ${normalizedAction} residence/hall records.`,
        status: 403,
        code: 'PERMISSION_DENIED',
      };
    }

    return {
      website,
      officerSession,
      staffSession: null,
      isHallOfficer: isHallDept,
      actor: {
        type: 'officer',
        id: officerUser.id || officerSession.officer_id || null,
        name: officerUser.name || 'Hall Officer',
      },
      allowed: true,
    };
  }

  return { error: 'Unauthorized: Staff or Hall Officer access required.', status: 401, code: 'UNAUTHORIZED' };
}

export function getResidenceActionPermissions(auth: any) {
  if (auth?.isCreator || auth?.isHallOfficer) {
    return { canView: true, canCreate: true, canEdit: true, canDelete: true };
  }
  if (auth?.officerSession) {
    return {
      canView: RESIDENCE_SECTION_MODULES.some((slug) => hasOfficerModulePermission(auth.officerSession, slug, 'view')),
      canCreate: RESIDENCE_SECTION_MODULES.some((slug) => hasOfficerModulePermission(auth.officerSession, slug, 'create')),
      canEdit: RESIDENCE_SECTION_MODULES.some((slug) => hasOfficerModulePermission(auth.officerSession, slug, 'edit')),
      canDelete: RESIDENCE_SECTION_MODULES.some((slug) => hasOfficerModulePermission(auth.officerSession, slug, 'delete')),
    };
  }
  return getStaffModuleActionPermissions(auth, RESIDENCE_SECTION_MODULES);
}

export function resolveResidenceStaffActorId(auth: any): number | null {
  if (!auth || auth.isCreator || auth.actor?.type !== 'staff') return null;
  const candidate = Number(auth.actor?.id || auth.staff?.id || auth.staffSession?.staff_id);
  return Number.isFinite(candidate) && candidate > 0 ? candidate : null;
}
