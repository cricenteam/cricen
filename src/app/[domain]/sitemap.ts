import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { queryDb } from 'src/lib/database/db';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getActiveTenantFrontendTheme } from 'src/lib/themes/themeService';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const headerList = await headers();
    const website = await resolveWebsiteFromRequest({ headers: headerList }).catch(() => null);
    if (!website || website.is_active === false) {
        return [];
    }

    const baseUrl = sanitizeSafeUrl(getWebsiteUrl(website), '').replace(/\/+$/, '');
    if (!baseUrl) return [];

    const entries: MetadataRoute.Sitemap = [
        {
            url: `${baseUrl}/`,
            lastModified: new Date(),
            changeFrequency: 'daily',
            priority: 1,
        },
    ];
    const seenUrls = new Set<string>([`${baseUrl}/`]);

    const [activeTheme, noticesRes, coursesRes] = await Promise.all([
        getActiveTenantFrontendTheme(Number(website.id)).catch(() => null),
        queryDb(
            `SELECT id, slug, updated_at, published_date
             FROM website_notices
             WHERE website_id = $1 AND is_active = TRUE
               AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
             ORDER BY published_date DESC, id DESC
             LIMIT 200`,
            [website.id]
        ).catch(() => ({ rows: [] })),
        queryDb(
            `SELECT id, slug, updated_at, created_at
             FROM website_courses
             WHERE website_id = $1 AND is_published = TRUE AND audience IN ('public', 'both')
             ORDER BY created_at DESC, id DESC
             LIMIT 200`,
            [website.id]
        ).catch(() => ({ rows: [] })),
    ]);

    for (const pg of activeTheme?.pages || []) {
        if (!pg || pg.is_published === false || pg.is_homepage) continue;
        const cleanSlug = String(pg.slug || '').trim().replace(/^\/+|\/+$/g, '');
        if (!cleanSlug || cleanSlug === 'home' || cleanSlug.includes('[')) continue;
        const url = `${baseUrl}/${cleanSlug}`;
        if (!seenUrls.has(url)) {
            seenUrls.add(url);
            entries.push({
                url,
                lastModified: pg.updated_at ? new Date(pg.updated_at) : new Date(),
                changeFrequency: 'weekly',
                priority: 0.8,
            });
        }
    }

    for (const n of noticesRes.rows || []) {
        const key = String(n.slug || n.id || '').trim();
        if (!key) continue;
        const url = `${baseUrl}/notices/${encodeURIComponent(key)}`;
        if (!seenUrls.has(url)) {
            seenUrls.add(url);
            entries.push({
                url,
                lastModified: n.updated_at || n.published_date ? new Date(n.updated_at || n.published_date) : new Date(),
                changeFrequency: 'weekly',
                priority: 0.7,
            });
        }
    }

    for (const c of coursesRes.rows || []) {
        const key = String(c.slug || c.id || '').trim();
        if (!key) continue;
        const url = `${baseUrl}/courses/${encodeURIComponent(key)}`;
        if (!seenUrls.has(url)) {
            seenUrls.add(url);
            entries.push({
                url,
                lastModified: c.updated_at || c.created_at ? new Date(c.updated_at || c.created_at) : new Date(),
                changeFrequency: 'weekly',
                priority: 0.7,
            });
        }
    }

    return entries;
}
