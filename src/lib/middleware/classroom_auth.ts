import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from './websiteResolver';
import { verifyStaffModuleAccess } from './staff';
import { getTeacherSession } from './teacher';
import { getStudentSession } from './student';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { isStudentMatchingAcademicScope, verifyTeacherAcademicPermission } from 'src/lib/exams/examHelpers';

export const CLASSROOM_SECTION_MODULES = [
  'classroom',
  'classrooms',
  'academic-classroom',
  'teacher-classroom',
  'subjects',
  'academic-subject',
];

const CLASSROOM_JOINED_SELECT = `
  SELECT c.*,
         ws.name AS subject_name,
         ws.code AS subject_code,
         ws.type AS subject_type,
         was.full_marks,
         was.pass_marks,
         was.is_optional,
         wd.name AS department_name,
         wd.code AS department_code,
         wses.name AS session_name,
         wsem.name AS semester_name,
         wsem.code AS semester_code,
         wc.name AS class_name,
         wc.code AS class_code,
         wsec.name AS section_name
  FROM website_classrooms c
  LEFT JOIN website_academic_subject was ON was.id = c.academic_subject_id
  LEFT JOIN website_subjects ws ON ws.id = COALESCE(c.subject_id, was.subject_id)
  LEFT JOIN website_departments wd ON wd.id = COALESCE(c.department_id, was.department_id)
  LEFT JOIN website_sessions wses ON wses.id = COALESCE(c.session_id, was.session_id)
  LEFT JOIN website_semesters wsem ON wsem.id = COALESCE(c.semester_id, was.semester_id)
  LEFT JOIN website_classes wc ON wc.id = COALESCE(c.class_id, was.class_id)
  LEFT JOIN website_sections wsec ON wsec.id = COALESCE(c.section_id, was.section_id)
`;

export async function verifyStaffClassroomAccess(request: any, context?: any, action: string = 'view') {
  return verifyStaffModuleAccess(request, context, CLASSROOM_SECTION_MODULES, action);
}

export async function verifyTeacherClassroomAccess(
  request: any,
  context?: any,
  _action: string = 'view',
  classroomId: any = null
): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const teacherSession = await getTeacherSession(request);
  if (!teacherSession) {
    return { error: 'Unauthorized: Please sign in to the Teacher Portal.', status: 401, code: 'UNAUTHORIZED' };
  }

  const teacherWebsiteId =
    teacherSession.website_id ||
    teacherSession.websiteId ||
    teacherSession.teacher?.website_id ||
    teacherSession.teacher?.websiteId;

  if (teacherWebsiteId && String(teacherWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
  }

  const teacherId = teacherSession.id || teacherSession.teacherId || teacherSession.teacher?.id;
  if (!teacherId) {
    return { error: 'Unauthorized: Invalid teacher session.', status: 401, code: 'INVALID_SESSION' };
  }

  const teacherRes = await queryDb(
    `SELECT id, website_id, name, email, employee_id, designation_id, is_active
     FROM website_teachers
     WHERE id = $1 AND website_id = $2
     LIMIT 1`,
    [teacherId, website.id]
  );

  if (teacherRes.rows.length === 0) {
    return { error: 'Forbidden: Teacher profile not found for this institution.', status: 403, code: 'TEACHER_NOT_FOUND' };
  }

  const teacher = teacherRes.rows[0];
  if (!teacher.is_active) {
    return { error: 'Forbidden: Your teacher account is currently inactive.', status: 403, code: 'TEACHER_INACTIVE' };
  }

  if (!classroomId) {
    return { website, teacher, teacherSession, allowed: true };
  }

  const parsedClassroomId = parseInt(String(classroomId), 10);
  if (!Number.isFinite(parsedClassroomId) || parsedClassroomId <= 0) {
    return { error: 'Invalid classroom identifier.', status: 400, code: 'INVALID_CLASSROOM_ID' };
  }

  const crRes = await queryDb(
    `${CLASSROOM_JOINED_SELECT} WHERE c.id = $1 AND c.website_id = $2 LIMIT 1`,
    [parsedClassroomId, website.id]
  );

  if (crRes.rows.length === 0) {
    return { error: 'Classroom not found.', status: 404, code: 'CLASSROOM_NOT_FOUND' };
  }

  const classroom = crRes.rows[0];
  let hasAccess = false;

  if (classroom.academic_subject_id || classroom.subject_id) {
    hasAccess = await verifyTeacherAcademicPermission(website.id, teacher.id, {
      academic_subject_id: classroom.academic_subject_id,
      subject_id: classroom.subject_id,
      department_id: classroom.department_id,
      session_id: classroom.session_id,
      semester_id: classroom.semester_id,
      class_id: classroom.class_id,
      section_id: classroom.section_id,
    });
  } else {
    const scopeCheck = await queryDb(
      `SELECT id FROM website_teacher_academics
       WHERE website_id = $1
         AND teacher_id = $2
         AND ($3::bigint IS NULL OR department_id IS NULL OR department_id = $3)
         AND ($4::bigint IS NULL OR session_id IS NULL OR session_id = $4)
         AND ($5::bigint IS NULL OR semester_id IS NULL OR semester_id = $5)
         AND ($6::bigint IS NULL OR class_id IS NULL OR class_id = $6)
         AND ($7::bigint IS NULL OR section_id IS NULL OR section_id = $7)
       LIMIT 1`,
      [
        website.id,
        teacher.id,
        classroom.department_id || null,
        classroom.session_id || null,
        classroom.semester_id || null,
        classroom.class_id || null,
        classroom.section_id || null,
      ]
    );
    hasAccess = scopeCheck.rows.length > 0;
  }

  if (!hasAccess) {
    return {
      error: 'Forbidden: You are not assigned to teach in this classroom.',
      status: 403,
      code: 'TEACHER_NOT_ASSIGNED',
    };
  }

  return { website, teacher, teacherSession, classroom, allowed: true };
}

export async function verifyStudentClassroomAccess(
  request: any,
  context?: any,
  classroomId: any = null
): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const studentSession = await getStudentSession(request);
  if (!studentSession) {
    return { error: 'Unauthorized: Please sign in to the Student Portal.', status: 401, code: 'UNAUTHORIZED' };
  }

  const studentWebsiteId =
    studentSession.website_id ||
    studentSession.websiteId ||
    studentSession.student?.website_id ||
    studentSession.student?.websiteId;

  if (studentWebsiteId && String(studentWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
  }

  const studentId = studentSession.id || studentSession.studentId || studentSession.student?.id;
  if (!studentId) {
    return { error: 'Unauthorized: Invalid student session.', status: 401, code: 'INVALID_SESSION' };
  }

  const stuRes = await queryDb(
    `SELECT s.id, s.website_id, s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
            s.registration_no, s.roll_no,
            COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
            COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
            COALESCE(info.is_active, FALSE) AS is_active,
            COALESCE(info.verification_status, 'pending_setup') AS verification_status,
            COALESCE(info.name, info.data->>'name', s.registration_no) AS student_name,
            wse.id AS exit_id, wse.exit_type,
            COALESCE(wse.is_login_allowed, TRUE) AS exit_login_allowed,
            wse.login_allowed_until AS exit_login_until
     FROM website_students s
     LEFT JOIN website_student_info info ON info.student_id = s.id
     LEFT JOIN website_student_exits wse ON wse.student_id = s.id AND wse.website_id = s.website_id
     WHERE s.id = $1 AND s.website_id = $2
     LIMIT 1`,
    [studentId, website.id]
  );

  if (stuRes.rows.length === 0) {
    return { error: 'Forbidden: Student profile not found for this institution.', status: 403, code: 'STUDENT_NOT_FOUND' };
  }

  const student = stuRes.rows[0];
  if (!student.is_active || String(student.verification_status || '').toLowerCase() === 'rejected') {
    return { error: 'Forbidden: Student account is not active.', status: 403, code: 'STUDENT_INACTIVE' };
  }
  if (student.exit_id) {
    const exitUntil = student.exit_login_until ? new Date(student.exit_login_until) : null;
    if (!student.exit_login_allowed || (exitUntil && exitUntil.getTime() <= Date.now())) {
      return { error: 'Forbidden: Post-exit portal access window has expired.', status: 403, code: 'EXIT_ACCESS_EXPIRED' };
    }
  }
  if (student.admission_fee_required && !student.admission_fee_paid) {
    return { error: 'Forbidden: Admission fee must be paid to access classrooms.', status: 403, code: 'ADMISSION_FEE_UNPAID' };
  }

  const academicConfig = await getWebsiteAcademicConfig(website.id);

  if (!classroomId) {
    return { website, student, studentSession, academicConfig, allowed: true };
  }

  const parsedClassroomId = parseInt(String(classroomId), 10);
  if (!Number.isFinite(parsedClassroomId) || parsedClassroomId <= 0) {
    return { error: 'Invalid classroom identifier.', status: 400, code: 'INVALID_CLASSROOM_ID' };
  }

  const crRes = await queryDb(
    `${CLASSROOM_JOINED_SELECT} WHERE c.id = $1 AND c.website_id = $2 LIMIT 1`,
    [parsedClassroomId, website.id]
  );

  if (crRes.rows.length === 0) {
    return { error: 'Classroom not found.', status: 404, code: 'CLASSROOM_NOT_FOUND' };
  }

  const classroom = crRes.rows[0];
  if (!classroom.is_active) {
    return { error: 'This classroom is currently inactive.', status: 403, code: 'CLASSROOM_INACTIVE' };
  }

  const matchesScope = isStudentMatchingAcademicScope(classroom, student, academicConfig);
  if (!matchesScope) {
    return {
      error: 'Forbidden: You are not enrolled in this academic subject classroom.',
      status: 403,
      code: 'STUDENT_NOT_ENROLLED',
    };
  }

  return { website, student, studentSession, academicConfig, classroom, allowed: true };
}
