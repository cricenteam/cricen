import { getAdminModuleActionPermissions, verifyAdminModuleAccess } from './admin';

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
  'student-transferred',
  'graduated-students',
  'student-rusticated',
  'student-exits',
  'student-id-card-templates',
  'student-id-card-download',
  'documents',
  'tc-templates',
  'tc',
  'testimonial-templates',
  'testimonials',
  'certificate-templates',
  'certificates',
  'payment-receipt-templates',
  'payment-receipt',
  'admit-card-templates',
  'exam-admit-card-download',
  'admission-admit-card-download',
  'club-member-card-templates',
  'club-member-card-download',
  'search-single-student',
  'search-filtered-students',
];

export async function verifyStudentAdminAccess(request: any, context?: any, action = 'view'): Promise<any> {
  const normalizedAction = action === 'update' ? 'edit' : action;
  return verifyAdminModuleAccess(request, context, STUDENT_SECTION_MODULES, normalizedAction);
}

export function getStudentActionPermissions(auth: any) {
  return getAdminModuleActionPermissions(auth, STUDENT_SECTION_MODULES);
}
