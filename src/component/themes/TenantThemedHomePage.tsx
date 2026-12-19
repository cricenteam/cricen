'use client';
import React from 'react';
import { useTenantTheme } from './TenantThemeContext';
import { PuckPageRenderer } from './ThemeRenderer';
import { ThemePageRecord } from 'src/lib/themes/types';
import useTranslation from 'next-translate/useTranslation';

export default function TenantThemedHomePage({
    fallback,
    initialHomepage,
    initialDataMap,
}: {
    fallback?: React.ReactNode;
    initialHomepage?: ThemePageRecord | null;
    initialDataMap?: Record<string, any>;
}) {
    const { t } = useTranslation('common');
    const { hasCustomTheme, homepage } = useTenantTheme();

    const activeHomepage = initialHomepage || (hasCustomTheme ? homepage : null);

    if (activeHomepage && Array.isArray(activeHomepage.puck_data?.content)) {
        return <PuckPageRenderer data={activeHomepage.puck_data} initialDataMap={initialDataMap} />;
    }

    if (fallback) {
        return <>{fallback}</>;
    }

    return (
        <div className="w-full max-w-4xl mx-auto px-4 py-20 text-center space-y-2 text-slate-500">
            <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{t("Homepage Not Published Yet")}</h1>
            <p className="text-xs">
                Design and publish a homepage in the Theme Studio (or run database seed for the Default Theme).
            </p>
        </div>
    );
}
