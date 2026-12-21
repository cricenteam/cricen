import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getAdminSession, hasAdminModulePermission } from './admin';
import { getOfficerSession, hasOfficerModulePermission } from './officer';

export async function verifyExamAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const creatorSession: any = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id || creatorSession.creator?.id) === String(website.creator_id) || creatorSession.is_admin || creatorSession.isDeveloper)) {
    return {
      website,
      actor: {
        type: 'creator',
        id: Number(creatorSession.id || creatorSession.creator?.id || 0) || null,
        name: creatorSession.name || creatorSession.creator?.name || 'Administrator',
      },
      allowed: true,
    };
  }

  const hasAllowance =
    (await hasTenantModuleAllowance(website, 'exams')) ||
    (await hasTenantModuleAllowance(website, 'fees')) ||
    (await hasTenantModuleAllowance(website, 'documents'));
  if (!hasAllowance) {
    return {
      error: "The Examinations & Report Cards module is not included in this institution's current subscription plan. Please upgrade your package.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
    };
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

    const hasExamPerm =
      hasAdminModulePermission(adminSession, 'exams', action) ||
      hasAdminModulePermission(adminSession, 'exam', action) ||
      hasAdminModulePermission(adminSession, 'examination', action) ||
      hasAdminModulePermission(adminSession, 'fees-exam', action) ||
      hasAdminModulePermission(adminSession, 'payment-exam-list', action) ||
      hasAdminModulePermission(adminSession, 'payment-exam-paid', action) ||
      hasAdminModulePermission(adminSession, 'payment-exam-unpaid', action) ||
      hasAdminModulePermission(adminSession, 'fees', action) ||
      hasAdminModulePermission(adminSession, 'finance-counter', action) ||
      hasAdminModulePermission(adminSession, 'documents', action);

    if (hasExamPerm) {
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
        allowed: true,
      };
    }

    return {
      error: `Forbidden: You do not have permission to ${action} examination records.`,
      status: 403,
      code: 'PERMISSION_DENIED',
    };
  }

  const officerSession = await getOfficerSession(request);
  if (officerSession) {
    const officerWebsiteId =
      officerSession?.website_id ||
      officerSession?.websiteId ||
      officerSession?.officer?.websiteId ||
      officerSession?.officer?.website_id;

    if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }

    const officer = officerSession.officer || officerSession.user || officerSession;
    const dept = (officer?.department || officer?.designation || '').toLowerCase();
    const isExamDept =
      dept.includes('exam') ||
      dept.includes('academic') ||
      dept.includes('controller') ||
      dept.includes('registrar') ||
      dept.includes('account') ||
      dept.includes('finance');
    const hasOfficerPerm =
      hasOfficerModulePermission(officerSession, 'exams', action) ||
      hasOfficerModulePermission(officerSession, 'exam', action) ||
      hasOfficerModulePermission(officerSession, 'fees-exam', action) ||
      hasOfficerModulePermission(officerSession, 'payment-exam-list', action) ||
      hasOfficerModulePermission(officerSession, 'fees', action) ||
      hasOfficerModulePermission(officerSession, 'finance-counter', action) ||
      isExamDept;

    if (hasOfficerPerm) {
      return {
        website,
        actor: {
          type: 'officer',
          id: officer?.id || officerSession?.id,
          name: officer?.name || 'Officer',
          email: officer?.email || null,
          department: officer?.department || null,
        },
        allowed: true,
      };
    }

    return {
      error: `Forbidden: Officer does not have permission to ${action} examination records.`,
      status: 403,
      code: 'PERMISSION_DENIED',
    };
  }

  return {
    error: 'Unauthorized: Admin or Officer examination credentials required.',
    status: 401,
  };
}

export default verifyExamAccess;
