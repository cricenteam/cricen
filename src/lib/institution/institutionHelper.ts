import { verifyAdminModuleAccess, getAdminModuleActionPermissions } from 'src/lib/middleware/admin';

export const INSTITUTION_MODULES = [
    'website-builder',
    'institutional',
    'institution',
    'about',
    'institutional-about',
    'institutional-missions',
    'institutional-visions',
    'institutional-milestones',
    'histories',
    'institutional-infrastructure',
    'campus-data',
    'facilities',
    'board-members',
    'institutional-board-members',
    'institution-head',
    'institution-board',
    'missions',
    'visions',
    'milestones',
    'infrastructure',
];

export async function verifyInstitutionAdminAccess(request: any, context: any, action: string = 'view') {
    const auth = await verifyAdminModuleAccess(request, context, INSTITUTION_MODULES, action);
    if (auth.error) return auth;
    return {
        ...auth,
        permissions: getAdminModuleActionPermissions(auth, INSTITUTION_MODULES),
        adminId: auth.isCreator
            ? null
            : Number(auth.admin?.id || auth.adminSession?.admin_id || auth.adminSession?.id) || null,
    };
}

export async function parseInstitutionRequest(request: any) {
    const contentType = request.headers.get('content-type') || '';
    const body: any = {};
    let imageFile: any = null;
    if (contentType.includes('multipart/form-data') || contentType.includes('form-data')) {
        const formData = await request.formData();
        for (const [key, value] of formData.entries()) {
            if (value && typeof value === 'object' && typeof value.arrayBuffer === 'function') {
                if (key === 'file' || key === 'image') {
                    imageFile = value;
                }
            } else {
                body[key] = value;
            }
        }
    } else {
        Object.assign(body, await request.json().catch(() => ({})));
    }
    return { body, imageFile };
}

export function parseBoolFlag(val: any, defaultValue: boolean = true): boolean | undefined {
    if (val === undefined) return defaultValue;
    if (val === null) return undefined;
    if (typeof val === 'boolean') return val;
    const s = String(val).trim().toLowerCase();
    if (s === 'false' || s === '0' || s === 'no') return false;
    if (s === 'true' || s === '1' || s === 'yes') return true;
    return defaultValue;
}

export function parseOrderNo(val: any, fallback: number | null = 0): number | null {
    if (val === undefined) return fallback;
    if (val === null || String(val).trim() === '') return fallback;
    const n = Number(val);
    return Number.isInteger(n) ? n : fallback;
}

export function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}

export function cleanNullableString(val: any): string | null | undefined {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = String(val).trim();
    return trimmed === '' ? null : trimmed;
}
