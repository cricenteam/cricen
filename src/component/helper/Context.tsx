'use client';
import { useRouter, usePathname } from "next/navigation";
import React, { createContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import I18nContext from "next-translate/context";
import {
    createNextTranslateFn,
    DEFAULT_LOCALE,
    getLanguageMeta,
    normalizeLocale,
    SUPPORTED_LANGUAGES,
    SupportedLocale,
} from "src/lib/i18n/dictionaries";
import { CURRENCY_SYMBOL_MAP, normalizePaystationCurrency } from "src/lib/paystation/currencies";
export const Context = createContext<any>(null);
const PLATFORM_RESERVED = new Set([
    '',
    'creator',
    'developer',
    'developer-auth',
    'developers',
    'api',
    '_next',
    'marketing',
    'auth',
    'admin',
    'about',
    'blogs',
    'careers',
    'contact',
    'faqs',
    'logo',
    'packages',
    'payment',
    'policies',
    'reviews',
    'systems',
    'themes',
    'tutorials',
    'updates',
    'help',
    'terms',
    'privacy',
    'login',
    'register',
]);
const TENANT_DIRECT_PREFIXES = [
    '/admin-panel',
    '/student',
    '/teacher',
    '/officer',
    '/applicant',
    '/learner',
    '/student-verify',
    '/officer-panel',
    '/websites',
    '/website',
    '/webite',
];
export function isTenantScope(pathname: any = '') {
    if (typeof window !== 'undefined') {
        const rawHostWithPort = window.location.host.toLowerCase();
        const rawHost = rawHostWithPort.split(':')[0];
        const baseDomain = (process.env.NEXT_PUBLIC_BASE_DOMAIN || 'localhost:3000').toLowerCase().trim();
        const baseHost = baseDomain.split(':')[0];
        if (rawHostWithPort.endsWith(`.${baseDomain}`)) {
            let sub = rawHostWithPort.slice(0, -(baseDomain.length + 1)).trim();
            if (sub.startsWith('www.'))
                sub = sub.slice(4).trim();
            if (sub && sub !== 'www')
                return true;
        }
        if (rawHost.endsWith(`.${baseHost}`)) {
            let sub = rawHost.slice(0, -(baseHost.length + 1)).trim();
            if (sub.startsWith('www.'))
                sub = sub.slice(4).trim();
            if (sub && sub !== 'www')
                return true;
        }
        if (rawHost.endsWith('.localhost')) {
            let sub = rawHost.replace('.localhost', '').trim();
            if (sub.startsWith('www.'))
                sub = sub.slice(4).trim();
            if (sub && sub !== 'www')
                return true;
        }
        if (rawHost &&
            rawHost !== baseHost &&
            rawHost !== `www.${baseHost}` &&
            rawHost !== 'localhost' &&
            rawHost !== '127.0.0.1') {
            return true;
        }
    }
    const path = (pathname || '').toLowerCase();
    for (const prefix of TENANT_DIRECT_PREFIXES) {
        if (path === prefix || path.startsWith(`${prefix}/`)) {
            return true;
        }
    }
    const segments = path.split('/').filter(Boolean);
    if (segments.length > 0) {
        const firstSegment = segments[0];
        if (!PLATFORM_RESERVED.has(firstSegment)) {
            return true;
        }
    }
    return false;
}
export const ContextProvider = ({ children }: any) => {
    const router = useRouter();
    const pathname = usePathname();
    const [sidebar, setSidebar] = useState<any>(false);
    const [theme, setThemeState] = useState<any>('light');
    const [language, setLanguageState] = useState<SupportedLocale>(DEFAULT_LOCALE);
    const [user, setUser] = useState<any>(null);
    const [creator, setCreator] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [reviews, setReviews] = useState<any>([]);
    const [currencies, setCurrencies] = useState<any[]>([]);
    const [currency, setCurrencyState] = useState<string>('BDT');
    const [currencySymbol, setCurrencySymbol] = useState<string>('৳');

    const setCurrency = useCallback((newCode: string) => {
        const requested = normalizePaystationCurrency(newCode, 'BDT');
        const code = CURRENCY_SYMBOL_MAP[requested] ? requested : 'BDT';
        setCurrencyState(code);
        setCurrencySymbol(CURRENCY_SYMBOL_MAP[code] || '৳');
        try {
            localStorage.setItem('preferred_currency', code);
        } catch (_: any) {}
    }, []);

    useEffect(() => {
        let initialStored = 'BDT';
        try {
            const saved = String(localStorage.getItem('preferred_currency') || '').toUpperCase().trim();
            if (CURRENCY_SYMBOL_MAP[saved]) {
                initialStored = saved;
            }
        } catch {}
        setCurrencyState(initialStored);
        setCurrencySymbol(CURRENCY_SYMBOL_MAP[initialStored] || '৳');

        async function loadCurrencies() {
            try {
                const res = await fetch('/api/home/currencies');
                const data = await res.json();
                if (data.success && Array.isArray(data.currencies) && data.currencies.length > 0) {
                    const activeList = data.currencies.filter((c: any) => String(c.code || '').trim());
                    setCurrencies(activeList);
                    const matched = activeList.find((c: any) => String(c.code || '').toUpperCase() === initialStored);
                    const chosen = matched || activeList.find((c: any) => c.is_default) || activeList[0];
                    if (chosen) {
                        const code = String(chosen.code).toUpperCase();
                        setCurrencyState(code);
                        setCurrencySymbol(chosen.symbol || CURRENCY_SYMBOL_MAP[code] || '৳');
                        try {
                            localStorage.setItem('preferred_currency', code);
                        } catch (_: any) {}
                    }
                }
            } catch (_: any) {
                setCurrencyState(initialStored);
                setCurrencySymbol(CURRENCY_SYMBOL_MAP[initialStored] || '৳');
            }
        }
        loadCurrencies();
    }, []);
    useEffect(() => {
        try {
            const readCookie = (name: string) => {
                const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
                return m ? decodeURIComponent(m[1]) : '';
            };
            const storedTheme = readCookie('theme') || localStorage.getItem('theme');
            if (storedTheme === 'dark' ||
                (!storedTheme && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                setThemeState('dark');
                if (!isTenantScope(pathnameRef.current || '')) {
                    document.documentElement.classList.add('dark');
                }
            }
            else {
                setThemeState('light');
                if (!isTenantScope(pathnameRef.current || '')) {
                    document.documentElement.classList.remove('dark');
                }
            }
        }
        catch (_: any) { }
    }, []);
    useEffect(() => {
        try {
            const readCookie = (name: string) => {
                const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
                return m ? decodeURIComponent(m[1]) : '';
            };
            const storedLang = readCookie('platform_lang') || localStorage.getItem('platform_lang');
            if (storedLang) {
                const normalized = normalizeLocale(storedLang);
                setLanguageState(normalized);
                if (!isTenantScope(pathnameRef.current || '')) {
                    const meta = getLanguageMeta(normalized);
                    document.documentElement.lang = meta.code;
                    document.documentElement.dir = meta.dir;
                }
            }
        }
        catch (_: any) { }
        const onStorage = (e: StorageEvent) => {
            if (e.key === 'platform_lang' && e.newValue) {
                setLanguageState(normalizeLocale(e.newValue));
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);
    const setLanguage = useCallback((nextLang: string) => {
        const normalized = normalizeLocale(nextLang);
        setLanguageState(normalized);
        try {
            localStorage.setItem('platform_lang', normalized);
            document.cookie = `platform_lang=${encodeURIComponent(normalized)}; path=/; max-age=31536000; SameSite=Lax`;
            if (!isTenantScope(pathnameRef.current || '')) {
                const meta = getLanguageMeta(normalized);
                document.documentElement.lang = meta.code;
                document.documentElement.dir = meta.dir;
            }
        }
        catch (_: any) { }
    }, []);
    const platformI18nValue = useMemo(() => ({
        t: createNextTranslateFn(language, 'common'),
        lang: language,
    }), [language]);
    const onTenantRoute = isTenantScope(pathname || '');
    useEffect(() => {
        if (onTenantRoute || typeof document === 'undefined')
            return;
        const meta = getLanguageMeta(language);
        document.documentElement.lang = meta.code;
        document.documentElement.dir = meta.dir;
    }, [onTenantRoute, language]);
    const setTheme = useCallback((newTheme: any) => {
        setThemeState(newTheme);
        try {
            localStorage.setItem('theme', newTheme);
            document.cookie = `theme=${encodeURIComponent(newTheme)}; path=/; max-age=31536000; SameSite=Lax`;
            if (newTheme === 'dark') {
                document.documentElement.classList.add('dark');
            }
            else {
                document.documentElement.classList.remove('dark');
            }
        }
        catch (_: any) { }
    }, []);
    const toggleTheme = useCallback(() => {
        setThemeState((prev: any) => {
            const next = prev === 'dark' ? 'light' : 'dark';
            try {
                localStorage.setItem('theme', next);
                document.cookie = `theme=${encodeURIComponent(next)}; path=/; max-age=31536000; SameSite=Lax`;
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
    }, []);
    const goBack = () => {
        router.back();
    };
    const pathnameRef = useRef<string>(pathname || '');
    pathnameRef.current = pathname || '';
    const lastScopeRef = useRef<'tenant' | 'platform' | null>(null);
    const hasFetchedPlatformRef = useRef<boolean>(false);
    const prevPathnameRef = useRef<string>(pathname || '');

    const fetchCurrentUser = useCallback(async () => {
        const currentPath = pathnameRef.current || '';
        if (isTenantScope(currentPath)) {
            setUser(null);
            setCreator(null);
            setLoading(false);
            lastScopeRef.current = 'tenant';
            hasFetchedPlatformRef.current = false;
            return;
        }
        lastScopeRef.current = 'platform';
        const isDevRoute = currentPath === '/developer' || currentPath.startsWith('/developer/') || currentPath.startsWith('/developer-auth');
        const isCreatorRoute = currentPath === '/creator' || currentPath.startsWith('/creator/');
        const isCreatorAuthRoute =
            currentPath === '/creator/login' ||
            currentPath === '/creator/register' ||
            currentPath === '/creator/recovery' ||
            currentPath === '/creator/verify';
        try {
            const devPromise = isDevRoute
                ? fetch('/api/developer/me').catch(() => null)
                : Promise.resolve(null);
            const creatorPromise = isDevRoute
                ? Promise.resolve(null)
                : isCreatorRoute && !isCreatorAuthRoute
                  ? fetch('/api/creator/auth', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'me' }),
                    }).catch(() => null)
                  : fetch('/api/home/session').catch(() => null);

            const [devRes, creatorRes] = await Promise.all([devPromise, creatorPromise]);
            if (devRes && devRes.ok) {
                const devData = await devRes.json().catch(() => null);
                if (devData && devData.success && devData.user) {
                    setUser(devData.user);
                }
                else {
                    setUser(null);
                }
            }
            else {
                setUser(null);
            }
            if (creatorRes && creatorRes.ok) {
                const creatorData = await creatorRes.json().catch(() => null);
                if (creatorData && creatorData.success && creatorData.creator) {
                    setCreator(creatorData.creator);
                }
                else {
                    setCreator(null);
                }
            }
            else {
                setCreator(null);
            }
            hasFetchedPlatformRef.current = true;
        }
        catch (_: any) {
            setUser(null);
            setCreator(null);
        }
        finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        const currentPath = pathname || '';
        const prevPath = prevPathnameRef.current || '';
        prevPathnameRef.current = currentPath;
        const tenant = isTenantScope(currentPath);
        const currentScope: 'tenant' | 'platform' = tenant ? 'tenant' : 'platform';
        if (tenant) {
            if (lastScopeRef.current !== 'tenant') {
                fetchCurrentUser();
            }
            return;
        }
        const cameFromAuth =
            (prevPath.startsWith('/developer-auth') && currentPath.startsWith('/developer')) ||
            (prevPath.startsWith('/creator/login') && currentPath.startsWith('/creator'));
        if (!hasFetchedPlatformRef.current || lastScopeRef.current !== currentScope || cameFromAuth) {
            fetchCurrentUser();
        }
    }, [pathname, fetchCurrentUser]);
    return (<Context.Provider value={{
            goBack,
            sidebar,
            setSidebar,
            user,
            setUser,
            creator,
            setCreator,
            loading,
            setLoading,
            reviews,
            setReviews,
            fetchCurrentUser,
            refetchUser: fetchCurrentUser,
            theme,
            setTheme,
            toggleTheme,
            language,
            setLanguage,
            languages: SUPPORTED_LANGUAGES,
            currencies,
            setCurrencies,
            currency,
            currencySymbol,
            setCurrency,
        }}>
      <I18nContext.Provider value={platformI18nValue as any}>
        {children}
      </I18nContext.Provider>
    </Context.Provider>);
};
