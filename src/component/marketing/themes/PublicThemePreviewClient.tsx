'use client';

import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
    FiArrowLeft,
    FiChevronDown,
    FiChevronUp,
    FiExternalLink,
    FiInfo,
    FiMonitor,
    FiMoon,
    FiSidebar,
    FiSmartphone,
    FiStar,
    FiSun,
    FiTablet,
    FiX,
} from 'react-icons/fi';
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

    const [selectedSlug, setSelectedSlug] = useState(defaultSlug);
    const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
    const [darkPreview, setDarkPreview] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [barCollapsed, setBarCollapsed] = useState(false);
    const [noticeBanner, setNoticeBanner] = useState('');

    const activePage = useMemo(
        () => pages.find((p) => p.slug === selectedSlug) || pages.find((p) => p.is_homepage) || pages[0] || null,
        [pages, selectedSlug]
    );

    const themeSlug = encodeURIComponent(theme.slug || String(theme.id));
    const initialIframeSrc = useMemo(() => {
        return `/themes/${themeSlug}/preview?page=${encodeURIComponent(defaultSlug)}`;
        // Stable iframe URL per theme; page switches use postMessage cleanly without reloading.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [themeSlug]);

    const postToPreview = (payload: Record<string, any>) => {
        try {
            iframeRef.current?.contentWindow?.postMessage(payload, window.location.origin);
        } catch {}
    };

    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;
            const data = event.data;
            if (!data || typeof data !== 'object') return;
            if (data.type === 'THEME_PREVIEW_PAGE_CHANGE' && data.slug) {
                setSelectedSlug(String(data.slug));
                setNoticeBanner('');
            } else if (data.type === 'THEME_PREVIEW_BLOCKED_LINK' && data.message) {
                setNoticeBanner(String(data.message));
            } else if (data.type === 'THEME_PREVIEW_SIDEBAR_CHANGE') {
                setSidebarOpen(Boolean(data.open));
            }
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, []);

    const handleSelectPage = (slug: string) => {
        setSelectedSlug(slug);
        setNoticeBanner('');
        postToPreview({ type: 'THEME_PREVIEW_SET_PAGE', slug });
    };

    const handleToggleDark = () => {
        const next = !darkPreview;
        setDarkPreview(next);
        postToPreview({ type: 'THEME_PREVIEW_SET_DARK', dark: next });
    };

    const handleToggleSidebar = () => {
        const next = !sidebarOpen;
        setSidebarOpen(next);
        postToPreview({ type: 'THEME_PREVIEW_SET_SIDEBAR', open: next });
    };

    const quickNavPages = useMemo(() => {
        const preferred = ['home', 'about', 'notices', 'courses', 'admission', 'events', 'contact'];
        const bySlug = new Map<string, any>(pages.map((p) => [String(p.slug), p]));
        const selected: any[] = [];
        preferred.forEach((s) => {
            if (bySlug.has(s)) selected.push(bySlug.get(s));
        });
        pages.forEach((p) => {
            if (!selected.some((x) => x.slug === p.slug) && !String(p.slug).includes('[') && selected.length < 8) {
                selected.push(p);
            }
        });
        return selected;
    }, [pages]);

    const useThemeHref = creator?.id
        ? `/creator/${creator.id}/themes?theme=${themeSlug}`
        : `/creator/register?theme=${themeSlug}`;

    const frameWidthClass =
        viewport === 'mobile' ? 'w-[390px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

    return (
        <div className="min-h-screen w-full bg-bg flex flex-col">
            {barCollapsed ? (
                <div className="fixed top-20 right-4 z-40">
                    <button
                        type="button"
                        onClick={() => setBarCollapsed(false)}
                        className="magic-btn-primary rounded-full px-3.5 py-2 text-xs cursor-pointer"
                    >
                        <FiChevronDown className="w-3.5 h-3.5" />
                        <span>{t('Show Preview Bar')}</span>
                    </button>
                </div>
            ) : (
                <div className="sticky top-16 z-30 w-full glass border-b border-border px-4 sm:px-6 py-3">
                    <div className="max-w-7xl mx-auto space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-3 min-w-0">
                                <Link href="/themes" className="magic-btn-secondary py-1.5 px-3 text-xs shrink-0">
                                    <FiArrowLeft className="w-3.5 h-3.5" />
                                    <span>{t('All Themes')}</span>
                                </Link>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h1 className="font-semibold text-sm text-fg truncate tracking-tight">{theme.name}</h1>
                                        {theme.is_default && (
                                            <span className="magic-pill magic-pill-primary text-[10px] uppercase font-semibold shrink-0">
                                                <FiStar className="w-2.5 h-2.5" /> {t('Default')}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-[11px] text-fg-muted tabular-nums">
                                        {theme.category ? t(theme.category) : ''} &bull; {pages.length} {t('Pages')}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    aria-label={t('Preview Page')}
                                    value={activePage?.slug || ''}
                                    onChange={(e) => handleSelectPage(e.target.value)}
                                    className="border border-border rounded-md px-2.5 py-1.5 bg-surface text-fg text-xs font-medium max-w-[210px] focus:outline-none focus:border-primary"
                                >
                                    {pages.map((p) => (
                                        <option key={p.id || p.slug} value={p.slug} className="text-fg bg-surface">
                                            {p.title} (/{p.slug})
                                        </option>
                                    ))}
                                </select>

                                {/* Desktop 100% / Tablet 768px / Mobile 390px */}
                                <div className="inline-flex items-center rounded-md border border-border bg-bg-subtle p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setViewport('desktop')}
                                        className={`p-1.5 rounded cursor-pointer transition-colors ${
                                            viewport === 'desktop' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
                                        }`}
                                        title={t('Desktop (100%)')}
                                        aria-label={t('Desktop Viewport')}
                                    >
                                        <FiMonitor className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewport('tablet')}
                                        className={`p-1.5 rounded cursor-pointer transition-colors ${
                                            viewport === 'tablet' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
                                        }`}
                                        title={t('Tablet (768px)')}
                                        aria-label={t('Tablet Viewport')}
                                    >
                                        <FiTablet className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewport('mobile')}
                                        className={`p-1.5 rounded cursor-pointer transition-colors ${
                                            viewport === 'mobile' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
                                        }`}
                                        title={t('Mobile (390px)')}
                                        aria-label={t('Mobile Viewport')}
                                    >
                                        <FiSmartphone className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleToggleDark}
                                    className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer"
                                    title={t('Toggle Light / Dark Mode Preview')}
                                >
                                    {darkPreview ? <FiSun className="w-3.5 h-3.5 text-primary" /> : <FiMoon className="w-3.5 h-3.5" />}
                                    <span className="hidden sm:inline">{darkPreview ? t('Light') : t('Dark')}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleToggleSidebar}
                                    className={`py-1.5 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                        sidebarOpen
                                            ? 'border-secondary bg-secondary text-light'
                                            : 'border-border bg-surface text-fg hover:bg-surface-hover'
                                    }`}
                                    title={t('Preview Sidebar Drawer')}
                                >
                                    <FiSidebar className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">{t('Sidebar')}</span>
                                </button>

                                <Link href={useThemeHref} className="magic-btn-primary py-1.5 px-3.5 text-xs">
                                    <span>{t('Use This Theme')}</span>
                                    <FiExternalLink className="w-3 h-3" />
                                </Link>

                                <button
                                    type="button"
                                    onClick={() => setBarCollapsed(true)}
                                    className="p-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg cursor-pointer transition-colors"
                                    title={t('Collapse Preview Bar')}
                                    aria-label={t('Collapse Preview Bar')}
                                >
                                    <FiChevronUp className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>

                        {quickNavPages.length > 1 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
                                {quickNavPages.map((pg) => {
                                    const isActive = activePage?.slug === pg.slug;
                                    return (
                                        <button
                                            key={pg.id || pg.slug}
                                            type="button"
                                            onClick={() => handleSelectPage(pg.slug)}
                                            className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer transition-colors ${
                                                isActive
                                                    ? 'bg-primary text-light'
                                                    : 'bg-surface-muted border border-border text-fg-muted hover:text-fg'
                                            }`}
                                        >
                                            {pg.title}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {noticeBanner && (
                            <div className="rounded-md bg-secondary-soft border border-secondary-border px-3 py-1.5 text-[11px] text-fg flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 truncate">
                                    <FiInfo className="w-3.5 h-3.5 text-secondary shrink-0" />
                                    <span className="truncate">{noticeBanner}</span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setNoticeBanner('')}
                                    className="p-0.5 rounded hover:bg-surface-hover cursor-pointer shrink-0"
                                    aria-label={t('Dismiss')}
                                >
                                    <FiX className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Isolated Viewport Frame */}
            <div className="flex-1 p-3 sm:p-5 overflow-x-auto flex justify-center">
                <div
                    className={`${frameWidthClass} max-w-full rounded-xl border border-border overflow-hidden transition-all duration-300 bg-surface flex flex-col`}
                >
                    <iframe
                        ref={iframeRef}
                        title={`${theme.name} Interactive Preview`}
                        src={initialIframeSrc}
                        className={`w-full ${barCollapsed ? 'h-[calc(100vh-3rem)]' : 'h-[calc(100vh-12rem)]'} min-h-[620px] border-0 bg-surface`}
                    />
                </div>
            </div>
        </div>
    );
}
