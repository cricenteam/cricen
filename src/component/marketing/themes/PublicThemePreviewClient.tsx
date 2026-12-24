'use client';

import React, { useContext, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FiArrowLeft, FiExternalLink, FiMonitor, FiSmartphone, FiTablet } from 'react-icons/fi';
import { Context } from 'src/component/helper/Context';
import { PublicShowcaseThemeDetail } from 'src/lib/themes/themeService';
import useTranslation from 'next-translate/useTranslation';

export default function PublicThemePreviewClient({
    initialTheme,
}: {
    initialTheme: PublicShowcaseThemeDetail;
}) {
    const { t } = useTranslation('common');
    const searchParams = useSearchParams();
    const { creator } = useContext<any>(Context) || {};
    const iframeRef = useRef<HTMLIFrameElement | null>(null);

    const [initialQueryPage] = useState(() => searchParams.get('page') || '');
    const theme = initialTheme;
    const pages = useMemo(() => (Array.isArray(theme?.pages) ? theme.pages : []), [theme?.pages]);
    const defaultSlug = useMemo(() => {
        const matched = initialQueryPage ? pages.find((p) => p.slug === initialQueryPage) : null;
        return matched?.slug || pages.find((p) => p.is_homepage)?.slug || pages[0]?.slug || 'home';
    }, [pages, initialQueryPage]);

    const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

    const themeSlug = encodeURIComponent(theme.slug || String(theme.id));
    const iframeSrc = useMemo(
        () => `/themes/${themeSlug}/preview?page=${encodeURIComponent(defaultSlug)}`,
        [themeSlug, defaultSlug]
    );

    const useThemeHref = creator?.id
        ? `/creator/${creator.id}/themes?theme=${themeSlug}`
        : `/creator/register?theme=${themeSlug}`;

    const frameWidthClass =
        viewport === 'mobile' ? 'w-[390px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

    return (
        <div className="h-screen w-full bg-bg flex flex-col overflow-hidden">
            {/* Minimal Preview Top Bar */}
            <header className="h-12 shrink-0 w-full bg-surface border-b border-border px-3 sm:px-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <Link
                        href="/themes"
                        className="magic-btn-secondary py-1 px-2.5 text-xs shrink-0 inline-flex items-center gap-1.5"
                    >
                        <FiArrowLeft className="w-3.5 h-3.5" />
                        <span>{t('Themes')}</span>
                    </Link>
                    <h1 className="font-semibold text-xs sm:text-sm text-fg truncate tracking-tight">
                        {theme.name}
                    </h1>
                </div>

                {/* Compact Desktop / Tablet / Mobile Responsiveness Toggles */}
                <div className="inline-flex items-center rounded-md border border-border bg-bg-subtle p-0.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => setViewport('desktop')}
                        className={`px-2 py-1 rounded text-xs inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            viewport === 'desktop' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
                        }`}
                        title={t('Desktop')}
                        aria-label={t('Desktop Viewport')}
                    >
                        <FiMonitor className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">{t('Desktop')}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewport('tablet')}
                        className={`px-2 py-1 rounded text-xs inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            viewport === 'tablet' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
                        }`}
                        title={t('Tablet')}
                        aria-label={t('Tablet Viewport')}
                    >
                        <FiTablet className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">{t('Tablet')}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewport('mobile')}
                        className={`px-2 py-1 rounded text-xs inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            viewport === 'mobile' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
                        }`}
                        title={t('Mobile')}
                        aria-label={t('Mobile Viewport')}
                    >
                        <FiSmartphone className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">{t('Mobile')}</span>
                    </button>
                </div>

                <Link
                    href={useThemeHref}
                    className="magic-btn-primary py-1.5 px-3 text-xs shrink-0 inline-flex items-center gap-1.5"
                >
                    <span>{t('Use Theme')}</span>
                    <FiExternalLink className="w-3 h-3" />
                </Link>
            </header>

            {/* Clean Full-Viewport Preview Canvas */}
            <div className={`flex-1 w-full overflow-x-auto flex justify-center ${viewport === 'desktop' ? 'p-0' : 'p-3 sm:p-4 bg-bg-subtle'}`}>
                <div
                    className={`${frameWidthClass} h-full max-w-full overflow-hidden transition-all duration-300 bg-surface ${
                        viewport === 'desktop' ? '' : 'rounded-xl border border-border'
                    }`}
                >
                    <iframe
                        ref={iframeRef}
                        title={`${theme.name} Live Preview`}
                        src={iframeSrc}
                        className="w-full h-full border-0 bg-surface block"
                    />
                </div>
            </div>
        </div>
    );
}
