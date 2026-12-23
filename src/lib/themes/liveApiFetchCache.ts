/**
 * Lightweight deduplicated fetcher, SSR seed store & nested path resolver
 * so multiple modular Puck components bound to the same /api/[domain]/... route
 * share pre-fetched SSR data immediately without client fetch waterfalls.
 */

const cacheStore = new Map<string, { data: any; timestamp: number }>();
const inflightRequests = new Map<string, Promise<any>>();
const CLIENT_TTL_MS = 20_000;

const HOME_PUBLIC_PREFIXES = new Set([
    'about',
    'abouts',
    'academic-config',
    'academic-expenses',
    'academic-subject',
    'academic-subject-teachers',
    'admissions',
    'admission-status',
    'alumni',
    'announcements',
    'apply',
    'awards',
    'board-members',
    'campus-data',
    'class-info',
    'classes',
    'club-news',
    'clubs',
    'collaborations',
    'contact',
    'courses',
    'department-info',
    'departments',
    'designations',
    'download-exe',
    'events',
    'facilities',
    'faqs',
    'gallery',
    'histories',
    'hostels',
    'infrastructure',
    'institution-heads',
    'milestones',
    'missions',
    'news',
    'notices',
    'officers',
    'pay',
    'policies',
    'public',
    'stats',
    'teachers',
    'theme',
    'visions',
    'website-settings',
]);

export function normalizeHomeApiEndpoint(endpoint: string | null | undefined): string {
    const clean = String(endpoint || '').trim().replace(/^\/+/, '');
    if (!clean) return '';
    const [pathPart, qs] = clean.split('?');
    const cleanPath = pathPart.replace(/^\/+/, '');
    const firstSeg = cleanPath.split('/')[0].toLowerCase();
    const normalizedPath = HOME_PUBLIC_PREFIXES.has(firstSeg) ? `home/${cleanPath}` : cleanPath;
    return qs ? `${normalizedPath}?${qs}` : normalizedPath;
}

export function buildCanonicalFeedEndpoint(
    baseEndpoint: string,
    customEndpoint?: string | null,
    options?: {
        limit?: number | string | null;
        sort?: 'asc' | 'desc' | string | null;
        categoryId?: number | string | null;
        maxLimit?: number;
    }
): string {
    const raw = normalizeHomeApiEndpoint(String(customEndpoint || baseEndpoint || ''));
    if (!raw) return '';

    const [pathPart, existingQs = ''] = raw.split('?');
    const params = new URLSearchParams(existingQs);
    const maxCap = Math.min(100, Math.max(1, options?.maxLimit || 100));

    if (options?.limit !== undefined && options?.limit !== null && !params.has('limit')) {
        const rawLim = String(options.limit).trim().toLowerCase();
        const parsed = rawLim === 'all' ? maxCap : Math.min(maxCap, Math.max(1, Number(options.limit) || 10));
        params.set('limit', String(parsed));
    }
    if (options?.sort && !params.has('sort')) {
        const s = String(options.sort).trim().toLowerCase() === 'asc' ? 'asc' : 'desc';
        params.set('sort', s);
    }
    if (options?.categoryId !== undefined && options?.categoryId !== null && String(options.categoryId).trim() !== '' && !params.has('categoryId')) {
        const cleanCat = String(options.categoryId).trim();
        if (/^\d+$/.test(cleanCat)) {
            params.set('categoryId', cleanCat);
        }
    }

    const qs = params.toString();
    return qs ? `${pathPart}?${qs}` : pathPart;
}

export function seedTenantPublicApiCache(urlOrMap: string | Record<string, any> | null | undefined, data?: any): void {
    if (!urlOrMap) return;
    const now = Date.now();
    if (typeof urlOrMap === 'string') {
        if (data !== undefined) {
            cacheStore.set(urlOrMap, { data, timestamp: now });
        }
        return;
    }
    if (typeof urlOrMap === 'object') {
        for (const [key, val] of Object.entries(urlOrMap)) {
            if (key && val !== undefined) {
                cacheStore.set(key, { data: val, timestamp: now });
            }
        }
    }
}

export function getSyncedTenantPublicApiCache(url: string | null | undefined): any | null {
    if (!url) return null;
    const existing = cacheStore.get(url);
    if (!existing) return null;
    if (typeof window !== 'undefined' && Date.now() - existing.timestamp > CLIENT_TTL_MS * 3) {
        return null;
    }
    return existing.data;
}

export async function fetchTenantPublicApiCached(url: string): Promise<any> {
    if (!url) return null;
    const now = Date.now();
    const existing = cacheStore.get(url);
    if (existing && now - existing.timestamp < CLIENT_TTL_MS) {
        return existing.data;
    }

    const inflight = inflightRequests.get(url);
    if (inflight) {
        return inflight;
    }

    const promise = fetch(url)
        .then(async (res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            cacheStore.set(url, { data: json, timestamp: Date.now() });
            return json;
        })
        .finally(() => {
            inflightRequests.delete(url);
        });

    inflightRequests.set(url, promise);
    return promise;
}

export function resolveJsonPath(obj: any, rawPath: string): any {
    if (!obj || !rawPath) return undefined;
    const clean = String(rawPath).trim();
    if (!clean) return undefined;

    if (Object.prototype.hasOwnProperty.call(obj, clean)) {
        return obj[clean];
    }

    const parts = clean.split('.').filter(Boolean);
    let cursor = obj;
    for (const part of parts) {
        if (cursor === null || cursor === undefined) return undefined;
        if (Array.isArray(cursor) && /^\d+$/.test(part)) {
            cursor = cursor[Number(part)];
        } else if (typeof cursor === 'object') {
            cursor = cursor[part];
        } else {
            return undefined;
        }
    }
    return cursor;
}

export function formatBoundValue(val: any): string {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
        return String(val);
    }
    if (Array.isArray(val)) {
        return val.map((x) => (typeof x === 'object' ? (x.name || x.title || '') : String(x))).filter(Boolean).join(', ');
    }
    if (typeof val === 'object') {
        return String(val.name || val.title || val.label || '');
    }
    return '';
}
