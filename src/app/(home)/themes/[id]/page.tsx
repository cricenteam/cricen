'use client';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiArrowLeft, FiExternalLink, FiMonitor, FiMoon, FiSidebar, FiSmartphone, FiStar, FiSun, FiTablet } from 'react-icons/fi';
import { Context } from 'src/component/helper/Context';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { TenantThemeProvider } from 'src/component/themes/TenantThemeContext';
import {
    PuckPageRenderer,
    ThemedFooterRenderer,
    ThemedNavbarRenderer,
    ThemedSidebarRenderer,
} from 'src/component/themes/ThemeRenderer';
import { calculateColorShades } from 'src/lib/utils/colors';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

export default function PublicThemePreviewPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const themeIdParam = params?.id;
    const { creator } = useContext<any>(Context) || {};

    const [theme, setTheme] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedSlug, setSelectedSlug] = useState('home');
    const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
    const [darkPreview, setDarkPreview] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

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
    }, [themeIdParam]);

    const pages = useMemo(() => (Array.isArray(theme?.pages) ? theme.pages : []), [theme]);
    const activePage = useMemo(
        () => pages.find((p: any) => p.slug === selectedSlug) || pages.find((p: any) => p.is_homepage) || pages[0] || null,
        [pages, selectedSlug]
    );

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

    const previewWebsiteContextValue = useMemo(() => {
        return {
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
            tenantUrl: (p: string) => p || '/',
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
    }, [theme?.name, theme?.category, primaryShades.base, secondaryShades.base, darkPreview, sidebarOpen]);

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
                    <span>{t("Back to Themes Gallery")}</span>
                </Link>
            </div>
        );
    }

    const frameWidth =
        viewport === 'mobile' ? 'w-[375px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

    return (
        <div className="min-h-screen w-full bg-slate-100 dark:bg-slate-950 flex flex-col">
            {/* Top Preview Controls Bar */}
            <div className="sticky top-16 z-30 w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
                <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                        <Link
                            href="/themes"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium shrink-0"
                        >
                            <FiArrowLeft className="w-3.5 h-3.5" />
                            <span>{t("All Themes")}</span>
                        </Link>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h1 className="font-semibold text-sm text-slate-900 dark:text-white truncate">{theme.name}</h1>
                                {theme.is_default && (
                                    <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-primary text-white shrink-0">
                                        <FiStar className="w-2.5 h-2.5" /> {t("Default")}</span>
                                )}
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {theme.category ? t(theme.category) : ''} • {pages.length} {t("Pages")}</span>
                        </div>
                    </div>

                    {/* Page Switcher + Viewport + Dark/Light Mode */}
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            aria-label={t("Preview Page")}
                            value={activePage?.slug || ''}
                            onChange={(e) => setSelectedSlug(e.target.value)}
                            className="border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs font-medium max-w-[200px]"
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
                                title={t("Desktop Viewport")}
                            >
                                <FiMonitor className="w-3.5 h-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewport('tablet')}
                                className={`p-1.5 rounded-md cursor-pointer ${viewport === 'tablet' ? 'bg-primary text-white' : 'text-slate-500 dark:text-slate-400'}`}
                                title={t("Tablet (768px)")}
                            >
                                <FiTablet className="w-3.5 h-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewport('mobile')}
                                className={`p-1.5 rounded-md cursor-pointer ${viewport === 'mobile' ? 'bg-primary text-white' : 'text-slate-500 dark:text-slate-400'}`}
                                title={t("Mobile (375px)")}
                            >
                                <FiSmartphone className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => setDarkPreview((v) => !v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                            title={t("Toggle Light / Dark Mode Preview")}
                        >
                            {darkPreview ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                            <span>{darkPreview ? t('Light') : t('Dark')}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                            title={t("Preview Mobile Sidebar Drawer")}
                        >
                            <FiSidebar className="w-3.5 h-3.5" />
                            <span>{t("Sidebar")}</span>
                        </button>

                        <Link
                            href={creator?.id ? `/creator/${creator.id}/workspace` : '/creator/login'}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-white font-semibold transition-colors"
                        >
                            <span>{creator?.id ? t('Apply in Workspace') : t('Login to Use')}</span>
                            <FiExternalLink className="w-3 h-3" />
                        </Link>
                    </div>
                </div>
            </div>

            {/* Live Responsive Frame */}
            <div className="flex-1 p-3 sm:p-6 overflow-x-auto flex justify-center">
                <div
                    className={`${frameWidth} max-w-full min-h-[75vh] rounded-2xl border border-slate-300 dark:border-slate-700 overflow-hidden shadow-xl transition-all flex flex-col ${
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
                            <main className="w-full flex-1 flex flex-col">
                                {activePage ? (
                                    <PuckPageRenderer data={activePage.puck_data} />
                                ) : (
                                    <div className="py-20 text-center text-xs text-slate-500">
                                        {t("No pages published inside this theme yet.")}</div>
                                )}
                            </main>
                            <ThemedFooterRenderer data={theme.footer_data} />
                        </TenantThemeProvider>
                    </TenantWebsiteContext.Provider>
                </div>
            </div>
        </div>
    );
}
