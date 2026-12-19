import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getPublicShowcaseThemeBySlugOrId } from 'src/lib/themes/themeService';
import PublicThemePreviewClient from 'src/component/marketing/themes/PublicThemePreviewClient';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { SITE_NAME } from 'src/lib/database/secret';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export const dynamic = 'force-dynamic';

const ThemeParamSchema = z
    .string()
    .trim()
    .min(1)
    .max(150)
    .regex(/^[a-z0-9_-]+$/i);

async function resolvePublicTheme(paramsPromise: any) {
    const resolved = paramsPromise && typeof paramsPromise.then === 'function' ? await paramsPromise : paramsPromise;
    const parsed = ThemeParamSchema.safeParse(String(resolved?.id || ''));
    if (!parsed.success) return null;
    return getPublicShowcaseThemeBySlugOrId(parsed.data).catch(() => null);
}

export async function generateMetadata({ params }: any) {
    const theme = await resolvePublicTheme(params);
    if (!theme) {
        return { title: `Theme Not Found | ${SITE_NAME}` };
    }
    const rawImage = theme.cover_image || theme.preview_image || '';
    const ogImage = rawImage ? sanitizeSafeUrl(rawImage, '', { allowDataImage: false }) : '';
    const description =
        theme.description ||
        `Live interactive preview of the ${theme.name} theme (${theme.category}) built for Cricen educational institutions.`;

    return {
        title: `${theme.name} — Live Theme Preview | ${SITE_NAME}`,
        description,
        openGraph: {
            title: `${theme.name} — Live Theme Preview`,
            description,
            type: 'website',
            images: ogImage ? [{ url: ogImage, alt: theme.name }] : undefined,
        },
    };
}

export default async function PublicThemePreviewPage({ params }: any) {
    const theme = await resolvePublicTheme(params);
    if (!theme) {
        notFound();
    }

    return (
        <Suspense fallback={<LoadingScreen label="Loading interactive theme preview..." />}>
            <PublicThemePreviewClient initialTheme={theme} />
        </Suspense>
    );
}
