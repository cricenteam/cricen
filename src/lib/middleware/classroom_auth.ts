import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from './websiteResolver';
import { getStaffSession, hasStaffModulePermission } from './staff';
import { getCreatorSession } from './creator';
import { getOfficerSession } from './officer';
import { getTeacherSession } from './teacher';
import { getStudentSession } from './students';
import { query } from '../database/db';

export async function verifyStaffClassroomAccess(request: any, context?: any, action = 'view'): Promise<any> {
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
        id: creatorSession.id,
        name: creatorSession.name || 'Administrator',
        email: creatorSession.email || null,
        role: 'creator',
      },
      allowed: true,
    };
  }

  const hasAllowance =
    (await hasTenantModuleAllowance(website, 'lms')) ||
    (await hasTenantModuleAllowance(website, 'routine')) ||
    (await hasTenantModuleAllowance(website, 'sis'));
  if (!hasAllowance) {
    return {
      error: "The 'lms' / 'routine' / 'sis' module is not included in this institution's subscription plan.",
      status: 403,
      code: 'MODULE_NOT_SUBSCRIBED',
      website,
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
      return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
    }

    const hasClassroomPerm =
      hasStaffModulePermission(staffSession, 'lms', action) ||
      hasStaffModulePermission(staffSession, 'routine', action) ||
      hasStaffModulePermission(staffSession, 'classrooms', action) ||
      hasStaffModulePermission(staffSession, 'classroom', action) ||
      hasStaffModulePermission(staffSession, 'classes', action) ||
      hasStaffModulePermission(staffSession, 'sis', action);

    if (hasClassroomPerm) {
      const staffUser = staffSession.staff || staffSession.user || staffSession;
      return {
        website,
        actor: {
          type: 'staff',
          id: staffUser?.id || staffSession?.id,
          name: staffUser?.name || 'Staff Member',
          email: staffUser?.email || null,
          role: staffSession?.role || 'staff'
        },
        staffSession,
        allowed: true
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
    const isAcademicOrAdmin =
      dept.includes('academic') ||
      dept.includes('admin') ||
      dept.includes('general') ||
      dept.includes('principal');

    if (isAcademicOrAdmin) {
      return {
        website,
        actor: {
          type: 'officer',
          id: officer.id,
          name: officer.name || 'Officer',
          email: officer.email,
          designation: officer.designation,
          department: officer.department
        },
        officerSession,
        allowed: true
      };
    }
  }

  return {
    error: `Forbidden: Insufficient privileges to ${action} classrooms. Staff or officer role required.`,
    status: staffSession || officerSession ? 403 : 401
  };
}

export async function verifyTeacherClassroomAccess(request: any, context?: any, action = 'view', classroomId: any = null): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const teacherSession = await getTeacherSession(request);
  if (!teacherSession || !teacherSession.teacher) {
    return { error: 'Unauthorized: Teacher session required.', status: 401 };
  }

  const teacher = teacherSession.teacher;
  if (teacher.website_id && String(teacher.website_id) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
  }

  if (classroomId) {
    const crRes = await query(
      `SELECT c.*, cls.name AS class_name, sess.name AS session_name
       FROM website_classrooms c
       LEFT JOIN website_classes cls ON cls.id = c.class_id
       LEFT JOIN website_sessions sess ON sess.id = c.session_id
       WHERE c.id = $1 AND c.website_id = $2
       LIMIT 1`,
      [classroomId, website.id]
    );

    if (crRes.rows.length === 0) {
      return { error: 'Classroom not found.', status: 404 };
    }

    const classroom = crRes.rows[0];

    const assignmentCheck = await query(
      `SELECT 
         (SELECT COUNT(*) FROM website_teacher_academics WHERE website_id = $1 AND teacher_id = $2) AS total_subjects_assigned,
         (SELECT COUNT(*) FROM website_teacher_academics wta
          WHERE wta.website_id = $1 AND wta.teacher_id = $2
            AND (($3::bigint IS NOT NULL AND wta.class_id = $3) OR ($4::bigint IS NOT NULL AND wta.session_id = $4))) AS matching_subjects,
         (SELECT COUNT(*) FROM website_routines wr
          JOIN website_academic_subjects was ON was.id = wr.academic_subject_id
          WHERE wr.website_id = $1 AND wr.teacher_id = $2
            AND (($3::bigint IS NOT NULL AND was.class_id = $3) OR ($4::bigint IS NOT NULL AND was.session_id = $4))) AS matching_periods`,
      [website.id, teacher.id, classroom.class_id || null, classroom.session_id || null]
    );

    const row = assignmentCheck.rows[0];
    const totalAssigned = parseInt(row.total_subjects_assigned || '0', 10);
    const matchingSubjects = parseInt(row.matching_subjects || '0', 10);
    const matchingPeriods = parseInt(row.matching_periods || '0', 10);

    if (totalAssigned > 0 && matchingSubjects === 0 && matchingPeriods === 0) {
      return {
        error: `Forbidden: You are not assigned to teach ${classroom.class_name || 'this class'}.`,
        status: 403
      };
    }

    return {
      website,
      teacher,
      classroom,
      allowed: true
    };
  }

  return {
    website,
    teacher,
    allowed: true
  };
}

export async function verifyStudentClassroomAccess(request: any, context?: any, classroomId: any = null): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 };
  }

  const studentSession = await getStudentSession(request);
  if (!studentSession) {
    return { error: 'Unauthorized: Student session required.', status: 401 };
  }

  const student = studentSession.student || studentSession;
  if (student.website_id && String(student.website_id) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
  }

  if (classroomId) {
    const crRes = await query(
      `SELECT c.*, cls.name AS class_name, sess.name AS session_name
       FROM website_classrooms c
       LEFT JOIN website_classes cls ON cls.id = c.class_id
       LEFT JOIN website_sessions sess ON sess.id = c.session_id
       WHERE c.id = $1 AND c.website_id = $2
       LIMIT 1`,
      [classroomId, website.id]
    );

    if (crRes.rows.length === 0) {
      return { error: 'Classroom not found.', status: 404 };
    }

    const classroom = crRes.rows[0];

    if (
      String(classroom.class_id) !== String(student.class_id) ||
      (classroom.session_id && student.session_id && String(classroom.session_id) !== String(student.session_id))
    ) {
      return {
        error: 'Forbidden: You can only view classrooms belonging to your own enrolled class and session.',
        status: 403
      };
    }

    return {
      website,
      student,
      classroom,
      allowed: true
    };
  }

  return {
    website,
    student,
    allowed: true
  };
}
