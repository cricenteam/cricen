import { queryDb } from '../database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getStaffSession, hasStaffModulePermission } from './staff';
import { getOfficerSession, hasOfficerModulePermission } from './officer';
import { getCreatorSession } from './creator';
import { getTeacherSession } from './teacher';
import { getStudentSession } from './students';
import { getLearnerSession } from './learners';
import { getWebsiteMonthlyUsageAndLimits } from '../database/usageLimiter';

const COURSE_MODULE_SLUGS = ['lms', 'courses', 'lms-courses', 'fees-courses', 'course-payments', 'course-transactions', 'finance-counter', 'fees', 'course-chat'];

export async function verifyCourseStaffAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const creatorSession = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
    return {
      website,
      staffSession: null,
      isCreator: true,
      actor: {
        type: 'staff' as const,
        id: Number(creatorSession.id || 0),
        name: creatorSession.name || creatorSession.email || 'Creator',
      },
      allowed: true,
    };
  }

  const limits = await getWebsiteMonthlyUsageAndLimits(website.id);
  const hasAllowance =
    limits.isCourseAllowed ||
    (await hasTenantModuleAllowance(website, 'lms')) ||
    (await hasTenantModuleAllowance(website, 'courses'));

  if (!hasAllowance) {
    return {
      error: "The LMS & Course module is not included in this institution's current subscription plan.",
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
      return { error: 'Forbidden: Cross-institution access denied.', status: 403 };
    }

    const permAction = action === 'update' ? 'edit' : action;
    const hasPerm = COURSE_MODULE_SLUGS.some((slug) => hasStaffModulePermission(staffSession, slug, permAction));

    if (!hasPerm) {
      return { error: `Forbidden: Insufficient privileges to ${action} courses.`, status: 403 };
    }

    const staffUser = staffSession.staff || staffSession.user || staffSession;
    return {
      website,
      limits,
      staffSession,
      actor: {
        type: 'staff' as const,
        id: staffUser?.id || staffSession?.id || null,
        name: staffUser?.name || staffUser?.full_name || 'Staff Member',
      },
      allowed: true,
    };
  }

  const officerSession = await getOfficerSession(request);
  if (officerSession) {
    const officer = officerSession.officer || officerSession;
    const offWebsiteId = officer?.website_id || officerSession?.website_id || officerSession?.websiteId;
    if (offWebsiteId && String(offWebsiteId) !== String(website.id)) {
      return { error: 'Forbidden: Cross-institution access denied.', status: 403 };
    }
    const permAction = action === 'update' ? 'edit' : action;
    const isAccountsDept = String(officer?.department || '').toLowerCase().includes('account') || String(officer?.department || '').toLowerCase().includes('finance');
    const hasOffPerm =
      COURSE_MODULE_SLUGS.some((slug) => hasOfficerModulePermission(officerSession, slug, permAction)) ||
      isAccountsDept;
    if (!hasOffPerm) {
      return { error: `Forbidden: Officer lacks privileges to ${action} courses.`, status: 403 };
    }
    return {
      website,
      limits,
      officerSession,
      actor: {
        type: 'officer' as const,
        id: officer?.id || null,
        name: officer?.name || officer?.email || 'Officer',
      },
      allowed: true,
    };
  }

  return { error: 'Unauthorized: Staff or officer access required.', status: 401 };
}

export async function isTeacherAssignedToCourse(websiteId: any, teacherId: any, courseId: any): Promise<boolean> {
  const res = await queryDb(
    `SELECT 1
     FROM website_courses c
     WHERE c.id = $1 AND c.website_id = $2
       AND (
         c.instructor_id = $3
         OR EXISTS (
           SELECT 1 FROM website_course_instructors ci
           WHERE ci.course_id = c.id AND ci.website_id = c.website_id AND ci.teacher_id = $3
         )
       )
     LIMIT 1`,
    [courseId, websiteId, teacherId]
  );
  return res.rows.length > 0;
}

export async function resolveCourseChatActor(request: any, context?: any, courseId?: any): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const creatorSession = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
    return {
      website,
      actor: {
        type: 'staff' as const,
        id: Number(creatorSession.id || 0),
        name: creatorSession.name || creatorSession.email || 'Creator',
        canModerate: true,
      },
    };
  }

  const staffSession = await getStaffSession(request);
  if (staffSession) {
    const staffWebsiteId =
      staffSession?.website_id ||
      staffSession?.websiteId ||
      staffSession?.staff?.websiteId ||
      staffSession?.staff?.website_id;
    const limits = await getWebsiteMonthlyUsageAndLimits(website.id);
    const hasAllowance =
      limits.isCourseAllowed ||
      (await hasTenantModuleAllowance(website, 'lms')) ||
      (await hasTenantModuleAllowance(website, 'courses'));
    const hasPerm = COURSE_MODULE_SLUGS.some((slug) => hasStaffModulePermission(staffSession, slug, 'view'));
    if ((!staffWebsiteId || String(staffWebsiteId) === String(website.id)) && hasAllowance && hasPerm) {
      const staffUser = staffSession.staff || staffSession.user || staffSession;
      return {
        website,
        actor: {
          type: 'staff' as const,
          id: Number(staffUser?.id || staffSession?.id),
          name: staffUser?.name || staffUser?.full_name || 'Staff Moderator',
          canModerate: true,
        },
      };
    }
  }

  const teacherSession = await getTeacherSession(request);
  if (teacherSession && (!teacherSession.website_id || String(teacherSession.website_id) === String(website.id))) {
    if (courseId) {
      const assigned = await isTeacherAssignedToCourse(website.id, teacherSession.id, courseId);
      if (!assigned) {
        return { error: 'Forbidden: You are not assigned as an instructor for this course.', status: 403 };
      }
    }
    return {
      website,
      actor: {
        type: 'teacher' as const,
        id: Number(teacherSession.id),
        name: teacherSession.name || 'Instructor',
        canModerate: true,
      },
    };
  }

  const studentSession = await getStudentSession(request);
  if (studentSession && studentSession.isActive && studentSession.isVerified && (!studentSession.website_id || String(studentSession.website_id) === String(website.id))) {
    if (courseId) {
      const enr = await queryDb(
        `SELECT 1 FROM website_course_enrollments
         WHERE website_id = $1 AND course_id = $2 AND status IN ('active', 'completed')
           AND (student_id = $3 OR learner_id IN (SELECT id FROM website_course_learners WHERE website_id = $1 AND student_id = $3))
         LIMIT 1`,
        [website.id, courseId, studentSession.id]
      );
      if (enr.rows.length === 0) {
        return { error: 'Forbidden: You must be actively enrolled in this course to join discussions.', status: 403 };
      }
    }
    return {
      website,
      actor: {
        type: 'student' as const,
        id: Number(studentSession.id),
        name: studentSession.name || 'Student',
        canModerate: false,
      },
    };
  }

  const learnerSession = await getLearnerSession(request);
  if (learnerSession && (!learnerSession.website_id || String(learnerSession.website_id) === String(website.id))) {
    if (courseId) {
      const enr = await queryDb(
        `SELECT 1 FROM website_course_enrollments
         WHERE website_id = $1 AND course_id = $2 AND learner_id = $3 AND status IN ('active', 'completed')
         LIMIT 1`,
        [website.id, courseId, learnerSession.id]
      );
      if (enr.rows.length === 0) {
        return { error: 'Forbidden: You must be actively enrolled in this course to join discussions.', status: 403 };
      }
    }
    return {
      website,
      actor: {
        type: 'learner' as const,
        id: Number(learnerSession.id),
        name: learnerSession.name || 'Course Learner',
        canModerate: false,
      },
    };
  }

  return { error: 'Unauthorized: Login required to access course discussions.', status: 401 };
}
