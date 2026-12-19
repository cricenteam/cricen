import React from 'react';
import { listPublicShowcaseThemes } from 'src/lib/themes/themeService';
import PublicThemesGalleryClient from 'src/component/marketing/themes/PublicThemesGalleryClient';

export const dynamic = 'force-dynamic';

export default async function PublicThemesPage() {
    const themes = await listPublicShowcaseThemes().catch(() => []);
    return <PublicThemesGalleryClient initialThemes={themes} />;
}
