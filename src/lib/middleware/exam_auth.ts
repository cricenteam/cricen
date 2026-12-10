import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getStaffSession, hasStaffModulePermission } from './staff';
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

    const hasExamPerm =
      hasStaffModulePermission(staffSession, 'exams', action) ||
      hasStaffModulePermission(staffSession, 'exam', action) ||
      hasStaffModulePermission(staffSession, 'examination', action) ||
      hasStaffModulePermission(staffSession, 'fees-exam', action) ||
      hasStaffModulePermission(staffSession, 'payment-exam-list', action) ||
      hasStaffModulePermission(staffSession, 'payment-exam-paid', action) ||
      hasStaffModulePermission(staffSession, 'payment-exam-unpaid', action) ||
      hasStaffModulePermission(staffSession, 'fees', action) ||
      hasStaffModulePermission(staffSession, 'finance-counter', action) ||
      hasStaffModulePermission(staffSession, 'documents', action);

    if (hasExamPerm) {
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
    error: 'Unauthorized: Staff or Officer examination credentials required.',
    status: 401,
  };
}

export default verifyExamAccess;
