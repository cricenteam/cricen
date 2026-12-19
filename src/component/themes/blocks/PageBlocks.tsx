'use client';
import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { ComponentConfig } from '@puckeditor/core';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle, useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import { CardRecordContext } from 'src/component/themes/CardRecordContext';
import {
    buildCanonicalFeedEndpoint,
    fetchTenantPublicApiCached,
    getSyncedTenantPublicApiCache,
} from 'src/lib/themes/liveApiFetchCache';
import {
    FLEX_ALIGN_OPTIONS,
    FLEX_JUSTIFY_OPTIONS,
    resolveItemWrapperClasses,
    resolveTailwindBoxStyle,
    TAILWIND_ITEM_LAYOUT_FIELDS,
} from 'src/lib/puck/tailwindStyleHelpers';
import { createColorPickerField, createThemeImagePickerField } from 'src/component/themes/puckFields';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
import { InlinePuckText } from './InlinePuckText';
import NoticeCard from 'src/component/website/cards/NoticeCard';
import NewsCard from 'src/component/website/cards/NewsCard';
import EventCard from 'src/component/website/cards/EventCard';
import TeacherCard from 'src/component/website/cards/TeacherCard';
import AwardCard from 'src/component/website/cards/AwardCard';
import ClubCard from 'src/component/website/cards/ClubCard';
import { FiArrowRight, FiCheck, FiChevronDown, FiBookOpen, FiDownload, FiGlobe, FiMail, FiMapPin, FiMonitor, FiPhone } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function useSafeTenantSite() {
    const ctx = useContext<any>(TenantWebsiteContext);
    const { designTokens } = useTenantTheme();
    const resolveHref = (path: string) => {
        if (!path) return '#';
        if (path.startsWith('http://') || path.startsWith('https://')) return path;
        if (ctx?.tenantUrl) return ctx.tenantUrl(path);
        return path;
    };
    return {
        isLive: Boolean(ctx && ctx.getApiEndpoint),
        website: ctx?.website || null,
        schoolName: ctx?.website?.name || ctx?.websiteSettings?.school_name || 'Premier Academy',
        institutionType: ctx?.website?.institution_type || 'Educational Institution',
        motto: ctx?.websiteSettings?.motto || 'Dedicated to academic excellence, leadership, and lifelong curiosity.',
        phone: ctx?.website?.contact_phone || ctx?.websiteSettings?.contact_phone || '+880 1700-000000',
        email: ctx?.website?.contact_email || ctx?.websiteSettings?.contact_email || 'admissions@campus.edu',
        address: ctx?.website?.address || ctx?.websiteSettings?.address || 'Academic Campus Road, Innovation District',
        departments: ctx?.departments || [],
        clubs: ctx?.clubs || [],
        getApiEndpoint: ctx?.getApiEndpoint || null,
        resolveHref,
        designTokens,
    };
}

function getResponsiveGridClass(mobile = 1, tablet = 2, desktop = 3) {
    const m = mobile === 2 ? 'grid-cols-2' : 'grid-cols-1';
    const t = tablet === 1 ? 'sm:grid-cols-1' : tablet === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
    const d = desktop === 1 ? 'lg:grid-cols-1' : desktop === 2 ? 'lg:grid-cols-2' : desktop === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3';
    return `${m} ${t} ${d}`;
}

const PAD_Y_MAP: Record<string, string> = {
    none: 'py-0',
    sm: 'py-8',
    md: 'py-12 sm:py-16',
    lg: 'py-16 sm:py-24',
};

export const ResponsiveSection: ComponentConfig<any> = {
    label: 'Responsive Section Container',
    inline: true,
    fields: {
        content: { type: 'slot' },
        maxWidth: {
            type: 'select',
            label: 'Max Width',
            options: [
                { label: 'Compact (1024px)', value: 'max-w-5xl' },
                { label: 'Standard (1152px)', value: 'max-w-6xl' },
                { label: 'Wide (1280px)', value: 'max-w-7xl' },
                { label: 'Full Bleed', value: 'max-w-full' },
            ],
        },
        paddingY: {
            type: 'select',
            label: 'Vertical Padding',
            options: [
                { label: 'None', value: 'none' },
                { label: 'Small', value: 'sm' },
                { label: 'Medium', value: 'md' },
                { label: 'Large', value: 'lg' },
            ],
        },
        backgroundStyle: {
            type: 'select',
            label: 'Surface Tone',
            options: [
                { label: 'Transparent', value: 'transparent' },
                { label: 'Subtle Neutral', value: 'subtle' },
                { label: 'White Card Surface', value: 'surface' },
                { label: 'Primary Accent Tinted', value: 'tinted' },
                { label: 'Dark Contrast', value: 'dark' },
            ],
        },
        layoutDirection: {
            type: 'select',
            label: 'Inner Layout Direction',
            options: [
                { label: 'Vertical Stack (flex-col)', value: 'flex flex-col' },
                { label: 'Horizontal Row Wrap (flex-row flex-wrap)', value: 'flex flex-row flex-wrap' },
                { label: 'Row on Desktop (flex-col md:flex-row)', value: 'flex flex-col md:flex-row' },
                { label: 'Standard Block', value: 'block' },
            ],
        },
        justifyContent: {
            type: 'select',
            label: 'Horizontal Alignment',
            options: FLEX_JUSTIFY_OPTIONS,
        },
        alignItems: {
            type: 'select',
            label: 'Vertical Alignment',
            options: FLEX_ALIGN_OPTIONS,
        },
        gapClass: {
            type: 'select',
            label: 'Spacing Gap',
            options: [
                { label: 'Small (gap-3)', value: 'gap-3' },
                { label: 'Medium (gap-6)', value: 'gap-6' },
                { label: 'Large (gap-10)', value: 'gap-10' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        bgColor: createColorPickerField('Custom Bg Color'),
        textColor: createColorPickerField('Custom Text Color'),
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        content: [],
        maxWidth: 'max-w-6xl',
        paddingY: 'md',
        backgroundStyle: 'transparent',
        layoutDirection: 'flex flex-col',
        justifyContent: 'justify-start',
        alignItems: 'items-stretch',
        gapClass: 'gap-6',
    },
    render: (props: any) => {
        const ContentSlot = props.content;
        const maxWidth = props.maxWidth || 'max-w-6xl';
        const paddingY = props.paddingY || 'md';
        const backgroundStyle = props.backgroundStyle || 'transparent';
        const layout = props.layoutDirection || 'flex flex-col';
        const justify = props.justifyContent || 'justify-start';
        const align = props.alignItems || 'items-stretch';
        const gap = props.gapClass || 'gap-6';
        const bgClass =
            backgroundStyle === 'subtle'
                ? 'bg-slate-50 dark:bg-slate-950 border-y border-slate-200 dark:border-slate-800'
                : backgroundStyle === 'surface'
                    ? 'bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800'
                    : backgroundStyle === 'tinted'
                        ? 'bg-primary/5 border-y border-primary/15'
                        : backgroundStyle === 'dark'
                            ? 'bg-slate-900 text-white'
                            : '';
        const customBox = resolveTailwindBoxStyle(props);
        const collisionAxis = layout.includes('flex-row') ? 'dynamic' : 'y';
        return (
            <section ref={props.puck?.dragRef} className={`w-full px-4 sm:px-6 lg:px-8 ${PAD_Y_MAP[paddingY] || 'py-12'} ${bgClass} ${customBox.className}`} style={customBox.style}>
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={90}
                        collisionAxis={collisionAxis}
                        className={`${maxWidth} mx-auto w-full ${layout} ${justify} ${align} ${gap}`}
                    />
                ) : null}
            </section>
        );
    },
};

export const ResponsiveGrid: ComponentConfig<any> = {
    label: 'Responsive Grid Columns',
    inline: true,
    fields: {
        columnsDesktop: {
            type: 'select',
            label: 'Desktop Columns (lg)',
            options: [
                { label: '1 Column', value: 1 },
                { label: '2 Columns', value: 2 },
                { label: '3 Columns', value: 3 },
                { label: '4 Columns', value: 4 },
            ],
        },
        columnsTablet: {
            type: 'select',
            label: 'Tablet Columns (sm)',
            options: [
                { label: '1 Column', value: 1 },
                { label: '2 Columns', value: 2 },
                { label: '3 Columns', value: 3 },
            ],
        },
        columnsMobile: {
            type: 'select',
            label: 'Mobile Columns',
            options: [
                { label: '1 Column', value: 1 },
                { label: '2 Columns', value: 2 },
            ],
        },
        gap: {
            type: 'select',
            label: 'Grid Gap',
            options: [
                { label: 'Compact (16px)', value: 'gap-4' },
                { label: 'Medium (24px)', value: 'gap-6' },
                { label: 'Spacious (32px)', value: 'gap-8' },
            ],
        },
        gridAlignItems: {
            type: 'select',
            label: 'Column Vertical Align',
            options: FLEX_ALIGN_OPTIONS,
        },
        colJustifyContent: {
            type: 'select',
            label: 'Cell Content Vertical Align',
            options: FLEX_JUSTIFY_OPTIONS,
        },
        colAlignItems: {
            type: 'select',
            label: 'Cell Content Horizontal Align',
            options: FLEX_ALIGN_OPTIONS,
        },
        col_0: { type: 'slot' },
        col_1: { type: 'slot' },
        col_2: { type: 'slot' },
        col_3: { type: 'slot' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        columnsDesktop: 2,
        columnsTablet: 2,
        columnsMobile: 1,
        gap: 'gap-6',
        gridAlignItems: 'items-stretch',
        colJustifyContent: 'justify-start',
        colAlignItems: 'items-stretch',
        col_0: [],
        col_1: [],
        col_2: [],
        col_3: [],
    },
    render: (props: any) => {
        const columnsDesktop = Math.max(1, Math.min(4, Number(props.columnsDesktop) || 2));
        const columnsTablet = props.columnsTablet || 2;
        const columnsMobile = props.columnsMobile || 1;
        const gap = props.gap || 'gap-6';
        const colSlots = [props.col_0, props.col_1, props.col_2, props.col_3];
        const colIndices = Array.from({ length: columnsDesktop }, (_, idx) => idx);
        const wrapCls = resolveItemWrapperClasses(props);
        return (
            <div ref={props.puck?.dragRef} className={`w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid ${getResponsiveGridClass(columnsMobile, columnsTablet, columnsDesktop)} ${gap} ${props.gridAlignItems || 'items-stretch'} ${wrapCls}`}>
                {colIndices.map((idx) => {
                    const ColSlot = colSlots[idx];
                    return (
                        <div key={idx} className="min-w-0 h-full">
                            {typeof ColSlot === 'function' ? (
                                <ColSlot
                                    minEmptyHeight={84}
                                    collisionAxis="y"
                                    className={`min-w-0 h-full flex flex-col gap-4 ${props.colJustifyContent || 'justify-start'} ${props.colAlignItems || 'items-stretch'}`}
                                />
                            ) : null}
                        </div>
                    );
                })}
            </div>
        );
    },
};

export const HeroCampusBlock: ComponentConfig<any> = {
    label: 'Campus Hero & Live Stats',
    inline: true,
    fields: {
        content: { type: 'slot' },
        alignment: {
            type: 'radio',
            label: 'Container Text Alignment',
            options: [
                { label: 'Center', value: 'center' },
                { label: 'Left', value: 'left' },
            ],
        },
        bgStyle: {
            type: 'select',
            label: 'Background Theme',
            options: [
                { label: 'Subtle Neutral', value: 'subtle' },
                { label: 'Accent Gradient', value: 'gradient' },
                { label: 'Deep Slate Dark', value: 'dark' },
            ],
        },
        paddingY: {
            type: 'select',
            label: 'Hero Height',
            options: [
                { label: 'Compact', value: 'md' },
                { label: 'Spacious', value: 'lg' },
            ],
        },
        customBgColor: createColorPickerField('Background Color (Theme Shade / Custom)', ''),
        customBgGradient: { type: 'text', label: 'Custom Gradient CSS' },
        customBgImage: createThemeImagePickerField('Background Image (Theme Library / URL)', 'https://...'),
        customTextColor: createColorPickerField('Text Color (Theme Shade / Custom)', ''),
        tailwindClasses: { type: 'text', label: 'Custom Section Tailwind Classes' },
        badgeText: { type: 'text', label: 'Legacy Eyebrow Badge (optional)' },
        headline: { type: 'text', label: 'Legacy Headline (optional)' },
        subheadline: { type: 'textarea', label: 'Legacy Subheadline (optional)' },
        showLiveStats: {
            type: 'radio',
            label: 'Legacy Built-in KPI Cards',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        primaryCtaLabel: { type: 'text', label: 'Legacy Primary CTA Label' },
        primaryCtaHref: { type: 'text', label: 'Legacy Primary CTA Path' },
        secondaryCtaLabel: { type: 'text', label: 'Legacy Secondary CTA Label' },
        secondaryCtaHref: { type: 'text', label: 'Legacy Secondary CTA Path' },
        tertiaryCtaLabel: { type: 'text', label: 'Legacy Third CTA Label' },
        tertiaryCtaHref: { type: 'text', label: 'Legacy Third CTA Path' },
    },
    defaultProps: {
        content: [
            {
                type: 'TailwindBadgePill',
                props: {
                    text: '{{institutionType}}',
                    variant: 'eyebrow',
                    textAlignClass: 'text-center justify-center',
                },
            },
            {
                type: 'TailwindHeadingText',
                props: {
                    tag: 'h1',
                    eyebrow: '',
                    text: '{{schoolName}}',
                    fontFamilyClass: 'font-sans',
                    fontSizeClass: 'text-4xl sm:text-5xl lg:text-6xl',
                    fontWeightClass: 'font-bold',
                    textAlignClass: 'text-center',
                    selfAlignClass: 'self-center mx-auto',
                    tailwindClasses: 'tracking-tight max-w-4xl leading-[1.1] text-slate-900 dark:text-white',
                },
            },
            {
                type: 'TailwindTextBlock',
                props: {
                    text: 'Committed to academic excellence, mentorship, and progressive student success.',
                    fontSizeClass: 'text-base',
                    textAlignClass: 'text-center',
                    selfAlignClass: 'self-center mx-auto',
                    tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-300 leading-relaxed',
                },
            },
            {
                type: 'TailwindActionGroup',
                props: {
                    alignment: 'justify-center',
                    gapClass: 'gap-3',
                    tailwindClasses: 'pt-2',
                    content: [
                        { type: 'TailwindButton', props: { label: 'Apply for Admission', href: '/admission/apply', variant: 'primary', size: 'lg' } },
                        { type: 'TailwindButton', props: { label: 'Student Portal', href: '/auth/student', variant: 'outline', size: 'lg' } },
                        { type: 'TailwindButton', props: { label: 'Notice Board', href: '/notices', variant: 'outline', size: 'lg' } },
                    ],
                },
            },
            {
                type: 'TailwindDividerLine',
                props: {
                    lineStyle: 'border-solid',
                    lineThickness: 'border-t-2',
                    lineWidthClass: 'w-24',
                    lineTone: 'border-primary/40 dark:border-primary-light/40',
                    selfAlignClass: 'self-center mx-auto',
                    paddingClass: 'py-2',
                },
            },
            {
                type: 'TailwindFlexGridBox',
                props: {
                    columnsDesktop: 3,
                    columnsTablet: 3,
                    columnsMobile: 1,
                    gapClass: 'gap-4',
                    maxWidthClass: 'max-w-4xl mx-auto',
                    paddingClass: 'pt-4 px-0',
                    col_0: [
                        { type: 'TailwindLiveStatCard', props: { metricKey: 'totalStudents', label: 'Enrolled Students', customValue: '1,240', subtitle: 'Active Academic Cohort' } },
                    ],
                    col_1: [
                        { type: 'TailwindLiveStatCard', props: { metricKey: 'totalTeachers', label: 'Faculty Members', customValue: '68', subtitle: 'Dedicated Instructors' } },
                    ],
                    col_2: [
                        { type: 'TailwindLiveStatCard', props: { metricKey: 'totalClasses', label: 'Class Programs', customValue: '24', subtitle: 'Academic Curriculums' } },
                    ],
                },
            },
        ],
        badgeText: '',
        headline: '',
        subheadline: '',
        alignment: 'center',
        showLiveStats: false,
        primaryCtaLabel: '',
        primaryCtaHref: '/admission/apply',
        secondaryCtaLabel: '',
        secondaryCtaHref: '/auth/student',
        tertiaryCtaLabel: '',
        tertiaryCtaHref: '/notices',
        bgStyle: 'gradient',
        paddingY: 'lg',
    },
    render: (props: any) => <HeroCampusRenderer {...props} />,
};

function HeroCampusRenderer({
    puck,
    content: ContentSlot,
    badgeText,
    headline,
    subheadline,
    alignment = 'center',
    showLiveStats = false,
    primaryCtaLabel,
    primaryCtaHref,
    secondaryCtaLabel,
    secondaryCtaHref,
    tertiaryCtaLabel,
    tertiaryCtaHref,
    bgStyle = 'subtle',
    paddingY = 'lg',
    customBgColor = '',
    customBgGradient = '',
    customBgImage = '',
    customTextColor = '',
    tailwindClasses = '',
}: any) {
    const site = useSafeTenantSite();
    const cardStyleInfo = useThemeCardStyle();
    const [stats, setStats] = useState({ totalStudents: 1240, totalTeachers: 68, totalClasses: 24 });
    const hasLegacyContent = Boolean(badgeText || headline || subheadline || primaryCtaLabel || secondaryCtaLabel || tertiaryCtaLabel || showLiveStats);

    useEffect(() => {
        if (!site.isLive || !site.getApiEndpoint || !showLiveStats) return;
        let cancelled = false;
        fetch(site.getApiEndpoint('stats'))
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                const payload = data?.payload || data?.paylod;
                if (!cancelled && data?.success && payload) {
                    setStats({
                        totalStudents: payload.totalStudents || 0,
                        totalTeachers: payload.totalTeachers || 0,
                        totalClasses: payload.totalClasses || 0,
                    });
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [site.isLive, site.getApiEndpoint, showLiveStats]);

    const isDarkHero = bgStyle === 'dark';
    const bgClass = isDarkHero
        ? 'bg-slate-900 text-white border-b border-slate-800'
        : bgStyle === 'gradient'
            ? 'bg-gradient-to-br from-primary/10 via-white to-secondary/10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 border-b border-slate-200 dark:border-slate-800'
            : 'bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800';

    const alignClass = alignment === 'left' ? 'items-start text-left' : 'items-center text-center';
    const ctaJustify = alignment === 'left' ? 'justify-start' : 'justify-center';
    const customBox = resolveTailwindBoxStyle({
        bgColor: customBgColor,
        bgGradient: customBgGradient,
        bgImageUrl: customBgImage,
        textColor: customTextColor,
        tailwindClasses,
    });

    return (
        <section ref={puck?.dragRef} className={`w-full transition-colors ${bgClass} ${customBox.className}`} style={customBox.style}>
            <div className={`w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 ${paddingY === 'md' ? 'py-12 sm:py-16' : 'py-16 sm:py-24'} flex flex-col ${alignClass} space-y-5`}>
                {hasLegacyContent && (
                    <>
                        {badgeText && (
                            <span className={`text-xs uppercase tracking-[0.25em] font-semibold ${isDarkHero ? 'text-primary-light' : 'text-primary dark:text-primary-light'}`}>
                                {badgeText}
                            </span>
                        )}

                        {headline && (
                            <h1 className={`text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight max-w-4xl leading-[1.1] ${isDarkHero ? 'text-white' : 'text-slate-900 dark:text-white'}`} style={customTextColor ? { color: customTextColor } : undefined}>
                                {headline}
                            </h1>
                        )}

                        {subheadline && (
                            <p className={`text-xs sm:text-sm max-w-2xl leading-relaxed ${isDarkHero ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'}`} style={customTextColor ? { color: customTextColor, opacity: 0.85 } : undefined}>
                                {subheadline}
                            </p>
                        )}

                        {(primaryCtaLabel || secondaryCtaLabel || tertiaryCtaLabel) && (
                            <div className={`flex flex-wrap items-center ${ctaJustify} gap-3 pt-2`}>
                                {primaryCtaLabel && (
                                    <Link href={site.resolveHref(primaryCtaHref || '/admission/apply')} className="inline-flex items-center justify-center bg-primary hover:bg-primary-dark text-white font-semibold px-6 py-3 rounded-xl shadow-md transition-all text-xs sm:text-sm">
                                        {primaryCtaLabel}
                                    </Link>
                                )}
                                {secondaryCtaLabel && (
                                    <Link
                                        href={site.resolveHref(secondaryCtaHref || '/auth/student')}
                                        className={`inline-flex items-center justify-center border font-semibold px-6 py-3 rounded-xl transition-all text-xs sm:text-sm ${
                                            isDarkHero
                                                ? 'border-slate-600 text-white hover:border-white'
                                                : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-primary hover:text-primary'
                                        }`}
                                    >
                                        {secondaryCtaLabel}
                                    </Link>
                                )}
                                {tertiaryCtaLabel && (
                                    <Link
                                        href={site.resolveHref(tertiaryCtaHref || '/notices')}
                                        className={`inline-flex items-center justify-center border font-semibold px-6 py-3 rounded-xl transition-all text-xs sm:text-sm ${
                                            isDarkHero
                                                ? 'border-slate-600 text-white hover:border-white'
                                                : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-primary hover:text-primary'
                                        }`}
                                    >
                                        {tertiaryCtaLabel}
                                    </Link>
                                )}
                            </div>
                        )}

                        {showLiveStats && (
                            <div className="w-full max-w-4xl pt-10 border-t border-slate-200/70 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
                                {[
                                    { label: 'Enrolled Students', value: stats.totalStudents, sub: 'Active Academic Cohort' },
                                    { label: 'Faculty Members', value: stats.totalTeachers, sub: 'Dedicated Instructors' },
                                    { label: 'Class Programs', value: stats.totalClasses, sub: 'Academic Curriculums' },
                                ].map((s) => (
                                    <div
                                        key={s.label}
                                        style={cardStyleInfo.cardStyle}
                                        className={`border rounded-2xl p-5 text-center space-y-1.5 shadow-xs ${
                                            isDarkHero
                                                ? 'bg-slate-800/80 border-slate-700 text-white'
                                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                                        } ${cardStyleInfo.cardClassName}`}
                                    >
                                        <span className={`text-xs uppercase tracking-[0.2em] font-semibold block ${isDarkHero ? 'text-primary-light' : 'text-primary dark:text-primary-light'}`}>
                                            {s.label}
                                        </span>
                                        <p className="font-mono text-2xl sm:text-3xl font-semibold">
                                            {Number(s.value || 0).toLocaleString()}
                                        </p>
                                        <span className={`text-[11px] block ${isDarkHero ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                                            {s.sub}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}

                {(!hasLegacyContent || puck?.isEditing) && typeof ContentSlot === 'function' ? (
                    <ContentSlot minEmptyHeight={puck?.isEditing ? 72 : 0} collisionAxis="y" className="w-full flex flex-col gap-5" />
                ) : null}
            </div>
        </section>
    );
}

export const FeatureHighlightsBlock: ComponentConfig<any> = {
    label: 'Feature Highlights Grid',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        contentSlot: { type: 'slot' },
        eyebrow: { type: 'text', label: 'Legacy Eyebrow (optional)' },
        heading: { type: 'text', label: 'Legacy Section Heading (optional)' },
        description: { type: 'textarea', label: 'Legacy Description (optional)' },
        columnsDesktop: {
            type: 'select',
            label: 'Legacy Desktop Columns',
            options: [
                { label: '2 Columns', value: 2 },
                { label: '3 Columns', value: 3 },
                { label: '4 Columns', value: 4 },
            ],
        },
        columnsTablet: {
            type: 'select',
            label: 'Legacy Tablet Columns',
            options: [
                { label: '1 Column', value: 1 },
                { label: '2 Columns', value: 2 },
                { label: '3 Columns', value: 3 },
            ],
        },
        columnsMobile: {
            type: 'select',
            label: 'Legacy Mobile Columns',
            options: [
                { label: '1 Column', value: 1 },
                { label: '2 Columns', value: 2 },
            ],
        },
        cards: {
            type: 'array',
            label: 'Legacy Feature Cards (optional)',
            getItemSummary: (item: any) => item.title || 'Highlight',
            arrayFields: {
                tag: { type: 'text', label: 'Tag / Number' },
                title: { type: 'text', label: 'Card Title' },
                summary: { type: 'textarea', label: 'Card Summary' },
                href: { type: 'text', label: 'Optional Link Path' },
            },
        },
        bgColor: createColorPickerField('Section Background Color', ''),
        textColor: createColorPickerField('Section Text Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Section Tailwind Classes' },
    },
    defaultProps: {
        headerSlot: [
            { type: 'TailwindBadgePill', props: { text: 'Academic Pillars', variant: 'eyebrow', textAlignClass: 'text-center justify-center' } },
            { type: 'TailwindHeadingText', props: { tag: 'h2', eyebrow: '', text: 'Character, Scholarship & Innovation', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
            { type: 'TailwindTextBlock', props: { text: 'Structured programs built for modern academic excellence and holistic student growth.', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'max-w-2xl text-slate-600 dark:text-slate-400 leading-relaxed' } },
        ],
        contentSlot: [
            {
                type: 'TailwindFlexGridBox',
                props: {
                    columnsDesktop: 3,
                    columnsTablet: 2,
                    columnsMobile: 1,
                    gapClass: 'gap-5',
                    maxWidthClass: 'max-w-6xl mx-auto',
                    paddingClass: 'p-0',
                    col_0: [
                        {
                            type: 'TailwindCardBox',
                            props: {
                                content: [
                                    { type: 'TailwindBadgePill', props: { text: '01 • Academics', variant: 'eyebrow' } },
                                    { type: 'TailwindHeadingText', props: { tag: 'h3', eyebrow: '', text: 'Smart Classrooms & Labs', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                    { type: 'TailwindTextBlock', props: { text: 'Digital teaching aids, experimental labs, and structured assessments.', paddingClass: 'p-0' } },
                                ],
                                paddingClass: 'p-6',
                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                            },
                        },
                    ],
                    col_1: [
                        {
                            type: 'TailwindCardBox',
                            props: {
                                content: [
                                    { type: 'TailwindBadgePill', props: { text: '02 • Faculty', variant: 'eyebrow' } },
                                    { type: 'TailwindHeadingText', props: { tag: 'h3', eyebrow: '', text: 'Dedicated Advisors', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                    { type: 'TailwindTextBlock', props: { text: 'Mentors guiding every learner from enrollment through graduation.', paddingClass: 'p-0' } },
                                ],
                                paddingClass: 'p-6',
                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                            },
                        },
                    ],
                    col_2: [
                        {
                            type: 'TailwindCardBox',
                            props: {
                                content: [
                                    { type: 'TailwindBadgePill', props: { text: '03 • Campus Life', variant: 'eyebrow' } },
                                    { type: 'TailwindHeadingText', props: { tag: 'h3', eyebrow: '', text: 'Clubs & Athletics', fontFamilyClass: 'font-sans', fontSizeClass: 'text-base', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
                                    { type: 'TailwindTextBlock', props: { text: 'Debate, coding guilds, sports leagues, and campus residences.', paddingClass: 'p-0' } },
                                ],
                                paddingClass: 'p-6',
                                tailwindClasses: 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80',
                            },
                        },
                    ],
                },
            },
        ],
        eyebrow: '',
        heading: '',
        description: '',
        columnsDesktop: 3,
        columnsTablet: 2,
        columnsMobile: 1,
        cards: [],
    },
    render: ({ puck, headerSlot: HeaderSlot, contentSlot: ContentSlot, eyebrow, heading, description, columnsDesktop = 3, columnsTablet = 2, columnsMobile = 1, cards = [], bgColor = '', textColor = '', tailwindClasses = '' }: any) => {
        const site = useSafeTenantSite();
        const cardStyleInfo = useThemeCardStyle();
        const secStyle = resolveTailwindBoxStyle({ bgColor, textColor, tailwindClasses });
        const hasLegacyHeader = Boolean(eyebrow || heading || description);
        const hasLegacyCards = Array.isArray(cards) && cards.length > 0;
        return (
            <section ref={puck?.dragRef} className={`w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 py-14 sm:py-16 px-4 sm:px-6 lg:px-8 ${secStyle.className}`} style={secStyle.style}>
                <div className="max-w-6xl mx-auto space-y-8">
                    {hasLegacyHeader && (
                        <div className="text-center max-w-2xl mx-auto space-y-2">
                            {eyebrow && <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary block">{eyebrow}</span>}
                            {heading && <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">{heading}</h2>}
                            {description && <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{description}</p>}
                        </div>
                    )}
                    {(!hasLegacyHeader || puck?.isEditing) && typeof HeaderSlot === 'function' ? (
                        <HeaderSlot minEmptyHeight={puck?.isEditing ? 40 : 0} collisionAxis="y" className="flex flex-col gap-2 max-w-2xl mx-auto" />
                    ) : null}
                    {hasLegacyCards && (
                        <div className={`grid ${getResponsiveGridClass(columnsMobile, columnsTablet, columnsDesktop)} gap-5`}>
                            {cards.map((c: any, idx: number) => (
                                <div
                                    key={idx}
                                    style={cardStyleInfo.cardStyle}
                                    className={`bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 space-y-2.5 shadow-xs flex flex-col justify-between ${cardStyleInfo.cardClassName} ${cardStyleInfo.paddingClassName}`}
                                >
                                    <div className="space-y-2">
                                        {c.tag && <span className="text-xs uppercase tracking-[0.2em] font-semibold text-primary block">{c.tag}</span>}
                                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{c.title}</h3>
                                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{c.summary}</p>
                                    </div>
                                    {c.href && (
                                        <Link href={site.resolveHref(c.href)} className="pt-3 text-xs font-semibold text-primary inline-flex items-center gap-1 hover:underline">
                                            <span>Explore</span>
                                            <FiArrowRight className="w-3.5 h-3.5" />
                                        </Link>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    {(!hasLegacyCards || puck?.isEditing) && typeof ContentSlot === 'function' ? (
                        <ContentSlot minEmptyHeight={puck?.isEditing ? 80 : 0} collisionAxis="y" className="w-full flex flex-col gap-6" />
                    ) : null}
                </div>
            </section>
        );
    },
};

export const SplitShowcaseBlock: ComponentConfig<any> = {
    label: 'Split Feature Showcase',
    inline: true,
    fields: {
        leftSlot: { type: 'slot' },
        rightSlot: { type: 'slot' },
        imagePosition: {
            type: 'radio',
            label: 'Right Column Side (Swap Columns)',
            options: [
                { label: 'Right', value: 'right' },
                { label: 'Left', value: 'left' },
            ],
        },
        eyebrow: { type: 'text', label: 'Legacy Eyebrow (optional)' },
        title: { type: 'text', label: 'Legacy Heading (optional)' },
        body: { type: 'textarea', label: 'Legacy Body Text (optional)' },
        bulletPoints: { type: 'textarea', label: 'Legacy Bullet Points (optional)' },
        ctaLabel: { type: 'text', label: 'Legacy Button Label' },
        ctaHref: { type: 'text', label: 'Legacy Button Path' },
        imageUrl: createThemeImagePickerField('Legacy Image (Theme Library / URL)', 'https://...'),
        bgColor: createColorPickerField('Section Background Color', ''),
        textColor: createColorPickerField('Section Text Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Section Tailwind Classes' },
    },
    defaultProps: {
        leftSlot: [
            { type: 'TailwindBadgePill', props: { text: 'Campus Spotlight', variant: 'eyebrow' } },
            { type: 'TailwindHeadingText', props: { tag: 'h2', eyebrow: '', text: 'Modern Learning Environments', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
            { type: 'TailwindTextBlock', props: { text: 'Dedicated laboratories, digital libraries, and collaborative study commons engineered for deep academic engagement.', paddingClass: 'p-0' } },
            { type: 'TailwindChecklistItem', props: { text: 'Qualified subject specialist faculty' } },
            { type: 'TailwindChecklistItem', props: { text: 'Real-time guardian progress visibility' } },
            { type: 'TailwindChecklistItem', props: { text: 'Co-curricular societies and scholarships' } },
            { type: 'TailwindButton', props: { label: 'Explore Facilities', href: '/facilities', variant: 'primary', showArrow: true } },
        ],
        rightSlot: [
            { type: 'TailwindMediaBox', props: { imageUrl: '', alt: '{{schoolName}}', aspectClass: 'aspect-[16/10]' } },
        ],
        eyebrow: '',
        title: '',
        body: '',
        bulletPoints: '',
        ctaLabel: '',
        ctaHref: '/facilities',
        imageUrl: '',
        imagePosition: 'right',
    },
    render: ({ puck, leftSlot: LeftSlot, rightSlot: RightSlot, eyebrow, title, body, bulletPoints, ctaLabel, ctaHref, imageUrl, imagePosition = 'right', bgColor = '', textColor = '', tailwindClasses = '' }: any) => {
        const site = useSafeTenantSite();
        const cardStyleInfo = useThemeCardStyle();
        const secStyle = resolveTailwindBoxStyle({ bgColor, textColor, tailwindClasses });
        const bullets = (bulletPoints || '').split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
        const hasLegacyLeft = Boolean(eyebrow || title || body || bullets.length > 0 || ctaLabel);
        const hasLegacyRight = Boolean(imageUrl);
        return (
            <section ref={puck?.dragRef} className={`w-full bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 py-14 sm:py-16 px-4 sm:px-6 lg:px-8 ${secStyle.className}`} style={secStyle.style}>
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
                    <div className={`space-y-4 ${imagePosition === 'left' ? 'lg:order-2' : ''}`}>
                        {hasLegacyLeft && (
                            <div className="space-y-4">
                                {eyebrow && <span className="text-xs uppercase tracking-[0.2em] font-semibold text-primary block">{eyebrow}</span>}
                                {title && <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">{title}</h2>}
                                {body && <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{body}</p>}
                                {bullets.length > 0 && (
                                    <ul className="space-y-2 pt-1">
                                        {bullets.map((b: string, i: number) => (
                                            <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                                                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                                    <FiCheck className="w-3 h-3" />
                                                </span>
                                                <span>{b}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                {ctaLabel && (
                                    <div className="pt-2">
                                        <Link href={site.resolveHref(ctaHref || '/about')} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark transition-colors">
                                            <span>{ctaLabel}</span>
                                            <FiArrowRight className="w-3.5 h-3.5" />
                                        </Link>
                                    </div>
                                )}
                            </div>
                        )}
                        {(!hasLegacyLeft || puck?.isEditing) && typeof LeftSlot === 'function' ? (
                            <LeftSlot minEmptyHeight={puck?.isEditing ? 80 : 0} collisionAxis="y" className="flex flex-col gap-3" />
                        ) : null}
                    </div>

                    <div className={`space-y-4 ${imagePosition === 'left' ? 'lg:order-1' : ''}`}>
                        {hasLegacyRight && (
                            <div
                                style={cardStyleInfo.cardStyle}
                                className={`rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 aspect-[16/10] flex items-center justify-center shadow-xs ${cardStyleInfo.cardClassName}`}
                            >
                                <img draggable={false} src={imageUrl} alt={title || 'Showcase'} className="w-full h-full object-cover" />
                            </div>
                        )}
                        {(!hasLegacyRight || puck?.isEditing) && typeof RightSlot === 'function' ? (
                            <RightSlot minEmptyHeight={puck?.isEditing ? 80 : 0} collisionAxis="y" className="flex flex-col gap-4" />
                        ) : null}
                    </div>
                </div>
            </section>
        );
    },
};

export const AdmissionCtaBlock: ComponentConfig<any> = {
    label: 'Admission CTA Banner',
    inline: true,
    fields: {
        leftSlot: { type: 'slot' },
        rightSlot: { type: 'slot' },
        headline: { type: 'text', label: 'Headline (optional override)' },
        subtext: { type: 'textarea', label: 'Subtext (optional override)' },
        buttonLabel: { type: 'text', label: 'Primary Button Label' },
        styleVariant: {
            type: 'select',
            label: 'CTA Variant',
            options: [
                { label: 'Wide Banner', value: 'banner' },
                { label: 'Compact Highlight Card', value: 'card' },
                { label: 'Split Spotlight', value: 'split' },
            ],
        },
        hideWhenClosed: {
            type: 'radio',
            label: 'Hide When Admission Window Closed',
            options: [
                { label: 'Always Show', value: false },
                { label: 'Hide When Closed', value: true },
            ],
        },
        eyebrow: { type: 'text', label: 'Legacy Eyebrow (optional)' },
        heading: { type: 'text', label: 'Legacy Heading (optional)' },
        description: { type: 'textarea', label: 'Legacy Description (optional)' },
        primaryLabel: { type: 'text', label: 'Legacy Primary Button Label' },
        primaryHref: { type: 'text', label: 'Legacy Primary Button Path' },
        secondaryLabel: { type: 'text', label: 'Legacy Secondary Button Label' },
        secondaryHref: { type: 'text', label: 'Legacy Secondary Button Path' },
        bgColor: createColorPickerField('Banner Box Background', ''),
        textColor: createColorPickerField('Banner Box Text Color', ''),
        borderColor: createColorPickerField('Banner Box Border Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Section Tailwind Classes' },
    },
    defaultProps: {
        leftSlot: [
            { type: 'TailwindBadgePill', props: { text: 'Admissions Enrollment', variant: 'eyebrow' } },
            { type: 'TailwindHeadingText', props: { tag: 'h2', eyebrow: '', text: 'Begin Your Educational Journey With Us', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white tracking-tight' } },
            { type: 'TailwindTextBlock', props: { text: 'Submit admission applications online, upload documents, and track selection results seamlessly.', paddingClass: 'p-0' } },
        ],
        rightSlot: [
            { type: 'TailwindButton', props: { label: 'Apply Online', href: '/admission/apply', variant: 'primary', size: 'lg', showArrow: true } },
            { type: 'TailwindButton', props: { label: 'Admission Circulars', href: '/admission', variant: 'outline', size: 'lg' } },
        ],
        headline: '',
        subtext: '',
        buttonLabel: '',
        styleVariant: 'banner',
        hideWhenClosed: false,
        eyebrow: '',
        heading: '',
        description: '',
        primaryLabel: '',
        primaryHref: '/admission/apply',
        secondaryLabel: '',
        secondaryHref: '/admission',
    },
    render: (props: any) => <AdmissionCtaRenderer {...props} />,
};

function AdmissionCtaRenderer({
    puck,
    leftSlot: LeftSlot,
    rightSlot: RightSlot,
    headline = '',
    subtext = '',
    buttonLabel = '',
    styleVariant = 'banner',
    hideWhenClosed = false,
    eyebrow = '',
    heading = '',
    description = '',
    primaryLabel = '',
    primaryHref = '/admission/apply',
    secondaryLabel = '',
    secondaryHref = '/admission',
    bgColor = '',
    textColor = '',
    borderColor = '',
    tailwindClasses = '',
}: any) {
    const site = useSafeTenantSite();
    const cardStyleInfo = useThemeCardStyle();
    const boxStyle = resolveTailwindBoxStyle({ bgColor, textColor, borderColor, tailwindClasses });
    const statusUrl = site.isLive && site.getApiEndpoint ? site.getApiEndpoint('public/admission-status') : '';
    const preseeded = statusUrl ? getSyncedTenantPublicApiCache(statusUrl) : null;
    const [admissionState, setAdmissionState] = useState<any>(() => preseeded);

    useEffect(() => {
        if (!site.isLive || !statusUrl) return;
        const cached = getSyncedTenantPublicApiCache(statusUrl);
        if (cached) {
            setAdmissionState(cached);
            return;
        }
        let cancelled = false;
        fetchTenantPublicApiCached(statusUrl)
            .then((json) => {
                if (!cancelled && json) setAdmissionState(json);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [site.isLive, statusUrl]);

    const activeWindow = admissionState?.activeWindow || null;
    const hasOpenAdmission = Boolean(admissionState?.hasOpen || activeWindow?.status === 'open');
    if (site.isLive && !puck?.isEditing && hideWhenClosed && admissionState && !hasOpenAdmission) {
        return null;
    }

    const resolvedHeadline = headline || heading || '';
    const resolvedSubtext = subtext || description || '';
    const resolvedPrimaryLabel = buttonLabel || primaryLabel || '';
    const hasLegacyLeft = Boolean(eyebrow || resolvedHeadline || resolvedSubtext);
    const hasLegacyRight = Boolean(resolvedPrimaryLabel || secondaryLabel);
    const isCard = styleVariant === 'card';
    const isSplit = styleVariant === 'split';

    const statusBadgeText = activeWindow
        ? activeWindow.status === 'open'
            ? `Admissions Open${activeWindow.end_date ? ` • Ends ${new Date(activeWindow.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}`
            : `Upcoming: ${activeWindow.title}`
        : null;

    return (
        <section ref={puck?.dragRef} className="w-full bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 py-14 px-4 sm:px-6 lg:px-8">
            <div
                style={{ ...cardStyleInfo.cardStyle, ...boxStyle.style }}
                className={`${isCard ? 'max-w-3xl text-center flex-col items-center' : isSplit ? 'max-w-6xl grid grid-cols-1 lg:grid-cols-12 items-center' : 'max-w-6xl flex flex-col md:flex-row items-start md:items-center justify-between'} mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-12 gap-8 shadow-xs ${cardStyleInfo.cardClassName} ${boxStyle.className}`}
            >
                <div className={`space-y-3 w-full ${isCard ? 'max-w-xl mx-auto' : isSplit ? 'lg:col-span-7' : 'max-w-2xl'}`}>
                    {statusBadgeText && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                            {statusBadgeText}
                        </span>
                    )}
                    {hasLegacyLeft && (
                        <>
                            {eyebrow && <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary block">{eyebrow}</span>}
                            {resolvedHeadline && <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">{resolvedHeadline}</h2>}
                            {resolvedSubtext && <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{resolvedSubtext}</p>}
                        </>
                    )}
                    {(!hasLegacyLeft || puck?.isEditing) && typeof LeftSlot === 'function' ? (
                        <LeftSlot minEmptyHeight={puck?.isEditing ? 48 : 0} collisionAxis="y" className={`flex flex-col gap-2 ${isCard ? 'items-center' : ''}`} />
                    ) : null}
                </div>
                <div className={`${isSplit ? 'lg:col-span-5 lg:justify-end flex' : 'shrink-0'} w-full md:w-auto`}>
                    {hasLegacyRight && (
                        <div className={`flex flex-col sm:flex-row gap-3 mb-2 ${isCard ? 'justify-center' : ''}`}>
                            {resolvedPrimaryLabel && (
                                <Link href={site.resolveHref(sanitizeSafeUrl(primaryHref || '/admission/apply', '/admission/apply'))} className="inline-flex items-center justify-center px-6 py-3 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm text-center">
                                    {resolvedPrimaryLabel} &rarr;
                                </Link>
                            )}
                            {secondaryLabel && (
                                <Link href={site.resolveHref(sanitizeSafeUrl(secondaryHref || '/admission', '/admission'))} className="inline-flex items-center justify-center px-6 py-3 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-primary hover:text-primary rounded-xl text-xs sm:text-sm font-semibold text-center">
                                    {secondaryLabel}
                                </Link>
                            )}
                        </div>
                    )}
                    {(!hasLegacyRight || puck?.isEditing) && typeof RightSlot === 'function' ? (
                        <RightSlot minEmptyHeight={puck?.isEditing ? 44 : 0} collisionAxis="dynamic" className={`flex flex-wrap items-center gap-3 ${isCard ? 'justify-center' : ''}`} />
                    ) : null}
                </div>
            </div>
        </section>
    );
}

function createDynamicFeedBlock(opts: {
    label: string;
    endpoint: string;
    listKey: string;
    viewAllHref: string;
    viewAllText: string;
    defaultEyebrow: string;
    defaultHeading: string;
    defaultSubheading: string;
    defaultColumns: number;
    maxLimit?: number;
    extraFields?: Record<string, any>;
    extraDefaultProps?: Record<string, any>;
    sampleItems: any[];
    renderCard: (item: any, idx: number, site: any, cardStyleInfo: any, blockProps?: any) => React.ReactNode;
}): ComponentConfig<any> {
    return {
        label: opts.label,
        inline: true,
        fields: {
            headerSlot: { type: 'slot' },
            itemTemplate: { type: 'slot' },
            footerSlot: { type: 'slot' },
            customEndpoint: { type: 'text', label: 'API Route Override (blank = default endpoint)' },
            useItemTemplate: {
                type: 'radio',
                label: 'Card Layout Mode',
                options: [
                    { label: 'Theme / Built-in Card', value: false },
                    { label: 'Modular Item Slot Layers', value: true },
                ],
            },
            eyebrow: { type: 'text', label: 'Legacy Eyebrow Label (optional)' },
            heading: { type: 'text', label: 'Legacy Heading (optional)' },
            subheading: { type: 'textarea', label: 'Legacy Subheading (optional)' },
            layout: {
                type: 'select',
                label: 'Feed Layout',
                options: [
                    { label: 'Responsive Grid', value: 'grid' },
                    { label: 'Horizontal Carousel', value: 'carousel' },
                    { label: 'Compact List', value: 'compact-list' },
                    { label: 'Stacked List', value: 'list' },
                    { label: 'Compact Ticker Strip', value: 'ticker' },
                ],
            },
            limit: { type: 'number', label: `Max Items (1 - ${opts.maxLimit || 100})` },
            sort: {
                type: 'select',
                label: 'Sort Order',
                options: [
                    { label: 'Newest First (desc)', value: 'desc' },
                    { label: 'Oldest First (asc)', value: 'asc' },
                ],
            },
            ...(opts.extraFields || {}),
            columnsDesktop: {
                type: 'select',
                label: 'Desktop Columns',
                options: [
                    { label: '2 Columns', value: 2 },
                    { label: '3 Columns', value: 3 },
                    { label: '4 Columns', value: 4 },
                ],
            },
            showViewAll: {
                type: 'radio',
                label: 'Legacy View All Button (optional)',
                options: [
                    { label: 'Show', value: true },
                    { label: 'Hide', value: false },
                ],
            },
            bgColor: createColorPickerField('Section Background Color (Theme Shade / Custom)', ''),
            textColor: createColorPickerField('Section Text Color (Theme Shade / Custom)', ''),
            tailwindClasses: { type: 'text', label: 'Custom Section Tailwind Classes' },
        },
        defaultProps: {
            headerSlot: [
                {
                    type: 'TailwindBadgePill',
                    props: { text: opts.defaultEyebrow, variant: 'eyebrow' },
                },
                {
                    type: 'TailwindHeadingText',
                    props: {
                        tag: 'h2',
                        eyebrow: '',
                        text: opts.defaultHeading,
                        fontFamilyClass: 'font-sans',
                        fontSizeClass: 'text-2xl sm:text-3xl',
                        fontWeightClass: 'font-semibold',
                        paddingClass: 'p-0',
                        tailwindClasses: 'tracking-tight text-slate-900 dark:text-white',
                    },
                },
                {
                    type: 'TailwindTextBlock',
                    props: {
                        text: opts.defaultSubheading,
                        paddingClass: 'p-0',
                        tailwindClasses: 'text-slate-600 dark:text-slate-400 leading-relaxed',
                    },
                },
                {
                    type: 'TailwindActionGroup',
                    props: {
                        alignment: 'justify-start',
                        gapClass: 'gap-2',
                        content: [
                            {
                                type: 'TailwindButton',
                                props: {
                                    label: opts.viewAllText,
                                    href: opts.viewAllHref,
                                    variant: 'outline',
                                    size: 'sm',
                                    showArrow: true,
                                },
                            },
                        ],
                    },
                },
            ],
            itemTemplate: [],
            footerSlot: [],
            customEndpoint: '',
            useItemTemplate: false,
            eyebrow: '',
            heading: '',
            subheading: '',
            layout: 'grid',
            limit: opts.defaultColumns === 2 ? 4 : opts.defaultColumns,
            sort: 'desc',
            columnsDesktop: opts.defaultColumns,
            ...(opts.extraDefaultProps || {}),
            showViewAll: false,
            bgColor: '',
            textColor: '',
            tailwindClasses: '',
        },
        render: (allBlockProps: any) => {
            const { puck, headerSlot: HeaderSlot, itemTemplate: ItemTemplateSlot, footerSlot: FooterSlot, customEndpoint = '', useItemTemplate = false, eyebrow, heading, subheading, layout = 'grid', limit = 3, sort = 'desc', categoryId = '', columnsDesktop = 3, showViewAll = true, bgColor = '', textColor = '', tailwindClasses = '' } = allBlockProps;
            const site = useSafeTenantSite();
            const cardStyleInfo = useThemeCardStyle();
            const maxCap = opts.maxLimit || 100;
            const clampedLimit = Math.min(maxCap, Math.max(1, Number(limit) || (opts.defaultColumns === 2 ? 4 : opts.defaultColumns)));
            const normalizedSort = String(sort || '').toLowerCase() === 'asc' ? 'asc' : 'desc';
            const activeEndpoint = buildCanonicalFeedEndpoint(opts.endpoint, customEndpoint, {
                limit: clampedLimit,
                sort: normalizedSort,
                categoryId: opts.listKey === 'courses' ? categoryId : undefined,
                maxLimit: maxCap,
            });
            const resolvedApiUrl = site.isLive && site.getApiEndpoint && activeEndpoint
                ? site.getApiEndpoint(activeEndpoint)
                : '';

            const extractItems = (data: any) => {
                if (!data) return [];
                const list =
                    (Array.isArray(data.data) ? data.data : null) ||
                    data.payload?.[opts.listKey] ||
                    data.paylod?.[opts.listKey] ||
                    data[opts.listKey] ||
                    data.records ||
                    data.courses ||
                    [];
                return Array.isArray(list) ? list : [];
            };

            const initialCached = resolvedApiUrl ? getSyncedTenantPublicApiCache(resolvedApiUrl) : null;
            const [items, setItems] = useState<any[]>(() =>
                site.isLive ? (initialCached ? extractItems(initialCached) : []) : opts.sampleItems
            );
            const [loading, setLoading] = useState<boolean>(() => Boolean(site.isLive && !initialCached));

            useEffect(() => {
                if (!site.isLive || !resolvedApiUrl) return;
                const cached = getSyncedTenantPublicApiCache(resolvedApiUrl);
                if (cached) {
                    setItems(extractItems(cached));
                    setLoading(false);
                    return;
                }
                let cancelled = false;
                setLoading(true);
                fetchTenantPublicApiCached(resolvedApiUrl)
                    .then((data) => {
                        if (cancelled || !data) return;
                        setItems(extractItems(data));
                    })
                    .catch(() => {})
                    .finally(() => {
                        if (!cancelled) setLoading(false);
                    });
                return () => {
                    cancelled = true;
                };
            }, [site.isLive, resolvedApiUrl]);

            const visible = (site.isLive ? items : opts.sampleItems).slice(0, clampedLimit);
            const gridClass = getResponsiveGridClass(1, Math.min(2, columnsDesktop), columnsDesktop);
            const secStyle = resolveTailwindBoxStyle({ bgColor, textColor, tailwindClasses });
            const resolvedLayout =
                layout === 'ticker' || layout === 'list' || layout === 'carousel' || layout === 'compact-list'
                    ? layout
                    : 'grid';

            return (
                <section ref={puck?.dragRef} className={`w-full bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 py-14 sm:py-16 px-4 sm:px-6 lg:px-8 ${secStyle.className}`} style={secStyle.style}>
                    <div className="max-w-6xl mx-auto space-y-6">
                        {(eyebrow || heading || subheading || showViewAll) && (
                            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                                <div>
                                    {eyebrow && <span className="text-xs uppercase tracking-[0.25em] font-semibold text-primary block">{eyebrow}</span>}
                                    {heading && <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight mt-1">{heading}</h2>}
                                    {subheading && <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">{subheading}</p>}
                                </div>
                                {showViewAll && (
                                    <Link
                                        draggable={false}
                                        onClick={(e) => {
                                            if (puck?.isEditing) e.preventDefault();
                                        }}
                                        href={site.resolveHref(opts.viewAllHref)}
                                        className="inline-flex items-center justify-center border border-slate-300 dark:border-slate-700 hover:border-primary text-slate-800 dark:text-slate-200 hover:text-primary font-semibold px-4 py-2 rounded-xl text-xs shrink-0 self-start sm:self-auto"
                                    >
                                        {opts.viewAllText} &rarr;
                                    </Link>
                                )}
                            </div>
                        )}

                        {typeof HeaderSlot === 'function' ? (
                            <HeaderSlot minEmptyHeight={32} collisionAxis="y" className="flex flex-col gap-3" />
                        ) : null}

                        {loading ? (
                            <div className="py-10 flex justify-center"><div className="loader loader-sm" /></div>
                        ) : visible.length === 0 ? (
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
                                No items published at the moment.
                            </div>
                        ) : useItemTemplate && typeof ItemTemplateSlot === 'function' ? (
                            puck?.isEditing ? (
                                <div className="space-y-2">
                                    <div className="text-[11px] font-mono text-primary">
                                        Modular Item Template (Editing 1st record — repeats for {visible.length} live rows)
                                    </div>
                                    <CardRecordContext.Provider value={{ cardKey: opts.listKey, record: visible[0] || opts.sampleItems[0] || {} }}>
                                        <ItemTemplateSlot minEmptyHeight={80} collisionAxis="y" className="flex flex-col gap-3" />
                                    </CardRecordContext.Provider>
                                </div>
                            ) : (
                                <div className={`grid ${gridClass} gap-5`}>
                                    {visible.map((item: any, idx: number) => (
                                        <CardRecordContext.Provider key={item.id || idx} value={{ cardKey: opts.listKey, record: item }}>
                                            <ItemTemplateSlot minEmptyHeight={0} collisionAxis="y" className="flex flex-col h-full" />
                                        </CardRecordContext.Provider>
                                    ))}
                                </div>
                            )
                        ) : resolvedLayout === 'ticker' ? (
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-3 min-w-0">
                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0">
                                        {opts.defaultEyebrow}
                                    </span>
                                    {visible.map((item: any, idx: number) => (
                                        <Link
                                            key={item.id || idx}
                                            href={site.resolveHref(`${opts.viewAllHref}/${item.slug || item.id}`)}
                                            draggable={false}
                                            onClick={(e) => {
                                                if (puck?.isEditing) e.preventDefault();
                                            }}
                                            className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 hover:text-primary truncate transition-colors"
                                        >
                                            {idx > 0 ? ' • ' : ''}
                                            {item.title || item.name || 'Untitled'}
                                        </Link>
                                    ))}
                                </div>
                                <Link
                                    href={site.resolveHref(opts.viewAllHref)}
                                    draggable={false}
                                    onClick={(e) => {
                                        if (puck?.isEditing) e.preventDefault();
                                    }}
                                    className="text-xs font-semibold text-primary hover:underline shrink-0"
                                >
                                    {opts.viewAllText} &rarr;
                                </Link>
                            </div>
                        ) : resolvedLayout === 'carousel' ? (
                            <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                                {visible.map((item: any, idx: number) => (
                                    <div key={item.id || idx} className="min-w-[270px] sm:min-w-[310px] snap-start shrink-0">
                                        {opts.renderCard(item, idx, site, cardStyleInfo, allBlockProps)}
                                    </div>
                                ))}
                            </div>
                        ) : resolvedLayout === 'compact-list' ? (
                            <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                                {visible.map((item: any, idx: number) => (
                                    <div key={item.id || idx} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                        {opts.renderCard(item, idx, site, cardStyleInfo, { ...allBlockProps, compactRow: true })}
                                    </div>
                                ))}
                            </div>
                        ) : resolvedLayout === 'list' ? (
                            <div className="flex flex-col gap-3">
                                {visible.map((item: any, idx: number) => opts.renderCard(item, idx, site, cardStyleInfo, allBlockProps))}
                            </div>
                        ) : (
                            <div className={`grid ${gridClass} gap-5`}>
                                {visible.map((item: any, idx: number) => opts.renderCard(item, idx, site, cardStyleInfo, allBlockProps))}
                            </div>
                        )}

                        {typeof FooterSlot === 'function' ? (
                            <FooterSlot minEmptyHeight={28} collisionAxis="y" className="flex flex-col gap-3" />
                        ) : null}
                    </div>
                </section>
            );
        },
    };
}

export const DynamicNoticesBlock = createDynamicFeedBlock({
    label: 'Live Notices Feed',
    endpoint: 'notices?home=true',
    listKey: 'notices',
    viewAllHref: '/notices',
    viewAllText: 'All Notices',
    defaultEyebrow: 'Official Bulletin',
    defaultHeading: 'Administrative Notices & Circulars',
    defaultSubheading: 'Updates released by the registrar office and departments.',
    defaultColumns: 2,
    sampleItems: [
        { id: 1, title: 'Semester Examination Routine & Guidelines', description: 'Schedule and exam hall directives published for all grades.', is_pinned: true, published_date: new Date().toISOString() },
        { id: 2, title: 'Annual Science Fair Project Submission Open', description: 'Submit team rosters and abstracts before Friday.', is_pinned: false, published_date: new Date().toISOString() },
    ],
    renderCard: (item, idx) => <NoticeCard key={item.id || idx} notice={item} />,
});

export const DynamicEventsBlock = createDynamicFeedBlock({
    label: 'Live Events Grid',
    endpoint: 'events?home=true&limit=6',
    listKey: 'events',
    viewAllHref: '/events',
    viewAllText: 'Explore Events',
    defaultEyebrow: 'Campus Life',
    defaultHeading: 'Upcoming Campus Events',
    defaultSubheading: 'Symposiums, cultural showcases, and seminars.',
    defaultColumns: 3,
    sampleItems: [
        { id: 1, title: 'Annual Science & Robotics Expo', event_date: new Date(Date.now() + 86400000 * 5).toISOString(), location: 'Main Auditorium', is_applicable: true, interested_count: 42 },
        { id: 2, title: 'Inter-Department Debate Final', event_date: new Date(Date.now() + 86400000 * 11).toISOString(), location: 'Senate Hall', is_applicable: false, interested_count: 18 },
        { id: 3, title: 'Alumni Mentorship Summit', event_date: new Date(Date.now() + 86400000 * 16).toISOString(), location: 'Conference Wing', is_applicable: true, interested_count: 65 },
    ],
    renderCard: (item, idx) => <EventCard key={item.id || idx} event={item} />,
});

export const DynamicNewsBlock = createDynamicFeedBlock({
    label: 'Live Campus News Grid',
    endpoint: 'news?home=true',
    listKey: 'news',
    viewAllHref: '/news',
    viewAllText: 'All News',
    defaultEyebrow: 'Campus Journalism',
    defaultHeading: 'Latest Campus News & Articles',
    defaultSubheading: 'Student achievements, research milestones, and announcements.',
    defaultColumns: 3,
    sampleItems: [
        { id: 1, title: 'Inauguration of AI & Computing Research Studio', content: 'Students gain access to high-performance computing workstations.', created_at: new Date().toISOString() },
        { id: 2, title: 'Merit Scholarship Recipients Honored', content: 'Over forty scholars recognized for academic distinction.', created_at: new Date().toISOString() },
        { id: 3, title: 'Regional Sports Championship Trophy Secured', content: 'Campus athletics team finishes undefeated in regional finals.', created_at: new Date().toISOString() },
    ],
    renderCard: (item, idx) => <NewsCard key={item.id || idx} news={item} />,
});

export const DynamicTeachersBlock = createDynamicFeedBlock({
    label: 'Live Faculty Directory Grid',
    endpoint: 'teachers',
    listKey: 'teachers',
    viewAllHref: '/teachers',
    viewAllText: 'All Faculty',
    defaultEyebrow: 'Educators',
    defaultHeading: 'Distinguished Faculty Members',
    defaultSubheading: 'Experienced instructors committed to academic excellence.',
    defaultColumns: 4,
    sampleItems: [
        { id: 1, name: 'Dr. Farhana Rahman', designation: 'Professor, Physics' },
        { id: 2, name: 'Prof. Mahmud Hasan', designation: 'Head, Computer Science' },
        { id: 3, name: 'Nadia Karim', designation: 'Senior Lecturer, Mathematics' },
        { id: 4, name: 'Tariq Ahmed', designation: 'Assistant Professor, English' },
    ],
    renderCard: (item, idx) => <TeacherCard key={item.id || idx} teacher={item} />,
});

export const DynamicAwardsBlock = createDynamicFeedBlock({
    label: 'Live Awards Showcase',
    endpoint: 'awards',
    listKey: 'awards',
    viewAllHref: '/awards',
    viewAllText: 'View Awards',
    defaultEyebrow: 'Recognition',
    defaultHeading: 'Institutional Awards & Accreditations',
    defaultSubheading: 'Verified honors and regulatory distinctions.',
    defaultColumns: 4,
    sampleItems: [
        { id: 1, title: 'Best STEM Institution Award', awarded_by: 'Education Board', year: '2026' },
        { id: 2, title: 'Digital Campus Excellence', awarded_by: 'EdTech Council', year: '2025' },
        { id: 3, title: 'National Debate Champions', awarded_by: 'National Forum', year: '2025' },
        { id: 4, title: 'Green Campus Citation', awarded_by: 'Civic Authority', year: '2024' },
    ],
    renderCard: (item, idx) => <AwardCard key={item.id || idx} award={item} />,
});

export const DynamicClubsBlock = createDynamicFeedBlock({
    label: 'Live Clubs & Societies Grid',
    endpoint: 'clubs',
    listKey: 'clubs',
    viewAllHref: '/clubs',
    viewAllText: 'All Clubs',
    defaultEyebrow: 'Co-Curriculars',
    defaultHeading: 'Student Activity Clubs',
    defaultSubheading: 'Join guilds, sports clubs, and leadership societies.',
    defaultColumns: 3,
    sampleItems: [
        { id: 1, name: 'Robotics & AI Society', motto: 'Build the Future', description: 'Weekly hardware builds and coding sprints.' },
        { id: 2, name: 'Literary & Debate Club', motto: 'Speak with Clarity', description: 'Parliamentary debate and campus magazine.' },
        { id: 3, name: 'Science Explorers Guild', motto: 'Question Everything', description: 'Lab fairs and astronomy nights.' },
    ],
    renderCard: (item, idx) => <ClubCard key={item.id || idx} club={item} />,
});

function DynamicCourseItemCard({ course, site, cardStyleInfo, showPrice = true, showEnrollButton = true, compactRow = false }: any) {
  const { t: __t } = useTranslation('common');
    const storedCard = useStoredThemeCard('course', course, course ? `/courses/${course.slug || course.id}` : undefined);
    if (storedCard && !compactRow) return <>{storedCard}</>;
    const courseHref = site.resolveHref(`/courses/${course.slug || course.id}`);
    const thumbSrc = course.thumbnail_url ? sanitizeSafeUrl(course.thumbnail_url, '', { allowDataImage: true }) : '';
    const priceLabel = course.is_free || Number(course.price || 0) <= 0
        ? 'Free'
        : `${course.currency_symbol || course.currency_code || course.currency || 'BDT'} ${Number(course.price).toLocaleString()}`;

    if (compactRow) {
        return (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary">
                            {course.level || course.category || 'Course'}
                        </span>
                        {course.class_name && <span className="text-[11px] text-slate-500">{course.class_name}</span>}
                    </div>
                    <Link href={courseHref} className="text-sm font-semibold text-slate-900 dark:text-white hover:text-primary block truncate">
                        {course.title}
                    </Link>
                    {(course.primary_teacher_name || course.instructor_name) && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {__t("Instructor")}{":"}{' '}{course.primary_teacher_name || course.instructor_name}
                        </p>
                    )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                    {showPrice !== false && (
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{priceLabel}</span>
                    )}
                    {showEnrollButton !== false && (
                        <Link href={courseHref} className="px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold">
                            {__t("Enroll")} &rarr;
                        </Link>
                    )}
                </div>
            </div>
        );
    }

    return (
        <Link
            href={courseHref}
            style={cardStyleInfo.cardStyle}
            className={`group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col justify-between h-full ${cardStyleInfo.cardClassName}`}
        >
            <div>
                {thumbSrc && cardStyleInfo.showImages && (
                    <div className={`w-full ${cardStyleInfo.imageAspectClass} bg-slate-100 dark:bg-slate-800 overflow-hidden`}>
                        <img draggable={false} src={thumbSrc} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    </div>
                )}
                <div className={`p-5 space-y-2 ${cardStyleInfo.paddingClassName}`}>
                    <span className={`inline-block text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 border border-primary/20 bg-primary/10 text-primary ${cardStyleInfo.badgeClassName}`}>
                        {course.level || course.category || 'Course'}
                    </span>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white group-hover:text-primary transition-colors line-clamp-2">
                        {course.title}
                    </h3>
                    {(course.primary_teacher_name || course.instructor_name) && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {__t("Instructor")}{":"}{' '}{course.primary_teacher_name || course.instructor_name}
                        </p>
                    )}
                </div>
            </div>
            {(showPrice !== false || showEnrollButton !== false) && (
                <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
                    {showPrice !== false ? (
                        <span className="font-mono text-slate-900 dark:text-white">{priceLabel}</span>
                    ) : <span />}
                    {showEnrollButton !== false && (
                        <span className="text-primary">{__t("View Course")}{" →"}</span>
                    )}
                </div>
            )}
        </Link>
    );
}

export const DynamicCoursesBlock = createDynamicFeedBlock({
    label: 'Live Courses Catalog Grid',
    endpoint: 'courses?scope=public',
    listKey: 'courses',
    viewAllHref: '/courses',
    viewAllText: 'All Courses',
    defaultEyebrow: 'Learning Programs',
    defaultHeading: 'Featured Courses & Programs',
    defaultSubheading: 'Structured academic courses and skill tracks available for enrollment.',
    defaultColumns: 3,
    maxLimit: 50,
    extraFields: {
        categoryId: { type: 'text', label: 'Class / Subject ID Filter (optional)' },
        showPrice: {
            type: 'radio',
            label: 'Show Course Fee',
            options: [
                { label: 'Show Price', value: true },
                { label: 'Hide Price', value: false },
            ],
        },
        showEnrollButton: {
            type: 'radio',
            label: 'Show Enroll Action',
            options: [
                { label: 'Show Button', value: true },
                { label: 'Hide Button', value: false },
            ],
        },
    },
    extraDefaultProps: {
        categoryId: '',
        showPrice: true,
        showEnrollButton: true,
    },
    sampleItems: [
        { id: 1, title: 'Foundations of Higher Mathematics', slug: 'higher-math', level: 'Intermediate', price: 1500, currency: 'BDT', instructor_name: 'Nadia Karim' },
        { id: 2, title: 'Full-Stack Web & Algorithms', slug: 'fullstack-web', level: 'Beginner', price: 2400, currency: 'BDT', instructor_name: 'Prof. Mahmud Hasan' },
        { id: 3, title: 'Physics Problem Solving Lab', slug: 'physics-lab', level: 'Advanced', price: 1800, currency: 'BDT', instructor_name: 'Dr. Farhana Rahman' },
    ],
    renderCard: (course, idx, site, cardStyleInfo, blockProps) => (
        <DynamicCourseItemCard
            key={course.id || idx}
            course={course}
            site={site}
            cardStyleInfo={cardStyleInfo}
            showPrice={blockProps?.showPrice !== false}
            showEnrollButton={blockProps?.showEnrollButton !== false}
            compactRow={Boolean(blockProps?.compactRow)}
        />
    ),
});

export const RichTextSectionBlock: ComponentConfig<any> = {
    label: 'Rich Editorial Block',
    inline: true,
    fields: {
        itemsSlot: { type: 'slot' },
        eyebrow: { type: 'text', label: 'Legacy Eyebrow (optional)' },
        heading: { type: 'text', label: 'Legacy Heading (optional)' },
        content: { type: 'textarea', label: 'Legacy Body Content (optional)' },
        alignment: {
            type: 'radio',
            label: 'Alignment',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
            ],
        },
        bgColor: createColorPickerField('Background Color', ''),
        textColor: createColorPickerField('Text Color', ''),
        borderColor: createColorPickerField('Border Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        itemsSlot: [
            { type: 'TailwindBadgePill', props: { text: 'Institutional Overview', variant: 'eyebrow' } },
            { type: 'TailwindHeadingText', props: { tag: 'h2', eyebrow: '', text: 'Excellence Built on Discipline and Curiosity', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
            { type: 'TailwindTextBlock', props: { text: 'Write institutional announcements, policies, academic guides, or custom welcome narratives here.', paddingClass: 'p-0' } },
        ],
        eyebrow: '',
        heading: '',
        content: '',
        alignment: 'left',
        bgColor: '',
        textColor: '',
        borderColor: '',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const { itemsSlot: ItemsSlot, eyebrow, heading, content, alignment = 'left', bgColor = '', textColor = '', borderColor = '', tailwindClasses = '', puck } = props;
        const hasLegacy = Boolean(eyebrow || heading || content);
        const box = resolveTailwindBoxStyle({ bgColor, textColor, borderColor, tailwindClasses });
        return (
            <section ref={puck?.dragRef} style={box.style} className={`w-full py-12 px-4 sm:px-6 lg:px-8 ${box.className}`}>
                <div className={`max-w-4xl mx-auto space-y-3 ${alignment === 'center' ? 'text-center' : 'text-left'}`}>
                    {hasLegacy && (
                        <>
                            {eyebrow && <span className="text-xs uppercase tracking-[0.2em] font-semibold text-primary block">{eyebrow}</span>}
                            {heading && <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">{heading}</h2>}
                            {content && <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">{content}</p>}
                        </>
                    )}
                    {typeof ItemsSlot === 'function' ? (
                        <ItemsSlot minEmptyHeight={48} collisionAxis="y" className="flex flex-col gap-3" />
                    ) : null}
                </div>
            </section>
        );
    },
};

export const FaqItemBlock: ComponentConfig<any> = {
    label: 'FAQ Question Item',
    inline: true,
    fields: {
        question: { type: 'text', label: 'Question' },
        answer: { type: 'textarea', label: 'Answer' },
        defaultOpen: {
            type: 'radio',
            label: 'Expanded Initially',
            options: [
                { label: 'Closed', value: false },
                { label: 'Open', value: true },
            ],
        },
        bgColor: createColorPickerField('Card Background Color', ''),
        textColor: createColorPickerField('Card Text Color', ''),
        borderColor: createColorPickerField('Card Border Color', ''),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        question: 'How do students apply for admission online?',
        answer: 'Visit the Apply Online portal, fill out the student intake form, and submit required certificates digitally.',
        defaultOpen: false,
        bgColor: '',
        textColor: '',
        borderColor: '',
    },
    render: (props: any) => <FaqSingleItemRenderer {...props} />,
};

function FaqSingleItemRenderer({ puck, question, answer, defaultOpen = false, bgColor = '', textColor = '', borderColor = '', ...layoutProps }: any) {
  const { t: __t } = useTranslation('common');
    const [open, setOpen] = useState<boolean>(Boolean(defaultOpen));
    const cardStyleInfo = useThemeCardStyle();
    const box = resolveTailwindBoxStyle({ bgColor, textColor, borderColor });
    const wrapCls = resolveItemWrapperClasses(
        layoutProps,
        `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${cardStyleInfo.cardClassName} ${box.className}`
    );
    const isEditing = Boolean(puck?.isEditing);
    return (
        <div
            ref={puck?.dragRef}
            style={{ ...cardStyleInfo.cardStyle, ...box.style }}
            className={wrapCls}
        >
            <div
                onClick={isEditing ? undefined : () => setOpen((v) => !v)}
                className="w-full px-5 py-4 flex items-center justify-between text-left gap-4 cursor-pointer"
            >
                <span className="text-sm font-semibold text-slate-900 dark:text-white flex-1">
                    <InlinePuckText nodeId={puck?.id} propKey="question" rawValue={question || ''} isEditing={isEditing} placeholder={__t("FAQ Question")} />
                </span>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setOpen((v) => !v);
                    }}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    aria-label={__t("Toggle Answer")}
                >
                    <FiChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
            </div>
            {(open || isEditing) && (
                <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <InlinePuckText nodeId={puck?.id} propKey="answer" rawValue={answer || ''} isEditing={isEditing} multiline placeholder={__t("Write FAQ answer...")} />
                </div>
            )}
        </div>
    );
}

export const FaqAccordionBlock: ComponentConfig<any> = {
    label: 'FAQ Accordion',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        itemsSlot: { type: 'slot' },
        heading: { type: 'text', label: 'Legacy Section Heading (optional)' },
        items: {
            type: 'array',
            label: 'Legacy Questions (optional)',
            getItemSummary: (item: any) => item.question || 'FAQ',
            arrayFields: {
                question: { type: 'text', label: 'Question' },
                answer: { type: 'textarea', label: 'Answer' },
            },
        },
        bgColor: createColorPickerField('Section Background Color', ''),
        textColor: createColorPickerField('Section Text Color', ''),
        borderColor: createColorPickerField('Section Border Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        headerSlot: [
            { type: 'TailwindHeadingText', props: { tag: 'h2', eyebrow: '', text: 'Frequently Asked Questions', fontFamilyClass: 'font-sans', fontSizeClass: 'text-2xl sm:text-3xl', fontWeightClass: 'font-semibold', textAlignClass: 'text-center', selfAlignClass: 'self-center mx-auto', tailwindClasses: 'text-slate-900 dark:text-white' } },
        ],
        itemsSlot: [
            { type: 'FaqItemBlock', props: { question: 'How do students apply for admission online?', answer: 'Visit the Apply Online portal, fill out the student intake form, and submit required certificates digitally.', defaultOpen: true } },
            { type: 'FaqItemBlock', props: { question: 'Can guardians pay tuition fees online?', answer: 'Yes, invoices and monthly dues can be paid securely through the Pay Portal using enabled campus payment gateways.', defaultOpen: false } },
        ],
        heading: '',
        items: [],
        bgColor: '',
        textColor: '',
        borderColor: '',
        tailwindClasses: '',
    },
    render: ({ puck, headerSlot: HeaderSlot, itemsSlot: ItemsSlot, heading, items = [], bgColor = '', textColor = '', borderColor = '', tailwindClasses = '' }: any) => (
        <FaqAccordionRenderer puck={puck} HeaderSlot={HeaderSlot} ItemsSlot={ItemsSlot} heading={heading} items={items} bgColor={bgColor} textColor={textColor} borderColor={borderColor} tailwindClasses={tailwindClasses} />
    ),
};

function FaqAccordionRenderer({ puck, HeaderSlot, ItemsSlot, heading, items = [], bgColor = '', textColor = '', borderColor = '', tailwindClasses = '' }: any) {
    const [openIdx, setOpenIdx] = useState<number | null>(0);
    const cardStyleInfo = useThemeCardStyle();
    const box = resolveTailwindBoxStyle({ bgColor, textColor, borderColor, tailwindClasses });
    return (
        <section ref={puck?.dragRef} style={box.style} className={`w-full py-14 px-4 sm:px-6 lg:px-8 ${box.className}`}>
            <div className="max-w-4xl mx-auto space-y-6">
                {heading && <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white text-center">{heading}</h2>}
                {(!heading || puck?.isEditing) && typeof HeaderSlot === 'function' ? (
                    <HeaderSlot minEmptyHeight={puck?.isEditing ? 32 : 0} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
                {Array.isArray(items) && items.length > 0 && (
                    <div className="space-y-3">
                        {items.map((item: any, idx: number) => {
                            const open = openIdx === idx;
                            return (
                                <div
                                    key={idx}
                                    style={cardStyleInfo.cardStyle}
                                    className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${cardStyleInfo.cardClassName}`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setOpenIdx(open ? null : idx)}
                                        className="w-full px-5 py-4 flex items-center justify-between text-left gap-4 cursor-pointer"
                                    >
                                        <span className="text-sm font-semibold text-slate-900 dark:text-white">{item.question}</span>
                                        <FiChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                                    </button>
                                    {open && (
                                        <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
                                            {item.answer}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
                {(!(Array.isArray(items) && items.length > 0) || puck?.isEditing) && typeof ItemsSlot === 'function' ? (
                    <ItemsSlot minEmptyHeight={puck?.isEditing ? 48 : 0} collisionAxis="y" className="flex flex-col gap-3" />
                ) : null}
            </div>
        </section>
    );
}

export const ContactStripBlock: ComponentConfig<any> = {
    label: 'Campus Contact Strip',
    inline: true,
    fields: {
        leftSlot: { type: 'slot' },
        rightSlot: { type: 'slot' },
        heading: { type: 'text', label: 'Legacy Heading (optional)' },
        ctaLabel: { type: 'text', label: 'Legacy CTA Button Label (optional)' },
        bgColor: createColorPickerField('Strip Background Color', ''),
        textColor: createColorPickerField('Strip Text Color', ''),
        borderColor: createColorPickerField('Strip Border Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Section Tailwind Classes' },
    },
    defaultProps: {
        leftSlot: [
            { type: 'TailwindHeadingText', props: { tag: 'h3', eyebrow: '', text: 'Need Assistance? Contact Our Campus Office', fontFamilyClass: 'font-sans', fontSizeClass: 'text-lg sm:text-xl', fontWeightClass: 'font-semibold', paddingClass: 'p-0', tailwindClasses: 'text-slate-900 dark:text-white' } },
            {
                type: 'TailwindActionGroup',
                props: {
                    alignment: 'justify-start',
                    gapClass: 'gap-4',
                    content: [
                        { type: 'TailwindContactItem', props: { contactType: 'phone' } },
                        { type: 'TailwindContactItem', props: { contactType: 'email' } },
                        { type: 'TailwindContactItem', props: { contactType: 'address' } },
                    ],
                },
            },
        ],
        rightSlot: [
            { type: 'TailwindButton', props: { label: 'Send Inquiry', href: '/contact', variant: 'primary', size: 'md', showArrow: true } },
        ],
        heading: '',
        ctaLabel: '',
    },
    render: ({ puck, leftSlot: LeftSlot, rightSlot: RightSlot, heading, ctaLabel, bgColor = '', textColor = '', borderColor = '', tailwindClasses = '' }: any) => {
        const site = useSafeTenantSite();
        const cardStyleInfo = useThemeCardStyle();
        const boxStyle = resolveTailwindBoxStyle({ bgColor, textColor, borderColor, tailwindClasses });
        return (
            <section ref={puck?.dragRef} className="w-full py-12 px-4 sm:px-6 lg:px-8">
                <div
                    style={{ ...cardStyleInfo.cardStyle, ...boxStyle.style }}
                    className={`max-w-6xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${cardStyleInfo.cardClassName} ${boxStyle.className}`}
                >
                    <div className="space-y-3 flex-1">
                        {heading && (
                            <>
                                <h3 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">{heading}</h3>
                                <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-400">
                                    {site.phone && <span className="inline-flex items-center gap-1.5"><FiPhone className="text-primary" /> {site.phone}</span>}
                                    {site.email && <span className="inline-flex items-center gap-1.5"><FiMail className="text-primary" /> {site.email}</span>}
                                    {site.address && <span className="inline-flex items-center gap-1.5"><FiMapPin className="text-primary" /> {site.address}</span>}
                                </div>
                            </>
                        )}
                        {(!heading || puck?.isEditing) && typeof LeftSlot === 'function' ? (
                            <LeftSlot minEmptyHeight={puck?.isEditing ? 40 : 0} collisionAxis="y" className="flex flex-col gap-2" />
                        ) : null}
                    </div>
                    <div className="shrink-0 flex flex-wrap items-center gap-3">
                        {ctaLabel && (
                            <Link
                                draggable={false}
                                onClick={(e) => {
                                    if (puck?.isEditing) e.preventDefault();
                                }}
                                href={site.resolveHref('/contact')}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark shrink-0"
                            >
                                <span>{ctaLabel}</span>
                                <FiArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        )}
                        {(!ctaLabel || puck?.isEditing) && typeof RightSlot === 'function' ? (
                            <RightSlot minEmptyHeight={puck?.isEditing ? 36 : 0} collisionAxis="dynamic" className="flex flex-wrap items-center gap-2" />
                        ) : null}
                    </div>
                </div>
            </section>
        );
    },
};

export const ImageBannerBlock: ComponentConfig<any> = {
    label: 'Responsive Image Banner',
    inline: true,
    fields: {
        overlaySlot: { type: 'slot' },
        imageUrl: createThemeImagePickerField('Banner Image (Theme Library / URL)', 'https://...'),
        caption: { type: 'text', label: 'Legacy Caption (optional)' },
        height: {
            type: 'select',
            label: 'Height',
            options: [
                { label: 'Compact (220px)', value: 'h-56' },
                { label: 'Medium (340px)', value: 'h-80' },
                { label: 'Tall (440px)', value: 'h-[440px]' },
            ],
        },
        bgColor: createColorPickerField('Frame Background Color', ''),
        borderColor: createColorPickerField('Frame Border Color', ''),
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
    },
    defaultProps: {
        overlaySlot: [
            {
                type: 'TailwindHeadingText',
                props: {
                    tag: 'h3',
                    eyebrow: '',
                    text: 'Campus Life & Learning Spaces',
                    fontFamilyClass: 'font-sans',
                    fontSizeClass: 'text-base sm:text-lg',
                    fontWeightClass: 'font-semibold',
                    paddingClass: 'p-0',
                    textColor: '#ffffff',
                    tailwindClasses: 'text-white',
                },
            },
        ],
        imageUrl: '',
        caption: '',
        height: 'h-80',
        bgColor: '',
        borderColor: '',
        tailwindClasses: '',
    },
    render: ({ puck, overlaySlot: OverlaySlot, imageUrl, caption, height = 'h-80', bgColor = '', borderColor = '', tailwindClasses = '' }: any) => {
        const frame = resolveTailwindBoxStyle({ bgColor, borderColor, tailwindClasses });
        return (
            <section ref={puck?.dragRef} className="w-full py-8 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
                <div className={`w-full ${height} rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 relative flex items-center justify-center ${frame.className}`} style={frame.style}>
                    {imageUrl ? (
                        <img draggable={false} src={imageUrl} alt={caption || 'Banner'} className="w-full h-full object-cover" />
                    ) : (
                        <span className="text-xs font-medium text-slate-500">Add an Image URL in the right inspector</span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/70 to-transparent text-white space-y-2">
                        {caption && <div className="text-sm font-semibold">{caption}</div>}
                        {typeof OverlaySlot === 'function' ? (
                            <OverlaySlot minEmptyHeight={puck?.isEditing ? 24 : 0} collisionAxis="y" className="flex flex-col gap-2" />
                        ) : null}
                    </div>
                </div>
            </section>
        );
    },
};

export const DesktopAppDownloadBlock: ComponentConfig<any> = {
    label: 'Windows Desktop WebView (.exe) Download',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        featuresSlot: { type: 'slot' },
        actionsSlot: { type: 'slot' },
        downloadButtonLabel: { type: 'text', label: 'Download Button Label' },
        customTargetUrl: { type: 'text', label: 'Target Domain/URL Override (blank = Current Tenant Domain)' },
        customAppName: { type: 'text', label: 'Desktop Window Title Override (blank = School Name)' },
        alignment: {
            type: 'select',
            label: 'Layout Style',
            options: [
                { label: 'Split Card (Info Left / Download Box Right)', value: 'split' },
                { label: 'Centered Showcase', value: 'centered' },
            ],
        },
        showDomainBadge: {
            type: 'radio',
            label: 'Show Active Domain Badge',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        showPlatformNote: {
            type: 'radio',
            label: 'Show Windows Compatibility Note',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        bgColor: createColorPickerField('Card Background Color', ''),
        textColor: createColorPickerField('Text Color', ''),
        borderColor: createColorPickerField('Border Color', ''),
        accentColor: createColorPickerField('Button & Accent Color', 'var(--primary)'),
        tailwindClasses: { type: 'text', label: 'Custom Section Tailwind Classes' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        headerSlot: [
            { type: 'TailwindBadgePill', props: { text: 'Desktop App • Windows WebView', variant: 'eyebrow' } },
            {
                type: 'TailwindHeadingText',
                props: {
                    tag: 'h2',
                    eyebrow: '',
                    text: 'Download Desktop WebView App (.exe)',
                    fontFamilyClass: 'font-sans',
                    fontSizeClass: 'text-2xl sm:text-3xl',
                    fontWeightClass: 'font-semibold',
                    paddingClass: 'p-0',
                    tailwindClasses: 'text-slate-900 dark:text-white tracking-tight',
                },
            },
            {
                type: 'TailwindTextBlock',
                props: {
                    text: 'Launch this institutional portal as a dedicated Windows desktop window pre-configured for our domain—no address bar or browser clutter.',
                    paddingClass: 'p-0',
                },
            },
        ],
        featuresSlot: [
            { type: 'TailwindChecklistItem', props: { text: 'Direct launch into your active campus portal domain or subdomain' } },
            { type: 'TailwindChecklistItem', props: { text: 'Dedicated app window with isolated student & staff login session' } },
            { type: 'TailwindChecklistItem', props: { text: 'Ultra-lightweight (~12 KB) instant download for Windows 10 & 11' } },
        ],
        actionsSlot: [],
        downloadButtonLabel: 'Download Windows App (.exe)',
        customTargetUrl: '',
        customAppName: '',
        alignment: 'split',
        showDomainBadge: true,
        showPlatformNote: true,
        bgColor: '',
        textColor: '',
        borderColor: '',
        accentColor: 'var(--primary)',
        tailwindClasses: '',
    },
    render: (props: any) => <DesktopAppDownloadRenderer {...props} />,
};

function DesktopAppDownloadRenderer({
    puck,
    headerSlot: HeaderSlot,
    featuresSlot: FeaturesSlot,
    actionsSlot: ActionsSlot,
    downloadButtonLabel = 'Download Windows App (.exe)',
    customTargetUrl = '',
    customAppName = '',
    alignment = 'split',
    showDomainBadge = true,
    showPlatformNote = true,
    bgColor = '',
    textColor = '',
    borderColor = '',
    accentColor = 'var(--primary)',
    tailwindClasses = '',
    ...layoutProps
}: any) {
  const { t: __t } = useTranslation('common');
    const site = useSafeTenantSite();
    const cardStyleInfo = useThemeCardStyle();
    const isEditing = Boolean(puck?.isEditing);
    const [detectedOrigin, setDetectedOrigin] = useState<string>('');

    useEffect(() => {
        if (typeof window !== 'undefined' && window.location?.origin) {
            setDetectedOrigin(window.location.origin);
        }
    }, []);

    const slug = site.website?.slug || site.website?.subdomain || 'campus';
    const displayDomain =
        customTargetUrl ||
        site.website?.custom_domain ||
        (site.website?.subdomain ? `${site.website.subdomain}` : '') ||
        detectedOrigin.replace(/^https?:\/\//, '') ||
        `${slug}.localhost`;

    const buildDownloadHref = () => {
        if (!site.getApiEndpoint) return '#';
        const base = site.getApiEndpoint('download-exe');
        const params = new URLSearchParams();
        if (customTargetUrl && customTargetUrl.trim()) {
            params.set('url', customTargetUrl.trim());
        } else if (detectedOrigin && !site.website?.custom_domain_verified) {
            // Preserve active subdomain or custom host when accessed from a live tenant host
            try {
                const parsed = new URL(detectedOrigin);
                const hostNoPort = parsed.hostname.toLowerCase();
                if (hostNoPort !== 'localhost' && hostNoPort !== '127.0.0.1') {
                    params.set('url', detectedOrigin);
                }
            } catch { }
        }
        if (customAppName && customAppName.trim()) {
            params.set('name', customAppName.trim());
        }
        const qs = params.toString();
        return qs ? `${base}?${qs}` : base;
    };

    const downloadHref = buildDownloadHref();
    const box = resolveTailwindBoxStyle({ bgColor, textColor, borderColor, tailwindClasses });
    const wrapCls = resolveItemWrapperClasses(layoutProps, 'w-full py-12 px-4 sm:px-6 lg:px-8');
    const isCentered = alignment === 'centered';

    return (
        <section ref={puck?.dragRef} className={wrapCls}>
            <div
                style={{ ...cardStyleInfo.cardStyle, ...box.style }}
                className={`max-w-6xl mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-sm ${
                    isCentered ? 'flex flex-col items-center text-center gap-6' : 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center'
                } ${cardStyleInfo.cardClassName} ${box.className}`}
            >
                <div className={isCentered ? 'max-w-2xl space-y-4 w-full' : 'lg:col-span-7 space-y-4'}>
                    {typeof HeaderSlot === 'function' ? (
                        <HeaderSlot minEmptyHeight={isEditing ? 48 : 0} collisionAxis="y" className="flex flex-col gap-3" />
                    ) : null}
                    {typeof FeaturesSlot === 'function' ? (
                        <FeaturesSlot minEmptyHeight={isEditing ? 36 : 0} collisionAxis="y" className="grid grid-cols-1 gap-2 pt-1" />
                    ) : null}
                </div>

                <div
                    className={
                        isCentered
                            ? 'w-full max-w-lg rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-6 space-y-4'
                            : 'lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-6 space-y-4'
                    }
                >
                    <div className="flex items-center gap-3">
                        <div
                            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0"
                            style={{ backgroundColor: accentColor || 'var(--primary)' }}
                        >
                            <FiMonitor className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 text-left">
                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {customAppName || site.schoolName}
                            </p>
                            {showDomainBadge && (
                                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                                    <FiGlobe className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{displayDomain}</span>
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <a
                            href={isEditing ? undefined : downloadHref}
                            download={isEditing ? undefined : `${slug}-Desktop-App.exe`}
                            onClick={(e) => {
                                if (isEditing || downloadHref === '#') {
                                    e.preventDefault();
                                }
                            }}
                            style={{ backgroundColor: accentColor || 'var(--primary)' }}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl text-white text-xs sm:text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                        >
                            <FiDownload className="w-4 h-4 shrink-0" />
                            <span>
                                <InlinePuckText
                                    nodeId={puck?.id}
                                    propKey="downloadButtonLabel"
                                    rawValue={downloadButtonLabel}
                                    isEditing={isEditing}
                                    placeholder={__t("Download Windows App (.exe)")}
                                />
                            </span>
                        </a>
                        {typeof ActionsSlot === 'function' ? (
                            <ActionsSlot minEmptyHeight={isEditing ? 28 : 0} collisionAxis="dynamic" className="flex flex-wrap items-center gap-2" />
                        ) : null}
                    </div>

                    {showPlatformNote && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 text-left leading-relaxed">
                            {__t("Runs on Windows 10 / 11 (x64 & x86) using built-in Microsoft Edge / Chromium WebView. Double-click the downloaded")}{' '}
                            <code className="font-mono text-[10px] px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800">.exe</code> {__t("to open directly.")}</p>
                    )}
                </div>
            </div>
        </section>
    );
}

export const SpacerDivider: ComponentConfig<any> = {
    label: 'Spacer & Divider',
    inline: true,
    fields: {
        size: {
            type: 'select',
            label: 'Spacing',
            options: [
                { label: 'Small (16px)', value: 'py-2' },
                { label: 'Medium (32px)', value: 'py-4' },
                { label: 'Large (64px)', value: 'py-8' },
            ],
        },
        showLine: {
            type: 'radio',
            label: 'Show Divider Line',
            options: [
                { label: 'Yes', value: true },
                { label: 'No', value: false },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: { size: 'py-4', showLine: true },
    render: (props: any) => {
        const { size = 'py-4', showLine = true, puck } = props;
        const wrapCls = resolveItemWrapperClasses(props, `max-w-6xl mx-auto px-4 ${size} min-h-[24px]`);
        return (
            <div ref={puck?.dragRef} className={wrapCls || `w-full max-w-6xl mx-auto px-4 ${size} min-h-[24px]`}>
                {showLine && <hr className="border-slate-200 dark:border-slate-800" />}
            </div>
        );
    },
};
