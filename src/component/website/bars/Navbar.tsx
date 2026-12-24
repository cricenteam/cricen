'use client';
import React, { useContext, useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { ThemedNavbarRenderer } from 'src/component/themes/ThemeRenderer';
import { resolvePrimaryNavbarPoint, isHomeAcademicPathAllowed } from 'src/lib/modules/academicNavbarHelper';
import { SCHOOL_NAME } from 'src/lib/database/secret';
const Navbar = () => {
    const { website, departments, classes, sessions, sections, semesters, academicConfig, clubs, sidebar, setSidebar, websiteSettings, tenantUrl, isDark, toggleTheme, primaryColor, } = useContext<any>(TenantWebsiteContext);
    const { t } = useTranslation('common');
    const resolvedAcademicCfg = academicConfig || website?.academic_config || website?.academicConfig;
    const checkAllowed = (path: string) => {
        if (!isHomeAcademicPathAllowed(path, resolvedAcademicCfg)) return false;
        if (!website) return true;
        if (path === '/courses' || path.startsWith('/courses/')) return website.is_course_allowed !== false;
        if (path === '/auth/student') return website.is_available_student_panel !== false;
        if (path === '/auth/applicant') return website.is_available_applicant_panel !== false;
        if (path === '/auth/learner') return website.is_available_learner_panel !== false;
        if (path === '/auth/access') {
            return website.is_available_teacher_panel !== false || website.is_available_admin_panel !== false || website.is_available_officer_panel !== false;
        }
        return true;
    };
    const aboutDropdownLinks = [
        { label: 'Overview & Profile', href: '/about', hasArrow: true },
        { label: 'Mission', href: '/about/mission' },
        { label: 'Vision', href: '/about/vision' },
        { label: 'History & Heritage', href: '/about/history' },
        { label: 'Governing Board', href: '/about/board' },
        { label: 'Campus Grounds', href: '/about/campus' },
        { label: 'Campus Facilities', href: '/facilities' },
        { label: 'Alumni Network', href: '/alumni' },
        { label: 'Awards & Honors', href: '/awards' },
        { label: 'Collaborations', href: '/collaborations' },
    ].filter((item) => checkAllowed(item.href));
    const primaryNav = resolvePrimaryNavbarPoint({
        academicConfig: resolvedAcademicCfg,
        departments,
        classes,
        sessions,
        sections,
        semesters,
    });
    const { hasCustomTheme, activeTheme } = useTenantTheme();
    const pathname = usePathname();
    const [prevPathname, setPrevPathname] = useState<any>(pathname);
    const [deptOpen, setDeptOpen] = useState<any>(false);
    const [aboutOpen, setAboutOpen] = useState<any>(false);
    const [clubsOpen, setClubsOpen] = useState<any>(false);
    const [logoError, setLogoError] = useState<any>(false);
    const deptRef = useRef<any>(null);
    const aboutRef = useRef<any>(null);
    const clubsRef = useRef<any>(null);
    if (prevPathname !== pathname) {
        setPrevPathname(pathname);
        setDeptOpen(false);
        setAboutOpen(false);
        setClubsOpen(false);
    }
    const schoolName = website?.name || websiteSettings?.school_name || SCHOOL_NAME;
    const rawLogo = website?.logo;
    const logoUrl = typeof rawLogo === 'string' &&
        rawLogo.trim() !== '' &&
        rawLogo.trim().toLowerCase() !== 'null' &&
        rawLogo.trim().toLowerCase() !== 'undefined'
        ? rawLogo.trim()
        : null;
    const navBg = primaryColor || website?.primary_color || '#A2AB73';
    useEffect(() => {
        const handleClickOutside = (event: any) => {
            if (deptRef.current && !deptRef.current.contains(event.target)) {
                setDeptOpen(false);
            }
            if (aboutRef.current && !aboutRef.current.contains(event.target)) {
                setAboutOpen(false);
            }
            if (clubsRef.current && !clubsRef.current.contains(event.target)) {
                setClubsOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setDeptOpen(false);
                setAboutOpen(false);
                setClubsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);
    const navLinkClass = (path: any) => {
        const isActive = pathname === path || pathname === tenantUrl(path);
        return `text-xs font-semibold px-2.5 py-1.5 rounded-md transition-all duration-150 whitespace-nowrap flex items-center gap-1 ${isActive
            ? 'bg-light/25 text-light'
            : 'text-light/90 hover:text-light hover:bg-surface-muted'}`;
    };
    const dropdownTriggerClass = (isOpen: any) => `text-xs font-semibold px-2.5 py-1.5 rounded-md transition-all duration-150 whitespace-nowrap flex items-center gap-1 cursor-pointer ${isOpen
        ? 'bg-light/25 text-light'
        : 'text-light/90 hover:text-light hover:bg-surface-muted'}`;
    const headerRef = useRef<HTMLElement | null>(null);
    const [headerHeight, setHeaderHeight] = useState(0);
    useEffect(() => {
        if (hasCustomTheme && activeTheme) return;
        const el = headerRef.current;
        if (!el) return;
        const updateHeight = () => setHeaderHeight(Math.ceil(el.getBoundingClientRect().height));
        updateHeight();
        if (typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(updateHeight);
        ro.observe(el);
        return () => ro.disconnect();
    }, [hasCustomTheme, activeTheme]);
    if (hasCustomTheme && activeTheme) {
        return <ThemedNavbarRenderer data={activeTheme.navbar_data} />;
    }
    return (<><header ref={headerRef} className="w-full text-light fixed top-0 left-0 right-0 z-40 transition-colors select-none" style={{ backgroundColor: navBg }}>
      <div className="w-full px-3 sm:px-5 lg:px-8 border-b border-light/15">
        <div className="flex items-center justify-between min-h-14 sm:min-h-16 py-2 gap-2 sm:gap-3">
          <Link href={tenantUrl('/')} className="flex items-center gap-2.5 flex-1 min-w-0 group">
            {logoUrl && !logoError && (<div className="relative w-8 h-8 sm:w-9 sm:h-9 overflow-hidden shrink-0 flex items-center justify-center">
                <img src={logoUrl} alt={schoolName} className="w-full h-full object-contain p-0.5" onError={() => setLogoError(true)}/>
              </div>)}
            <div className="flex flex-col min-w-0">
              <span className="text-sm sm:text-base font-bold text-light tracking-tight truncate group-hover:text-light/90 transition-colors">
                {schoolName}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher scope="website" variant="navbar-transparent" />
            <button type="button" onClick={toggleTheme} className="px-2.5 py-1 text-xs font-semibold rounded-md border border-light/30 text-light/95 hover:bg-surface-muted hover:text-light transition-all cursor-pointer flex items-center gap-1.5" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`} aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
              <span>{isDark ? `☀ ${t('controls.light')}` : `☾ ${t('controls.dark')}`}</span>
            </button>

            <div className="hidden md:flex items-center gap-2 pl-1">
              {checkAllowed('/auth/student') && (<Link href={tenantUrl('/auth/student')} className="px-2.5 py-1 rounded-md text-xs font-semibold text-light/90 hover:text-light hover:bg-surface-muted transition-all">
                  {t('nav.studentPortal')}
                </Link>)}
              {checkAllowed('/auth/access') && (<Link href={tenantUrl('/auth/access')} className="px-3 py-1 rounded-md bg-surface hover:bg-surface text-fg font-bold text-xs transition-all">
                  {t('nav.login')}
                </Link>)}
            </div>

            <button type="button" onClick={() => setSidebar(!sidebar)} className="px-2.5 sm:px-3 py-1 rounded-md border border-light/30 text-xs font-bold text-light hover:bg-surface-muted transition-all cursor-pointer flex items-center gap-1 shrink-0" aria-label={t("Toggle Navigation Menu")}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 hidden md:block relative">
        <nav className="flex items-center justify-between h-11 gap-1.5 relative">
          <div className="flex items-center gap-1 h-full">
            <Link href={tenantUrl('/')} className={navLinkClass('/')}>
              {t('nav.home')}
            </Link>

            {aboutDropdownLinks.length > 0 && (
              <div className="relative h-full flex items-center group" ref={aboutRef} onMouseEnter={() => setAboutOpen(true)} onMouseLeave={() => setAboutOpen(false)}>
                <button type="button" onClick={() => setAboutOpen(!aboutOpen)} className={dropdownTriggerClass(aboutOpen)} aria-haspopup="true" aria-expanded={aboutOpen}>
                  <span>{t('nav.about')}</span>
                  <span className="text-[9px] opacity-80">▾</span>
                </button>

                {aboutOpen && (<div className="absolute top-full left-0 z-50 pt-1">
                    <div className="flex flex-col min-w-48 bg-surface text-fg rounded-xl border border-border py-1.5 overflow-hidden">
                      {aboutDropdownLinks.map((item) => (<Link key={item.href} href={tenantUrl(item.href)} className="px-3.5 py-2 text-xs font-medium hover:bg-surface-muted hover:bg-surface-hover transition-colors flex items-center justify-between">
                          <span>{item.label}</span>
                          {item.hasArrow && <span className="text-[10px] text-fg-subtle">&rarr;</span>}
                        </Link>))}
                    </div>
                  </div>)}
              </div>
            )}

            {checkAllowed(primaryNav.directoryHref) && (
              <div className="relative h-full flex items-center group" ref={deptRef} onMouseEnter={() => setDeptOpen(true)} onMouseLeave={() => setDeptOpen(false)}>
              <button type="button" onClick={() => setDeptOpen(!deptOpen)} className={dropdownTriggerClass(deptOpen)} aria-haspopup="true" aria-expanded={deptOpen}>
                <span>{primaryNav.triggerLabel}</span>
                <span className="text-[9px] opacity-80">▾</span>
              </button>

              {deptOpen && (<div className="absolute top-full left-0 z-50 pt-1">
                  <div id="primary-academic-box" className="w-[min(24rem,calc(100vw-2rem))] sm:w-[460px] bg-surface text-fg rounded-2xl border border-border shadow-2xl overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-bg-subtle bg-surface-hover border-b border-border flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                        {primaryNav.triggerLabel} List ({primaryNav.items.length})
                      </span>
                      <Link href={tenantUrl(primaryNav.directoryHref)} className="text-[11px] font-semibold text-primary hover:underline">
                        {primaryNav.directoryLabel} &rarr;
                      </Link>
                    </div>

                    <div className="max-h-72 overflow-y-auto">
                      {primaryNav.items && primaryNav.items.length > 0 ? (<table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-bg-subtle bg-surface text-[10px] uppercase tracking-wider text-fg-subtle border-b border-border sticky top-0">
                            <tr>
                              <th className="py-2 px-3 font-semibold">{primaryNav.triggerLabel}</th>
                              <th className="py-2 px-2 font-semibold">{t("Code")}</th>
                              <th className="py-2 px-3 text-right font-semibold">{t("Details")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {primaryNav.items.map((item: any) => (<tr key={item.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                                <td className="py-2 px-3">
                                  <Link href={tenantUrl(item.href)} className="block group">
                                    <span className="font-semibold text-xs text-fg group-hover:text-primary dark:group-hover:text-primary-light transition-colors block truncate max-w-[200px]">
                                      {item.title}
                                    </span>
                                    {item.summary && (<span className="text-[10.5px] text-fg-subtle truncate block max-w-[200px]">
                                        {item.summary}
                                      </span>)}
                                  </Link>
                                </td>
                                <td className="py-2 px-2 whitespace-nowrap">
                                  {item.code ? (<span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-muted border border-border">
                                      {item.code}
                                    </span>) : (<span className="text-[10px] text-fg-subtle">—</span>)}
                                </td>
                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                  <Link href={tenantUrl(item.href)} className="text-[11px] font-medium text-primary dark:text-primary-light hover:underline">
                                    {item.meta || 'View'} &rarr;
                                  </Link>
                                </td>
                              </tr>))}
                          </tbody>
                        </table>) : (<div className="p-4 text-center text-xs text-fg-subtle">
                          <p>{primaryNav.emptyText}</p>
                          <Link href={tenantUrl(primaryNav.directoryHref)} className="mt-1.5 inline-block text-primary dark:text-primary-light font-semibold underline">
                            {primaryNav.directoryLabel}
                          </Link>
                        </div>)}
                    </div>

                  </div>
                </div>)}
              </div>
            )}

            {checkAllowed('/clubs') && (
              <div className="relative h-full flex items-center group" ref={clubsRef} onMouseEnter={() => setClubsOpen(true)} onMouseLeave={() => setClubsOpen(false)}>
                <button type="button" onClick={() => setClubsOpen(!clubsOpen)} className={dropdownTriggerClass(clubsOpen)} aria-haspopup="true" aria-expanded={clubsOpen}>
                  <span>{t("Clubs")}</span>
                  <span className="text-[9px] opacity-80">▾</span>
                </button>

                {clubsOpen && (<div className="absolute top-full left-0 z-50 pt-1">
                    <div className="flex flex-col min-w-48 max-h-60 overflow-y-auto bg-surface text-fg rounded-xl border border-border py-1.5">
                      <Link href={tenantUrl('/clubs')} className="px-3.5 py-1.5 text-xs font-semibold hover:bg-surface-muted hover:bg-surface-hover transition-colors border-b border-border">
                        {t("All Clubs & Societies")}{" →"}</Link>
                      {checkAllowed('/club-news') && (<Link href={tenantUrl('/club-news')} className="px-3.5 py-1.5 text-xs font-medium hover:bg-surface-muted hover:bg-surface-hover transition-colors border-b border-border">
                        {t("Club Announcements")}
                      </Link>)}
                      {clubs && clubs.length > 0 ? (clubs.map((cl: any) => (<Link key={cl.id || cl} href={tenantUrl(`/clubs/${cl.slug || cl.id || cl}`)} className="px-3.5 py-1.5 text-xs font-medium hover:bg-surface-muted hover:bg-surface-hover transition-colors">
                            {cl.name || cl}
                          </Link>))) : (<span className="px-3.5 py-1.5 text-fg-subtle text-xs italic">
                          {t("No clubs found")}</span>)}
                    </div>
                  </div>)}
              </div>
            )}

            {checkAllowed('/teachers') && (<Link href={tenantUrl('/teachers')} className={navLinkClass('/teachers')}>
                {t('nav.faculty')}
              </Link>)}
            {checkAllowed('/courses') && (<Link href={tenantUrl('/courses')} className={navLinkClass('/courses')}>
                {t('nav.courses')}
              </Link>)}
            {checkAllowed('/notices') && (<Link href={tenantUrl('/notices')} className={navLinkClass('/notices')}>
                {t('nav.notices')}
              </Link>)}
            {checkAllowed('/events') && (<Link href={tenantUrl('/events')} className={navLinkClass('/events')}>
                {t('nav.events')}
              </Link>)}
            {checkAllowed('/news') && (<Link href={tenantUrl('/news')} className={navLinkClass('/news')}>
                {t('nav.news')}
              </Link>)}
            {checkAllowed('/results') && (<Link href={tenantUrl('/results')} className={navLinkClass('/results')}>
                {t('nav.results')}
              </Link>)}
            {checkAllowed('/gallery') && (<Link href={tenantUrl('/gallery')} className={navLinkClass('/gallery')}>
                {t('Gallery')}
              </Link>)}
            {checkAllowed('/admission') && (<Link href={tenantUrl('/admission')} className={navLinkClass('/admission')}>
                {t('nav.admission')}
              </Link>)}
            {checkAllowed('/contact') && (<Link href={tenantUrl('/contact')} className={navLinkClass('/contact')}>
                {t('nav.contact')}
              </Link>)}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {checkAllowed('/pay') && (<Link href={tenantUrl('/pay')} className="px-3 py-1 rounded-md border border-secondary/60 bg-secondary/20 hover:bg-secondary text-light font-bold text-xs transition-all">
                {t('nav.payOnline')}
              </Link>)}
            {checkAllowed('/admission/apply') && (<Link href={tenantUrl('/admission/apply')} className="px-3 py-1 rounded-md border border-light/40 bg-surface-muted hover:bg-surface text-light hover:text-fg font-bold text-xs transition-all">
                {t('nav.applyOnline')}
              </Link>)}
          </div>
        </nav>
      </div>
    </header>
    <div style={{ height: headerHeight > 0 ? headerHeight : undefined }} className={headerHeight > 0 ? 'w-full shrink-0' : 'w-full shrink-0 h-14 sm:h-16 md:h-27'} aria-hidden="true" /></>);
};
export default Navbar;
