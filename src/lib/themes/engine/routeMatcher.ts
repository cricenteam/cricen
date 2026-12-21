import { RouteMatchResult, ThemeFileRecord } from './types';

export function normalizeStorefrontPath(rawPath: string | string[] | undefined): string {
    if (Array.isArray(rawPath)) {
        const joined = rawPath
            .map((s) => String(s || '').trim())
            .filter(Boolean)
            .join('/');
        return joined ? `/${joined.replace(/^\/+|\/+$/g, '')}` : '/';
    }
    const clean = String(rawPath || '').trim().replace(/^\/+|\/+$/g, '');
    return clean ? `/${clean}` : '/';
}

function splitPathSegments(pathStr: string): string[] {
    const cleaned = String(pathStr || '').trim().replace(/^\/+|\/+$/g, '');
    if (!cleaned) return [];
    return cleaned.split('/').filter(Boolean);
}

export function hasPublishedModularHomepage(files: ThemeFileRecord[]): boolean {
    return (files || []).some(
        (f) =>
            f &&
            f.file_kind === 'page' &&
            f.is_published !== false &&
            ((Boolean(f.route_path) && normalizeStorefrontPath(f.route_path || '') === '/') ||
                Boolean(f.is_homepage) ||
                ['home.tpl', 'index.tpl'].includes(String(f.file_name || '').toLowerCase()))
    );
}

/**
 * Matches incoming storefront pathnames against active modular `page` files (`route_path`).
 * Supports static paths, `[param]` dynamic segments, and homepage `/` matching.
 */
export function matchThemeRoute(
    files: ThemeFileRecord[],
    pathname: string | string[] | undefined
): RouteMatchResult | null {
    const normalizedPath = normalizeStorefrontPath(pathname);
    const targetSegs = splitPathSegments(normalizedPath);

    const publishedPages = (files || []).filter(
        (f) => f && f.file_kind === 'page' && f.is_published !== false
    );
    if (publishedPages.length === 0) return null;

    if (normalizedPath === '/') {
        const exactHome =
            publishedPages.find((f) => Boolean(f.route_path) && normalizeStorefrontPath(f.route_path || '') === '/') ||
            publishedPages.find((f) => f.is_homepage) ||
            publishedPages.find((f) => ['home.tpl', 'index.tpl'].includes(String(f.file_name || '').toLowerCase()));
        return exactHome ? { file: exactHome, params: {} } : null;
    }

    let bestMatch: RouteMatchResult | null = null;
    let bestScore = -1;

    for (const file of publishedPages) {
        if (!file.route_path) continue;
        const patternSegs = splitPathSegments(file.route_path);
        if (patternSegs.length !== targetSegs.length) continue;

        const extractedParams: Record<string, string> = {};
        let score = 0;
        let matched = true;

        for (let i = 0; i < patternSegs.length; i++) {
            const pSeg = patternSegs[i];
            const tSeg = targetSegs[i];
            const dynMatch = pSeg.match(/^\[([a-zA-Z0-9_]+)\]$/);
            if (dynMatch) {
                try {
                    extractedParams[dynMatch[1]] = decodeURIComponent(tSeg);
                } catch {
                    extractedParams[dynMatch[1]] = tSeg;
                }
                score += 1;
            } else if (pSeg.toLowerCase() === tSeg.toLowerCase()) {
                score += 10;
            } else {
                matched = false;
                break;
            }
        }

        if (matched && score > bestScore) {
            bestScore = score;
            bestMatch = { file, params: extractedParams };
        }
    }

    return bestMatch;
}
