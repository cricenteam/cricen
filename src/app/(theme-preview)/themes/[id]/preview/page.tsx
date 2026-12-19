'use client';
import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { FiAlertCircle, FiArrowLeft, FiX } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { TenantThemeProvider } from 'src/component/themes/TenantThemeContext';
import {
    PuckPageRenderer,
    ThemedFooterRenderer,
    ThemedNavbarRenderer,
    ThemedSidebarRenderer,
} from 'src/component/themes/ThemeRenderer';
import { matchThemePageByPath } from 'src/lib/themes/homePagesPreset';
import { calculateColorShades } from 'src/lib/utils/colors';
import { buildPreviewInitialDataMap } from 'src/lib/themes/previewFixtures';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

function ThemeIsolatedPreviewContent() {
    const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const themeIdParam = params?.id;

    const [initialPageParam] = useState(() => searchParams.get('page') || '');
    const [darkPreview, setDarkPreview] = useState(() => searchParams.get('dark') === '1');

    const [theme, setTheme] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedSlug, setSelectedSlug] = useState(initialPageParam || 'home');
    const [routeParams, setRouteParams] = useState<Record<string, string>>({});
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [previewNotice, setPreviewNotice] = useState('');

    useEffect(() => {
        if (darkPreview) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [darkPreview]);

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
                if (initialPageParam) {
                    const matched = matchThemePageByPath(pgs, initialPageParam);
                    if (matched) {
                        setSelectedSlug(matched.page.slug);
                        setRouteParams(matched.routeParams || {});
                        return;
                    }
                }
                const homePg = pgs.find((p: any) => p.is_homepage) || pgs[0];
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
    }, [themeIdParam, initialPageParam]);

    const pages = useMemo(() => (Array.isArray(theme?.pages) ? theme.pages : []), [theme]);
    const activePage = useMemo(
        () => pages.find((p: any) => p.slug === selectedSlug) || pages.find((p: any) => p.is_homepage) || pages[0] || null,
        [pages, selectedSlug]
    );
    const previewInitialDataMap = useMemo(
        () => (activePage?.puck_data ? buildPreviewInitialDataMap(activePage.puck_data) : undefined),
        [activePage?.puck_data]
    );

    const navigateInPreview = useCallback(
        (rawTargetPath: string) => {
            const cleaned = String(rawTargetPath || '')
                .trim()
                .replace(/^\/+/, '')
                .replace(/^preview\/?/, '');
            const target = cleaned || 'home';
            const matched = matchThemePageByPath(pages, target);
            setSidebarOpen(false);

            if (matched) {
                setPreviewNotice('');
                setSelectedSlug(matched.page.slug);
                setRouteParams(matched.routeParams || {});
                window.scrollTo({ top: 0, behavior: 'smooth' });
                if (window.parent && window.parent !== window) {
                    window.parent.postMessage(
                        {
                            type: 'THEME_PREVIEW_PAGE_CHANGE',
                            slug: matched.page.slug,
                            title: matched.page.title,
                            routeParams: matched.routeParams || {},
                        },
                        window.location.origin
                    );
                }
                return true;
            }

            const noticeMsg = `Preview mode: "/${target}" is ${
                target.startsWith('auth/') || target.includes('panel')
                    ? 'a live institution portal login route'
                    : 'not configured as a separate theme page'
            }.`;
            setPreviewNotice(noticeMsg);
            if (window.parent && window.parent !== window) {
                window.parent.postMessage(
                    {
                        type: 'THEME_PREVIEW_BLOCKED_LINK',
                        path: `/${target}`,
                        message: noticeMsg,
                    },
                    window.location.origin
                );
            }
            return false;
        },
        [pages]
    );

    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;
            const payload = event.data;
            if (!payload || typeof payload !== 'object') return;
            if (payload.type === 'THEME_PREVIEW_SET_PAGE' && payload.slug) {
                navigateInPreview(String(payload.slug));
            } else if (payload.type === 'THEME_PREVIEW_SET_DARK') {
                setDarkPreview(Boolean(payload.dark));
            } else if (payload.type === 'THEME_PREVIEW_SET_SIDEBAR') {
                setSidebarOpen(Boolean(payload.open));
            }
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [navigateInPreview]);

    useEffect(() => {
        if (window.parent && window.parent !== window) {
            window.parent.postMessage(
                { type: 'THEME_PREVIEW_SIDEBAR_CHANGE', open: sidebarOpen },
                window.location.origin
            );
        }
    }, [sidebarOpen]);

    const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
        const target = e.target as HTMLElement | null;
        if (!target) return;
        const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
        if (!anchor) return;

        const rawHref = (anchor.getAttribute('href') || '').trim();
        if (!rawHref || rawHref === '#') {
            e.preventDefault();
            return;
        }

        if (rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
            return;
        }

        if (rawHref.startsWith('#')) {
            e.preventDefault();
            const hashTarget = document.getElementById(rawHref.slice(1));
            if (hashTarget) {
                hashTarget.scrollIntoView({ behavior: 'smooth' });
            }
            return;
        }

        if (rawHref.startsWith('http://') || rawHref.startsWith('https://')) {
            try {
                const parsed = new URL(rawHref);
                if (parsed.origin !== window.location.origin) {
                    e.preventDefault();
                    e.stopPropagation();
                    window.open(rawHref, '_blank', 'noopener,noreferrer');
                    return;
                }
                e.preventDefault();
                e.stopPropagation();
                const pageFromQuery = parsed.searchParams.get('page');
                navigateInPreview(pageFromQuery || parsed.pathname);
                return;
            } catch {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
        }

        e.preventDefault();
        e.stopPropagation();

        try {
            const parsed = new URL(rawHref, window.location.origin);
            const pageFromQuery = parsed.searchParams.get('page');
            navigateInPreview(pageFromQuery || parsed.pathname);
        } catch {
            navigateInPreview(rawHref);
        }
    };

    const primaryShades = useMemo(
        () => calculateColorShades(theme?.design_tokens?.primaryColor, '#1e3a8a'),
        [theme?.design_tokens?.primaryColor]
    );
    const secondaryShades = useMemo(
        () => calculateColorShades(theme?.design_tokens?.secondaryColor, '#0f172a'),
        [theme?.design_tokens?.secondaryColor]
    );
    const initialPreviewTheme = useMemo(
        () => (theme ? { ...theme, creator_id: 0, is_active: true } : null),
        [theme]
    );

    const buildPreviewHref = useCallback((rawPath: string) => {
        if (!rawPath) return '#';
        if (
            rawPath.startsWith('http://') ||
            rawPath.startsWith('https://') ||
            rawPath.startsWith('mailto:') ||
            rawPath.startsWith('tel:') ||
            rawPath.startsWith('#')
        ) {
            return rawPath;
        }
        const clean = rawPath.replace(/^\/+/, '').replace(/^preview\/?/, '') || 'home';
        return `?page=${encodeURIComponent(clean)}`;
    }, []);

    const previewWebsiteContextValue = useMemo(() => {
        return {
            isPreview: true,
            website: {
                id: 0,
                name: `${theme?.name || 'Campus'} Preview`,
                slug: 'preview',
                institution_type: theme?.category || 'Educational Institution',
                primary_color: primaryShades.base,
                secondary_color: secondaryShades.base,
                font_family: theme?.design_tokens?.bodyFont || 'Inter',
                heading_font: theme?.design_tokens?.headingFont || 'Inter',
                contact_phone: '+880 1700-000000',
                contact_email: 'admissions@campus.edu',
                address: '120 Academic Avenue, Knowledge Park',
            },
            websiteSettings: {
                school_name: `${theme?.name || 'Campus'} Preview`,
            },
            slug: 'preview',
            tenantUrl: buildPreviewHref,
            getApiEndpoint: (ep: string) => `/api/preview/${String(ep || '').replace(/^\/+/, '')}`,
            primaryColor: primaryShades.base,
            secondaryColor: secondaryShades.base,
            isDark: darkPreview,
            toggleTheme: () => setDarkPreview((v) => !v),
            sidebar: sidebarOpen,
            setSidebar: setSidebarOpen,
            departments: [
                { id: 1, name: 'Computer Science & Engineering', slug: 'cse', code: 'CSE' },
                { id: 2, name: 'Business Administration', slug: 'bba', code: 'BBA' },
                { id: 3, name: 'Pure & Applied Sciences', slug: 'science', code: 'SCI' },
            ],
            classes: [
                { id: 1, name: 'Grade XI — Science', code: 'G11' },
                { id: 2, name: 'Grade XII — Science', code: 'G12' },
            ],
            sessions: [],
            sections: [],
            academicConfig: {
                hierarchy_type: 'DEPT_CLASS',
                primary_col: 'department',
                labels: { department: 'Department', class: 'Class', session: 'Session', section: 'Section' },
            },
            clubs: [
                { id: 1, name: 'Robotics & AI Society', slug: 'robotics' },
                { id: 2, name: 'Debate & Oratory Guild', slug: 'debate' },
            ],
        };
    }, [
        theme?.name,
        theme?.category,
        theme?.design_tokens?.bodyFont,
        theme?.design_tokens?.headingFont,
        buildPreviewHref,
        primaryShades.base,
        secondaryShades.base,
        darkPreview,
        sidebarOpen,
    ]);

    if (loading) {
        return <LoadingScreen label="Loading interactive theme preview..." />;
    }

    if (error || !theme) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 space-y-3">
                <p className="text-sm font-semibold">{error || t('Theme not found')}</p>
            </div>
        );
    }

    return (
        <div
            onClickCapture={handleClickCapture}
            className={`min-h-screen w-full flex flex-col ${
                darkPreview ? 'dark bg-slate-950 text-slate-100' : 'bg-white text-slate-900'
            }`}
            style={{
                ['--primary' as any]: primaryShades.base,
                ['--primary-light' as any]: primaryShades.light,
                ['--primary-dark' as any]: primaryShades.dark,
                ['--secondary' as any]: secondaryShades.base,
                ['--secondary-light' as any]: secondaryShades.light,
                ['--secondary-dark' as any]: secondaryShades.dark,
            }}
        >
            <TenantWebsiteContext.Provider value={previewWebsiteContextValue}>
                <TenantThemeProvider initialTheme={initialPreviewTheme} previewDarkMode={darkPreview}>
                    <ThemedNavbarRenderer data={theme.navbar_data} />
                    <ThemedSidebarRenderer
                        data={theme.sidebar_data}
                        isOpen={sidebarOpen}
                        onClose={() => setSidebarOpen(false)}
                    />

                    {previewNotice && (
                        <div className="w-full bg-secondary/10 border-b border-secondary/25 px-4 py-2 text-xs text-slate-800 dark:text-slate-100 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                                <FiAlertCircle className="w-4 h-4 text-secondary shrink-0" />
                                <span className="truncate">{previewNotice}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {activePage?.slug !== 'home' && (
                                    <button
                                        type="button"
                                        onClick={() => navigateInPreview('home')}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary text-white font-semibold cursor-pointer"
                                    >
                                        <FiArrowLeft className="w-3 h-3" />
                                        <span>{t('Home')}</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setPreviewNotice('')}
                                    className="p-1 rounded hover:bg-black/10 cursor-pointer"
                                    aria-label={t('Dismiss')}
                                >
                                    <FiX className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    )}

                    <main className="w-full flex-1 flex flex-col">
                        {activePage ? (
                            <PuckPageRenderer
                                key={activePage.slug || String(activePage.id)}
                                data={activePage.puck_data}
                                routeParams={routeParams}
                                initialDataMap={previewInitialDataMap}
                            />
                        ) : (
                            <div className="py-20 text-center text-xs text-slate-500">
                                {t('No pages published inside this theme yet.')}
                            </div>
                        )}
                    </main>

                    <ThemedFooterRenderer data={theme.footer_data} />
                </TenantThemeProvider>
            </TenantWebsiteContext.Provider>
        </div>
    );
}

export default function ThemeIsolatedPreviewPage() {
    return (
        <Suspense fallback={<LoadingScreen label="Loading interactive theme preview..." />}>
            <ThemeIsolatedPreviewContent />
        </Suspense>
    );
}
