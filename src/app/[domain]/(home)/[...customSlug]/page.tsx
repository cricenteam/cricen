import React from 'react';
import { notFound } from 'next/navigation';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getActiveTenantFrontendTheme } from 'src/lib/themes/themeService';
import { PuckPageRenderer } from 'src/component/themes/ThemeRenderer';
import { matchThemePageByPath } from 'src/lib/themes/homePagesPreset';
import { isHomePathAllowed } from 'src/lib/modules/homeModuleAccess';
import T from 'src/component/common/T';

async function resolveThemePageForRequest(paramsInput: any) {
    const resolvedParams = paramsInput && typeof paramsInput.then === 'function' ? await paramsInput : paramsInput;
    const slugSegments = Array.isArray(resolvedParams?.customSlug) ? resolvedParams.customSlug : [];
    const pageSlug = slugSegments.join('/').toLowerCase().replace(/^\/+|\/+$/g, '');

    if (!pageSlug) return null;

    const website = await resolveWebsiteFromRequest(null, { params: resolvedParams }).catch(() => null);
    if (!website?.id) return null;

    const tenantSlug = String(website.slug || website.subdomain || resolvedParams?.domain || '');
    const hasSubscriptionPackage = Boolean(website?.package_id || website?.package?.id || website?.subscription_id);
    const allowedPaths = Array.isArray(website?.allowed_home_module_paths) ? website.allowed_home_module_paths : null;
    if (!isHomePathAllowed(`/${pageSlug}`, allowedPaths, tenantSlug, hasSubscriptionPackage)) {
        return {
            blockedModule: true,
            title: 'Feature Not Available',
            description: 'This module is not included in the active subscription plan.',
        };
    }

    const activeTheme = await getActiveTenantFrontendTheme(Number(website.id)).catch(() => null);
    if (activeTheme && Array.isArray(activeTheme.pages)) {
        const themeMatch = matchThemePageByPath(activeTheme.pages, pageSlug);
        if (themeMatch) {
            return {
                puckData: themeMatch.page.puck_data,
                title: themeMatch.page.meta_title || themeMatch.page.title,
                description: themeMatch.page.meta_description || '',
                routeParams: { ...themeMatch.routeParams, domain: resolvedParams?.domain || '' },
            };
        }
    }

    return null;
}

export async function generateMetadata({ params }: any) {
    const resolved = await resolveThemePageForRequest(params);
    if (!resolved) {
        return { title: 'Campus Portal' };
    }
    return {
        title: resolved.title || 'Campus Portal',
        description: resolved.description || undefined,
    };
}

export default async function CustomThemeCatchAllPage({ params }: any) {
    const resolved = await resolveThemePageForRequest(params);
    if (!resolved) {
        notFound();
    }
    if ((resolved as any).blockedModule) {
        return (
            <div className="py-20 px-4 text-center text-sm text-slate-500">
                <T text="This module is not included in the active subscription package." />
            </div>
        );
    }
    return <PuckPageRenderer data={resolved.puckData} routeParams={resolved.routeParams} />;
}
