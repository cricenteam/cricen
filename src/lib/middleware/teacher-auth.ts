import {
  getStaffModuleActionPermissions,
  verifyStaffModuleAccess,
} from './staff';

export const TEACHER_SECTION_MODULES = [
  'teachers',
  'teacher-management',
  'teacher-list',
  'teacher-registration',
  'teacher-assign',
  'teacher-update',
  'teacher-designations',
  'teacher-qualifications',
  'teacher-settings',
  'teacher-id-card-templates',
  'teacher-id-card-download',
  'teacher-id-card',
  'documents',
  'certificates',
  'certificate-templates',
  'teacher-payroll',
  'teacher-attendance-take',
  'staff-payroll',
  'routine',
  'sis',
  'all',
];

export async function verifyTeacherStaffAccess(
  request: any,
  context?: any,
  action: string = 'view',
  specificModules: string[] = []
): Promise<any> {
  const normalizedAction = action === 'update' ? 'edit' : action;
  const moduleList = specificModules.length > 0
    ? Array.from(new Set([...specificModules, 'teachers', 'teacher-management', 'all']))
    : TEACHER_SECTION_MODULES;

  return verifyStaffModuleAccess(request, context, moduleList, normalizedAction);
}

export function getTeacherActionPermissions(auth: any, specificModules: string[] = []) {
  const moduleList = specificModules.length > 0
    ? Array.from(new Set([...specificModules, 'teachers', 'teacher-management', 'all']))
    : TEACHER_SECTION_MODULES;
  return getStaffModuleActionPermissions(auth, moduleList);
}
