/**
 * Lightweight client-side deduplicated fetcher & nested path resolver
 * so multiple modular Puck components bound to the same /api/[domain]/... route
 * share a single HTTP request cleanly.
 */

const cacheStore = new Map<string, { data: any; timestamp: number }>();
const inflightRequests = new Map<string, Promise<any>>();
const CLIENT_TTL_MS = 20_000;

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
