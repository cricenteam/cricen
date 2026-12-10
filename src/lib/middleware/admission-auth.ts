import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from './staff';

export const ADMISSION_SECTION_MODULES = [
  'admissions',
  'admission-circulars',
  'admission-admit-card-templates',
  'admission-admit-card-download',
  'admit-card-templates',
  'documents',
  'admission-circular-update',
  'admission-applicants',
  'admission-incomplete',
  'admission-exam-marks-upload',
  'admission-exam-marks-process',
  'admission-result',
  'admission-enrollment',
  'admission-spams',
  'admission-spam',
];

export async function verifyAdmissionStaffAccess(
  request: any,
  context?: any,
  action: string = 'view'
): Promise<any> {
  const normalizedAction = action === 'update' ? 'edit' : action;
  return verifyStaffModuleAccess(request, context, ADMISSION_SECTION_MODULES, normalizedAction);
}

export function getAdmissionActionPermissions(auth: any) {
  return getStaffModuleActionPermissions(auth, ADMISSION_SECTION_MODULES);
}

export function resolveStaffActorId(auth: any): number | null {
  if (!auth || auth.isCreator) return null;
  const candidate = Number(auth.staff?.id || auth.staffSession?.staff_id || auth.staffSession?.id);
  return Number.isFinite(candidate) && candidate > 0 ? candidate : null;
}
