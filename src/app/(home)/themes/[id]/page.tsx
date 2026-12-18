'use client';
import React, { Suspense, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
    FiArrowLeft,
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
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

function PublicThemePreviewContent() {
    const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const themeIdParam = params?.id;
    const { creator } = useContext<any>(Context) || {};
    const iframeRef = useRef<HTMLIFrameElement | null>(null);

    const [initialQueryPage] = useState(() => searchParams.get('page') || '');
    const [theme, setTheme] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedSlug, setSelectedSlug] = useState(initialQueryPage || 'home');
    const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
    const [darkPreview, setDarkPreview] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [noticeBanner, setNoticeBanner] = useState('');

    useEffect(() => {
        if (!themeIdParam) return;
        let cancelled = false;
        setLoading(true);
        fetch(`/api/marketing/themes/${encodeURIComponent(String(themeIdParam))}`, { cache: 'no-store' })
            .then((r) => r.json())
            .then((json) => {
                if (cancelled) return;
                if (!json?.success || !json.theme) {
                    setError(json?.error ? t(json.error) : t('Theme not found'));
                    return;
                }
                setTheme(json.theme);
                const pgs = Array.isArray(json.theme.pages) ? json.theme.pages : [];
                const matched = initialQueryPage ? pgs.find((p: any) => p.slug === initialQueryPage) : null;
                const homePg = matched || pgs.find((p: any) => p.is_homepage) || pgs[0];
                if (homePg) setSelectedSlug(homePg.slug);
            })
            .catch((err) => {
                if (!cancelled) setError(err?.message || t('Failed to load theme'));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [themeIdParam, initialQueryPage]);

    const pages = useMemo(() => (Array.isArray(theme?.pages) ? theme.pages : []), [theme]);
    const activePage = useMemo(
        () => pages.find((p: any) => p.slug === selectedSlug) || pages.find((p: any) => p.is_homepage) || pages[0] || null,
        [pages, selectedSlug]
    );

    const initialIframeSrc = useMemo(() => {
        if (!theme?.id) return '';
        const startPage = initialQueryPage || pages.find((p: any) => p.is_homepage)?.slug || pages[0]?.slug || 'home';
        return `/themes/${encodeURIComponent(String(theme.id))}/preview?page=${encodeURIComponent(startPage)}`;
        // Intentionally stable per theme ID so internal navigation uses postMessage without reloading the iframe.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [theme?.id]);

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
        const preferred = ['home', 'about', 'departments', 'admission', 'notices', 'events', 'courses', 'pay', 'contact'];
        const bySlug = new Map<string, any>(pages.map((p: any) => [String(p.slug), p]));
        const selected: any[] = [];
        preferred.forEach((s) => {
            if (bySlug.has(s)) selected.push(bySlug.get(s));
        });
        if (selected.length < 6) {
            pages.forEach((p: any) => {
                if (!selected.some((x) => x.slug === p.slug) && !String(p.slug).includes('[') && selected.length < 8) {
                    selected.push(p);
                }
            });
        }
        return selected;
    }, [pages]);

    if (loading) {
        return <LoadingScreen label="Loading interactive theme preview..." />;
    }

    if (error || !theme) {
        return (
            <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
                <h1 className="text-lg font-semibold text-slate-900 dark:text-white">{error || t('Theme not found')}</h1>
                <Link
                    href="/themes"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold"
                >
                    <FiArrowLeft className="w-3.5 h-3.5" />
                    <span>{t('Back to Themes Gallery')}</span>
                </Link>
            </div>
        );
    }

    const frameWidth =
        viewport === 'mobile' ? 'w-[375px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

    return (
        <div className="min-h-screen w-full bg-slate-100 dark:bg-slate-950 flex flex-col">
            {/* Top Preview Controls Bar */}
            <div className="sticky top-16 z-30 w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 shadow-2xs">
                <div className="max-w-7xl mx-auto space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3 min-w-0">
                            <Link
                                href="/themes"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium shrink-0"
                            >
                                <FiArrowLeft className="w-3.5 h-3.5" />
                                <span>{t('All Themes')}</span>
                            </Link>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="font-semibold text-sm text-slate-900 dark:text-white truncate">{theme.name}</h1>
                                    {theme.is_default && (
                                        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-primary text-white shrink-0">
                                            <FiStar className="w-2.5 h-2.5" /> {t('Default')}
                                        </span>
                                    )}
                                </div>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {theme.category ? t(theme.category) : ''} • {pages.length} {t('Pages')}
                                </span>
                            </div>
                        </div>

                        {/* Page Switcher + Viewport + Dark/Light Mode */}
                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                aria-label={t('Preview Page')}
                                value={activePage?.slug || ''}
                                onChange={(e) => handleSelectPage(e.target.value)}
                                className="border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs font-medium max-w-[220px]"
                            >
                                {pages.map((p: any) => (
                                    <option key={p.id || p.slug} value={p.slug}>
                                        {p.title} (/{p.slug})
                                    </option>
                                ))}
                            </select>

                            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setViewport('desktop')}
                                    className={`p-1.5 rounded-md cursor-pointer ${viewport === 'desktop' ? 'bg-primary text-white' : 'text-slate-500 dark:text-slate-400'}`}
                                    title={t('Desktop Viewport')}
                                >
                                    <FiMonitor className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewport('tablet')}
                                    className={`p-1.5 rounded-md cursor-pointer ${viewport === 'tablet' ? 'bg-primary text-white' : 'text-slate-500 dark:text-slate-400'}`}
                                    title={t('Tablet (768px)')}
                                >
                                    <FiTablet className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewport('mobile')}
                                    className={`p-1.5 rounded-md cursor-pointer ${viewport === 'mobile' ? 'bg-primary text-white' : 'text-slate-500 dark:text-slate-400'}`}
                                    title={t('Mobile (375px)')}
                                >
                                    <FiSmartphone className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={handleToggleDark}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                                title={t('Toggle Light / Dark Mode Preview')}
                            >
                                {darkPreview ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                                <span>{darkPreview ? t('Light') : t('Dark')}</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleToggleSidebar}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer transition-colors ${
                                    sidebarOpen
                                        ? 'border-primary bg-primary text-white'
                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                                }`}
                                title={t('Preview Sidebar Drawer')}
                            >
                                <FiSidebar className="w-3.5 h-3.5" />
                                <span>{t('Sidebar')}</span>
                            </button>

                            <Link
                                href={creator?.id ? `/creator/${creator.id}/themes` : '/creator/login'}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-white font-semibold transition-colors"
                            >
                                <span>{creator?.id ? t('Apply in Workspace') : t('Login to Use')}</span>
                                <FiExternalLink className="w-3 h-3" />
                            </Link>
                        </div>
                    </div>

                    {quickNavPages.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
                            {quickNavPages.map((pg: any) => {
                                const isActive = activePage?.slug === pg.slug;
                                return (
                                    <button
                                        key={pg.id || pg.slug}
                                        type="button"
                                        onClick={() => handleSelectPage(pg.slug)}
                                        className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer transition-colors ${
                                            isActive
                                                ? 'bg-primary text-white'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                        }`}
                                    >
                                        {pg.title}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {noticeBanner && (
                        <div className="rounded-lg bg-secondary/10 border border-secondary/25 px-3 py-1.5 text-[11px] text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 truncate">
                                <FiInfo className="w-3.5 h-3.5 text-secondary shrink-0" />
                                <span className="truncate">{noticeBanner}</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => setNoticeBanner('')}
                                className="p-0.5 rounded hover:bg-black/10 cursor-pointer shrink-0"
                                aria-label={t('Dismiss')}
                            >
                                <FiX className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Live Responsive Device Viewport Frame */}
            <div className="flex-1 p-3 sm:p-5 overflow-x-auto flex justify-center">
                <div
                    className={`${frameWidth} max-w-full rounded-2xl border border-slate-300 dark:border-slate-700 overflow-hidden shadow-xl transition-all duration-200 bg-white dark:bg-slate-950 flex flex-col`}
                >
                    <iframe
                        ref={iframeRef}
                        title={`${theme.name} Interactive Preview`}
                        src={initialIframeSrc}
                        className="w-full h-[calc(100vh-12rem)] min-h-[620px] border-0 bg-white dark:bg-slate-950"
                    />
                </div>
            </div>
        </div>
    );
}

export default function PublicThemePreviewPage() {
    return (
        <Suspense fallback={<LoadingScreen label="Loading interactive theme preview..." />}>
            <PublicThemePreviewContent />
        </Suspense>
    );
}
