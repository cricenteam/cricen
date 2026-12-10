import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getStaffSession, hasStaffModulePermission, getStaffModuleActionPermissions } from './staff';
import { getOfficerSession, hasOfficerModulePermission } from './officer';

export const CLUB_SECTION_MODULES = [
  'club',
  'clubs',
  'management-club',
  'club-category',
  'club-create',
  'club-list',
  'club-moderator',
  'club-members',
  'club-news',
  'club-notices',
  'club-member-card-templates',
  'club-member-card-download',
  'documents',
];

export async function verifyClubStaffAccess(
  request: any,
  context?: any,
  action: string = 'view'
): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  let hasAllowance = false;
  for (const slug of ['clubs', 'club', 'management-club', 'documents']) {
    if (await hasTenantModuleAllowance(website, slug)) {
      hasAllowance = true;
      break;
    }
  }
  if (!hasAllowance) {
    return {
      error: "The Clubs module is not included in this institution's subscription plan.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
      website,
    };
  }

  try {
    const creatorSession = await getCreatorSession(request);
    if (creatorSession) {
      const creatorId = creatorSession.creator?.id || creatorSession.id || creatorSession.creatorId;
      if ((creatorId && String(creatorId) === String(website.creator_id)) || creatorSession.isDeveloper) {
        return {
          website,
          isCreator: true,
          user: creatorSession.creator || creatorSession,
          type: 'creator',
          permissions: { canView: true, canCreate: true, canEdit: true, canDelete: true },
          allowed: true,
        };
      }
    }
  } catch {}

  const normalizedAction = action === 'update' ? 'edit' : action;

  try {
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

      if (!hasStaffModulePermission(staffSession, CLUB_SECTION_MODULES, normalizedAction)) {
        return {
          error: `Forbidden: Insufficient privileges to ${normalizedAction} club records.`,
          status: 403,
          code: 'PERMISSION_DENIED',
        };
      }

      return {
        website,
        staffSession,
        user: staffSession.staff || staffSession.user || staffSession,
        type: 'staff',
        permissions: getStaffModuleActionPermissions({ staffSession }, CLUB_SECTION_MODULES),
        allowed: true,
      };
    }
  } catch {}

  try {
    const officerSession = await getOfficerSession(request);
    if (officerSession) {
      const officerWebsiteId =
        officerSession?.website_id ||
        officerSession?.websiteId ||
        officerSession?.officer?.websiteId ||
        officerSession?.officer?.website_id;

      if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
        return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
      }

      const officerObj = officerSession.officer || officerSession.user || officerSession;
      const deptLower = String(officerObj?.department || '').toLowerCase().trim();
      const hasPerm =
        ['club', 'clubs'].includes(deptLower) ||
        CLUB_SECTION_MODULES.some((slug) => hasOfficerModulePermission(officerSession, slug, normalizedAction));

      if (!hasPerm) {
        return {
          error: `Forbidden: Officer role does not have permission to ${normalizedAction} clubs.`,
          status: 403,
          code: 'PERMISSION_DENIED',
        };
      }

      const canManageAll = ['club', 'clubs'].includes(deptLower);
      const canAction = (act: string) => CLUB_SECTION_MODULES.some((slug) => hasOfficerModulePermission(officerSession, slug, act));
      return {
        website,
        officerSession,
        user: officerObj,
        type: 'officer',
        permissions: {
          canView: canManageAll || canAction('view'),
          canCreate: canManageAll || canAction('create'),
          canEdit: canManageAll || canAction('edit'),
          canDelete: canManageAll || canAction('delete'),
        },
        allowed: true,
      };
    }
  } catch {}

  return { error: 'Unauthorized: Staff or Officer credentials required.', status: 401, code: 'UNAUTHORIZED' };
}
