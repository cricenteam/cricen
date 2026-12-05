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

export function stripTenantPrefixFromPath(rawPath: string, tenantSlug?: string): string {
    const withoutQuery = String(rawPath || '').split('?')[0].split('#')[0].trim();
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
