import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getCreatorSession } from './creator';
import { getAdminSession, hasAdminModulePermission } from './admin';
import { getOfficerSession, hasOfficerModulePermission } from './officer';
import { getTeacherSession } from './teacher';
import { getAcademicHeadScope } from 'src/lib/academic/academicHeadScope';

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

/**
 * Exam authority verification for Admin Panel / Academic Head shared workflows:
 * Allows Creator, permitted Admin, or an active Teacher assigned as Academic Head
 * (returning `academicHeadScope` so callers strictly scope to `primaryScopeIds`).
 */
export async function verifyExamAuthorityAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const base = await verifyExamAccess(request, context, action);
  if (base?.allowed) return base;
  if (base?.status === 404 || base?.code === 'MODULE_NOT_SUBSCRIBED') return base;

  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const teacherSession = await getTeacherSession(request);
  if (teacherSession && teacherSession.id) {
    const teacherWebsiteId = teacherSession?.website_id || teacherSession?.websiteId;
    if (teacherWebsiteId && String(teacherWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }
    const scope = await getAcademicHeadScope(website.id, teacherSession.id);
    if (scope.isAcademicHead) {
      return {
        website,
        actor: {
          type: 'academic_head',
          id: Number(teacherSession.id),
          name: teacherSession.name || 'Academic Head',
          email: teacherSession.email || null,
          role: 'academic_head',
        },
        academicHeadScope: scope,
        allowed: true,
      };
    }
  }

  return base;
}

export default verifyExamAccess;
