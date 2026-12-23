'use client';
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import I18nContext from 'next-translate/context';
import {
    createNextTranslateFn,
    getLanguageMeta,
    normalizeLocale,
    SUPPORTED_LANGUAGES,
    SupportedLocale,
} from 'src/lib/i18n/dictionaries';
import { buildGoogleFontsStylesheetUrl, getWebsiteFontStack } from 'src/lib/themes/fonts';
export const TenantWebsiteContext = createContext<any>(null);
export function useTenantWebsite() {
    const context = useContext<any>(TenantWebsiteContext);
    if (!context) {
        throw new Error('useTenantWebsite must be used within a TenantWebsiteProvider');
    }
    return context;
}
if (typeof window !== 'undefined' && window.performance && typeof window.performance.measure === 'function') {
    const _origMeasure = window.performance.measure.bind(window.performance);
    (window.performance as any).measure = function (...args: any[]) {
        try {
            return (_origMeasure as any)(...args);
        }
        catch {
            return null;
        }
    };
}
import { hexToRgb, mixColor, calculateColorShades } from 'src/lib/utils/colors';
export { calculateColorShades };
function extractBrowserTenant() {
    if (typeof window === 'undefined')
        return '';
    const hostWithPort = window.location.host.toLowerCase();
    const host = hostWithPort.split(':')[0];
    const baseDomain = (process.env.NEXT_PUBLIC_BASE_DOMAIN || 'localhost:3000').toLowerCase().trim();
    const baseHost = baseDomain.split(':')[0];
    if (hostWithPort.endsWith(`.${baseDomain}`)) {
        let sub = hostWithPort.slice(0, -(baseDomain.length + 1)).trim();
        if (sub.startsWith('www.'))
            sub = sub.slice(4).trim();
        if (sub && sub !== 'www')
            return sub;
    }
    if (host.endsWith(`.${baseHost}`)) {
        let sub = host.slice(0, -(baseHost.length + 1)).trim();
        if (sub.startsWith('www.'))
            sub = sub.slice(4).trim();
        if (sub && sub !== 'www')
            return sub;
    }
    if (host.endsWith('.localhost')) {
        let sub = host.replace('.localhost', '').trim();
        if (sub.startsWith('www.'))
            sub = sub.slice(4).trim();
        if (sub && sub !== 'www')
            return sub;
    }
    if (host && host !== baseHost && host !== `www.${baseHost}` && host !== 'localhost' && host !== '127.0.0.1') {
        return host;
    }
    return '';
}
export function TenantWebsiteProvider({ children, initialWebsite = null, slug: propSlug }: any) {
    const params = useParams();
    const router = useRouter();
    const [activeSlug, setActiveSlug] = useState<any>(() => {
        if (propSlug)
            return propSlug;
        if (params?.domain)
            return params.domain;
        if (params?.slug)
            return params.slug;
        return extractBrowserTenant();
    });
    useEffect(() => {
        const timer = setTimeout(() => {
            const candidate = propSlug || params?.domain || params?.slug || extractBrowserTenant();
            if (candidate) {
                setActiveSlug(candidate);
            }
        }, 0);
        return () => clearTimeout(timer);
    }, [propSlug, params?.domain, params?.slug]);
    const [website, setWebsite] = useState<any>(initialWebsite);
    const [loading, setLoading] = useState<any>(!initialWebsite && !!activeSlug);
    const [error, setError] = useState<any>(null);
    const [theme, setThemeState] = useState<any>('light');
    const userSelectedLangRef = useRef<SupportedLocale | null>(null);
    const [language, setLanguageState] = useState<SupportedLocale>(() =>
        normalizeLocale(initialWebsite?.default_language)
    );
    useEffect(() => {
        const scopedThemeKey = activeSlug ? `tenant_theme_${activeSlug}` : 'tenant_theme';
        const readCookie = (name: string) => {
            const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
            return m ? decodeURIComponent(m[1]) : '';
        };
        const timer = setTimeout(() => {
            try {
                const storedTheme = readCookie(scopedThemeKey) || readCookie('tenant_theme') || localStorage.getItem(scopedThemeKey) || (!activeSlug ? localStorage.getItem('theme') : null);
                if (storedTheme === 'dark' ||
                    (!storedTheme && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    setThemeState('dark');
                    document.documentElement.classList.add('dark');
                }
                else {
                    setThemeState('light');
                    document.documentElement.classList.remove('dark');
                }
            }
            catch (_: any) { }
        }, 0);
        return () => clearTimeout(timer);
    }, [activeSlug]);
    useEffect(() => {
        const scopedKey = activeSlug ? `tenant_lang_${activeSlug}` : null;
        const readCookie = (name: string) => {
            const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
            return m ? decodeURIComponent(m[1]) : '';
        };
        if (!userSelectedLangRef.current) {
            try {
                const stored = scopedKey
                    ? (readCookie(scopedKey) || readCookie('tenant_lang') || localStorage.getItem(scopedKey))
                    : (readCookie('tenant_lang') || localStorage.getItem('tenant_lang'));
                const resolved = normalizeLocale(stored || website?.default_language || initialWebsite?.default_language || 'en');
                setLanguageState(resolved);
                const meta = getLanguageMeta(resolved);
                document.documentElement.lang = meta.code;
                document.documentElement.dir = meta.dir;
            }
            catch (_: any) { }
        }
        const onStorage = (e: StorageEvent) => {
            if (((scopedKey && e.key === scopedKey) || (!scopedKey && e.key === 'tenant_lang')) && e.newValue) {
                const norm = normalizeLocale(e.newValue);
                userSelectedLangRef.current = norm;
                setLanguageState(norm);
                const meta = getLanguageMeta(norm);
                document.documentElement.lang = meta.code;
                document.documentElement.dir = meta.dir;
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [activeSlug, website?.default_language, initialWebsite?.default_language]);
    const setLanguage = useCallback((nextLang: string) => {
        const normalized = normalizeLocale(nextLang);
        userSelectedLangRef.current = normalized;
        setLanguageState(normalized);
        try {
            if (activeSlug) {
                localStorage.setItem(`tenant_lang_${activeSlug}`, normalized);
                document.cookie = `tenant_lang_${activeSlug}=${encodeURIComponent(normalized)}; path=/; max-age=31536000; SameSite=Lax`;
            }
            localStorage.setItem('tenant_lang', normalized);
            document.cookie = `tenant_lang=${encodeURIComponent(normalized)}; path=/; max-age=31536000; SameSite=Lax`;
            const meta = getLanguageMeta(normalized);
            document.documentElement.lang = meta.code;
            document.documentElement.dir = meta.dir;
        }
        catch (_: any) { }
    }, [activeSlug]);
    const tenantI18nValue = useMemo(() => ({
        t: createNextTranslateFn(language, 'common'),
        lang: language,
    }), [language]);
    const setTheme = useCallback((newTheme: any) => {
        const nextVal = newTheme === 'dark' ? 'dark' : 'light';
        setThemeState(nextVal);
        try {
            const scopedThemeKey = activeSlug ? `tenant_theme_${activeSlug}` : 'tenant_theme';
            localStorage.setItem(scopedThemeKey, nextVal);
            document.cookie = `${scopedThemeKey}=${encodeURIComponent(nextVal)}; path=/; max-age=31536000; SameSite=Lax`;
            document.cookie = `tenant_theme=${encodeURIComponent(nextVal)}; path=/; max-age=31536000; SameSite=Lax`;
            if (nextVal === 'dark') {
                document.documentElement.classList.add('dark');
            }
            else {
                document.documentElement.classList.remove('dark');
            }
        }
        catch (_: any) { }
    }, [activeSlug]);
    const toggleTheme = useCallback(() => {
        setThemeState((prev: any) => {
            const next = prev === 'dark' ? 'light' : 'dark';
            try {
                const scopedThemeKey = activeSlug ? `tenant_theme_${activeSlug}` : 'tenant_theme';
                localStorage.setItem(scopedThemeKey, next);
                document.cookie = `${scopedThemeKey}=${encodeURIComponent(next)}; path=/; max-age=31536000; SameSite=Lax`;
                document.cookie = `tenant_theme=${encodeURIComponent(next)}; path=/; max-age=31536000; SameSite=Lax`;
                if (next === 'dark') {
                    document.documentElement.classList.add('dark');
                }
                else {
                    document.documentElement.classList.remove('dark');
                }
            }
            catch (_: any) { }
            return next;
        });
    }, [activeSlug]);
    const colorTheme = useMemo(() => {
        const primaryShades = calculateColorShades(website?.primary_color, '#A2AB73');
        const secondaryShades = calculateColorShades(website?.secondary_color, '#CC3A63');
        return {
            primary: primaryShades.base,
            primaryLight: primaryShades.light,
            primaryDark: primaryShades.dark,
            secondary: secondaryShades.base,
            secondaryLight: secondaryShades.light,
            secondaryDark: secondaryShades.dark,
            themeName: website?.theme || 'default',
        };
    }, [website?.primary_color, website?.secondary_color, website?.theme]);
    useEffect(() => {
        if (typeof document === 'undefined')
            return;
        const root = document.documentElement;
        root.style.setProperty('--primary', colorTheme.primary);
        root.style.setProperty('--primary-light', colorTheme.primaryLight);
        root.style.setProperty('--primary-dark', colorTheme.primaryDark);
        root.style.setProperty('--secondary', colorTheme.secondary);
        root.style.setProperty('--secondary-light', colorTheme.secondaryLight);
        root.style.setProperty('--secondary-dark', colorTheme.secondaryDark);
        const bodyFont = website?.font_family || 'Inter';
        const headingFont = website?.heading_font || bodyFont;
        root.style.setProperty('--website-font-body', getWebsiteFontStack(bodyFont, 'Inter'));
        root.style.setProperty('--website-font-heading', getWebsiteFontStack(headingFont, bodyFont));
        const fontsUrl = buildGoogleFontsStylesheetUrl([bodyFont, headingFont]);
        if (fontsUrl) {
            let linkEl = document.getElementById('tenant-google-fonts') as HTMLLinkElement | null;
            if (!linkEl) {
                linkEl = document.createElement('link');
                linkEl.id = 'tenant-google-fonts';
                linkEl.rel = 'stylesheet';
                document.head.appendChild(linkEl);
            }
            if (linkEl.href !== fontsUrl) {
                linkEl.href = fontsUrl;
            }
        }
        return () => {
        };
    }, [colorTheme, website?.font_family, website?.heading_font]);
    const [sidebar, setSidebar] = useState<any>(false);
    const [adminSidebar, setAdminSidebar] = useState<any>(false);
    const [teacherSidebar, setTeacherSidebar] = useState<any>(false);
    const [studentSidebar, setStudentSidebar] = useState<any>(false);
    const [staffSidebar, setStaffSidebar] = useState<any>(false);
    const [departments, setDepartments] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [sections, setSections] = useState<any>([]);
    const [clubs, setClubs] = useState<any>([]);
    const [designations, setDesignations] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(initialWebsite?.academic_config || initialWebsite?.academicConfig || null);
    const [websiteSettings, setWebsiteSettings] = useState<any>(initialWebsite?.settings || initialWebsite?.website_settings || null);
    const goBack = () => {
        router.back();
    };
    const getApiEndpoint = useCallback((endpoint: any) => {
        const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
        if (activeSlug) {
            return `/api/${encodeURIComponent(activeSlug)}/${cleanEndpoint}`;
        }
        return `/api/${cleanEndpoint}`;
    }, [activeSlug]);
    const fetchWebsiteData = useCallback(async () => {
        if (!activeSlug)
            return;
        try {
            setLoading(true);
            setError(null);
            const res = await fetch(`/api/${encodeURIComponent(activeSlug)}`);
            const data = await res.json();
            if (data.success && data.website) {
                setWebsite(data.website);
                if (data.website.settings || data.website.website_settings) {
                    setWebsiteSettings(data.website.settings || data.website.website_settings);
                }
                if (data.website.academic_config || data.website.academicConfig) {
                    setAcademicConfig(data.website.academic_config || data.website.academicConfig);
                }
            }
            else {
                setWebsite(null);
                setError(data.error || 'Website not found');
            }
        }
        catch (err: any) {
            console.warn('Failed to fetch tenant website metadata:', err);
            setError(err.message);
        }
        finally {
            setLoading(false);
        }
    }, [activeSlug]);
    const fetchWebsiteSettings = useCallback(async () => {
        try {
            const res = await fetch(getApiEndpoint('home/website-settings'));
            if (res.ok) {
                const data = await res.json();
                const settings = data.payload?.settings || data.paylod?.settings || data.settings;
                if (settings) {
                    setWebsiteSettings(settings);
                }
            }
        }
        catch (err: any) {
            console.error('Error fetching website settings in WebsiteContext:', err);
        }
    }, [getApiEndpoint]);
    const fetchDesignations = useCallback(async () => {
        try {
            const designationsRes = await fetch(getApiEndpoint('home/designations'));
            if (designationsRes.ok) {
                const data = await designationsRes.json();
                setDesignations(data.payload?.designations || data.paylod?.designations || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching designations in WebsiteContext:', err);
        }
    }, [getApiEndpoint]);
    const fetchDepartments = useCallback(async () => {
        try {
            const deptRes = await fetch(getApiEndpoint('home/departments'));
            if (deptRes.ok) {
                const data = await deptRes.json();
                setDepartments(data.payload?.departments || data.paylod?.departments || data.departments || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching departments in WebsiteContext:', err);
        }
    }, [getApiEndpoint]);
    const fetchClasses = useCallback(async () => {
        try {
            const classesRes = await fetch(getApiEndpoint('home/classes'));
            if (classesRes.ok) {
                const data = await classesRes.json();
                setClasses(data.payload?.classes || data.paylod?.classes || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching classes in WebsiteContext:', err);
        }
    }, [getApiEndpoint]);
    const fetchClubs = useCallback(async () => {
        try {
            const clubsRes = await fetch(getApiEndpoint('home/clubs'));
            if (clubsRes.ok) {
                const data = await clubsRes.json();
                setClubs(data.payload?.clubs || data.paylod?.clubs || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching clubs in WebsiteContext:', err);
        }
    }, [getApiEndpoint]);
    const fetchAcademicConfig = useCallback(async () => {
        if (!activeSlug)
            return;
        try {
            const res = await fetch(getApiEndpoint('home/academic-config'));
            if (res.ok) {
                const data = await res.json();
                if (data.success) {
                    if (data.academic_config)
                        setAcademicConfig(data.academic_config);
                    if (Array.isArray(data.sessions))
                        setSessions(data.sessions);
                    if (Array.isArray(data.sections))
                        setSections(data.sections);
                    if (Array.isArray(data.departments) && data.departments.length > 0)
                        setDepartments(data.departments);
                    if (Array.isArray(data.classes) && data.classes.length > 0)
                        setClasses(data.classes);
                }
            }
        }
        catch (err: any) {
            console.error('Error fetching academic config in WebsiteContext:', err);
        }
    }, [activeSlug, getApiEndpoint]);
    useEffect(() => {
        if (!initialWebsite && activeSlug) {
            const timer = setTimeout(() => {
                fetchWebsiteData();
            }, 0);
            return () => clearTimeout(timer);
        }
    }, [initialWebsite, activeSlug, fetchWebsiteData]);
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchWebsiteSettings();
            fetchDesignations();
            fetchDepartments();
            fetchClasses();
            fetchClubs();
            fetchAcademicConfig();
        }, 0);
        return () => clearTimeout(timer);
    }, [fetchWebsiteSettings, fetchDesignations, fetchDepartments, fetchClasses, fetchClubs, fetchAcademicConfig]);
    const tenantUrl = useCallback((path: any = '') => {
        const cleanPath = path.startsWith('/') ? path : `/${path}`;
        if (typeof window !== 'undefined') {
            const host = window.location.host.toLowerCase().split(':')[0];
            const isSubdomain = host.endsWith('.localhost') ||
                (activeSlug && (host === `${activeSlug}.localhost` || host.startsWith(`${activeSlug}.`)));
            if (isSubdomain) {
                return cleanPath;
            }
            if ((host === 'localhost' || host === '127.0.0.1') && activeSlug) {
                if (cleanPath.startsWith(`/${activeSlug}/`) || cleanPath === `/${activeSlug}`) {
                    return cleanPath;
                }
                if (cleanPath === '/')
                    return `/${activeSlug}`;
                return `/${activeSlug}${cleanPath}`;
            }
        }
        return cleanPath;
    }, [activeSlug]);
    const value = useMemo(() => ({
        website,
        setWebsite,
        slug: activeSlug,
        loading,
        error,
        tenantUrl,
        refetch: fetchWebsiteData,
        colorTheme,
        primaryColor: colorTheme.primary,
        secondaryColor: colorTheme.secondary,
        themeVariant: colorTheme.themeName,
        theme,
        isDark: theme === 'dark',
        setTheme,
        toggleTheme,
        language,
        setLanguage,
        languages: SUPPORTED_LANGUAGES,
        goBack,
        sidebar,
        setSidebar,
        adminSidebar,
        setAdminSidebar,
        teacherSidebar,
        TeacherSidebar: teacherSidebar,
        setTeacherSidebar,
        studentSidebar,
        setStudentSidebar,
        staffSidebar,
        setStaffSidebar,
        departments,
        setDepartments,
        fetchDepartments,
        classes,
        setClasses,
        sessions,
        setSessions,
        sections,
        setSections,
        academicConfig,
        setAcademicConfig,
        fetchAcademicConfig,
        clubs,
        setClubs,
        designations,
        setDesignations,
        websiteSettings,
        setWebsiteSettings,
        fetchWebsiteSettings,
        getApiEndpoint,
        package: website?.package || null,
        allowedModules: website?.allowed_modules || [],
        allowedModuleSlugs: website?.allowed_module_slugs || [],
        allowedControlModules: website?.allowed_control_modules || [],
        allowedControlModulePaths: website?.allowed_control_module_paths || [],
        isAvailableStudentPanel: website?.is_available_student_panel ?? true,
        isAvailableTeacherPanel: website?.is_available_teacher_panel ?? true,
        isAvailableAdminPanel: website?.is_available_admin_panel ?? true,
        isAvailableOfficerPanel: website?.is_available_officer_panel ?? true,
        isAvailableApplicantPanel: website?.is_available_applicant_panel ?? true,
        isAvailableLearnerPanel: website?.is_available_learner_panel ?? true,
        isAvailableCustomDomain: website?.is_available_custom_domain ?? false,
        hasModuleAllowance: (slug: any) => {
            if (!slug)
                return false;
            const target = String(slug).toLowerCase().trim();
            const slugs = website?.allowed_module_slugs || [];
            return slugs.includes(target);
        },
    }), [
        website,
        activeSlug,
        loading,
        error,
        tenantUrl,
        fetchWebsiteData,
        colorTheme,
        theme,
        setTheme,
        toggleTheme,
        language,
        setLanguage,
        sidebar,
        adminSidebar,
        teacherSidebar,
        studentSidebar,
        staffSidebar,
        departments,
        fetchDepartments,
        classes,
        sessions,
        sections,
        academicConfig,
        fetchAcademicConfig,
        clubs,
        designations,
        websiteSettings,
        fetchWebsiteSettings,
        getApiEndpoint,
        goBack,
    ]);
    return (
        <TenantWebsiteContext.Provider value={value}>
            <I18nContext.Provider value={tenantI18nValue as any}>
                {children}
            </I18nContext.Provider>
        </TenantWebsiteContext.Provider>
    );
}
export default TenantWebsiteContext;
