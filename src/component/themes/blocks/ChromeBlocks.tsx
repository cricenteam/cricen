'use client';
import React, { useContext, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ComponentConfig } from '@puckeditor/core';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle, useTenantTheme } from 'src/component/themes/TenantThemeContext';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { resolvePrimaryNavbarPoint } from 'src/lib/modules/academicNavbarHelper';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
import {
    resolveItemWrapperClasses,
    resolveTailwindBoxStyle,
    TAILWIND_ITEM_LAYOUT_FIELDS,
} from 'src/lib/puck/tailwindStyleHelpers';
import {
    createColorPickerField,
    createHomeModuleMultiLinksField,
    createHomeModulePathField,
} from 'src/component/themes/puckFields';
import { InlinePuckText } from './InlinePuckText';
import NoticeCard from 'src/component/website/cards/NoticeCard';
import NewsCard from 'src/component/website/cards/NewsCard';
import EventCard from 'src/component/website/cards/EventCard';
import TeacherCard from 'src/component/website/cards/TeacherCard';
import AwardCard from 'src/component/website/cards/AwardCard';
import ClubCard from 'src/component/website/cards/ClubCard';
import AdmissionCircularCard from 'src/component/website/cards/AdmissionCircularCard';
import {
    FiMenu,
    FiSun,
    FiMoon,
    FiArrowRight,
    FiChevronDown,
    FiX,
    FiPhone,
    FiMail,
    FiMapPin,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function parsePipeLinks(text: string): Array<{ label: string; href: string }> {
    if (!text) return [];
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const [label, href] = line.split('|').map((s) => s.trim());
            return { label: label || href || 'Link', href: href || '/' };
        });
}

function useSafeTenantNav() {
    const ctx = useContext<any>(TenantWebsiteContext);
    const { designTokens, hasCustomTheme } = useTenantTheme();
    const resolveHref = (path: string) => {
        const clean = sanitizeSafeUrl(path, '#');
        if (!clean || clean === '#') return '#';
        if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
        if (ctx?.tenantUrl) return ctx.tenantUrl(clean);
        return clean;
    };
    const primaryNav = resolvePrimaryNavbarPoint({
        academicConfig: ctx?.academicConfig || ctx?.website?.academic_config || ctx?.website?.academicConfig,
        departments: ctx?.departments || [
            { id: 1, name: 'Science & Computing', slug: 'science' },
            { id: 2, name: 'Business Studies', slug: 'business' },
            { id: 3, name: 'Humanities', slug: 'humanities' },
        ],
        classes: ctx?.classes || [
            { id: 1, name: 'Grade 10 — Secondary', code: 'G10' },
            { id: 2, name: 'Grade 11 — Higher Secondary', code: 'G11' },
        ],
        sessions: ctx?.sessions || [],
        sections: ctx?.sections || [],
    });

    const isPathAllowed = (path: string) => {
        if (!ctx?.website) return true;
        const clean = String(path || '').split('?')[0].split('#')[0].trim().toLowerCase();
        if (clean === '/auth/student' || clean.startsWith('/auth/student/')) {
            return ctx.website.is_available_student_panel !== false;
        }
        if (clean === '/auth/applicant' || clean.startsWith('/auth/applicant/')) {
            return ctx.website.is_available_applicant_panel !== false;
        }
        if (clean === '/auth/learner' || clean.startsWith('/auth/learner/')) {
            return ctx.website.is_available_learner_panel !== false;
        }
        if (clean === '/auth/access') {
            return (
                ctx.website.is_available_teacher_panel !== false ||
                ctx.website.is_available_staff_panel !== false ||
                ctx.website.is_available_officer_panel !== false
            );
        }
        return true;
    };

    return {
        isLive: Boolean(ctx),
        schoolName: ctx?.website?.name || ctx?.websiteSettings?.school_name || 'Premier Academy',
        logoUrl: ctx?.website?.logo || null,
        departments: ctx?.departments || [
            { id: 1, name: 'Science & Computing', slug: 'science' },
            { id: 2, name: 'Business Studies', slug: 'business' },
            { id: 3, name: 'Humanities', slug: 'humanities' },
        ],
        primaryNav,
        clubs: ctx?.clubs || [
            { id: 1, name: 'Robotics Guild', slug: 'robotics' },
            { id: 2, name: 'Debate Society', slug: 'debate' },
        ],
        phone: ctx?.website?.contact_phone || ctx?.websiteSettings?.contact_phone || '+880 1700-000000',
        email: ctx?.website?.contact_email || ctx?.websiteSettings?.contact_email || 'info@campus.edu',
        address: ctx?.website?.address || ctx?.websiteSettings?.address || '120 Academic Avenue, Knowledge Park',
        primaryColor: hasCustomTheme
            ? (designTokens.primaryColor || ctx?.primaryColor || ctx?.website?.primary_color || '#1e40af')
            : (ctx?.primaryColor || ctx?.website?.primary_color || designTokens.primaryColor || '#1e40af'),
        secondaryColor: hasCustomTheme
            ? (designTokens.secondaryColor || ctx?.secondaryColor || ctx?.website?.secondary_color || '#0f172a')
            : (ctx?.secondaryColor || ctx?.website?.secondary_color || designTokens.secondaryColor || '#0f172a'),
        isDark: Boolean(ctx?.isDark),
        toggleTheme: ctx?.toggleTheme || (() => { }),
        sidebarOpen: Boolean(ctx?.sidebar),
        setSidebar: ctx?.setSidebar || (() => { }),
        resolveHref,
        isPathAllowed,
    };
}

export const NavbarBrandElement: ComponentConfig<any> = {
    label: 'Navbar Brand & Logo',
    inline: true,
    fields: {
        customName: { type: 'text', label: 'Brand Name Override (blank = School Name)' },
        showLogo: {
            type: 'radio',
            label: 'Show Logo / Monogram',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showName: {
            type: 'radio',
            label: 'Show School Name',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        textColor: createColorPickerField('Brand Text Color', ''),
        bgColor: createColorPickerField('Logo Pill Bg Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        customName: '',
        showLogo: true,
        showName: true,
        textColor: '',
        bgColor: '',
    },
    render: ({ puck, customName = '', showLogo = true, showName = true, textColor = '', bgColor = '', ...layoutProps }: any) => {
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const label = customName || nav.schoolName;
        const wrapCls = resolveItemWrapperClasses(layoutProps, 'inline-flex items-center min-w-0');
        return (
            <div ref={puck?.dragRef} className={wrapCls} style={textColor ? { color: textColor } : undefined}>
                <Link
                    draggable={false}
                    onClick={(e) => {
                        if (isEditing) e.preventDefault();
                    }}
                    href={nav.resolveHref('/')}
                    className="flex items-center gap-2.5 min-w-0"
                >
                    {showLogo && (
                        nav.logoUrl ? (
                            <img draggable={false} src={nav.logoUrl} alt={label} className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded" />
                        ) : (
                            <span
                                className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center font-bold text-sm shrink-0"
                                style={bgColor ? { backgroundColor: bgColor } : undefined}
                            >
                                {label.charAt(0)}
                            </span>
                        )
                    )}
                    {showName && (
                        <span className="text-sm sm:text-base font-bold tracking-tight truncate">
                            <InlinePuckText nodeId={puck?.id} propKey="customName" rawValue={customName || ''} renderedValue={label} isEditing={isEditing} placeholder="School Name" />
                        </span>
                    )}
                </Link>
            </div>
        );
    },
};

export const NavbarLinkItemElement: ComponentConfig<any> = {
    label: 'Single Navbar Link',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Link Label' },
        href: createHomeModulePathField('Home Module / Path / URL', '/notices'),
        group: {
            type: 'select',
            label: 'Dynamic Dropdown Menu',
            options: [
                { label: 'Direct Link', value: 'none' },
                { label: 'Academic Primary Point (From Academic Config)', value: 'academic_primary' },
                { label: 'Departments List (Legacy/Config)', value: 'departments' },
                { label: 'About Subpages', value: 'about' },
                { label: 'Clubs List', value: 'clubs' },
            ],
        },
        textColor: createColorPickerField('Link Text Color', ''),
        bgColor: createColorPickerField('Link Hover/Pill Bg Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        label: 'Notices',
        href: '/notices',
        group: 'none',
        textColor: '',
        bgColor: '',
    },
    render: (props: any) => <SingleNavbarLinkRenderer {...props} />,
};

function SingleNavbarLinkRenderer({ puck, label = 'Link', href = '/', group = 'none', textColor = '', bgColor = '', ...layoutProps }: any) {
  const { t } = useTranslation('common');
    const nav = useSafeTenantNav();
    const isEditing = Boolean(puck?.isEditing);
    const [open, setOpen] = useState(false);
    const hasDropdown = Boolean(group && group !== 'none');
    const isAcademicPrimary = group === 'academic_primary' || group === 'departments';
    const displayLabel = isAcademicPrimary && ['department', 'departments', 'academics', ''].includes(String(label || '').trim().toLowerCase())
        ? nav.primaryNav.triggerLabel
        : label;
    const displayHref = isAcademicPrimary ? nav.primaryNav.directoryHref : href;
    if (!nav.isPathAllowed(displayHref) && !isEditing) return <></>;
    const wrapCls = resolveItemWrapperClasses(layoutProps, 'relative inline-flex items-center');
    const guardEditClick = (e: React.MouseEvent) => {
        if (isEditing) e.preventDefault();
    };
    return (
        <div
            ref={puck?.dragRef}
            className={wrapCls}
            onMouseEnter={() => hasDropdown && setOpen(true)}
            onMouseLeave={() => hasDropdown && setOpen(false)}
        >
            <Link
                draggable={false}
                onClick={guardEditClick}
                href={nav.resolveHref(displayHref)}
                style={{
                    color: textColor || undefined,
                    backgroundColor: bgColor || undefined,
                }}
                className="px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 hover:bg-black/10 transition-colors whitespace-nowrap"
            >
                <span>
                    <InlinePuckText nodeId={puck?.id} propKey="label" rawValue={label} renderedValue={displayLabel} isEditing={isEditing} placeholder={t("Link")} />
                </span>
                {hasDropdown && <FiChevronDown className="w-3 h-3 opacity-80" />}
            </Link>

            {hasDropdown && open && (
                <div className={`absolute left-0 top-full pt-1 z-50 ${isAcademicPrimary ? 'w-[min(24rem,calc(100vw-2rem))] sm:w-[440px]' : 'w-52'}`}>
                    <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
                        {group === 'about' && (
                            <div className="p-1.5 space-y-0.5">
                                {(isEditing || nav.isPathAllowed('/about')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Overview")}</Link>}
                                {(isEditing || nav.isPathAllowed('/about/mission')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/mission')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Mission")}</Link>}
                                {(isEditing || nav.isPathAllowed('/about/vision')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/vision')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Vision")}</Link>}
                                {(isEditing || nav.isPathAllowed('/about/history')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/history')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("History")}</Link>}
                                {(isEditing || nav.isPathAllowed('/about/board')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/board')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Governing Board")}</Link>}
                                {(isEditing || nav.isPathAllowed('/about/campus')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/campus')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Campus Grounds")}</Link>}
                                {(isEditing || nav.isPathAllowed('/facilities')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/facilities')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Campus Facilities")}</Link>}
                                {(isEditing || nav.isPathAllowed('/awards')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/awards')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Awards & Honors")}</Link>}
                                {(isEditing || nav.isPathAllowed('/alumni')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/alumni')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Alumni Network")}</Link>}
                            </div>
                        )}
                        {isAcademicPrimary && (
                            <div>
                                <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                                    <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                        {nav.primaryNav.triggerLabel} ({nav.primaryNav.items.length})
                                    </span>
                                    <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref(nav.primaryNav.directoryHref)} className="font-semibold text-primary hover:underline">
                                        {nav.primaryNav.directoryLabel} &rarr;
                                    </Link>
                                </div>
                                <div className="max-h-72 overflow-y-auto">
                                    {nav.primaryNav.items.length > 0 ? (
                                        <table className="w-full text-left border-collapse text-xs">
                                            <thead className="bg-slate-50/70 dark:bg-slate-900/80 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800">
                                                <tr>
                                                    <th className="py-2 px-3 font-semibold">{nav.primaryNav.triggerLabel}</th>
                                                    <th className="py-2 px-2 font-semibold">{t("Code")}</th>
                                                    <th className="py-2 px-3 text-right font-semibold">{t("Details")}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {nav.primaryNav.items.map((pt: any) => (
                                                    <tr key={pt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/80">
                                                        <td className="py-2 px-3">
                                                            <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref(pt.href)} className="block font-semibold truncate max-w-[190px] hover:text-primary">
                                                                {pt.title}
                                                            </Link>
                                                        </td>
                                                        <td className="py-2 px-2 whitespace-nowrap font-mono text-[10px] text-slate-500">
                                                            {pt.code || '—'}
                                                        </td>
                                                        <td className="py-2 px-3 text-right whitespace-nowrap">
                                                            <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref(pt.href)} className="text-[11px] font-medium text-primary hover:underline">
                                                                {pt.meta || 'View'} &rarr;
                                                            </Link>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : (
                                        <div className="p-4 text-center text-xs text-slate-500">
                                            {nav.primaryNav.emptyText}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                        {group === 'clubs' && (
                            <div className="p-1.5 space-y-0.5">
                                <Link
                                    draggable={false}
                                    onClick={guardEditClick}
                                    href={nav.resolveHref('/clubs')}
                                    className="block px-3 py-1.5 rounded-lg text-xs font-semibold text-primary dark:text-primary-light hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 mb-0.5"
                                >
                                    {t("All Clubs & Societies")}{" →"}</Link>
                                {(isEditing || nav.isPathAllowed('/club-news')) && (
                                    <Link
                                        draggable={false}
                                        onClick={guardEditClick}
                                        href={nav.resolveHref('/club-news')}
                                        className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                                    >
                                        {t("Club Announcements")}
                                    </Link>
                                )}
                                {nav.clubs && nav.clubs.length > 0 ? (
                                    nav.clubs.slice(0, 6).map((c: any) => (
                                        <Link
                                            key={c.id}
                                            draggable={false}
                                            onClick={guardEditClick}
                                            href={nav.resolveHref(`/clubs/${c.slug || c.id}`)}
                                            className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 truncate"
                                        >
                                            {c.name}
                                        </Link>
                                    ))
                                ) : (
                                    <span className="block px-3 py-1.5 text-[11px] text-slate-400 italic">{t("No clubs available")}</span>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export const NavbarThemeToggleElement: ComponentConfig<any> = {
    label: 'Light/Dark Mode Toggle',
    inline: true,
    fields: {
        bgColor: createColorPickerField('Button Background Color', ''),
        textColor: createColorPickerField('Icon Color', ''),
        borderColor: createColorPickerField('Border Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        bgColor: '',
        textColor: '',
        borderColor: '',
    },
    render: ({ puck, bgColor = '', textColor = '', borderColor = '', ...layoutProps }: any) => {
        const nav = useSafeTenantNav();
        const wrapCls = resolveItemWrapperClasses(layoutProps, 'inline-flex items-center');
        return (
            <div ref={puck?.dragRef} className={wrapCls}>
                <button
                    type="button"
                    onClick={nav.toggleTheme}
                    style={{
                        backgroundColor: bgColor || undefined,
                        color: textColor || undefined,
                        borderColor: borderColor || undefined,
                    }}
                    className="p-2 rounded-lg border border-current/25 hover:bg-black/10 text-xs cursor-pointer transition-colors"
                    aria-label="Toggle Light/Dark Mode"
                >
                    {nav.isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                </button>
            </div>
        );
    },
};

export const NavbarMobileMenuButtonElement: ComponentConfig<any> = {
    label: 'Mobile Drawer Menu Button',
    inline: true,
    fields: {
        alwaysShow: {
            type: 'radio',
            label: 'Visibility',
            options: [
                { label: 'Responsive (All Screens)', value: false },
                { label: 'Always Visible', value: true },
                { label: 'Mobile Only (md:hidden)', value: 'mobile' },
            ],
        },
        bgColor: createColorPickerField('Button Background Color', ''),
        textColor: createColorPickerField('Icon Color', ''),
        borderColor: createColorPickerField('Border Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        alwaysShow: false,
        bgColor: '',
        textColor: '',
        borderColor: '',
    },
    render: ({ puck, alwaysShow = false, bgColor = '', textColor = '', borderColor = '', ...layoutProps }: any) => {
        const nav = useSafeTenantNav();
        const wrapCls = resolveItemWrapperClasses(
            layoutProps,
            alwaysShow === 'mobile' ? 'inline-flex md:hidden items-center shrink-0' : 'inline-flex items-center shrink-0'
        );
        return (
            <div ref={puck?.dragRef} className={wrapCls}>
                <button
                    type="button"
                    onClick={() => nav.setSidebar(!nav.sidebarOpen)}
                    style={{
                        backgroundColor: bgColor || undefined,
                        color: textColor || undefined,
                        borderColor: borderColor || undefined,
                    }}
                    className="p-2 rounded-lg border border-current/30 hover:bg-black/10 text-xs cursor-pointer transition-colors"
                    aria-label="Open Menu"
                    aria-expanded={nav.sidebarOpen}
                >
                    <FiMenu className="w-4 h-4" />
                </button>
            </div>
        );
    },
};

export const NavbarLinksElement: ComponentConfig<any> = {
    label: 'Navbar Links & Dropdowns',
    inline: true,
    fields: {
        navItems: {
            type: 'array',
            label: 'Navigation Links',
            getItemSummary: (item: any) => item.label || 'Nav Link',
            arrayFields: {
                label: { type: 'text', label: 'Label' },
                href: createHomeModulePathField('Home Module / Path / URL', '/notices'),
                group: {
                    type: 'select',
                    label: 'Dynamic Dropdown',
                    options: [
                        { label: 'Direct Link', value: 'none' },
                        { label: 'Academic Primary Point (From Academic Config)', value: 'academic_primary' },
                        { label: 'Departments List (Legacy/Config)', value: 'departments' },
                        { label: 'About Subpages', value: 'about' },
                        { label: 'Clubs List', value: 'clubs' },
                    ],
                },
            },
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        navItems: [
            { label: 'Home', href: '/', group: 'none' },
            { label: 'About', href: '/about', group: 'about' },
            { label: 'Academics', href: '/departments', group: 'academic_primary' },
            { label: 'Courses', href: '/courses', group: 'none' },
            { label: 'Notices', href: '/notices', group: 'none' },
            { label: 'Events', href: '/events', group: 'none' },
            { label: 'Teachers', href: '/teachers', group: 'none' },
            { label: 'Contact', href: '/contact', group: 'none' },
        ],
    },
    render: (props: any) => <NavbarLinksRenderer {...props} />,
};

function NavbarLinksRenderer({ puck, navItems = [], ...layoutProps }: any) {
  const { t } = useTranslation('common');
    const nav = useSafeTenantNav();
    const isEditing = Boolean(puck?.isEditing);
    const guardEditClick = (e: React.MouseEvent) => {
        if (isEditing) e.preventDefault();
    };
    const [openDropdownIdx, setOpenDropdownIdx] = useState<number | null>(null);
    const wrapCls = resolveItemWrapperClasses(layoutProps, 'flex items-center gap-1 flex-wrap');

    return (
        <div ref={puck?.dragRef} className={wrapCls}>
            {(navItems || []).map((item: any, idx: number) => {
                const hasDropdown = item.group && item.group !== 'none';
                const isAcademicPrimary = item.group === 'academic_primary' || item.group === 'departments';
                const displayLabel = isAcademicPrimary && ['department', 'departments', 'academics', ''].includes(String(item.label || '').trim().toLowerCase())
                    ? nav.primaryNav.triggerLabel
                    : item.label;
                const displayHref = isAcademicPrimary ? nav.primaryNav.directoryHref : item.href;
                if (!isEditing && !nav.isPathAllowed(displayHref)) return null;
                return (
                    <div
                        key={`${item.label}-${idx}`}
                        className="relative"
                        onMouseEnter={() => hasDropdown && setOpenDropdownIdx(idx)}
                        onMouseLeave={() => hasDropdown && setOpenDropdownIdx((prev) => (prev === idx ? null : prev))}
                    >
                        <Link
                            draggable={false}
                            onClick={(e) => {
                                if (isEditing) {
                                    e.preventDefault();
                                    return;
                                }
                                if (hasDropdown && openDropdownIdx !== idx) {
                                    e.preventDefault();
                                    setOpenDropdownIdx(idx);
                                }
                            }}
                            href={nav.resolveHref(displayHref)}
                            className="px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 hover:bg-black/10 transition-colors whitespace-nowrap"
                        >
                            <span>{displayLabel}</span>
                            {hasDropdown && <FiChevronDown className="w-3 h-3 opacity-80" />}
                        </Link>

                        {hasDropdown && openDropdownIdx === idx && (
                            <div className={`absolute left-0 top-full pt-1 z-50 ${isAcademicPrimary ? 'w-[min(24rem,calc(100vw-2rem))] sm:w-[440px]' : 'w-52'}`}>
                                <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
                                    {item.group === 'about' && (
                                        <div className="p-1.5 space-y-0.5">
                                            {(isEditing || nav.isPathAllowed('/about')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Overview")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/about/mission')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/mission')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Mission")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/about/vision')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/vision')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Vision")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/about/history')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/history')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("History")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/about/board')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/board')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Governing Board")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/about/campus')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/about/campus')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Campus Grounds")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/facilities')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/facilities')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Campus Facilities")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/awards')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/awards')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Awards & Honors")}</Link>}
                                            {(isEditing || nav.isPathAllowed('/alumni')) && <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref('/alumni')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Alumni Network")}</Link>}
                                        </div>
                                    )}
                                    {isAcademicPrimary && (
                                        <div>
                                            <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                                                <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                                    {nav.primaryNav.triggerLabel} ({nav.primaryNav.items.length})
                                                </span>
                                                <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref(nav.primaryNav.directoryHref)} className="font-semibold text-primary hover:underline">
                                                    {nav.primaryNav.directoryLabel} &rarr;
                                                </Link>
                                            </div>
                                            <div className="max-h-72 overflow-y-auto">
                                                {nav.primaryNav.items.length > 0 ? (
                                                    <table className="w-full text-left border-collapse text-xs">
                                                        <thead className="bg-slate-50/70 dark:bg-slate-900/80 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800">
                                                            <tr>
                                                                <th className="py-2 px-3 font-semibold">{nav.primaryNav.triggerLabel}</th>
                                                                <th className="py-2 px-2 font-semibold">{t("Code")}</th>
                                                                <th className="py-2 px-3 text-right font-semibold">{t("Details")}</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                            {nav.primaryNav.items.map((pt: any) => (
                                                                <tr key={pt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/80">
                                                                    <td className="py-2 px-3">
                                                                        <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref(pt.href)} className="block font-semibold truncate max-w-[190px] hover:text-primary">
                                                                            {pt.title}
                                                                        </Link>
                                                                    </td>
                                                                    <td className="py-2 px-2 whitespace-nowrap font-mono text-[10px] text-slate-500">
                                                                        {pt.code || '—'}
                                                                    </td>
                                                                    <td className="py-2 px-3 text-right whitespace-nowrap">
                                                                        <Link draggable={false} onClick={guardEditClick} href={nav.resolveHref(pt.href)} className="text-[11px] font-medium text-primary hover:underline">
                                                                            {pt.meta || 'View'} &rarr;
                                                                        </Link>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                ) : (
                                                    <div className="p-4 text-center text-xs text-slate-500">
                                                        {nav.primaryNav.emptyText}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                    {item.group === 'clubs' && (
                                        <div className="p-1.5 space-y-0.5">
                                            <Link
                                                draggable={false}
                                                onClick={guardEditClick}
                                                href={nav.resolveHref('/clubs')}
                                                className="block px-3 py-1.5 rounded-lg text-xs font-semibold text-primary dark:text-primary-light hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 mb-0.5"
                                            >
                                                {t("All Clubs & Societies")}{" →"}</Link>
                                            {nav.clubs && nav.clubs.length > 0 ? (
                                                nav.clubs.slice(0, 6).map((c: any) => (
                                                    <Link
                                                        key={c.id}
                                                        draggable={false}
                                                        onClick={guardEditClick}
                                                        href={nav.resolveHref(`/clubs/${c.slug || c.id}`)}
                                                        className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 truncate"
                                                    >
                                                        {c.name}
                                                    </Link>
                                                ))
                                            ) : (
                                                <span className="block px-3 py-1.5 text-[11px] text-slate-400 italic">{t("No clubs available")}</span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export const NavbarActionsElement: ComponentConfig<any> = {
    label: 'Navbar Theme & Portal Actions',
    inline: true,
    fields: {
        showThemeToggle: {
            type: 'radio',
            label: 'Light/Dark Toggle',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showStudentPortal: {
            type: 'radio',
            label: 'Student Portal Link',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showStaffLogin: {
            type: 'radio',
            label: 'Login Button',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showMobileMenuButton: {
            type: 'radio',
            label: 'Mobile Drawer Button',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        showThemeToggle: true,
        showStudentPortal: true,
        showStaffLogin: true,
        showMobileMenuButton: true,
    },
    render: ({ puck, showThemeToggle = true, showStudentPortal = true, showStaffLogin = true, showMobileMenuButton = true, ...layoutProps }: any) => {
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const wrapCls = resolveItemWrapperClasses(layoutProps, 'inline-flex items-center gap-2 shrink-0');
        return (
            <div ref={puck?.dragRef} className={wrapCls}>
                <LanguageSwitcher scope="website" variant="navbar-transparent" />
                {showThemeToggle && (
                    <button
                        type="button"
                        onClick={nav.toggleTheme}
                        className="p-2 rounded-lg border border-current/25 hover:bg-black/10 text-xs cursor-pointer transition-colors"
                        aria-label="Toggle Light/Dark Mode"
                    >
                        {nav.isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                    </button>
                )}
                {showStudentPortal && (isEditing || nav.isPathAllowed('/auth/student')) && (
                    <Link
                        draggable={false}
                        onClick={(e) => {
                            if (isEditing) e.preventDefault();
                        }}
                        href={nav.resolveHref('/auth/student')}
                        className="hidden md:inline-flex px-2.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-black/10 transition-colors"
                    >
                        Student Portal
                    </Link>
                )}
                {showStaffLogin && (isEditing || nav.isPathAllowed('/auth/access')) && (
                    <Link
                        draggable={false}
                        onClick={(e) => {
                            if (isEditing) e.preventDefault();
                        }}
                        href={nav.resolveHref('/auth/access')}
                        style={{
                            backgroundColor: 'var(--nav-login-bg, #ffffff)',
                            color: 'var(--nav-login-text, #0f172a)',
                        }}
                        className="hidden md:inline-flex px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs hover:opacity-90 transition-opacity"
                    >
                        Login
                    </Link>
                )}
                {showMobileMenuButton && (
                    <button
                        type="button"
                        onClick={() => nav.setSidebar(!nav.sidebarOpen)}
                        className="md:hidden p-2 rounded-lg border border-current/30 text-xs cursor-pointer"
                        aria-label="Open Menu"
                    >
                        <FiMenu className="w-4 h-4" />
                    </button>
                )}
            </div>
        );
    },
};

export const NavbarHeaderBlock: ComponentConfig<any> = {
    label: 'Responsive Navbar Header',
    inline: true,
    fields: {
        topSlot: { type: 'slot' },
        leftSlot: { type: 'slot' },
        centerSlot: { type: 'slot' },
        rightSlot: { type: 'slot' },
        bottomSlot: { type: 'slot' },
        variant: {
            type: 'select',
            label: 'Navbar Variant',
            options: [
                { label: 'Classic Academic Bar', value: 'classic' },
                { label: 'Centered Brand Bar', value: 'centered' },
                { label: 'Single Row Compact', value: 'compact' },
                { label: 'Glass Floating', value: 'glass' },
                { label: 'Minimal Light', value: 'minimal' },
            ],
        },
        sticky: {
            type: 'radio',
            label: 'Sticky Top',
            options: [
                { label: 'Yes', value: true },
                { label: 'No', value: false },
            ],
        },
        bgColor: createColorPickerField('Background Shade (Primary/Secondary)', ''),
        textColor: createColorPickerField('Text Shade', '#ffffff'),
        showAnnouncementBar: {
            type: 'radio',
            label: 'Legacy Announcement Strip (optional)',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        announcementText: { type: 'text', label: 'Legacy Announcement Text' },
        announcementLink: createHomeModulePathField('Legacy Announcement Path', '/admission/apply'),
        showThemeToggle: {
            type: 'radio',
            label: 'Legacy Light/Dark Toggle',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showPortalButtons: {
            type: 'radio',
            label: 'Legacy Portal & Login Buttons',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        primaryCtaLabel: { type: 'text', label: 'Legacy Primary CTA Label' },
        primaryCtaHref: createHomeModulePathField('Legacy Primary CTA Path', '/admission/apply'),
        navItems: {
            type: 'array',
            label: 'Legacy Navigation Links (optional)',
            getItemSummary: (item: any) => item.label || 'Nav Link',
            arrayFields: {
                label: { type: 'text', label: 'Label' },
                href: createHomeModulePathField('Home Module / Path / URL', '/notices'),
                group: {
                    type: 'select',
                    label: 'Dynamic Dropdown',
                    options: [
                        { label: 'Direct Link', value: 'none' },
                        { label: 'Academic Primary Point (From Academic Config)', value: 'academic_primary' },
                        { label: 'Departments List (Legacy/Config)', value: 'departments' },
                        { label: 'About Subpages', value: 'about' },
                        { label: 'Clubs List', value: 'clubs' },
                    ],
                },
            },
        },
    },
    defaultProps: {
        topSlot: [
            {
                type: 'NavbarAnnouncementBlock',
                props: {
                    message: '',
                    ctaText: '',
                    ctaHref: '',
                    bgColor: 'var(--primary-dark)',
                    textColor: '#ffffff',
                    content: [
                        {
                            type: 'TailwindTextBlock',
                            props: {
                                text: 'Admissions Open for Upcoming Academic Session — Apply Online',
                                fontSizeClass: 'text-xs',
                                fontWeightClass: 'font-medium',
                                textColor: '#ffffff',
                                paddingClass: 'p-0',
                                widthSpanClass: 'w-auto',
                            },
                        },
                        {
                            type: 'TailwindButton',
                            props: {
                                label: 'Learn More',
                                href: '/admission/apply',
                                variant: 'outline-light',
                                size: 'sm',
                                tailwindClasses: '',
                            },
                        },
                    ],
                },
            },
        ],
        leftSlot: [{ type: 'NavbarBrandElement', props: { customName: '', showLogo: true, showName: true } }],
        centerSlot: [],
        rightSlot: [
            { type: 'NavbarThemeToggleElement', props: {} },
            { type: 'TailwindButton', props: { label: 'Student Portal', href: '/auth/student', variant: 'outline-light', size: 'sm', tailwindClasses: 'hidden md:inline-flex' } },
            { type: 'TailwindButton', props: { label: 'Login', href: '/auth/access', variant: 'white', size: 'sm', tailwindClasses: 'hidden md:inline-flex' } },
            { type: 'TailwindButton', props: { label: 'Apply Online', href: '/admission/apply', variant: 'secondary', size: 'sm' } },
            { type: 'NavbarMobileMenuButtonElement', props: { alwaysShow: false } },
        ],
        bottomSlot: [
            { type: 'NavbarLinkItemElement', props: { label: 'Home', href: '/', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'About', href: '/about', group: 'about' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Academics', href: '/departments', group: 'academic_primary' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Classes', href: '/classes', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Courses', href: '/courses', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Teachers', href: '/teachers', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Admission', href: '/admission', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Notices', href: '/notices', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Events', href: '/events', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'News', href: '/news', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Clubs', href: '/clubs', group: 'clubs' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Results', href: '/results', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Gallery', href: '/gallery', group: 'none' } },
            { type: 'NavbarLinkItemElement', props: { label: 'Contact', href: '/contact', group: 'none' } },
            { type: 'TailwindButton', props: { label: 'Pay Fees', href: '/pay', variant: 'outline-light', size: 'sm', selfAlignClass: 'ml-auto', tailwindClasses: '' } },
        ],
        variant: 'classic',
        sticky: true,
        showAnnouncementBar: false,
        announcementText: '',
        announcementLink: '/admission/apply',
        showThemeToggle: false,
        showPortalButtons: false,
        primaryCtaLabel: '',
        primaryCtaHref: '/admission/apply',
        bgColor: '',
        textColor: '#ffffff',
        navItems: [],
    },
    render: (props: any) => <NavbarHeaderRenderer {...props} />,
};

function NavbarHeaderRenderer({
    puck,
    topSlot: TopSlot,
    leftSlot: LeftSlot,
    centerSlot: CenterSlot,
    rightSlot: RightSlot,
    bottomSlot: BottomSlot,
    variant = 'classic',
    sticky = true,
    showAnnouncementBar = false,
    announcementText,
    announcementLink = '/admission/apply',
    showThemeToggle = false,
    showPortalButtons = false,
    primaryCtaLabel = '',
    primaryCtaHref = '/admission/apply',
    bgColor = '',
    textColor = '#ffffff',
    navItems = [],
}: any) {
  const { t } = useTranslation('common');
    const nav = useSafeTenantNav();
    const isEditing = Boolean(puck?.isEditing);
    const guardEditClick = (e: React.MouseEvent) => {
        if (isEditing) e.preventDefault();
    };
    const [openDropdownIdx, setOpenDropdownIdx] = useState<number | null>(null);
    const headerRef = useRef<HTMLElement | null>(null);
    const [headerHeight, setHeaderHeight] = useState(0);
    const setHeaderNode = (node: HTMLElement | null) => {
        headerRef.current = node;
        const dragRef = puck?.dragRef;
        if (typeof dragRef === 'function') dragRef(node);
        else if (dragRef && typeof dragRef === 'object') dragRef.current = node;
    };
    useEffect(() => {
        if (isEditing || !sticky) {
            setHeaderHeight(0);
            return;
        }
        const el = headerRef.current;
        if (!el) return;
        const updateHeight = () => setHeaderHeight(Math.ceil(el.getBoundingClientRect().height));
        updateHeight();
        if (typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(updateHeight);
        ro.observe(el);
        return () => ro.disconnect();
    }, [isEditing, sticky]);
    const isMinimal = variant === 'minimal';
    const isGlass = variant === 'glass';
    const isCentered = variant === 'centered';
    const safeLogoUrl = nav.logoUrl ? sanitizeSafeUrl(nav.logoUrl, '', { allowDataImage: true }) : '';
    const resolvedBg = isMinimal
        ? undefined
        : (bgColor || nav.primaryColor || 'var(--brand-primary, var(--primary))');
    const resolvedText = isMinimal ? undefined : (textColor || '#ffffff');
    const hasLegacyRow1 = Boolean(showThemeToggle || showPortalButtons || primaryCtaLabel);
    const hasLegacyLinks = Array.isArray(navItems) && navItems.length > 0;

    return (
        <>
        <header
            ref={setHeaderNode}
            className={`w-full z-40 transition-colors ${!isEditing && sticky ? 'fixed top-0 left-0 right-0' : 'relative'} ${isMinimal
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 shadow-xs'
                    : isGlass
                        ? 'text-white backdrop-blur-md border-b border-white/20 shadow-sm'
                        : 'text-white border-b border-white/15 shadow-md'
                }`}
            style={{
                backgroundColor: isMinimal
                    ? undefined
                    : isGlass && resolvedBg && !resolvedBg.includes('rgba') && !resolvedBg.includes('hsla')
                      ? `color-mix(in srgb, ${resolvedBg} 82%, transparent)`
                      : resolvedBg,
                color: isMinimal ? undefined : resolvedText,
                ['--nav-login-bg' as any]: isMinimal ? 'var(--primary)' : '#ffffff',
                ['--nav-login-text' as any]: isMinimal ? '#ffffff' : '#0f172a',
            }}
        >
            {(!showAnnouncementBar || !announcementText || isEditing) && typeof TopSlot === 'function' ? (
                <TopSlot minEmptyHeight={isEditing ? 20 : 0} collisionAxis="y" className="chrome-slot-row w-full" style={{ width: '100%', height: 'auto' }} />
            ) : null}

            {showAnnouncementBar && announcementText && (
                <div className="w-full px-3 sm:px-5 lg:px-8 py-1.5 text-[11px] font-medium border-b border-white/15 bg-black/15 flex items-center justify-between gap-2">
                    <span className="truncate">{announcementText}</span>
                    {announcementLink && (
                        <Link
                            draggable={false}
                            onClick={guardEditClick}
                            href={nav.resolveHref(announcementLink)}
                            className="shrink-0 inline-flex items-center gap-1 underline underline-offset-2 font-semibold hover:opacity-80"
                        >
                            <span>{t("Learn More")}</span>
                            <FiArrowRight className="w-3 h-3" />
                        </Link>
                    )}
                </div>
            )}

            <div className="w-full px-3 sm:px-5 lg:px-8">
                <div className={`flex items-center min-h-14 sm:min-h-16 py-2 gap-2 sm:gap-3 flex-wrap sm:flex-nowrap ${isCentered ? 'justify-between lg:grid lg:grid-cols-3' : 'justify-between'}`}>
                    <div className={`flex items-center gap-2 sm:gap-3 min-w-0 ${isCentered ? 'lg:col-start-2 lg:justify-center' : 'flex-1'}`}>
                        {typeof LeftSlot === 'function' ? (
                            <LeftSlot
                                minEmptyHeight={28}
                                collisionAxis="dynamic"
                                className="chrome-slot-inline flex items-center gap-2.5 min-w-0 max-w-full"
                                style={{ width: 'auto', height: 'auto' }}
                            />
                        ) : (
                            <Link href={nav.resolveHref('/')} className="flex items-center gap-2.5 min-w-0">
                                {safeLogoUrl ? (
                                    <img src={safeLogoUrl} alt={nav.schoolName} className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded shrink-0" />
                                ) : (
                                    <span className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center font-bold text-sm shrink-0">
                                        {nav.schoolName.charAt(0)}
                                    </span>
                                )}
                                <span className="text-sm sm:text-base font-bold tracking-tight truncate">
                                    {nav.schoolName}
                                </span>
                            </Link>
                        )}
                    </div>

                    {typeof CenterSlot === 'function' ? (
                        <CenterSlot
                            minEmptyHeight={isEditing ? (variant === 'compact' ? 28 : 16) : 0}
                            collisionAxis="dynamic"
                            className={`chrome-slot-inline flex items-center gap-2 flex-wrap ${isCentered ? 'lg:col-start-1 lg:row-start-1 lg:justify-start' : ''}`}
                            style={{ width: 'auto', height: 'auto', minWidth: isEditing ? (variant === 'compact' ? 100 : 28) : 0 }}
                        />
                    ) : null}

                    {variant === 'compact' && hasLegacyLinks && (
                        <nav className="hidden lg:flex items-center gap-1">
                            {navItems
                                .filter((item: any) => {
                                    const isAcademicPrimary = item.group === 'academic_primary' || item.group === 'departments';
                                    return nav.isPathAllowed(isAcademicPrimary ? nav.primaryNav.directoryHref : item.href);
                                })
                                .slice(0, 7)
                                .map((item: any, idx: number) => (
                                    <Link
                                        key={`${item.href}-${idx}`}
                                        href={nav.resolveHref(item.group === 'academic_primary' || item.group === 'departments' ? nav.primaryNav.directoryHref : item.href)}
                                        className="px-2.5 py-1.5 rounded-md text-xs font-semibold hover:bg-black/10 transition-colors whitespace-nowrap"
                                    >
                                        {item.label}
                                    </Link>
                                ))}
                        </nav>
                    )}

                    <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 flex-wrap max-sm:[&_a]:px-2.5 max-sm:[&_a]:py-1.5 max-sm:[&_a]:text-[11px] max-sm:[&_a]:rounded-lg">
                        {(!hasLegacyRow1 || isEditing) && typeof RightSlot === 'function' ? (
                            <RightSlot
                                minEmptyHeight={isEditing ? 28 : 0}
                                collisionAxis="dynamic"
                                className="chrome-slot-inline flex items-center justify-end gap-1.5 sm:gap-2 flex-wrap"
                                style={{ width: 'auto', height: 'auto' }}
                            />
                        ) : null}

                        {hasLegacyRow1 && (
                            <div className="flex items-center gap-2 shrink-0">
                                <LanguageSwitcher scope="website" variant="navbar-transparent" />
                                {showThemeToggle && (
                                    <button
                                        type="button"
                                        onClick={nav.toggleTheme}
                                        className={`p-2 rounded-lg border text-xs cursor-pointer transition-colors ${isMinimal
                                                ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                                                : 'border-white/25 hover:bg-white/15'
                                            }`}
                                        aria-label={t("Toggle Light/Dark Mode")}
                                    >
                                        {nav.isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                                    </button>
                                )}

                                {showPortalButtons && (
                                    <div className="hidden md:flex items-center gap-1.5">
                                        {(isEditing || nav.isPathAllowed('/auth/student')) && (
                                            <Link
                                                href={nav.resolveHref('/auth/student')}
                                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${isMinimal ? 'hover:bg-slate-100' : 'hover:bg-white/15'
                                                    }`}
                                            >
                                                {t("Student Portal")}</Link>
                                        )}
                                        {(isEditing || nav.isPathAllowed('/auth/access')) && (
                                            <Link
                                                href={nav.resolveHref('/auth/access')}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors ${isMinimal
                                                        ? 'bg-primary text-white hover:opacity-90'
                                                        : 'bg-white text-slate-900 hover:bg-white/90'
                                                    }`}
                                            >
                                                {t("Login")}</Link>
                                        )}
                                    </div>
                                )}

                                {primaryCtaLabel && (!primaryCtaHref || nav.isPathAllowed(primaryCtaHref)) && (
                                    <Link
                                        draggable={false}
                                        onClick={guardEditClick}
                                        href={nav.resolveHref(primaryCtaHref)}
                                        className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-secondary text-white hover:bg-secondary-dark transition-colors shadow-xs"
                                    >
                                        {primaryCtaLabel}
                                    </Link>
                                )}

                                <button
                                    type="button"
                                    onClick={() => nav.setSidebar(!nav.sidebarOpen)}
                                    className={`p-2 rounded-lg border text-xs cursor-pointer shrink-0 ${isMinimal ? 'border-slate-200 text-slate-800' : 'border-white/30'
                                        }`}
                                    aria-label={t("Open Menu")}
                                >
                                    <FiMenu className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {(typeof BottomSlot === 'function' || (variant !== 'compact' && hasLegacyLinks)) && (
                    <nav className={`hidden md:flex items-center min-h-11 py-1.5 border-t gap-2 relative ${isCentered ? 'justify-center' : ''} ${isMinimal ? 'border-slate-200 dark:border-slate-800' : 'border-white/15'}`}>
                        {(!hasLegacyLinks || isEditing) && typeof BottomSlot === 'function' ? (
                            <BottomSlot
                                minEmptyHeight={isEditing ? 28 : 0}
                                collisionAxis="dynamic"
                                className={`chrome-slot-row w-full flex items-center gap-1 sm:gap-1.5 flex-wrap ${isCentered ? 'justify-center' : ''}`}
                                style={{ width: '100%', height: 'auto' }}
                            />
                        ) : null}

                        {variant !== 'compact' && hasLegacyLinks && (
                            <>
                                <div className="flex items-center gap-1 flex-wrap">
                                    {navItems.map((item: any, idx: number) => {
                                        const hasDropdown = item.group && item.group !== 'none';
                                        const isAcademicPrimary = item.group === 'academic_primary' || item.group === 'departments';
                                        const displayLabel = isAcademicPrimary && ['department', 'departments', 'academics', ''].includes(String(item.label || '').trim().toLowerCase())
                                            ? nav.primaryNav.triggerLabel
                                            : item.label;
                                        const displayHref = isAcademicPrimary ? nav.primaryNav.directoryHref : item.href;
                                        if (!isEditing && !nav.isPathAllowed(displayHref)) return null;
                                        return (
                                            <div
                                                key={`${item.label}-${idx}`}
                                                className="relative"
                                                onMouseEnter={() => hasDropdown && setOpenDropdownIdx(idx)}
                                                onMouseLeave={() => hasDropdown && setOpenDropdownIdx((prev) => (prev === idx ? null : prev))}
                                            >
                                                <Link
                                                    draggable={false}
                                                    onClick={(e) => {
                                                        if (isEditing) {
                                                            e.preventDefault();
                                                            return;
                                                        }
                                                        if (hasDropdown && openDropdownIdx !== idx) {
                                                            e.preventDefault();
                                                            setOpenDropdownIdx(idx);
                                                        }
                                                    }}
                                                    href={nav.resolveHref(displayHref)}
                                                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${isMinimal ? 'hover:bg-slate-100 dark:hover:bg-slate-800' : 'hover:bg-white/15'
                                                        }`}
                                                >
                                                    <span>{displayLabel}</span>
                                                    {hasDropdown && <FiChevronDown className="w-3 h-3 opacity-80" />}
                                                </Link>

                                                {hasDropdown && openDropdownIdx === idx && (
                                                    <div className={`absolute left-0 top-full pt-1 z-50 ${isAcademicPrimary ? 'w-[min(24rem,calc(100vw-2rem))] sm:w-[440px]' : 'w-52'}`}>
                                                        <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
                                                            {item.group === 'about' && (
                                                                <div className="p-1.5 space-y-0.5">
                                                                    {(isEditing || nav.isPathAllowed('/about')) && <Link href={nav.resolveHref('/about')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Overview")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/about/mission')) && <Link href={nav.resolveHref('/about/mission')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Mission")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/about/vision')) && <Link href={nav.resolveHref('/about/vision')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Vision")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/about/history')) && <Link href={nav.resolveHref('/about/history')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("History")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/about/board')) && <Link href={nav.resolveHref('/about/board')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Governing Board")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/about/campus')) && <Link href={nav.resolveHref('/about/campus')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Campus Grounds")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/facilities')) && <Link href={nav.resolveHref('/facilities')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Campus Facilities")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/awards')) && <Link href={nav.resolveHref('/awards')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Awards & Honors")}</Link>}
                                                                    {(isEditing || nav.isPathAllowed('/alumni')) && <Link href={nav.resolveHref('/alumni')} className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800">{t("Alumni Network")}</Link>}
                                                                </div>
                                                            )}
                                                            {isAcademicPrimary && (
                                                                <div>
                                                                    <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                                                                        <span className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                                                            {nav.primaryNav.triggerLabel} ({nav.primaryNav.items.length})
                                                                        </span>
                                                                        <Link href={nav.resolveHref(nav.primaryNav.directoryHref)} className="font-semibold text-primary hover:underline">
                                                                            {nav.primaryNav.directoryLabel} &rarr;
                                                                        </Link>
                                                                    </div>
                                                                    <div className="max-h-72 overflow-y-auto">
                                                                        {nav.primaryNav.items.length > 0 ? (
                                                                            <table className="w-full text-left border-collapse text-xs">
                                                                                <thead className="bg-slate-50/70 dark:bg-slate-900/80 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800">
                                                                                    <tr>
                                                                                        <th className="py-2 px-3 font-semibold">{nav.primaryNav.triggerLabel}</th>
                                                                                        <th className="py-2 px-2 font-semibold">{t("Code")}</th>
                                                                                        <th className="py-2 px-3 text-right font-semibold">{t("Details")}</th>
                                                                                    </tr>
                                                                                </thead>
                                                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                                                    {nav.primaryNav.items.map((pt: any) => (
                                                                                        <tr key={pt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/80">
                                                                                            <td className="py-2 px-3">
                                                                                                <Link href={nav.resolveHref(pt.href)} className="block font-semibold truncate max-w-[190px] hover:text-primary">
                                                                                                    {pt.title}
                                                                                                </Link>
                                                                                            </td>
                                                                                            <td className="py-2 px-2 whitespace-nowrap font-mono text-[10px] text-slate-500">
                                                                                                {pt.code || '—'}
                                                                                            </td>
                                                                                            <td className="py-2 px-3 text-right whitespace-nowrap">
                                                                                                <Link href={nav.resolveHref(pt.href)} className="text-[11px] font-medium text-primary hover:underline">
                                                                                                    {pt.meta || 'View'} &rarr;
                                                                                                </Link>
                                                                                            </td>
                                                                                        </tr>
                                                                                    ))}
                                                                                </tbody>
                                                                            </table>
                                                                        ) : (
                                                                            <div className="p-4 text-center text-xs text-slate-500">
                                                                                {nav.primaryNav.emptyText}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            )}
                                                            {item.group === 'clubs' && (
                                                                <div className="p-1.5 space-y-0.5">
                                                                    <Link
                                                                        draggable={false}
                                                                        onClick={guardEditClick}
                                                                        href={nav.resolveHref('/clubs')}
                                                                        className="block px-3 py-1.5 rounded-lg text-xs font-semibold text-primary dark:text-primary-light hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 mb-0.5"
                                                                    >
                                                                        {t("All Clubs & Societies")}{" →"}</Link>
                                                                    {nav.clubs && nav.clubs.length > 0 ? (
                                                                        nav.clubs.slice(0, 6).map((c: any) => (
                                                                            <Link
                                                                                key={c.id}
                                                                                draggable={false}
                                                                                onClick={guardEditClick}
                                                                                href={nav.resolveHref(`/clubs/${c.slug || c.id}`)}
                                                                                className="block px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 truncate"
                                                                            >
                                                                                {c.name}
                                                                            </Link>
                                                                        ))
                                                                    ) : (
                                                                        <span className="block px-3 py-1.5 text-[11px] text-slate-400 italic">{t("No clubs available")}</span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                                {nav.isPathAllowed('/pay') && (
                                    <Link
                                        href={nav.resolveHref('/pay')}
                                        className="text-xs font-semibold px-2.5 py-1 rounded-md border border-white/25 hover:bg-white/15 transition-colors"
                                    >
                                        {t("Pay Fees")}</Link>
                                )}
                            </>
                        )}
                    </nav>
                )}
            </div>
        </header>
        {!isEditing && sticky && (
            <div
                style={{ height: headerHeight > 0 ? headerHeight : undefined }}
                className={headerHeight > 0 ? 'w-full shrink-0' : 'w-full shrink-0 h-14 sm:h-16 md:h-27'}
                aria-hidden="true"
            />
        )}
        </>
    );
}

export const NavbarAnnouncementBlock: ComponentConfig<any> = {
    label: 'Announcement Banner',
    inline: true,
    fields: {
        content: { type: 'slot' },
        message: { type: 'text', label: 'Legacy Banner Message (optional)' },
        ctaText: { type: 'text', label: 'Legacy Link Label (optional)' },
        ctaHref: createHomeModulePathField('Legacy Link Path (optional)', '/admission'),
        bgColor: createColorPickerField('Background Color', 'var(--secondary-dark)'),
        textColor: createColorPickerField('Text Color', '#ffffff'),
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        content: [
            {
                type: 'TailwindTextBlock',
                props: {
                    text: 'New Semester Registration Now Live — Check Exam & Admission Dates',
                    fontSizeClass: 'text-xs',
                    fontWeightClass: 'font-medium',
                    textColor: '#ffffff',
                    paddingClass: 'p-0',
                    widthSpanClass: 'w-auto',
                },
            },
            {
                type: 'TailwindButton',
                props: {
                    label: 'View Circulars',
                    href: '/admission',
                    variant: 'outline-light',
                    size: 'sm',
                    tailwindClasses: '',
                },
            },
        ],
        message: '',
        ctaText: '',
        ctaHref: '/admission',
        bgColor: 'var(--secondary-dark)',
        textColor: '#ffffff',
        tailwindClasses: '',
    },
    render: ({ puck, content: ContentSlot, message, ctaText, ctaHref, bgColor, textColor, tailwindClasses = '' }: any) => {
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const box = resolveTailwindBoxStyle({ bgColor: bgColor || 'var(--secondary-dark)', textColor: textColor || '#ffffff', tailwindClasses });
        return (
            <div
                ref={puck?.dragRef}
                className={`w-full px-4 py-2 text-xs font-medium text-center flex flex-wrap items-center justify-center gap-3 ${box.className}`}
                style={box.style}
            >
                {message && (
                    <span>
                        <InlinePuckText nodeId={puck?.id} propKey="message" rawValue={message} isEditing={isEditing} placeholder="Announcement text" />
                    </span>
                )}
                {ctaText && (!ctaHref || nav.isPathAllowed(ctaHref)) && (
                    <Link draggable={false} onClick={(e) => { if (isEditing) e.preventDefault(); }} href={nav.resolveHref(ctaHref || '/')} className="underline font-semibold hover:opacity-80">
                        {ctaText} &rarr;
                    </Link>
                )}
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot minEmptyHeight={24} collisionAxis="x" className="chrome-slot-inline flex flex-wrap items-center justify-center gap-3" style={{ width: 'auto', height: 'auto' }} />
                ) : null}
            </div>
        );
    },
};

export const FooterBrandElement: ComponentConfig<any> = {
    label: 'Footer Brand & Contact Column',
    inline: true,
    fields: {
        brandName: { type: 'text', label: 'Brand Name Override (blank = School Name)' },
        tagline: { type: 'textarea', label: 'Institution Tagline' },
        showAddress: {
            type: 'radio',
            label: 'Show Address',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showPhone: {
            type: 'radio',
            label: 'Show Phone',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showEmail: {
            type: 'radio',
            label: 'Show Email',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        textColor: createColorPickerField('Column Text Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        brandName: '',
        tagline: 'Committed to academic excellence, ethical leadership, and community impact.',
        showAddress: true,
        showPhone: true,
        showEmail: true,
        textColor: '',
        widthSpanClass: 'lg:col-span-2',
    },
    render: ({ puck, brandName = '', tagline, showAddress = true, showPhone = true, showEmail = true, textColor = '', ...layoutProps }: any) => {
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const wrapCls = resolveItemWrapperClasses(layoutProps, 'space-y-3');
        return (
            <div ref={puck?.dragRef} className={wrapCls} style={textColor ? { color: textColor } : undefined}>
                <h3 className="text-lg font-bold tracking-tight">
                    <InlinePuckText nodeId={puck?.id} propKey="brandName" rawValue={brandName || ''} renderedValue={brandName || nav.schoolName} isEditing={isEditing} placeholder="School Name" />
                </h3>
                {(tagline || isEditing) && (
                    <p className="text-xs opacity-80 leading-relaxed max-w-sm">
                        <InlinePuckText nodeId={puck?.id} propKey="tagline" rawValue={tagline || ''} isEditing={isEditing} multiline placeholder="Institution tagline..." />
                    </p>
                )}
                {(showAddress || showPhone || showEmail) && (
                    <div className="space-y-1.5 text-xs opacity-80 pt-1">
                        {showAddress && nav.address && <p className="flex items-start gap-1.5"><FiMapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" /> <span>{nav.address}</span></p>}
                        {showPhone && nav.phone && <p className="flex items-center gap-1.5"><FiPhone className="w-3.5 h-3.5 shrink-0" /> <span>{nav.phone}</span></p>}
                        {showEmail && nav.email && <p className="flex items-center gap-1.5"><FiMail className="w-3.5 h-3.5 shrink-0" /> <span>{nav.email}</span></p>}
                    </div>
                )}
            </div>
        );
    },
};

export const FooterLinkColumnElement: ComponentConfig<any> = {
    label: 'Footer Link Column',
    inline: true,
    fields: {
        heading: { type: 'text', label: 'Column Heading' },
        linksText: createHomeModuleMultiLinksField('Footer Links (one per line: Label|/path)'),
        textColor: createColorPickerField('Heading & Link Color', ''),
        borderColor: createColorPickerField('Divider Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        heading: 'Resources',
        linksText: 'Notices|/notices\nEvents|/events\nNews|/news\nContact|/contact',
        textColor: '',
        borderColor: '',
    },
    render: ({ puck, heading = 'Links', linksText = '', textColor = '', borderColor = '', ...layoutProps }: any) => {
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const visibleLinks = parsePipeLinks(linksText)
            .map((item) => {
                const isPrimaryItem = item.href === '/departments' && ['department', 'departments', 'academics'].includes(item.label.toLowerCase());
                return {
                    label: isPrimaryItem ? nav.primaryNav.triggerLabel : item.label,
                    href: isPrimaryItem ? nav.primaryNav.directoryHref : item.href,
                };
            })
            .filter((item) => isEditing || nav.isPathAllowed(item.href));
        if (visibleLinks.length === 0 && !isEditing) return <></>;
        const wrapCls = resolveItemWrapperClasses(layoutProps, 'space-y-3');
        return (
            <div ref={puck?.dragRef} className={wrapCls} style={textColor ? { color: textColor } : undefined}>
                <h4
                    className="text-xs font-bold uppercase tracking-wider border-b border-current/20 pb-1.5"
                    style={borderColor ? { borderColor } : undefined}
                >
                    <InlinePuckText nodeId={puck?.id} propKey="heading" rawValue={heading} isEditing={isEditing} placeholder="Column Heading" />
                </h4>
                <div className="flex flex-col space-y-2 text-xs opacity-85">
                    {visibleLinks.map((item, lIdx) => (
                        <Link
                            key={`${item.href}-${lIdx}`}
                            draggable={false}
                            onClick={(e) => {
                                if (isEditing) e.preventDefault();
                            }}
                            href={nav.resolveHref(item.href)}
                            className="hover:opacity-100 hover:underline transition-opacity"
                        >
                            {item.label}
                        </Link>
                    ))}
                </div>
            </div>
        );
    },
};

export const FooterLayoutBlock: ComponentConfig<any> = {
    label: 'Responsive Footer',
    inline: true,
    fields: {
        topSlot: { type: 'slot' },
        mainSlot: { type: 'slot' },
        bottomSlot: { type: 'slot' },
        variant: {
            type: 'select',
            label: 'Footer Style',
            options: [
                { label: 'Multi-Column Campus Footer', value: 'multi-column' },
                { label: 'Columns Classic', value: 'columns' },
                { label: 'Minimal Single-Row', value: 'minimal' },
                { label: 'Modern Dark Contrast', value: 'modern' },
                { label: 'Centered Compact', value: 'centered' },
            ],
        },
        bgColor: createColorPickerField('Background Shade (Primary/Secondary)', ''),
        textColor: createColorPickerField('Text Shade', '#ffffff'),
        copyrightSuffix: { type: 'text', label: 'Copyright Note' },
        showSocialBar: {
            type: 'radio',
            label: 'Legacy Social Top Strip (optional)',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showContactDetails: {
            type: 'radio',
            label: 'Legacy Phone / Email / Address',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        tagline: { type: 'textarea', label: 'Legacy Institution Tagline' },
        columns: {
            type: 'array',
            label: 'Legacy Footer Link Columns (optional)',
            getItemSummary: (col: any) => col.heading || 'Column',
            arrayFields: {
                heading: { type: 'text', label: 'Column Heading' },
                linksText: createHomeModuleMultiLinksField('Links (one per line: Label|/path)'),
            },
        },
    },
    defaultProps: {
        topSlot: [],
        mainSlot: [
            {
                type: 'FooterBrandElement',
                props: {
                    tagline: 'Committed to academic excellence, ethical leadership, and community impact.',
                    showAddress: true,
                    showPhone: true,
                    showEmail: true,
                    widthSpanClass: 'lg:col-span-2',
                },
            },
            { type: 'FooterLinkColumnElement', props: { heading: 'Academics', linksText: 'About Campus|/about\nDepartments|/departments\nClasses|/classes\nCourses|/courses\nFaculty|/teachers\nCollaborations|/collaborations\nAlumni|/alumni' } },
            { type: 'FooterLinkColumnElement', props: { heading: 'Admissions & Fees', linksText: 'Admissions|/admission\nApply Online|/admission/apply\nAdmit Card|/admission/admit-card\nExam Results|/results\nFee Schedule|/student-fees\nPay Fees|/pay' } },
            { type: 'FooterLinkColumnElement', props: { heading: 'Campus & Verify', linksText: 'Notices|/notices\nEvents|/events\nNews|/news\nAwards|/awards\nClubs|/clubs\nClub News|/club-news\nFacilities|/facilities\nGallery|/gallery\nVerify Student|/verify-student\nVerify ID Card|/verify-id-card\nVerify TC|/verify-tc\nVerify Testimonial|/verify-testimonial' } },
        ],
        bottomSlot: [
            {
                type: 'TailwindTextBlock',
                props: {
                    text: '© Campus Institutional Portal. All rights reserved.',
                    fontSizeClass: 'text-xs',
                    textColor: '#ffffff',
                    paddingClass: 'p-0',
                    widthSpanClass: 'w-auto',
                    selfAlignClass: 'mr-auto',
                    tailwindClasses: 'opacity-85',
                },
            },
            { type: 'TailwindButton', props: { label: 'Policies', href: '/policies', variant: 'outline-light', size: 'sm', tailwindClasses: '' } },
            { type: 'TailwindButton', props: { label: 'FAQs', href: '/faqs', variant: 'outline-light', size: 'sm', tailwindClasses: '' } },
            { type: 'TailwindButton', props: { label: 'Support', href: '/contact', variant: 'outline-light', size: 'sm', tailwindClasses: '' } },
        ],
        variant: 'columns',
        showSocialBar: false,
        showContactDetails: false,
        tagline: '',
        bgColor: '',
        textColor: '#ffffff',
        columns: [],
        copyrightSuffix: '',
    },
    render: ({
        puck,
        topSlot: TopSlot,
        mainSlot: MainSlot,
        bottomSlot: BottomSlot,
        variant = 'columns',
        showSocialBar = false,
        showContactDetails = false,
        tagline,
        bgColor,
        textColor = '#ffffff',
        columns = [],
        copyrightSuffix = '',
    }: any) => {
        const { t } = useTranslation('common');
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const resolvedBg = variant === 'modern' ? (bgColor || 'var(--secondary-dark)') : (bgColor || nav.secondaryColor || 'var(--brand-secondary, var(--secondary))');
        const hasLegacyMain = Boolean(tagline || showContactDetails || (Array.isArray(columns) && columns.length > 0));
        const isMinimalFooter = variant === 'minimal';

        return (
            <footer ref={puck?.dragRef} className="w-full border-t border-white/10 transition-colors" style={{ backgroundColor: resolvedBg, color: textColor }}>
                {!isMinimalFooter && (!showSocialBar || isEditing) && typeof TopSlot === 'function' ? (
                    <TopSlot minEmptyHeight={isEditing ? 20 : 0} collisionAxis="y" className="chrome-slot-row w-full" style={{ width: '100%', height: 'auto' }} />
                ) : null}

                {!isMinimalFooter && showSocialBar && (
                    <div className="w-full border-b border-white/10 bg-black/15">
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                            <span className="uppercase tracking-wider font-semibold opacity-90">{nav.schoolName} &bull; Official Campus Portal</span>
                            <div className="flex items-center gap-3 text-xs opacity-85">
                                {(isEditing || nav.isPathAllowed('/notices')) && <Link draggable={false} onClick={(e) => { if (isEditing) e.preventDefault(); }} href={nav.resolveHref('/notices')} className="hover:underline">Notices</Link>}
                                {(isEditing || nav.isPathAllowed('/admission/apply')) && <Link draggable={false} onClick={(e) => { if (isEditing) e.preventDefault(); }} href={nav.resolveHref('/admission/apply')} className="hover:underline">Admissions</Link>}
                                {(isEditing || nav.isPathAllowed('/contact')) && <Link draggable={false} onClick={(e) => { if (isEditing) e.preventDefault(); }} href={nav.resolveHref('/contact')} className="hover:underline">Contact</Link>}
                            </div>
                        </div>
                    </div>
                )}

                <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${isMinimalFooter ? 'py-6 space-y-4' : 'py-12 space-y-10'}`}>
                    {!isMinimalFooter && (variant === 'centered' && hasLegacyMain ? (
                        <div className="text-center max-w-2xl mx-auto space-y-4">
                            <h3 className="text-lg font-bold tracking-tight">{nav.schoolName}</h3>
                            {tagline && <p className="text-xs opacity-80 leading-relaxed">{tagline}</p>}
                            {showContactDetails && (
                                <div className="flex flex-wrap items-center justify-center gap-4 text-xs opacity-80">
                                    {nav.phone && <span className="inline-flex items-center gap-1"><FiPhone className="w-3.5 h-3.5" /> {nav.phone}</span>}
                                    {nav.email && <span className="inline-flex items-center gap-1"><FiMail className="w-3.5 h-3.5" /> {nav.email}</span>}
                                    {nav.address && <span className="inline-flex items-center gap-1"><FiMapPin className="w-3.5 h-3.5" /> {nav.address}</span>}
                                </div>
                            )}
                        </div>
                    ) : hasLegacyMain ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
                            <div className="lg:col-span-2 space-y-3">
                                <h3 className="text-lg font-bold tracking-tight">{nav.schoolName}</h3>
                                {tagline && <p className="text-xs opacity-80 leading-relaxed max-w-sm">{tagline}</p>}
                                {showContactDetails && (
                                    <div className="space-y-1.5 text-xs opacity-80 pt-1">
                                        {nav.address && <p className="flex items-start gap-1.5"><FiMapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" /> <span>{nav.address}</span></p>}
                                        {nav.phone && <p className="flex items-center gap-1.5"><FiPhone className="w-3.5 h-3.5 shrink-0" /> <span>{nav.phone}</span></p>}
                                        {nav.email && <p className="flex items-center gap-1.5"><FiMail className="w-3.5 h-3.5 shrink-0" /> <span>{nav.email}</span></p>}
                                    </div>
                                )}
                            </div>

                            {(columns || []).map((col: any, idx: number) => {
                                const visibleLinks = parsePipeLinks(col.linksText || '')
                                    .map((item) => {
                                        const isPrimaryItem = item.href === '/departments' && ['department', 'departments', 'academics'].includes(item.label.toLowerCase());
                                        return {
                                            label: isPrimaryItem ? nav.primaryNav.triggerLabel : item.label,
                                            href: isPrimaryItem ? nav.primaryNav.directoryHref : item.href,
                                        };
                                    })
                                    .filter((item) => isEditing || nav.isPathAllowed(item.href));
                                if (visibleLinks.length === 0 && !isEditing) return null;
                                return (
                                    <div key={`${col.heading}-${idx}`} className="space-y-3">
                                        <h4 className="text-xs font-bold uppercase tracking-wider border-b border-white/15 pb-1.5">
                                            {col.heading}
                                        </h4>
                                        <div className="flex flex-col space-y-2 text-xs opacity-85">
                                            {visibleLinks.map((item, lIdx) => (
                                                <Link draggable={false} onClick={(e) => { if (isEditing) e.preventDefault(); }} key={`${item.href}-${lIdx}`} href={nav.resolveHref(item.href)} className="hover:opacity-100 hover:underline transition-opacity">
                                                    {item.label}
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : null)}

                    {!isMinimalFooter && (!hasLegacyMain || isEditing) && typeof MainSlot === 'function' ? (
                        <MainSlot
                            minEmptyHeight={isEditing ? 64 : 0}
                            collisionAxis="dynamic"
                            className={variant === 'centered' ? 'chrome-slot-row text-center max-w-2xl mx-auto flex flex-col items-center gap-6' : 'chrome-slot-row grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8'}
                            style={{ width: '100%', height: 'auto' }}
                        />
                    ) : null}

                    <div className={`${isMinimalFooter ? '' : 'pt-6 border-t border-white/15'} flex flex-col sm:flex-row items-center justify-between gap-3 text-xs opacity-85`}>
                        {copyrightSuffix ? <p>&copy; {new Date().getFullYear()} {nav.schoolName}. {copyrightSuffix}</p> : null}
                        <div className="flex items-center justify-between gap-3 flex-wrap w-full">
                            <div className="flex items-center gap-3 flex-wrap">
                                {(!hasLegacyMain || isEditing) && typeof BottomSlot === 'function' ? (
                                    <BottomSlot minEmptyHeight={isEditing ? 28 : 0} collisionAxis="dynamic" className="chrome-slot-row flex items-center gap-2 flex-wrap" style={{ width: 'auto', height: 'auto' }} />
                                ) : (
                                    <>
                                        {(isEditing || nav.isPathAllowed('/policies')) && <Link href={nav.resolveHref('/policies')} className="hover:underline">Policies</Link>}
                                        {(isEditing || nav.isPathAllowed('/faqs')) && <Link href={nav.resolveHref('/faqs')} className="hover:underline">FAQs</Link>}
                                        {(isEditing || nav.isPathAllowed('/contact')) && <Link href={nav.resolveHref('/contact')} className="hover:underline">Support</Link>}
                                    </>
                                )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <LanguageSwitcher scope="website" variant="navbar-transparent" />
                                <button
                                    type="button"
                                    onClick={nav.toggleTheme}
                                    className="p-1.5 rounded-lg border border-white/25 hover:bg-white/15 text-xs cursor-pointer transition-colors inline-flex items-center gap-1"
                                    aria-label={t("Toggle Light/Dark Mode")}
                                >
                                    {nav.isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </footer>
        );
    },
};

export const SidebarHeaderElement: ComponentConfig<any> = {
    label: 'Sidebar Brand Header',
    inline: true,
    fields: {
        titleOverride: { type: 'text', label: 'Title Override (blank = School Name)' },
        subtitle: { type: 'text', label: 'Subtitle' },
        bgColor: createColorPickerField('Header Bg Shade', ''),
        textColor: createColorPickerField('Header Text Color', '#ffffff'),
    },
    defaultProps: {
        titleOverride: '',
        subtitle: 'Navigation Menu',
        bgColor: '',
        textColor: '#ffffff',
    },
    render: ({ puck, titleOverride = '', subtitle = 'Navigation Menu', bgColor = '', textColor = '#ffffff', onCloseDrawer }: any) => {
        const { t } = useTranslation('common');
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const closeFn = onCloseDrawer || (() => nav.setSidebar(false));
        return (
            <div
                ref={puck?.dragRef}
                className="px-5 py-4 text-white flex items-center justify-between"
                style={{ backgroundColor: bgColor || nav.primaryColor, color: textColor || '#ffffff' }}
            >
                <div className="min-w-0 pr-2">
                    <h2 className="text-sm font-semibold truncate">
                        <InlinePuckText nodeId={puck?.id} propKey="titleOverride" rawValue={titleOverride || ''} renderedValue={titleOverride || nav.schoolName} isEditing={isEditing} placeholder="School Name" />
                    </h2>
                    {(subtitle || isEditing) && (
                        <span className="text-[10px] uppercase tracking-wider opacity-80 font-mono block">
                            <InlinePuckText nodeId={puck?.id} propKey="subtitle" rawValue={subtitle || ''} renderedValue={subtitle ? t(subtitle) : ''} isEditing={isEditing} placeholder="Subtitle" />
                        </span>
                    )}
                </div>
                <button
                    type="button"
                    onClick={closeFn}
                    className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label={t("Close")}
                >
                    <FiX className="w-4 h-4" />
                </button>
            </div>
        );
    },
};

export const SidebarLinkGroupElement: ComponentConfig<any> = {
    label: 'Sidebar Link Section',
    inline: true,
    fields: {
        title: { type: 'text', label: 'Section Title' },
        linksText: createHomeModuleMultiLinksField('Sidebar Links (one per line: Label|/path)'),
        textColor: createColorPickerField('Section Text Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        title: 'Academics',
        linksText: 'Home|/\nAbout Us|/about\nDepartments|/departments\nCourses|/courses\nTeachers|/teachers',
        textColor: '',
    },
    render: ({ puck, title = 'Links', linksText = '', textColor = '', ...layoutProps }: any) => {
        const { t } = useTranslation('common');
        const pathname = usePathname();
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const visibleLinks = parsePipeLinks(linksText)
            .map((item) => {
                const isPrimaryItem = item.href === '/departments' && ['department', 'departments', 'academics'].includes(item.label.toLowerCase());
                return {
                    label: isPrimaryItem ? nav.primaryNav.triggerLabel : item.label,
                    href: isPrimaryItem ? nav.primaryNav.directoryHref : item.href,
                };
            })
            .filter((item) => isEditing || nav.isPathAllowed(item.href));
        if (visibleLinks.length === 0 && !isEditing) return <></>;
        const wrapCls = resolveItemWrapperClasses(layoutProps, 'space-y-1 px-3 py-1');
        return (
            <div ref={puck?.dragRef} className={wrapCls} style={textColor ? { color: textColor } : undefined}>
                <span className="text-[10px] uppercase font-bold tracking-wider opacity-60 px-2.5 block">
                    <InlinePuckText nodeId={puck?.id} propKey="title" rawValue={title} renderedValue={title ? t(title) : ''} isEditing={isEditing} placeholder="Section Title" />
                </span>
                <div className="space-y-0.5">
                    {visibleLinks.map((item, lIdx) => {
                        const targetHref = nav.resolveHref(item.href);
                        const isActive = !isEditing && (pathname === item.href || pathname === targetHref);
                        return (
                            <Link
                                key={`${item.href}-${lIdx}`}
                                draggable={false}
                                onClick={(e) => {
                                    if (isEditing) e.preventDefault();
                                    else nav.setSidebar(false);
                                }}
                                href={targetHref}
                                className={`block px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                    isActive
                                        ? 'bg-primary/10 text-primary dark:text-primary-light font-semibold border-l-2 border-primary'
                                        : 'text-inherit opacity-85 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
                                }`}
                            >
                                {t(item.label)}
                            </Link>
                        );
                    })}
                </div>
            </div>
        );
    },
};

export const SidebarPortalFooterElement: ComponentConfig<any> = {
    label: 'Sidebar Portal Buttons Footer',
    inline: true,
    fields: {
        studentLabel: { type: 'text', label: 'Student Button Label' },
        staffLabel: { type: 'text', label: 'Staff Button Label' },
    },
    defaultProps: {
        studentLabel: 'Student',
        staffLabel: 'Staff',
    },
    render: ({ puck, studentLabel = 'Student', staffLabel = 'Staff' }: any) => {
        const { t } = useTranslation('common');
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const allowStudent = isEditing || nav.isPathAllowed('/auth/student');
        const allowStaff = isEditing || nav.isPathAllowed('/auth/access');
        if (!allowStudent && !allowStaff) return <></>;
        return (
            <div ref={puck?.dragRef} className="p-3 border-t grid grid-cols-2 gap-2 border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                {allowStudent && (
                    <Link
                        draggable={false}
                        onClick={(e) => {
                            if (isEditing) e.preventDefault();
                            else nav.setSidebar(false);
                        }}
                        href={nav.resolveHref('/auth/student')}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold text-center"
                    >
                        {t(studentLabel)}
                    </Link>
                )}
                {allowStaff && (
                    <Link
                        draggable={false}
                        onClick={(e) => {
                            if (isEditing) e.preventDefault();
                            else nav.setSidebar(false);
                        }}
                        href={nav.resolveHref('/auth/access')}
                        className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold text-center"
                    >
                        {t(staffLabel)}
                    </Link>
                )}
            </div>
        );
    },
};

export const SidebarDrawerBlock: ComponentConfig<any> = {
    label: 'Responsive Navigation Sidebar',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        bodySlot: { type: 'slot' },
        footerSlot: { type: 'slot' },
        position: {
            type: 'select',
            label: 'Drawer Position',
            options: [
                { label: 'Right Drawer', value: 'right' },
                { label: 'Left Drawer', value: 'left' },
            ],
        },
        surfaceStyle: {
            type: 'select',
            label: 'Surface Style',
            options: [
                { label: 'Clean Light/Dark Auto', value: 'clean' },
                { label: 'Tinted Accent Header', value: 'tinted' },
                { label: 'Deep Dark Slate', value: 'dark' },
            ],
        },
        bgColor: createColorPickerField('Drawer Background Color', ''),
        textColor: createColorPickerField('Drawer Text Color', ''),
        borderColor: createColorPickerField('Drawer Border Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
        showQuickActions: {
            type: 'radio',
            label: 'Legacy Quick Action Buttons (optional)',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        quickPrimaryLabel: { type: 'text', label: 'Legacy Primary Action Label' },
        quickPrimaryHref: createHomeModulePathField('Legacy Primary Action Path', '/admission/apply'),
        quickSecondaryLabel: { type: 'text', label: 'Legacy Secondary Action Label' },
        quickSecondaryHref: createHomeModulePathField('Legacy Secondary Action Path', '/pay'),
        showPortalFooter: {
            type: 'radio',
            label: 'Legacy Student/Staff Portal Footer',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        sections: {
            type: 'array',
            label: 'Legacy Sidebar Link Groups (optional)',
            getItemSummary: (sec: any) => sec.title || 'Group',
            arrayFields: {
                title: { type: 'text', label: 'Section Title' },
                linksText: createHomeModuleMultiLinksField('Links (one per line: Label|/path)'),
            },
        },
    },
    defaultProps: {
        headerSlot: [{ type: 'SidebarHeaderElement', props: { subtitle: 'Navigation Menu' } }],
        bodySlot: [
            {
                type: 'TailwindActionGroup',
                props: {
                    alignment: 'justify-center',
                    gapClass: 'gap-2',
                    tailwindClasses: 'p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40',
                    content: [
                        { type: 'TailwindButton', props: { label: 'Pay Fees', href: '/pay', variant: 'outline', size: 'sm' } },
                        { type: 'TailwindButton', props: { label: 'Apply Online', href: '/admission/apply', variant: 'primary', size: 'sm' } },
                    ],
                },
            },
            { type: 'SidebarLinkGroupElement', props: { title: 'Academics & Campus', linksText: 'Home|/\nAbout Us|/about\nMission|/about/mission\nVision|/about/vision\nHistory|/about/history\nDepartments|/departments\nClasses|/classes\nCourses|/courses\nTeachers|/teachers\nFacilities|/facilities\nHostels|/facilities/hostels\nClassrooms|/facilities/classrooms\nCollaborations|/collaborations\nAlumni|/alumni' } },
            { type: 'SidebarLinkGroupElement', props: { title: 'Media & Bulletins', linksText: 'Notices|/notices\nEvents|/events\nNews|/news\nAwards|/awards\nClubs|/clubs\nClub Announcements|/club-news\nGallery|/gallery' } },
            { type: 'SidebarLinkGroupElement', props: { title: 'Admissions & Results', linksText: 'Admissions|/admission\nApply Online|/admission/apply\nAdmit Card|/admission/admit-card\nFee Schedule|/student-fees\nPay Fees|/pay\nResults|/results' } },
            { type: 'SidebarLinkGroupElement', props: { title: 'Verification & Support', linksText: 'Verify Student|/verify-student\nVerify ID Card|/verify-id-card\nVerify TC|/verify-tc\nVerify Testimonial|/verify-testimonial\nPolicies|/policies\nFAQs|/faqs\nContact|/contact' } },
        ],
        footerSlot: [
            {
                type: 'TailwindActionGroup',
                props: {
                    alignment: 'justify-center',
                    gapClass: 'gap-2',
                    tailwindClasses: 'p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40',
                    content: [
                        { type: 'TailwindButton', props: { label: 'Student', href: '/auth/student', variant: 'outline', size: 'sm' } },
                        { type: 'TailwindButton', props: { label: 'Staff', href: '/auth/access', variant: 'primary', size: 'sm' } },
                    ],
                },
            },
        ],
        position: 'right',
        surfaceStyle: 'clean',
        bgColor: '',
        textColor: '',
        borderColor: '',
        tailwindClasses: '',
        showQuickActions: false,
        quickPrimaryLabel: '',
        quickPrimaryHref: '/admission/apply',
        quickSecondaryLabel: '',
        quickSecondaryHref: '/pay',
        showPortalFooter: false,
        sections: [],
    },
    render: ({
        puck,
        headerSlot: HeaderSlot,
        bodySlot: BodySlot,
        footerSlot: FooterSlot,
        surfaceStyle = 'clean',
        bgColor = '',
        textColor = '',
        borderColor = '',
        tailwindClasses = '',
        showQuickActions = false,
        quickPrimaryLabel = '',
        quickPrimaryHref = '/admission/apply',
        quickSecondaryLabel = '',
        quickSecondaryHref = '/pay',
        showPortalFooter = false,
        sections = [],
        onCloseDrawer,
    }: any) => {
        const { t } = useTranslation('common');
        const pathname = usePathname();
        const nav = useSafeTenantNav();
        const isEditing = Boolean(puck?.isEditing);
        const isDarkSurface = surfaceStyle === 'dark';
        const isTintedSurface = surfaceStyle === 'tinted';
        const closeFn = onCloseDrawer || (() => nav.setSidebar(false));
        const hasLegacySections = Array.isArray(sections) && sections.length > 0;
        const drawerBox = resolveTailwindBoxStyle({ bgColor, textColor, borderColor, tailwindClasses });

        return (
            <aside
                ref={puck?.dragRef}
                style={drawerBox.style}
                className={`${isEditing ? 'w-full max-w-xs mx-auto min-h-[520px] border shadow-xl' : 'w-full h-full flex-1'} flex flex-col justify-between overflow-hidden ${
                    isDarkSurface
                        ? 'dark bg-slate-900 text-slate-100 border-slate-800'
                        : isTintedSurface
                            ? 'bg-primary/[0.03] dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-primary/20 dark:border-slate-800'
                            : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-800'
                } ${drawerBox.className}`}
            >
                <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                    {(!hasLegacySections || isEditing) && typeof HeaderSlot === 'function' ? (
                        <HeaderSlot minEmptyHeight={isEditing ? 40 : 0} collisionAxis="y" className="w-full shrink-0" />
                    ) : (
                        <div
                            className="px-5 py-4 text-white flex items-center justify-between shrink-0"
                            style={{ backgroundColor: nav.primaryColor }}
                        >
                            <div className="min-w-0 pr-2">
                                <h2 className="text-sm font-semibold truncate">{nav.schoolName}</h2>
                                <span className="text-[10px] uppercase tracking-wider opacity-80 font-mono">{t('Navigation Menu')}</span>
                            </div>
                            <button
                                type="button"
                                onClick={closeFn}
                                className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer shrink-0"
                                aria-label={t('Close')}
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    {showQuickActions && (isEditing || nav.isPathAllowed(quickSecondaryHref) || nav.isPathAllowed(quickPrimaryHref)) && (
                        <div className={`p-3 grid grid-cols-2 gap-2 border-b shrink-0 ${isDarkSurface ? 'border-slate-800 bg-slate-950/50' : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40'}`}>
                            {quickSecondaryLabel && (isEditing || nav.isPathAllowed(quickSecondaryHref)) && (
                                <Link
                                    href={nav.resolveHref(quickSecondaryHref)}
                                    onClick={closeFn}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold text-center"
                                >
                                    {quickSecondaryLabel}
                                </Link>
                            )}
                            {quickPrimaryLabel && (isEditing || nav.isPathAllowed(quickPrimaryHref)) && (
                                <Link
                                    href={nav.resolveHref(quickPrimaryHref)}
                                    onClick={closeFn}
                                    className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold text-center"
                                >
                                    {quickPrimaryLabel}
                                </Link>
                            )}
                        </div>
                    )}

                    <nav className="py-2 space-y-2 flex-1 min-h-0 overflow-y-auto overscroll-contain">
                        {(!hasLegacySections || isEditing) && typeof BodySlot === 'function' ? (
                            <BodySlot minEmptyHeight={isEditing ? 80 : 0} collisionAxis="y" className="flex flex-col gap-2" />
                        ) : null}

                        {hasLegacySections && (
                            <div className="p-3 space-y-4">
                                {sections.map((group: any, gIdx: number) => {
                                    const visibleLinks = parsePipeLinks(group.linksText || '')
                                        .map((item) => {
                                            const isPrimaryItem = item.href === '/departments' && ['department', 'departments', 'academics'].includes(item.label.toLowerCase());
                                            return {
                                                label: isPrimaryItem ? nav.primaryNav.triggerLabel : item.label,
                                                href: isPrimaryItem ? nav.primaryNav.directoryHref : item.href,
                                            };
                                        })
                                        .filter((item) => isEditing || nav.isPathAllowed(item.href));
                                    if (visibleLinks.length === 0) return null;
                                    return (
                                        <div key={`${group.title}-${gIdx}`} className="space-y-1">
                                            <span className="text-[10px] uppercase font-bold tracking-wider opacity-60 px-2.5 block">
                                                {t(group.title)}
                                            </span>
                                            <div className="space-y-0.5">
                                                {visibleLinks.map((item, lIdx) => {
                                                    const resolvedTarget = nav.resolveHref(item.href);
                                                    const isActive = !isEditing && (pathname === item.href || pathname === resolvedTarget);
                                                    return (
                                                        <Link
                                                            key={`${item.href}-${lIdx}`}
                                                            href={resolvedTarget}
                                                            onClick={closeFn}
                                                            className={`block px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                                                isActive
                                                                    ? 'bg-primary/10 text-primary dark:text-primary-light font-semibold border-l-2 border-primary'
                                                                    : isDarkSurface
                                                                        ? 'text-slate-200 hover:bg-slate-800'
                                                                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                            }`}
                                                        >
                                                            {t(item.label)}
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </nav>
                </div>

                <div className="shrink-0">
                    {(!showPortalFooter || isEditing) && typeof FooterSlot === 'function' ? (
                        <FooterSlot minEmptyHeight={isEditing ? 40 : 0} collisionAxis="y" className="w-full" />
                    ) : null}

                    <div className={`px-3 py-2 border-t flex items-center justify-between gap-2 ${isDarkSurface ? 'border-slate-800 bg-slate-950/60' : 'border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30'}`}>
                        <LanguageSwitcher scope="website" variant="compact" />
                        <button
                            type="button"
                            onClick={nav.toggleTheme}
                            className={`px-2 py-1 rounded border text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 transition-colors ${isDarkSurface
                                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                                }`}
                            aria-label={t("Toggle Light/Dark Mode")}
                        >
                            {nav.isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                            <span>{nav.isDark ? t('Light') : t('Dark')}</span>
                        </button>
                    </div>

                    {showPortalFooter && (
                        <div className={`p-3 border-t grid grid-cols-2 gap-2 ${isDarkSurface ? 'border-slate-800 bg-slate-950/50' : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40'}`}>
                            <Link
                                href={nav.resolveHref('/auth/student')}
                                onClick={closeFn}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold text-center"
                            >
                                Student
                            </Link>
                            <Link
                                href={nav.resolveHref('/auth/access')}
                                onClick={closeFn}
                                className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold text-center"
                            >
                                Staff
                            </Link>
                        </div>
                    )}
                </div>
            </aside>
        );
    },
};

const SAMPLE_NOTICE = {
    id: 1,
    title: 'Annual Examination Routine & Admit Card Distribution Notice',
    slug: 'exam-routine',
    description: 'Students are advised to clear term dues and download admit cards from the student portal.',
    is_pinned: true,
    target_audience: 'Students',
    published_date: new Date().toISOString(),
};
const SAMPLE_NEWS = {
    id: 1,
    title: 'National Science Olympiad Gold Medalists Announced',
    content: 'Campus robotics and physics fellows secured top honors at the regional science convention.',
    created_at: new Date().toISOString(),
};
const SAMPLE_EVENT = {
    id: 1,
    title: 'Inter-Campus Innovation & Cultural Symposium 2026',
    event_date: new Date(Date.now() + 86400000 * 7).toISOString(),
    location: 'Main Auditorium',
    is_applicable: true,
    interested_count: 48,
};
const SAMPLE_TEACHER = {
    id: 1,
    name: 'Dr. Farhana Rahman',
    designation: 'Senior Professor, Physics',
};
const SAMPLE_AWARD = {
    id: 1,
    title: 'Excellence in STEM Education Distinction',
    awarded_by: 'National Academic Board',
    year: '2026',
};
const SAMPLE_CLUB = {
    id: 1,
    name: 'Computing & Robotics Guild',
    motto: 'Build, Compute, Innovate',
    description: 'Weekly coding workshops, hardware prototyping, and olympiad prep.',
};
const SAMPLE_ADMISSION = {
    id: 1,
    title: 'Fall Academic Intake — Science & Business Track',
    class_name: 'Grade XI',
    fees: 500,
    monthly_fee: 3500,
    finish_date: new Date(Date.now() + 86400000 * 21).toISOString(),
};

export const CardShowcaseBlock: ComponentConfig<any> = {
    label: 'Card Design Preview Grid',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        cardType: {
            type: 'select',
            label: 'Preview Card Type',
            options: [
                { label: 'Notice Card', value: 'notice' },
                { label: 'News Card', value: 'news' },
                { label: 'Event Card', value: 'event' },
                { label: 'Teacher Card', value: 'teacher' },
                { label: 'Award Card', value: 'award' },
                { label: 'Club Card', value: 'club' },
                { label: 'Admission Card', value: 'admission' },
            ],
        },
        heading: { type: 'text', label: 'Legacy Section Heading (optional)' },
        columnsDesktop: {
            type: 'select',
            label: 'Columns',
            options: [
                { label: '1 Column', value: 1 },
                { label: '2 Columns', value: 2 },
                { label: '3 Columns', value: 3 },
            ],
        },
        bgColor: createColorPickerField('Section Background Color', ''),
        textColor: createColorPickerField('Section Text Color', ''),
        borderColor: createColorPickerField('Section Border Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        headerSlot: [
            {
                type: 'TailwindHeadingText',
                props: {
                    tag: 'h3',
                    eyebrow: '',
                    text: 'Theme Card Design Preview',
                    fontFamilyClass: 'font-sans',
                    fontSizeClass: 'text-lg',
                    fontWeightClass: 'font-semibold',
                    paddingClass: 'p-0',
                    tailwindClasses: 'text-slate-900 dark:text-white',
                },
            },
        ],
        cardType: 'news',
        heading: '',
        columnsDesktop: 2,
        bgColor: '',
        textColor: '',
        borderColor: '',
        tailwindClasses: '',
    },
    render: ({ puck, headerSlot: HeaderSlot, cardType = 'news', heading = '', columnsDesktop = 2, bgColor = '', textColor = '', borderColor = '', tailwindClasses = '' }: any) => {
        const cardStyleInfo = useThemeCardStyle();
        const isEditing = Boolean(puck?.isEditing);
        const box = resolveTailwindBoxStyle({ bgColor, textColor, borderColor, tailwindClasses });
        const colsClass = columnsDesktop === 1 ? 'grid-cols-1' : columnsDesktop === 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2';
        return (
            <section ref={puck?.dragRef} style={box.style} className={`w-full py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-5 ${box.className}`}>
                {typeof HeaderSlot === 'function' ? (
                    <HeaderSlot minEmptyHeight={28} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
                {heading && (
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                            <InlinePuckText nodeId={puck?.id} propKey="heading" rawValue={heading} isEditing={isEditing} placeholder="Section Heading" />
                        </h3>
                        <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            Variant: {cardStyleInfo.cardStyles.variant || 'elevated'}
                        </span>
                    </div>
                )}
                <div className={`grid ${colsClass} gap-5`}>
                    {cardType === 'notice' && <NoticeCard notice={SAMPLE_NOTICE} />}
                    {cardType === 'news' && <NewsCard news={SAMPLE_NEWS} />}
                    {cardType === 'event' && <EventCard event={SAMPLE_EVENT} />}
                    {cardType === 'teacher' && <TeacherCard teacher={SAMPLE_TEACHER} />}
                    {cardType === 'award' && <AwardCard award={SAMPLE_AWARD} />}
                    {cardType === 'club' && <ClubCard club={SAMPLE_CLUB} />}
                    {cardType === 'admission' && <AdmissionCircularCard circular={SAMPLE_ADMISSION} />}
                    {columnsDesktop >= 2 && cardType === 'notice' && <NoticeCard notice={{ ...SAMPLE_NOTICE, id: 2, is_pinned: false, title: 'Library Extended Study Hours Circular' }} />}
                    {columnsDesktop >= 2 && cardType === 'news' && <NewsCard news={{ ...SAMPLE_NEWS, id: 2, title: 'Annual Inter-Department Symposium Highlights' }} />}
                    {columnsDesktop >= 2 && cardType === 'event' && <EventCard event={{ ...SAMPLE_EVENT, id: 2, title: 'Spring Science Fair & Project Expo' }} />}
                    {columnsDesktop >= 2 && cardType === 'teacher' && <TeacherCard teacher={{ ...SAMPLE_TEACHER, id: 2, name: 'Prof. Mahmud Hasan', designation: 'Head of Computer Science' }} />}
                    {columnsDesktop >= 2 && cardType === 'award' && <AwardCard award={{ ...SAMPLE_AWARD, id: 2, title: 'Digital Campus Innovation Award' }} />}
                    {columnsDesktop >= 2 && cardType === 'club' && <ClubCard club={{ ...SAMPLE_CLUB, id: 2, name: 'Debate & Leadership Forum' }} />}
                    {columnsDesktop >= 2 && cardType === 'admission' && <AdmissionCircularCard circular={{ ...SAMPLE_ADMISSION, id: 2, title: 'Undergraduate Merit Scholarship Intake' }} />}
                </div>
            </section>
        );
    },
};
