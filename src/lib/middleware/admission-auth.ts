import { getAdminModuleActionPermissions, verifyAdminModuleAccess } from './admin';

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

export async function verifyAdmissionAdminAccess(
  request: any,
  context?: any,
  action: string = 'view'
): Promise<any> {
  const normalizedAction = action === 'update' ? 'edit' : action;
  return verifyAdminModuleAccess(request, context, ADMISSION_SECTION_MODULES, normalizedAction);
}

export function getAdmissionActionPermissions(auth: any) {
  return getAdminModuleActionPermissions(auth, ADMISSION_SECTION_MODULES);
}

export function resolveAdminActorId(auth: any): number | null {
  if (!auth || auth.isCreator) return null;
  const candidate = Number(auth.admin?.id || auth.adminSession?.admin_id || auth.adminSession?.id);
  return Number.isFinite(candidate) && candidate > 0 ? candidate : null;
}
