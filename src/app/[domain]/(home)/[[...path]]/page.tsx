import React from 'react';
import { notFound } from 'next/navigation';
import TenantThemedHomePage from 'src/component/themes/TenantThemedHomePage';
import { PuckPageRenderer } from 'src/component/themes/ThemeRenderer';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { isHomeAcademicPathAllowed } from 'src/lib/modules/academicNavbarHelper';
import { getActiveTenantFrontendTheme } from 'src/lib/themes/themeService';
import { matchThemePageByPath } from 'src/lib/themes/homePagesPreset';
import { resolvePageBatchData } from 'src/lib/themes/dataBatchResolver';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { getActiveTenantModularFiles } from 'src/lib/themes/engine/themeFilesService';
import { hasPublishedModularHomepage, matchThemeRoute, normalizeStorefrontPath } from 'src/lib/themes/engine/routeMatcher';
import { resolveDynamicBindings } from 'src/lib/themes/engine/dynamicDataBinder';
import { renderModularPage } from 'src/lib/themes/engine/templateEngine';

function pickLegacyHomepage(pages: any[]) {
    return (
        pages.find((p) => p.is_homepage && p.is_published !== false) ||
        pages.find((p) => p.slug === 'home' && p.is_published !== false) ||
        pages.find((p) => p.is_homepage) ||
        pages[0] ||
        null
    );
}

async function resolveStorefrontContext(paramsInput: any) {
    const resolvedParams = paramsInput && typeof paramsInput.then === 'function' ? await paramsInput : paramsInput;
    const segments = Array.isArray(resolvedParams?.path) ? resolvedParams.path : [];
    const requestPath = normalizeStorefrontPath(segments.join('/'));
    const pageSlug = segments.join('/').toLowerCase().replace(/^\/+|\/+$/g, '');

    const website = await resolveWebsiteFromRequest(null, { params: resolvedParams }).catch(() => null);
    if (!website?.id || website.is_active === false) {
        return null;
    }

    const academicConfig = await getWebsiteAcademicConfig(website);
    if (!isHomeAcademicPathAllowed(requestPath, academicConfig)) {
        return null;
    }

    const [activeTheme, modularFiles] = await Promise.all([
        getActiveTenantFrontendTheme(Number(website.id)).catch(() => null),
        getActiveTenantModularFiles(
            Number(website.id),
            website?.active_custom_theme_id,
            website?.theme_id
        ).catch(() => []),
    ]);

    const hasModularHomepage = hasPublishedModularHomepage(modularFiles);
    if (hasModularHomepage) {
        const modularMatch = matchThemeRoute(modularFiles, requestPath);
        if (modularMatch) {
            return {
                mode: 'modular' as const,
                website,
                activeTheme,
                modularFiles,
                modularMatch,
                requestPath,
                pageSlug,
                domain: String(resolvedParams?.domain || ''),
            };
        }
    }

    const legacyPages = Array.isArray(activeTheme?.pages) ? activeTheme.pages : [];
    if (!pageSlug) {
        const homepage = pickLegacyHomepage(legacyPages);
        return {
            mode: 'legacy-home' as const,
            website,
            activeTheme,
            homepage,
            requestPath,
            pageSlug: '',
            domain: String(resolvedParams?.domain || ''),
        };
    }

    const legacyMatch = matchThemePageByPath(legacyPages, pageSlug);
    if (legacyMatch) {
        return {
            mode: 'legacy-page' as const,
            website,
            activeTheme,
            legacyMatch,
            requestPath,
            pageSlug,
            domain: String(resolvedParams?.domain || ''),
        };
    }

    const fallbackModularMatch = matchThemeRoute(modularFiles, requestPath);
    if (fallbackModularMatch) {
        return {
            mode: 'modular' as const,
            website,
            activeTheme,
            modularFiles,
            modularMatch: fallbackModularMatch,
            requestPath,
            pageSlug,
            domain: String(resolvedParams?.domain || ''),
        };
    }

    return null;
}

export async function generateMetadata({ params }: any) {
    const resolved = await resolveStorefrontContext(params);
    if (!resolved) {
        return { title: 'Campus Portal' };
    }

    const { website, activeTheme, pageSlug } = resolved;
    const siteName = website?.name || 'Campus Portal';
    const baseUrl = sanitizeSafeUrl(getWebsiteUrl(website), '');
    const pageUrl = baseUrl
        ? pageSlug
            ? `${baseUrl.replace(/\/+$/, '')}/${pageSlug}`
            : baseUrl
        : undefined;

    const formatSlugLabel = (rawSlug: string) =>
        String(rawSlug || '')
            .replace(/\.tpl$/i, '')
            .replace(/^\/+|\/+$/g, '')
            .split(/[-_/]+/)
            .filter(Boolean)
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ');

    const escapedSiteName = siteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stripTrailingBrand = (rawTitle: string) =>
        String(rawTitle || '')
            .trim()
            .replace(new RegExp(`\\s*[|\\-—–:]\\s*${escapedSiteName}$`, 'i'), '')
            .trim();

    let rawPageTitle = '';
    let isHomeRoute = false;
    let description =
        website?.settings?.motto ||
        website?.description ||
        `Official portal for ${siteName}. Explore admissions, notices, academic courses, and faculty.`;

    if (resolved.mode === 'modular') {
        const mf = resolved.modularMatch.file;
        isHomeRoute = Boolean(mf.is_homepage);
        rawPageTitle =
            mf.meta_title ||
            (mf.is_homepage ? 'Official Campus Portal' : formatSlugLabel(mf.file_name));
        if (mf.meta_description) description = mf.meta_description;
    } else if (resolved.mode === 'legacy-home' && resolved.homepage) {
        isHomeRoute = true;
        rawPageTitle = resolved.homepage.meta_title || resolved.homepage.title || 'Official Campus Portal';
        if (resolved.homepage.meta_description) description = resolved.homepage.meta_description;
    } else if (resolved.mode === 'legacy-page') {
        const lp = resolved.legacyMatch.page;
        isHomeRoute = Boolean(lp.is_homepage);
        rawPageTitle = lp.meta_title || lp.title || formatSlugLabel(pageSlug) || 'Campus Page';
        if (lp.meta_description) description = lp.meta_description;
    }

    const cleanedTitle = stripTrailingBrand(rawPageTitle);
    const alreadyContainsSiteName =
        Boolean(cleanedTitle) && cleanedTitle.toLowerCase().includes(siteName.toLowerCase());

    const metadataTitle =
        !cleanedTitle || cleanedTitle.toLowerCase() === siteName.toLowerCase()
            ? { absolute: `${siteName} - Official Campus Portal` }
            : isHomeRoute && cleanedTitle === 'Official Campus Portal'
                ? { absolute: `${siteName} - Official Campus Portal` }
                : alreadyContainsSiteName
                    ? { absolute: cleanedTitle }
                    : cleanedTitle;

    const ogTitle =
        typeof metadataTitle === 'string'
            ? `${metadataTitle} | ${siteName}`
            : metadataTitle.absolute;

    const rawImg = activeTheme?.cover_image || website?.logo || '';
    const ogImage = rawImg ? sanitizeSafeUrl(rawImg, '', { allowDataImage: false }) : '';

    return {
        title: metadataTitle,
        description,
        alternates: pageUrl ? { canonical: pageUrl } : undefined,
        openGraph: {
            title: ogTitle,
            description,
            url: pageUrl,
            siteName,
            type: 'website',
            images: ogImage ? [{ url: ogImage, alt: ogTitle }] : undefined,
        },
        twitter: {
            card: ogImage ? 'summary_large_image' : 'summary',
            title: ogTitle,
            description,
            images: ogImage ? [ogImage] : undefined,
        },
    };
}

export default async function DynamicStorefrontPage({ params }: any) {
    const resolved = await resolveStorefrontContext(params);
    if (!resolved) {
        notFound();
    }

    if (resolved.mode === 'modular') {
        const data = await resolveDynamicBindings({
            website: resolved.website,
            pageFile: resolved.modularMatch.file,
            allFiles: resolved.modularFiles,
            params: resolved.modularMatch.params,
            isPreview: false,
        });

        const rendered = renderModularPage({
            pageFile: resolved.modularMatch.file,
            allFiles: resolved.modularFiles,
            data,
            website: resolved.website,
            params: resolved.modularMatch.params,
            designTokens: resolved.activeTheme?.design_tokens || {},
        });

        return (
            <>
                {rendered.css ? <style>{rendered.css}</style> : null}
                <div
                    className="cricen-theme-modular-page w-full"
                    dangerouslySetInnerHTML={{ __html: rendered.html }}
                />
            </>
        );
    }

    if (resolved.mode === 'legacy-home') {
        const initialDataMap =
            resolved.website?.id && resolved.homepage?.puck_data
                ? await resolvePageBatchData(Number(resolved.website.id), resolved.homepage.puck_data, [
                      resolved.domain,
                      String(resolved.website?.slug || ''),
                  ])
                : undefined;

        return <TenantThemedHomePage initialHomepage={resolved.homepage} initialDataMap={initialDataMap} />;
    }

    const initialDataMap = await resolvePageBatchData(
        Number(resolved.website.id),
        resolved.legacyMatch.page.puck_data,
        [resolved.domain, String(resolved.website?.slug || '')]
    );

    return (
        <PuckPageRenderer
            data={resolved.legacyMatch.page.puck_data}
            routeParams={{ ...resolved.legacyMatch.routeParams, domain: resolved.domain }}
            initialDataMap={initialDataMap}
        />
    );
}
