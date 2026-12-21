import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getAdminSession, hasAdminModulePermission } from './admin';
import { getOfficerSession, hasOfficerModulePermission } from './officer';

export const LIBRARY_ALL_MODULES = [
  'library',
  'management-library',
  'library-books',
  'library-book-category',
  'library-book-writer',
  'library-books-publishers',
  'library-bookshelf',
  'library-student-issue',
  'library-student-return',
  'library-teacher-issue',
  'library-teacher-return',
];

export async function verifyLibraryAccess(
  request: any,
  context?: any,
  action: string = 'view',
  moduleSlugs: string[] = LIBRARY_ALL_MODULES
): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const hasAllowance = await hasTenantModuleAllowance(website, 'library');
  if (!hasAllowance) {
    return {
      error: "The Library Management module is not included in this institution's current subscription plan. Please upgrade your package.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
    };
  }

  const normalizedAction = action === 'update' ? 'edit' : action;

  const creatorSession = await getCreatorSession(request);
  if (creatorSession) {
    const creatorId = creatorSession.creator?.id || creatorSession.id || creatorSession.creatorId;
    if ((creatorId && String(creatorId) === String(website.creator_id)) || creatorSession.isDeveloper) {
      const actorObj = creatorSession.creator || creatorSession;
      return {
        website,
        isCreator: true,
        actor: {
          type: 'developer',
          id: null,
          name: actorObj.name || 'Administrator',
          email: actorObj.email || null,
        },
        allowed: true,
      };
    }
  }

  const adminSession = await getAdminSession(request);
  if (adminSession) {
    const adminWebsiteId =
      adminSession?.website_id ||
      adminSession?.websiteId ||
      adminSession?.admin?.websiteId ||
      adminSession?.admin?.website_id;

    if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }

    if (hasAdminModulePermission(adminSession, moduleSlugs, normalizedAction)) {
      const adminUser = adminSession.admin || adminSession.user || adminSession;
      return {
        website,
        actor: {
          type: 'admin',
          id: adminUser.id || adminUser.admin_id || null,
          name: adminUser.name || adminUser.full_name || 'Admin Member',
          email: adminUser.email || null,
        },
        allowed: true,
      };
    }

    return {
      error: `Forbidden: You do not have permission to ${normalizedAction} library records.`,
      status: 403,
      code: 'PERMISSION_DENIED',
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
      return { error: 'Forbidden: Cross-tenant officer access denied.', status: 403 };
    }

    const officerPerms = officerSession.permissions || officerUser.permissions || {};
    const hasExplicitPerms = Object.keys(officerPerms).some((slug) => LIBRARY_ALL_MODULES.includes(slug));
    const isLibraryDept = String(officerUser.department || '').toLowerCase().trim() === 'library';

    const hasActionPerm = hasExplicitPerms
      ? moduleSlugs.some((slug) => hasOfficerModulePermission(officerSession, slug, normalizedAction))
      : isLibraryDept;

    if (hasActionPerm) {
      return {
        website,
        actor: {
          type: 'officer',
          id: officerUser.id || officerSession.officer_id || null,
          name: officerUser.name || 'Library Officer',
          email: officerUser.email || null,
        },
        allowed: true,
      };
    }

    return {
      error: `Forbidden: Officer does not have permission to ${normalizedAction} library records.`,
      status: 403,
      code: 'PERMISSION_DENIED',
    };
  }

  return { error: 'Unauthorized: Admin, Officer, or Administrator credentials required.', status: 401 };
}

export default verifyLibraryAccess;
