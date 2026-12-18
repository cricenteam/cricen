/**
 * Shared frontend & server helper to normalize tenant (home) paths and check
 * whether a route is permitted under the tenant's active subscription package (`website_home_modules`).
 */

const PATH_PARENT_ALIASES: Record<string, string> = {
    faculty: '/teachers',
};

const ALWAYS_PUBLIC_ROUTES = new Set<string>([
    '/',
    '/auth',
]);

export function isExternalHref(rawPath: string): boolean {
    const trimmed = String(rawPath || '').trim().toLowerCase();
    return (
        trimmed === '#' ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('mailto:') ||
        trimmed.startsWith('tel:')
    );
}

export function stripTenantPrefixFromPath(rawPath: string, tenantSlug?: string): string {
    const rawTrimmed = String(rawPath || '').trim();
    if (isExternalHref(rawTrimmed)) return rawTrimmed;
    const withoutQuery = rawTrimmed.split('?')[0].split('#')[0].trim();
    let clean = withoutQuery.toLowerCase().replace(/\/+$/, '') || '/';
    if (!clean.startsWith('/')) clean = `/${clean}`;

    if (tenantSlug) {
        const slugLower = String(tenantSlug).trim().toLowerCase();
        if (slugLower && clean === `/${slugLower}`) {
            return '/';
        }
        if (slugLower && clean.startsWith(`/${slugLower}/`)) {
            clean = clean.slice(slugLower.length + 1) || '/';
        }
    }
    return clean;
}

export function isHomePathAllowed(
    rawPath: string,
    allowedHomeModulePaths?: string[] | null,
    tenantSlug?: string,
    hasSubscriptionPackage?: boolean
): boolean {
    if (isExternalHref(rawPath)) {
        return true;
    }

    const clean = stripTenantPrefixFromPath(rawPath, tenantSlug);
    if (ALWAYS_PUBLIC_ROUTES.has(clean) || clean.startsWith('/auth/')) {
        return true;
    }

    if (!Array.isArray(allowedHomeModulePaths)) {
        return true;
    }

    if (allowedHomeModulePaths.length === 0) {
        return !hasSubscriptionPackage;
    }

    const firstSeg = clean.split('/').filter(Boolean)[0] || '';
    const canonicalSegment = PATH_PARENT_ALIASES[firstSeg] || `/${firstSeg}`;

    return allowedHomeModulePaths.some((p) => {
        const allowedClean = String(p || '').trim().toLowerCase().replace(/\/+$/, '') || '/';
        if (allowedClean === '/') return clean === '/';
        return (
            clean === allowedClean ||
            clean.startsWith(`${allowedClean}/`) ||
            canonicalSegment === allowedClean
        );
    });
}

export function isWebsiteDestinationAllowed(
    rawPath: string,
    website?: any,
    tenantSlug?: string
): boolean {
    if (!website) return true;
    if (isExternalHref(rawPath)) return true;

    const clean = stripTenantPrefixFromPath(rawPath, tenantSlug || website?.slug || website?.subdomain);

    if (clean.startsWith('/auth/')) {
        if (clean === '/auth/student' || clean.startsWith('/auth/student/')) {
            return website.is_available_student_panel !== false;
        }
        if (clean === '/auth/applicant' || clean.startsWith('/auth/applicant/')) {
            return website.is_available_applicant_panel !== false;
        }
        if (clean === '/auth/learner' || clean.startsWith('/auth/learner/')) {
            return website.is_available_learner_panel !== false;
        }
        if (clean === '/auth/access/teacher' || clean.startsWith('/auth/access/teacher/')) {
            return website.is_available_teacher_panel !== false;
        }
        if (clean === '/auth/access/staff' || clean.startsWith('/auth/access/staff/')) {
            return website.is_available_staff_panel !== false;
        }
        if (clean === '/auth/access/officer' || clean.startsWith('/auth/access/officer/')) {
            return website.is_available_officer_panel !== false;
        }
        if (clean === '/auth/access') {
            return (
                website.is_available_teacher_panel !== false ||
                website.is_available_staff_panel !== false ||
                website.is_available_officer_panel !== false
            );
        }
        return true;
    }

    const hasSubPkg = Boolean(website?.package_id || website?.package?.id || website?.subscription_id);
    return isHomePathAllowed(
        rawPath,
        website?.allowed_home_module_paths,
        tenantSlug || website?.slug || website?.subdomain,
        hasSubPkg
    );
}
