'use client';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { SITE_NAME } from 'src/lib/database/secret';
import { useRouter } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import NotificationBellControl from 'src/component/common/NotificationBellControl';
import { getAllowedDeveloperLinks, getDeveloperModuleIcon } from 'src/component/marketing/developer/Sidebar';
import { filterDeveloperModules } from 'src/lib/developer/navModules';
import {
    FiBox,
    FiLogOut,
    FiMenu,
    FiMoon,
    FiSearch,
    FiSettings,
    FiSun,
    FiTerminal,
    FiUser,
    FiX,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function AdminNavbar({ onToggleSidebar, currentUser = null }: any) {
  const { t } = useTranslation('common');
    const router = useRouter();
    const { theme = 'light', toggleTheme } = useContext<any>(Context) || {};
    const isDark = theme === 'dark';

    const [searchQuery, setSearchQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [remoteResultState, setRemoteResultState] = useState<{ query: string; modules: any[] } | null>(null);
    const [isSearching, setIsSearching] = useState(false);

    const searchContainerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const mobileSearchInputRef = useRef<HTMLInputElement>(null);

    const allowedModules = useMemo(() => getAllowedDeveloperLinks(currentUser), [currentUser]);
    const localFilteredModules = useMemo(
        () => filterDeveloperModules(allowedModules, searchQuery),
        [allowedModules, searchQuery]
    );
    const filteredModules =
        searchOpen && remoteResultState && remoteResultState.query === searchQuery
            ? remoteResultState.modules
            : localFilteredModules;

    useEffect(() => {
        if (!searchOpen) {
            return;
        }

        const controller = new AbortController();
        const currentQuery = searchQuery;
        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const res = await fetch(
                    `/api/developer/module-search?q=${encodeURIComponent(currentQuery)}`,
                    { signal: controller.signal }
                );
                if (res.ok) {
                    const data = await res.json();
                    if (data?.success && Array.isArray(data.modules)) {
                        setRemoteResultState({ query: currentQuery, modules: data.modules });
                    }
                }
            }
            catch (err: any) {
                if (err?.name !== 'AbortError') {
                    setRemoteResultState(null);
                }
            }
            finally {
                setIsSearching(false);
            }
        }, currentQuery.trim() ? 100 : 0);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [searchOpen, searchQuery]);

    const safeActiveIndex = filteredModules.length > 0 ? Math.min(activeIndex, filteredModules.length - 1) : 0;

    useEffect(() => {
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
                if (isMobile) {
                    setMobileSearchOpen(true);
                    setSearchOpen(true);
                    setTimeout(() => {
                        mobileSearchInputRef.current?.focus();
                        mobileSearchInputRef.current?.select();
                    }, 0);
                }
                else {
                    setSearchOpen(true);
                    searchInputRef.current?.focus();
                    searchInputRef.current?.select();
                }
            }
        };
        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, []);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
                setSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const closeSearch = () => {
        setSearchOpen(false);
        setMobileSearchOpen(false);
        setSearchQuery('');
        setActiveIndex(0);
    };

    const handleSelectModule = (href: string) => {
        closeSearch();
        searchInputRef.current?.blur();
        mobileSearchInputRef.current?.blur();
        router.push(href);
    };

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            setSearchOpen(false);
            setMobileSearchOpen(false);
            e.currentTarget.blur();
            return;
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!searchOpen) {
                setSearchOpen(true);
            }
            if (filteredModules.length > 0) {
                setActiveIndex((prev) => (prev + 1) % filteredModules.length);
            }
            return;
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (filteredModules.length > 0) {
                setActiveIndex((prev) => (prev - 1 + filteredModules.length) % filteredModules.length);
            }
            return;
        }
        if (e.key === 'Enter' && filteredModules.length > 0) {
            e.preventDefault();
            const target = filteredModules[safeActiveIndex];
            if (target?.href) {
                handleSelectModule(target.href);
            }
        }
    };

    const handleLogout = async () => {
        try {
            await fetch('/api/developer/me/logout', {
                method: 'POST',
            });
        }
        catch (_: any) { }
        router.push('/developer-auth/login');
        router.refresh();
    };

    const renderResultsDropdown = () => {
        if (!searchOpen) {
            return null;
        }
        return (<div role="listbox" aria-label={t("Allowed developer modules")} className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-border bg-surface overflow-hidden z-50">
            <div className="px-3 py-1.5 border-b border-border bg-surface-muted flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-fg-subtle tabular-nums">
                <span>Allowed Modules ({filteredModules.length}){isSearching ? ' · Searching...' : ''}</span>
                <span className="hidden sm:inline font-normal normal-case">{t("↑↓ navigate · ↵ open · Esc close")}</span>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-border">
                {filteredModules.length === 0 ? (<div className="px-3 py-5 text-center text-xs text-fg-muted">
                    {t("No allowed modules match &ldquo")}{";"}{searchQuery}{t("&rdquo")}{";."}</div>) : (filteredModules.map((item: any, idx: number) => {
                    const Icon = getDeveloperModuleIcon(item.iconKey);
                    const isSelected = idx === safeActiveIndex;
                    return (<button key={item.href} type="button" role="option" aria-selected={isSelected} onMouseEnter={() => setActiveIndex(idx)} onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectModule(item.href);
                    }} className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors cursor-pointer ${isSelected
                        ? 'bg-primary-soft text-primary'
                        : 'text-fg-muted hover:bg-surface-hover hover:text-fg'}`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                            {Icon && <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-primary' : 'text-fg-subtle'}`} />}
                            <span className="text-xs font-medium truncate">{item.label}</span>
                        </div>
                    </button>);
                }))}
            </div>
        </div>);
    };

    return (<header ref={searchContainerRef} className="w-full glass sticky top-0 z-30 border-b border-border">
        <nav className="w-full flex flex-row items-center justify-between gap-2 px-4 lg:px-6 h-14">
            <div className="flex items-center gap-2.5 shrink-0">
                <button type="button" onClick={onToggleSidebar} className="md:hidden magic-btn-secondary px-2 py-1 text-xs" aria-label={t("Toggle navigation")}>
                    <FiMenu className="w-3.5 h-3.5" />
                    <span className="sr-only sm:not-sr-only">{t("Menu")}</span>
                </button>
                <Link href="/developer" className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-fg hover:opacity-90 transition-opacity">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-primary text-light shrink-0">
                        <FiBox className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate max-w-[140px] sm:max-w-none">{t("Developer")}</span>
                </Link>
            </div>

            <div className="hidden sm:block relative flex-1 max-w-sm lg:max-w-md mx-2">
                <div className="relative flex items-center">
                    <FiSearch className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 pointer-events-none" />
                    <input ref={searchInputRef} type="text" value={searchQuery} onFocus={() => setSearchOpen(true)} onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setSearchOpen(true);
                        setActiveIndex(0);
                    }} onKeyDown={handleSearchKeyDown} placeholder={t("Search allowed modules...")} aria-label={t("Search allowed modules")} className="input-style w-full pl-8 pr-16 py-1.5 text-xs" />
                    {searchQuery ? (<button type="button" onClick={() => {
                        setSearchQuery('');
                        setActiveIndex(0);
                        searchInputRef.current?.focus();
                    }} className="absolute right-2 p-0.5 text-fg-subtle hover:text-fg cursor-pointer" aria-label={t("Clear search")}>
                        <FiX className="w-3.5 h-3.5" />
                    </button>) : (<kbd className="absolute right-2 pointer-events-none inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-fg-subtle bg-surface border border-border rounded">
                        Ctrl+K
                    </kbd>)}
                </div>
                {renderResultsDropdown()}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button type="button" onClick={() => {
                    setMobileSearchOpen((prev) => {
                        const next = !prev;
                        if (next) {
                            setSearchOpen(true);
                            setTimeout(() => mobileSearchInputRef.current?.focus(), 0);
                        }
                        else {
                            setSearchOpen(false);
                        }
                        return next;
                    });
                }} className="sm:hidden magic-btn-secondary p-1.5" title={t("Search allowed modules (Ctrl+K)")} aria-label={t("Search allowed modules")}>
                    <FiSearch className="w-3.5 h-3.5" />
                </button>

                <LanguageSwitcher scope="platform" variant="compact" />
                <button type="button" onClick={toggleTheme} className="magic-btn-secondary px-2 sm:px-2.5 py-1 text-xs" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`} aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
                    {isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                    <span className="hidden lg:inline">{isDark ? 'Light' : 'Dark'}</span>
                </button>

                <NotificationBellControl
                    apiUrl={currentUser?.id ? '/api/developer/notifications' : null}
                    room={currentUser?.id ? `developer:${currentUser.id}` : null}
                    socketEvent="developer:notification"
                    storageKey={`dev_${currentUser?.id || 'guest'}`}
                    pageHref="/developer/notifications"
                />

                <Link href="/developer/profile" className="hidden sm:inline-flex magic-btn-secondary px-2.5 py-1 text-xs" title="My Profile">
                    <FiUser className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                    <span className="max-w-[120px] truncate">{currentUser?.name || currentUser?.email || 'Profile'}</span>
                </Link>

                <Link href="/developer/settings" className="magic-btn-secondary px-2 sm:px-2.5 py-1 text-xs" title="Settings" aria-label="Settings">
                    <FiSettings className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">{t("Settings")}</span>
                </Link>

                <button type="button" onClick={handleLogout} className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md border border-border text-fg-muted hover:bg-primary hover:text-light hover:border-primary text-xs font-medium transition-colors cursor-pointer" title={t("Log Out")} aria-label={t("Log Out")}>
                    <FiLogOut className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">{t("Log Out")}</span>
                </button>
            </div>
        </nav>

        {mobileSearchOpen && (<div className="sm:hidden px-4 pb-2.5 pt-1 border-t border-border bg-surface">
            <div className="relative flex items-center">
                <FiSearch className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 pointer-events-none" />
                <input ref={mobileSearchInputRef} type="text" value={searchQuery} onFocus={() => setSearchOpen(true)} onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                    setActiveIndex(0);
                }} onKeyDown={handleSearchKeyDown} placeholder={t("Search allowed modules...")} aria-label={t("Search allowed modules")} className="input-style w-full pl-8 pr-8 py-1.5 text-xs" />
                <button type="button" onClick={closeSearch} className="absolute right-2 p-0.5 text-fg-subtle hover:text-fg cursor-pointer" aria-label={t("Close search")}>
                    <FiX className="w-3.5 h-3.5" />
                </button>
                {renderResultsDropdown()}
            </div>
        </div>)}
    </header>);
}
