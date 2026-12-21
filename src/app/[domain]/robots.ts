import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
    const headerList = await headers();
    const website = await resolveWebsiteFromRequest({ headers: headerList }).catch(() => null);
    const baseUrl = website
        ? sanitizeSafeUrl(getWebsiteUrl(website), '').replace(/\/+$/, '')
        : '';

    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: [
                    '/api/',
                    '/auth/',
                    '/admin-panel/',
                    '/student/',
                    '/teacher/',
                    '/officer/',
                    '/applicant/',
                    '/learner/',
                ],
            },
        ],
        sitemap: baseUrl ? `${baseUrl}/sitemap.xml` : '/sitemap.xml',
    };
}
