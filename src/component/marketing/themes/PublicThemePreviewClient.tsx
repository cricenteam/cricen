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
        <div className="min-h-screen w-full bg-slate-100 dark:bg-slate-950 flex flex-col">
            {barCollapsed ? (
                <div className="fixed top-20 right-4 z-40">
                    <button
                        type="button"
                        onClick={() => setBarCollapsed(false)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#101B3F] text-white text-xs font-semibold shadow-lg border border-white/20 hover:bg-[#2457E8] transition-colors cursor-pointer"
                    >
                        <FiChevronDown className="w-3.5 h-3.5 text-[#16B9F5]" />
                        <span>{t('Show Preview Bar')}</span>
                    </button>
                </div>
            ) : (
                <div className="sticky top-16 z-30 w-full bg-[#101B3F] text-white border-b border-white/10 px-4 sm:px-6 py-3 shadow-md">
                    <div className="max-w-7xl mx-auto space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-3 min-w-0">
                                <Link
                                    href="/themes"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 text-white font-medium shrink-0 transition-colors"
                                >
                                    <FiArrowLeft className="w-3.5 h-3.5" />
                                    <span>{t('All Themes')}</span>
                                </Link>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h1 className="font-semibold text-sm text-white truncate">{theme.name}</h1>
                                        {theme.is_default && (
                                            <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#16B9F5] text-[#101B3F] shrink-0">
                                                <FiStar className="w-2.5 h-2.5" /> {t('Default')}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-[11px] text-white/75">
                                        {theme.category ? t(theme.category) : ''} &bull; {pages.length} {t('Pages')}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    aria-label={t('Preview Page')}
                                    value={activePage?.slug || ''}
                                    onChange={(e) => handleSelectPage(e.target.value)}
                                    className="border border-white/20 rounded-lg px-2.5 py-1.5 bg-white/10 text-white text-xs font-medium max-w-[210px] focus:outline-none focus:ring-1 focus:ring-[#16B9F5]"
                                >
                                    {pages.map((p) => (
                                        <option key={p.id || p.slug} value={p.slug} className="text-slate-900 bg-white">
                                            {p.title} (/{p.slug})
                                        </option>
                                    ))}
                                </select>

                                {/* Desktop 100% / Tablet 768px / Mobile 390px */}
                                <div className="inline-flex items-center rounded-lg border border-white/20 bg-white/10 p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setViewport('desktop')}
                                        className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                                            viewport === 'desktop' ? 'bg-[#2457E8] text-white' : 'text-white/70 hover:text-white'
                                        }`}
                                        title={t('Desktop (100%)')}
                                        aria-label={t('Desktop Viewport')}
                                    >
                                        <FiMonitor className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewport('tablet')}
                                        className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                                            viewport === 'tablet' ? 'bg-[#2457E8] text-white' : 'text-white/70 hover:text-white'
                                        }`}
                                        title={t('Tablet (768px)')}
                                        aria-label={t('Tablet Viewport')}
                                    >
                                        <FiTablet className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewport('mobile')}
                                        className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                                            viewport === 'mobile' ? 'bg-[#2457E8] text-white' : 'text-white/70 hover:text-white'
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
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white font-medium cursor-pointer transition-colors"
                                    title={t('Toggle Light / Dark Mode Preview')}
                                >
                                    {darkPreview ? <FiSun className="w-3.5 h-3.5 text-[#16B9F5]" /> : <FiMoon className="w-3.5 h-3.5" />}
                                    <span className="hidden sm:inline">{darkPreview ? t('Light') : t('Dark')}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleToggleSidebar}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer transition-colors ${
                                        sidebarOpen
                                            ? 'border-[#16B9F5] bg-[#16B9F5] text-[#101B3F]'
                                            : 'border-white/20 bg-white/10 hover:bg-white/20 text-white'
                                    }`}
                                    title={t('Preview Sidebar Drawer')}
                                >
                                    <FiSidebar className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">{t('Sidebar')}</span>
                                </button>

                                <Link
                                    href={useThemeHref}
                                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#2457E8] hover:bg-[#16B9F5] hover:text-[#101B3F] text-white font-semibold transition-colors shadow-xs"
                                >
                                    <span>{t('Use This Theme')}</span>
                                    <FiExternalLink className="w-3 h-3" />
                                </Link>

                                <button
                                    type="button"
                                    onClick={() => setBarCollapsed(true)}
                                    className="p-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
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
                                                    ? 'bg-[#16B9F5] text-[#101B3F] font-semibold'
                                                    : 'bg-white/10 text-white/85 hover:bg-white/20'
                                            }`}
                                        >
                                            {pg.title}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {noticeBanner && (
                            <div className="rounded-lg bg-[#16B9F5]/15 border border-[#16B9F5]/35 px-3 py-1.5 text-[11px] text-white flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 truncate">
                                    <FiInfo className="w-3.5 h-3.5 text-[#16B9F5] shrink-0" />
                                    <span className="truncate">{noticeBanner}</span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setNoticeBanner('')}
                                    className="p-0.5 rounded hover:bg-white/15 cursor-pointer shrink-0"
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
                    className={`${frameWidthClass} max-w-full rounded-2xl border border-slate-300 dark:border-slate-700 overflow-hidden shadow-2xl transition-all duration-300 bg-white dark:bg-slate-950 flex flex-col`}
                >
                    <iframe
                        ref={iframeRef}
                        title={`${theme.name} Interactive Preview`}
                        src={initialIframeSrc}
                        className={`w-full ${barCollapsed ? 'h-[calc(100vh-3rem)]' : 'h-[calc(100vh-12rem)]'} min-h-[620px] border-0 bg-white dark:bg-slate-950`}
                    />
                </div>
            </div>
        </div>
    );
}
