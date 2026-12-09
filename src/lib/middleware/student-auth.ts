import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from './staff';

export const STUDENT_SECTION_MODULES = [
  'sis',
  'student-management',
  'student',
  'student-data',
  'student-registration',
  'student-verify',
  'student-basic-info',
  'student-academic-info',
  'student-address-info',
  'student-guardian-data',
  'student-images',
  'student-general-migration',
  'student-merit-migration',
  'student-delete',
  'student-drop-out',
  'student-exits',
  'student-id-card-templates',
  'student-id-card-download',
  'search-single-student',
  'search-filtered-students',
];

export async function verifyStudentStaffAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const normalizedAction = action === 'update' ? 'edit' : action;
  return verifyStaffModuleAccess(request, context, STUDENT_SECTION_MODULES, normalizedAction);
}

export function getStudentActionPermissions(auth: any) {
  return getStaffModuleActionPermissions(auth, STUDENT_SECTION_MODULES);
}
