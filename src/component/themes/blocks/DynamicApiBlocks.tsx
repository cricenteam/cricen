'use client';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ComponentConfig } from '@puckeditor/core';
import { FiArrowLeft, FiArrowRight, FiChevronDown, FiDatabase, FiSearch } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle, useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { renderStoredThemeCard } from 'src/component/themes/cardBridge';
import { CardRecordContext } from 'src/component/themes/CardRecordContext';
import { useSafeHomeRouteParams } from 'src/component/themes/TenantRouteParamsContext';
import { getApiSourceSpec, TENANT_API_DATA_SOURCES } from 'src/lib/themes/apiDataSources';
import {
    buildCanonicalFeedEndpoint,
    fetchTenantPublicApiCached,
    formatBoundValue,
    getSyncedTenantPublicApiCache,
    resolveJsonPath,
} from 'src/lib/themes/liveApiFetchCache';
import {
    BORDER_WIDTH_OPTIONS,
    FONT_FAMILY_OPTIONS,
    PADDING_OPTIONS,
    RADIUS_OPTIONS,
    resolveTailwindBoxStyle,
    SHADOW_OPTIONS,
    TAILWIND_BOX_FIELDS,
} from 'src/lib/puck/tailwindStyleHelpers';
import { createApiFieldPickerField, createColorPickerField } from 'src/component/themes/puckFields';
import useTranslation from 'next-translate/useTranslation';

function useTenantApiHelper() {
    const ctx = useContext<any>(TenantWebsiteContext);
    const resolveHref = (path: string) => {
        if (!path) return '#';
        if (path.startsWith('http://') || path.startsWith('https://')) return path;
        if (ctx?.tenantUrl) return ctx.tenantUrl(path);
        return path;
    };
    const buildApiUrl = (endpoint: string) => {
        const clean = String(endpoint || '').replace(/^\/+/, '');
        if (ctx?.getApiEndpoint) return ctx.getApiEndpoint(clean);
        return null;
    };
    return {
        isLive: Boolean(ctx && ctx.getApiEndpoint),
        schoolName: ctx?.website?.name || ctx?.websiteSettings?.school_name || 'Campus Portal',
        domain: ctx?.website?.domain || ctx?.website?.slug || '',
        buildApiUrl,
        resolveHref,
    };
}

function interpolateItemField(templateOrField: string | undefined, item: Record<string, any>): string {
    if (!templateOrField || !item) return '';
    const trimmed = String(templateOrField).trim();
    if (!trimmed) return '';
    if (trimmed.includes('{{')) {
        return trimmed.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key) => {
            const val = resolveJsonPath(item, key);
            return val === null || val === undefined ? '' : formatBoundValue(val);
        });
    }
    const val = resolveJsonPath(item, trimmed);
    if (val === null || val === undefined) return '';
    if (typeof val === 'boolean') return val ? trimmed.replace(/^is_/, '').toUpperCase() : '';
    return formatBoundValue(val);
}

function extractListFromApiJson(data: any, preferredKey?: string): any[] {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    const keysToTry = [
        preferredKey,
        'items',
        'gallery',
        'records',
        'notices',
        'events',
        'news',
        'courses',
        'teachers',
        'designations',
        'departments',
        'classes',
        'expenses',
        'circulars',
        'results',
        'academic_subjects',
        'assignments',
        'semesters',
        'sessions',
        'sections',
        'awards',
        'clubs',
        'clubNews',
        'facilities',
        'hostels',
        'infrastructure',
        'collaborations',
        'abouts',
        'board_members',
        'histories',
        'missions',
        'visions',
        'milestones',
        'faqs',
        'policies',
        'campus_data',
        'alumni',
        'books',
    ].filter(Boolean) as string[];

    for (const k of keysToTry) {
        if (Array.isArray(data.payload?.[k])) return data.payload[k];
        if (Array.isArray(data.paylod?.[k])) return data.paylod[k];
        if (Array.isArray(data[k])) return data[k];
    }
    for (const singleKey of ['stats', 'settings', 'announcement', 'record']) {
        const obj = data.payload?.[singleKey] || data[singleKey];
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
            return [obj];
        }
    }
    for (const container of [data.payload, data.paylod, data]) {
        if (container && typeof container === 'object') {
            for (const v of Object.values(container)) {
                if (Array.isArray(v)) return v;
            }
        }
    }
    return [];
}

function formatMetaValue(val: any): string {
    if (!val) return '';
    const s = String(val);
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
        const d = new Date(s);
        if (!Number.isNaN(d.getTime())) {
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        }
    }
    return s;
}

export const DynamicApiCollectionBlock: ComponentConfig<any> = {
    label: 'DB API Live Data Collection (Customizable)',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        itemTemplate: { type: 'slot' },
        footerSlot: { type: 'slot' },
        sourceKey: {
            type: 'select',
            label: 'DB API Data Source',
            options: [
                ...TENANT_API_DATA_SOURCES.map((s) => ({ label: `${s.label} (/api/.../${s.endpoint})`, value: s.key })),
                { label: 'Custom API Endpoint', value: 'custom' },
            ],
        },
        customEndpoint: { type: 'text', label: 'Custom Endpoint (if Custom selected, e.g. notices?home=true)' },
        customResponseKey: { type: 'text', label: 'Custom Response Array Key (optional)' },
        eyebrow: { type: 'text', label: 'Legacy Section Eyebrow (optional)' },
        heading: { type: 'text', label: 'Legacy Section Heading (optional)' },
        subheading: { type: 'textarea', label: 'Legacy Section Subheading (optional)' },
        layoutMode: {
            type: 'select',
            label: 'Structure / Layout',
            options: [
                { label: 'Responsive Cards Grid', value: 'grid' },
                { label: 'Modular Custom Item Template (Drag Inner Layers)', value: 'slot' },
                { label: 'Horizontal Stacked List', value: 'list' },
                { label: 'Clean Data Table', value: 'table' },
                { label: 'Accordion FAQ Style', value: 'accordion' },
                { label: 'Timeline Entries', value: 'timeline' },
                { label: 'Photo Gallery Cards', value: 'gallery' },
            ],
        },
        limit: { type: 'number', label: 'Max Items to Display' },
        sort: {
            type: 'select',
            label: 'Sort Direction',
            options: [
                { label: 'Newest First (desc)', value: 'desc' },
                { label: 'Oldest First (asc)', value: 'asc' },
            ],
        },
        enableSearch: {
            type: 'radio',
            label: 'Show Live Search Box',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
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
        titleField: createApiFieldPickerField('Title Field or {{template}}', 'sourceKey', 'blank = auto'),
        subtitleField: createApiFieldPickerField('Subtitle Field or {{template}}', 'sourceKey', 'blank = auto'),
        descriptionField: createApiFieldPickerField('Description Field or {{template}}', 'sourceKey', 'blank = auto'),
        imageField: createApiFieldPickerField('Image URL Field', 'sourceKey', 'blank = auto'),
        badgeField: createApiFieldPickerField('Badge Field', 'sourceKey', 'blank = auto'),
        metaField: createApiFieldPickerField('Date / Meta Field', 'sourceKey', 'blank = auto'),
        linkPrefix: { type: 'text', label: 'Item Detail Link Prefix (e.g. /notices)' },
        linkSlugField: createApiFieldPickerField('Item Link Param Field', 'sourceKey', 'e.g. slug or id'),
        ctaLabel: { type: 'text', label: 'Card Link Text' },
        viewAllHref: { type: 'text', label: 'Legacy View-All Path (optional)' },
        viewAllLabel: { type: 'text', label: 'Legacy View-All Label' },
        cardBgColor: createColorPickerField('Card Background Color (Theme Shade / Custom)', ''),
        cardTextColor: createColorPickerField('Card Text Color (Theme Shade / Custom)', ''),
        cardBorderColor: createColorPickerField('Card Border Color (Theme Shade / Custom)', ''),
        cardRadiusClass: { type: 'select', label: 'Card Corner Radius', options: RADIUS_OPTIONS },
        cardShadowClass: { type: 'select', label: 'Card Shadow', options: SHADOW_OPTIONS },
        cardPaddingClass: { type: 'select', label: 'Card Padding', options: PADDING_OPTIONS },
        cardTailwindClasses: { type: 'text', label: 'Card Custom Tailwind Classes' },
        ...TAILWIND_BOX_FIELDS,
    },
    defaultProps: {
        headerSlot: [],
        itemTemplate: [],
        footerSlot: [],
        sourceKey: 'notices',
        customEndpoint: '',
        customResponseKey: '',
        eyebrow: '',
        heading: '',
        subheading: '',
        layoutMode: 'grid',
        limit: 12,
        enableSearch: true,
        columnsDesktop: 3,
        columnsTablet: 2,
        columnsMobile: 1,
        titleField: '',
        subtitleField: '',
        descriptionField: '',
        imageField: '',
        badgeField: '',
        metaField: '',
        linkPrefix: '',
        linkSlugField: '',
        ctaLabel: 'View Details',
        viewAllHref: '',
        viewAllLabel: '',
        cardBgColor: '',
        cardTextColor: '',
        cardBorderColor: '',
        cardRadiusClass: 'rounded-2xl',
        cardShadowClass: 'shadow-xs',
        cardPaddingClass: 'p-5',
        cardTailwindClasses: '',
        paddingClass: 'py-12 px-4 sm:px-6 lg:px-8',
        maxWidthClass: 'max-w-6xl mx-auto',
        tailwindClasses: '',
    },
    render: (props: any) => <DynamicApiCollectionRenderer {...props} />,
};

const SOURCE_TO_CARD_KEY: Record<string, string> = {
    notices: 'notice',
    news: 'news',
    events: 'event',
    teachers: 'teacher',
    awards: 'award',
    clubs: 'club',
    club_news: 'club_news',
    'club-news': 'club_news',
    admissions: 'admission',
    courses: 'course',
    departments: 'department',
    classes: 'class',
    subjects: 'subject',
    facilities: 'facility',
    hostels: 'hostel',
    board_members: 'board_member',
    alumni: 'alumni',
};

function DynamicApiCollectionRenderer(props: any) {
  const { t: __t } = useTranslation('common');
    const api = useTenantApiHelper();
    const themeCard = useThemeCardStyle();
    const { findCardByKey } = useTenantTheme();
    const spec = useMemo(() => getApiSourceSpec(props.sourceKey), [props.sourceKey]);
    const mappedCardKey = SOURCE_TO_CARD_KEY[props.sourceKey] || '';
    const storedCardTemplate = useMemo(
        () => (mappedCardKey && !props.titleField && !props.descriptionField ? findCardByKey(mappedCardKey) : null),
        [mappedCardKey, props.titleField, props.descriptionField, findCardByKey]
    );
    const rawEndpoint = props.sourceKey === 'custom'
        ? (props.customEndpoint || 'notices')
        : (spec?.endpoint || 'notices');
    const endpoint = buildCanonicalFeedEndpoint(rawEndpoint, null, {
        limit: props.limit ?? 24,
        sort: props.sort ?? 'desc',
    });
    const responseKey = props.customResponseKey || spec?.responseKey;
    const preseededUrl = api.buildApiUrl(endpoint) || api.buildApiUrl(rawEndpoint);
    const initialCached = preseededUrl ? getSyncedTenantPublicApiCache(preseededUrl) : null;

    const [items, setItems] = useState<any[]>(() =>
        initialCached ? extractListFromApiJson(initialCached, responseKey) : (api.isLive ? [] : (spec?.sampleItems || []))
    );
    const [loading, setLoading] = useState<boolean>(() => Boolean(api.isLive && !initialCached));
    const [search, setSearch] = useState('');
    const [openAccordionIdx, setOpenAccordionIdx] = useState<number | null>(0);
    const [fetchError, setFetchError] = useState('');

    useEffect(() => {
        const url = api.buildApiUrl(endpoint);
        if (!url) {
            setItems(spec?.sampleItems || []);
            setLoading(false);
            return;
        }
        const cached = getSyncedTenantPublicApiCache(url) || (preseededUrl ? getSyncedTenantPublicApiCache(preseededUrl) : null);
        if (cached) {
            setItems(extractListFromApiJson(cached, responseKey));
            setLoading(false);
            return;
        }
        let cancelled = false;
        setLoading(true);
        setFetchError('');
        fetchTenantPublicApiCached(url)
            .then((data) => {
                if (cancelled) return;
                const list = extractListFromApiJson(data, responseKey);
                setItems(list);
            })
            .catch((err) => {
                if (!cancelled) {
                    setFetchError(err?.message || 'Unable to load records');
                    setItems([]);
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [api.isLive, api.domain, endpoint, preseededUrl, responseKey, spec]);

    const titleField = props.titleField || spec?.defaultTitleField || 'title';
    const subtitleField = props.subtitleField || spec?.defaultSubtitleField || '';
    const descField = props.descriptionField || spec?.defaultDescriptionField || 'description';
    const imageField = props.imageField || spec?.defaultImageField || '';
    const badgeField = props.badgeField || spec?.defaultBadgeField || '';
    const metaField = props.metaField || spec?.defaultMetaField || '';
    const linkPrefix = props.linkPrefix !== undefined && props.linkPrefix !== '' ? props.linkPrefix : (spec?.defaultLinkPrefix || '');
    const linkSlugField = props.linkSlugField || spec?.defaultLinkSlugField || 'slug';

    const sourceRows = api.isLive ? items : (spec?.sampleItems || []);
    const filteredRows = useMemo(() => {
        const q = search.trim().toLowerCase();
        const sliced = !q
            ? sourceRows
            : sourceRows.filter((item: any) => JSON.stringify(item).toLowerCase().includes(q));
        return sliced.slice(0, Math.max(1, Number(props.limit) || 12));
    }, [sourceRows, search, props.limit]);

    const secOuter = resolveTailwindBoxStyle({
        bgColor: props.bgColor,
        bgGradient: props.bgGradient,
        bgImageUrl: props.bgImageUrl,
        textColor: props.textColor,
        borderColor: props.borderColor,
        borderWidthClass: props.borderWidthClass,
        borderRadiusClass: props.borderRadiusClass,
        shadowClass: props.shadowClass,
        marginClass: props.marginClass,
        tailwindClasses: props.tailwindClasses,
    }, 'w-full');

    const cardBox = resolveTailwindBoxStyle({
        bgColor: props.cardBgColor,
        textColor: props.cardTextColor,
        borderColor: props.cardBorderColor,
        borderRadiusClass: props.cardRadiusClass || 'rounded-2xl',
        shadowClass: props.cardShadowClass || 'shadow-xs',
        paddingClass: props.cardPaddingClass || 'p-5',
        tailwindClasses: props.cardTailwindClasses,
    }, `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 transition-all ${themeCard.cardClassName}`);

    const colsDesktop = Math.max(1, Math.min(4, Number(props.columnsDesktop) || 3));
    const colsTablet = Math.max(1, Math.min(3, Number(props.columnsTablet) || 2));
    const colsMobile = Math.max(1, Math.min(2, Number(props.columnsMobile) || 1));
    const mCls = colsMobile === 2 ? 'grid-cols-2' : 'grid-cols-1';
    const tCls = colsTablet === 1 ? 'sm:grid-cols-1' : colsTablet === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
    const dCls = colsDesktop === 1 ? 'lg:grid-cols-1' : colsDesktop === 2 ? 'lg:grid-cols-2' : colsDesktop === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3';

    const displayHeading = props.heading || '';
    const displaySub = props.subheading || '';
    const HeaderSlot = props.headerSlot;
    const ItemTemplateSlot = props.itemTemplate;
    const FooterSlot = props.footerSlot;
    const isEditing = Boolean(props.puck?.isEditing);

    const buildItemHref = (item: any) => {
        if (!linkPrefix) return null;
        const param = item?.[linkSlugField] || item?.slug || item?.id;
        if (!param) return null;
        return api.resolveHref(`${linkPrefix.replace(/\/$/, '')}/${param}`);
    };

    return (
        <section ref={props.puck?.dragRef} className={secOuter.className} style={secOuter.style}>
            <div className={`w-full ${props.maxWidthClass || 'max-w-6xl mx-auto'} ${props.paddingClass || 'py-10 px-4 sm:px-6 lg:px-8'} space-y-6`}>
                {typeof HeaderSlot === 'function' ? (
                    <HeaderSlot minEmptyHeight={28} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
                {(displayHeading || props.eyebrow || props.enableSearch || props.viewAllHref) && (
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
                        {(props.eyebrow || displayHeading || displaySub) ? (
                            <div className="space-y-1">
                                {props.eyebrow && (
                                    <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-primary block">
                                        {props.eyebrow}
                                    </span>
                                )}
                                {displayHeading && (
                                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">{displayHeading}</h2>
                                )}
                                {displaySub && (
                                    <p className="text-xs sm:text-sm opacity-80 max-w-2xl">{displaySub}</p>
                                )}
                            </div>
                        ) : <div />}

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                            {props.enableSearch && (
                                <div className="relative w-full sm:w-64">
                                    <FiSearch className="w-3.5 h-3.5 opacity-50 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder={__t("Filter records...")}
                                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-primary"
                                    />
                                </div>
                            )}
                            {props.viewAllHref && (
                                <Link
                                    draggable={false}
                                    onClick={(e) => {
                                        if (props.puck?.isEditing) e.preventDefault();
                                    }}
                                    href={api.resolveHref(props.viewAllHref)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-primary hover:text-primary transition-colors"
                                >
                                    <span>{props.viewAllLabel || 'View All'}</span>
                                    <FiArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            )}
                        </div>
                    </div>
                )}

                {loading ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2">
                        <div className="loader loader-sm" />
                        <span className="text-xs opacity-60">{__t("Fetching")}{' '}{endpoint} {__t("from database...")}</span>
                    </div>
                ) : fetchError ? (
                    <div className="p-6 rounded-2xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                        <FiDatabase />
                        <span>API Notice ({endpoint}): {fetchError}</span>
                    </div>
                ) : filteredRows.length === 0 ? (
                    <div className="p-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 text-center text-xs text-slate-500">
                        {__t("No records found for this query.")}</div>
                ) : props.layoutMode === 'slot' && typeof ItemTemplateSlot === 'function' ? (
                    isEditing ? (
                        <div className="space-y-2">
                            <div className="text-[11px] font-mono text-primary dark:text-primary-light px-1">
                                Modular Repeat Item Slot (Previewing 1st record from &quot;{endpoint}&quot; — repeats across all {filteredRows.length} items)
                            </div>
                            <CardRecordContext.Provider
                                value={{
                                    cardKey: mappedCardKey || 'custom',
                                    record: filteredRows[0] || spec?.sampleItems?.[0] || {},
                                    linkHref: buildItemHref(filteredRows[0]) || undefined,
                                }}
                            >
                                <ItemTemplateSlot minEmptyHeight={96} collisionAxis="y" className="flex flex-col gap-3" />
                            </CardRecordContext.Provider>
                        </div>
                    ) : (
                        <div className={`grid ${mCls} ${tCls} ${dCls} gap-5`}>
                            {filteredRows.map((item, idx) => (
                                <CardRecordContext.Provider
                                    key={item.id || idx}
                                    value={{
                                        cardKey: mappedCardKey || 'custom',
                                        record: item,
                                        linkHref: buildItemHref(item) || undefined,
                                    }}
                                >
                                    <ItemTemplateSlot minEmptyHeight={0} collisionAxis="y" className="flex flex-col h-full" />
                                </CardRecordContext.Provider>
                            ))}
                        </div>
                    )
                ) : props.layoutMode === 'table' ? (
                    <div className={`overflow-x-auto ${cardBox.className}`} style={{ ...themeCard.cardStyle, ...cardBox.style, padding: 0 }}>
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] uppercase tracking-wider font-semibold">
                                    <th className="py-3 px-4">{__t("Title")}</th>
                                    {subtitleField && <th className="py-3 px-4">{__t("Subtitle")}</th>}
                                    {metaField && <th className="py-3 px-4">{__t("Meta")}</th>}
                                    {linkPrefix && <th className="py-3 px-4 text-right">{__t("Action")}</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredRows.map((item, idx) => {
                                    const t = interpolateItemField(titleField, item) || `Record #${item.id || idx + 1}`;
                                    const sub = interpolateItemField(subtitleField, item);
                                    const meta = formatMetaValue(interpolateItemField(metaField, item));
                                    const href = buildItemHref(item);
                                    return (
                                        <tr key={item.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                            <td className="py-3 px-4 font-semibold">{t}</td>
                                            {subtitleField && <td className="py-3 px-4 opacity-80">{sub || '—'}</td>}
                                            {metaField && <td className="py-3 px-4 font-mono text-[11px] opacity-75">{meta || '—'}</td>}
                                            {linkPrefix && (
                                                <td className="py-3 px-4 text-right">
                                                    {href && (
                                                        <Link href={href} className="text-primary font-semibold hover:underline">
                                                            {props.ctaLabel || 'Open'} &rarr;
                                                        </Link>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : props.layoutMode === 'accordion' ? (
                    <div className="space-y-3">
                        {filteredRows.map((item, idx) => {
                            const t = interpolateItemField(titleField, item) || `Item #${idx + 1}`;
                            const d = interpolateItemField(descField, item);
                            const badge = interpolateItemField(badgeField, item);
                            const isOpen = openAccordionIdx === idx;
                            return (
                                <div key={item.id || idx} className={cardBox.className} style={{ ...themeCard.cardStyle, ...cardBox.style, padding: 0 }}>
                                    <button
                                        type="button"
                                        onClick={() => setOpenAccordionIdx(isOpen ? null : idx)}
                                        className="w-full px-5 py-4 flex items-center justify-between text-left gap-4 cursor-pointer"
                                    >
                                        <div className="space-y-0.5">
                                            {badge && <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">{badge}</span>}
                                            <span className="text-sm font-semibold">{t}</span>
                                        </div>
                                        <FiChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                    </button>
                                    {isOpen && d && (
                                        <div className="px-5 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs sm:text-sm opacity-85 whitespace-pre-line leading-relaxed">
                                            {d}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ) : props.layoutMode === 'timeline' ? (
                    <div className="space-y-4 border-l-2 border-primary/30 pl-5 ml-2">
                        {filteredRows.map((item, idx) => {
                            const t = interpolateItemField(titleField, item);
                            const sub = interpolateItemField(subtitleField, item);
                            const d = interpolateItemField(descField, item);
                            const badge = interpolateItemField(badgeField, item);
                            return (
                                <div key={item.id || idx} className={`relative ${cardBox.className}`} style={{ ...themeCard.cardStyle, ...cardBox.style }}>
                                    <span className="absolute -left-[29px] top-6 w-3 h-3 rounded-full bg-primary ring-4 ring-white dark:ring-slate-950" />
                                    {(badge || sub) && (
                                        <span className="text-[11px] font-mono font-bold text-primary block mb-1">
                                            {badge || sub}
                                        </span>
                                    )}
                                    <h3 className="text-base font-semibold">{t}</h3>
                                    {d && <p className="text-xs sm:text-sm opacity-80 mt-1.5 leading-relaxed whitespace-pre-line">{d}</p>}
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className={props.layoutMode === 'list' ? 'space-y-4' : `grid ${mCls} ${tCls} ${dCls} gap-5`}>
                        {filteredRows.map((item, idx) => {
                            const t = interpolateItemField(titleField, item) || item.name || item.title || `Item #${idx + 1}`;
                            const sub = interpolateItemField(subtitleField, item);
                            const d = interpolateItemField(descField, item);
                            const img = interpolateItemField(imageField, item);
                            const badge = interpolateItemField(badgeField, item);
                            const meta = formatMetaValue(interpolateItemField(metaField, item));
                            const href = buildItemHref(item);
                            if (storedCardTemplate) {
                                const rendered = renderStoredThemeCard({
                                    cardKey: mappedCardKey,
                                    card: storedCardTemplate,
                                    record: item,
                                    linkHref: href || undefined,
                                });
                                if (rendered) {
                                    return <React.Fragment key={item.id || idx}>{rendered}</React.Fragment>;
                                }
                            }

                            return (
                                <div
                                    key={item.id || idx}
                                    className={`${cardBox.className} flex ${props.layoutMode === 'list' ? 'flex-col sm:flex-row sm:items-center justify-between gap-4' : 'flex-col justify-between h-full'}`}
                                    style={{ ...themeCard.cardStyle, ...cardBox.style }}
                                >
                                    <div className={props.layoutMode === 'list' ? 'flex-1 min-w-0 space-y-1.5' : 'space-y-2.5'}>
                                        {img && (
                                            <div className="w-full aspect-[16/9] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 mb-3">
                                                <img src={img} alt={t} className="w-full h-full object-cover" />
                                            </div>
                                        )}
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            {badge && (
                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                                                    {badge}
                                                </span>
                                            )}
                                            {meta && (
                                                <span className="text-[11px] font-mono opacity-65">{meta}</span>
                                            )}
                                        </div>
                                        <h3 className="text-base font-semibold tracking-tight line-clamp-2">{t}</h3>
                                        {sub && <p className="text-xs font-medium text-primary/90">{sub}</p>}
                                        {d && (
                                            <p className="text-xs sm:text-sm opacity-80 leading-relaxed line-clamp-3 whitespace-pre-line">
                                                {d}
                                            </p>
                                        )}
                                    </div>

                                    {href && (
                                        <div className={props.layoutMode === 'list' ? 'shrink-0' : 'pt-4 mt-4 border-t border-slate-100 dark:border-slate-800'}>
                                            <Link href={href} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
                                                <span>{props.ctaLabel || 'View Details'}</span>
                                                <FiArrowRight className="w-3.5 h-3.5" />
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {typeof FooterSlot === 'function' ? (
                    <FooterSlot minEmptyHeight={24} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
            </div>
        </section>
    );
}

export const DynamicPageHeaderBlock: ComponentConfig<any> = {
    label: 'Page Header & Breadcrumb Banner',
    inline: true,
    fields: {
        content: { type: 'slot' },
        backLabel: { type: 'text', label: 'Legacy Back Link Label (optional)' },
        backHref: { type: 'text', label: 'Legacy Back Link Path' },
        eyebrow: { type: 'text', label: 'Legacy Eyebrow Badge (optional)' },
        title: { type: 'text', label: 'Legacy Page Title (optional)' },
        description: { type: 'textarea', label: 'Legacy Page Description (optional)' },
        alignment: {
            type: 'radio',
            label: 'Alignment',
            options: [
                { label: 'Left', value: 'text-left' },
                { label: 'Center', value: 'text-center mx-auto' },
            ],
        },
        fontFamilyClass: { type: 'select', label: 'Title Font', options: FONT_FAMILY_OPTIONS },
        ...TAILWIND_BOX_FIELDS,
    },
    defaultProps: {
        content: [
            { type: 'TailwindBadgePill', props: { text: 'Campus Portal', variant: 'eyebrow' } },
            {
                type: 'TailwindHeadingText',
                props: {
                    tag: 'h1',
                    eyebrow: '',
                    text: 'Page Heading',
                    fontFamilyClass: 'font-sans',
                    fontSizeClass: 'text-3xl sm:text-4xl lg:text-5xl',
                    fontWeightClass: 'font-semibold',
                    paddingClass: 'p-0',
                    tailwindClasses: 'tracking-tight text-slate-900 dark:text-white',
                },
            },
            {
                type: 'TailwindTextBlock',
                props: {
                    text: 'Clear institutional overview and interactive resources.',
                    paddingClass: 'p-0',
                    tailwindClasses: 'text-slate-600 dark:text-slate-300 opacity-85 max-w-3xl',
                },
            },
        ],
        backLabel: '',
        backHref: '/',
        eyebrow: '',
        title: '',
        description: '',
        alignment: 'text-left',
        fontFamilyClass: 'font-sans',
        paddingClass: 'py-10 sm:py-14 px-4 sm:px-6 lg:px-8',
        maxWidthClass: 'max-w-6xl mx-auto',
        tailwindClasses: 'border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60',
    },
    render: (props: any) => {
        const api = useTenantApiHelper();
        const ContentSlot = props.content;
        const outer = resolveTailwindBoxStyle({
            bgColor: props.bgColor,
            bgGradient: props.bgGradient,
            bgImageUrl: props.bgImageUrl,
            textColor: props.textColor,
            borderColor: props.borderColor,
            borderWidthClass: props.borderWidthClass,
            borderRadiusClass: props.borderRadiusClass,
            shadowClass: props.shadowClass,
            marginClass: props.marginClass,
            tailwindClasses: props.tailwindClasses,
        }, 'w-full');
        const hasLegacy = Boolean(props.backLabel || props.eyebrow || props.title || props.description);

        return (
            <header ref={props.puck?.dragRef} className={outer.className} style={outer.style}>
                <div className={`w-full ${props.maxWidthClass || 'max-w-6xl mx-auto'} ${props.paddingClass || 'py-10 px-4 sm:px-6 lg:px-8'}`}>
                    {hasLegacy && (
                        <div className={`max-w-3xl space-y-2.5 mb-2 ${props.alignment || 'text-left'}`}>
                            {props.backLabel && (
                                <div className="pb-1">
                                    <Link
                                        draggable={false}
                                        onClick={(e) => {
                                            if (props.puck?.isEditing) e.preventDefault();
                                        }}
                                        href={api.resolveHref(props.backHref || '/')}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                                    >
                                        <FiArrowLeft className="w-3.5 h-3.5" />
                                        <span>{props.backLabel}</span>
                                    </Link>
                                </div>
                            )}
                            {props.eyebrow && (
                                <span className="inline-block text-[11px] uppercase tracking-[0.22em] font-semibold text-primary">
                                    {props.eyebrow}
                                </span>
                            )}
                            {props.title && (
                                <h1 className={`${props.fontFamilyClass || 'font-sans'} text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight`}>
                                    {props.title}
                                </h1>
                            )}
                            {props.description && (
                                <p className="text-xs sm:text-sm opacity-80 leading-relaxed">
                                    {props.description}
                                </p>
                            )}
                        </div>
                    )}
                    {typeof ContentSlot === 'function' ? (
                        <ContentSlot minEmptyHeight={40} collisionAxis="y" className="flex flex-col gap-2.5" />
                    ) : null}
                </div>
            </header>
        );
    },
};

export const DynamicDetailRecordBlock: ComponentConfig<any> = {
    label: 'DB Single Record Detail View ([slug] / [id])',
    inline: true,
    fields: {
        headerSlot: { type: 'slot' },
        detailSlot: { type: 'slot' },
        footerSlot: { type: 'slot' },
        entityType: {
            type: 'select',
            label: 'Entity Endpoint',
            options: [
                { label: 'Notice (/api/[domain]/notices/[slug])', value: 'notices' },
                { label: 'Event (/api/[domain]/events/[slug])', value: 'events' },
                { label: 'News (/api/[domain]/news/[slug])', value: 'news' },
                { label: 'Award (/api/[domain]/awards/[slug])', value: 'awards' },
                { label: 'Club (/api/[domain]/clubs/[slug])', value: 'clubs' },
                { label: 'Club News (/api/[domain]/club-news/[slug])', value: 'club-news' },
                { label: 'Department (/api/[domain]/departments/[slug])', value: 'departments' },
                { label: 'Class (/api/[domain]/classes/[id])', value: 'classes' },
                { label: 'Course (/api/[domain]/courses?slug=...)', value: 'courses' },
                { label: 'Hostel (/api/[domain]/hostels?id=...)', value: 'hostels' },
                { label: 'Teacher (/api/[domain]/teachers/[username])', value: 'teachers' },
            ],
        },
        useDetailSlot: {
            type: 'radio',
            label: 'Detail Content Mode',
            options: [
                { label: 'Standard Built-in Detail', value: false },
                { label: 'Modular Custom Detail Slot', value: true },
            ],
        },
        backHref: { type: 'text', label: 'Back List Path (e.g. /notices)' },
        backLabel: { type: 'text', label: 'Back Button Label' },
        ...TAILWIND_BOX_FIELDS,
    },
    defaultProps: {
        headerSlot: [],
        detailSlot: [],
        footerSlot: [],
        entityType: 'notices',
        useDetailSlot: false,
        backHref: '/notices',
        backLabel: 'Back to Directory',
        maxWidthClass: 'max-w-4xl mx-auto',
        paddingClass: 'py-12 px-4 sm:px-6 lg:px-8',
        borderRadiusClass: 'rounded-2xl',
        borderWidthClass: 'border',
        tailwindClasses: '',
    },
    render: (props: any) => <DynamicDetailRecordRenderer {...props} />,
};

function DynamicDetailRecordRenderer(props: any) {
  const { t: __t } = useTranslation('common');
    const api = useTenantApiHelper();
    const routeParams = useSafeHomeRouteParams();
    const paramVal = routeParams?.slug || routeParams?.id || routeParams?.username || '';
    const [record, setRecord] = useState<any>(null);
    const [loading, setLoading] = useState<boolean>(false);

    useEffect(() => {
        if (!api.isLive || !paramVal) {
            setRecord(null);
            return;
        }
        let cancelled = false;
        setLoading(true);
        const path =
            props.entityType === 'hostels'
                ? `hostels`
                : props.entityType === 'courses'
                    ? `courses?slug=${encodeURIComponent(paramVal)}`
                    : `${props.entityType}/${encodeURIComponent(paramVal)}`;
        const url = api.buildApiUrl(path);
        if (!url) {
            setLoading(false);
            return;
        }
        fetch(url)
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (cancelled || !data) return;
                if (props.entityType === 'hostels') {
                    const list = extractListFromApiJson(data, 'hostels');
                    const found = list.find((h: any) => String(h.id) === String(paramVal)) || list[0];
                    setRecord(found || null);
                    return;
                }
                const single =
                    data.payload?.notice ||
                    data.payload?.event ||
                    data.payload?.news ||
                    data.payload?.award ||
                    data.payload?.club ||
                    data.payload?.clubNews ||
                    data.payload?.department ||
                    data.payload?.class ||
                    data.payload?.teacher ||
                    data.notice ||
                    data.event ||
                    data.news ||
                    data.award ||
                    data.club ||
                    data.department ||
                    data.teacher ||
                    data.record ||
                    data.payload ||
                    data;
                setRecord(single && typeof single === 'object' ? single : null);
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [api.isLive, api.domain, props.entityType, paramVal]);

    const box = resolveTailwindBoxStyle(props, 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-6 sm:p-10 space-y-5');
    const displayItem = record || {
        title: `Sample ${(props.entityType || 'item').toUpperCase()} Record Detail`,
        name: `Sample ${(props.entityType || 'item').toUpperCase()} Record`,
        description: 'Live record details are fetched automatically from PostgreSQL via /api/[domain]/... when viewed on the tenant website.',
        content: 'Dynamic detail view rendered by Puck Theme Page.',
        published_date: '2026-10-15',
    };

    const headingText = displayItem.title || displayItem.name || 'Detail Record';
    const bodyText = displayItem.content || displayItem.description || displayItem.bio || '';
    const imageSrc =
        displayItem.image_url ||
        displayItem.image ||
        displayItem.photo_url ||
        displayItem.thumbnail_url ||
        displayItem.logo_url ||
        displayItem.logo ||
        '';

    const HeaderSlot = props.headerSlot;
    const DetailSlot = props.detailSlot;
    const FooterSlot = props.footerSlot;

    return (
        <div ref={props.puck?.dragRef} className="w-full py-10 px-4 sm:px-6 lg:px-8">
            <div className={`${props.maxWidthClass || 'max-w-4xl mx-auto'} space-y-4`}>
                {typeof HeaderSlot === 'function' ? (
                    <HeaderSlot minEmptyHeight={24} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
                {props.backLabel && (
                    <div className="mb-2">
                        <Link
                            draggable={false}
                            onClick={(e) => {
                                if (props.puck?.isEditing) e.preventDefault();
                            }}
                            href={api.resolveHref(props.backHref || '/')}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                            <FiArrowLeft className="w-3.5 h-3.5" />
                            <span>{props.backLabel}</span>
                        </Link>
                    </div>
                )}

                {loading ? (
                    <div className="p-12 flex justify-center">
                        <div className="loader loader-sm" />
                    </div>
                ) : props.useDetailSlot && typeof DetailSlot === 'function' ? (
                    <CardRecordContext.Provider value={{ cardKey: props.entityType || 'detail', record: displayItem }}>
                        <article className={box.className} style={box.style}>
                            <DetailSlot minEmptyHeight={96} collisionAxis="y" className="flex flex-col gap-3" />
                        </article>
                    </CardRecordContext.Provider>
                ) : (
                    <article className={box.className} style={box.style}>
                        {imageSrc && (
                            <div className="w-full max-h-[420px] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                                <img src={imageSrc} alt={headingText} className="w-full h-full object-cover" />
                            </div>
                        )}
                        <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
                            {(displayItem.category || displayItem.designation_title || displayItem.designation || displayItem.year) && (
                                <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                                    {displayItem.category || displayItem.designation_title || displayItem.designation || displayItem.year}
                                </span>
                            )}
                            <h1 className="text-2xl sm:text-3xl font-sans font-semibold">{headingText}</h1>
                            {(displayItem.published_date || displayItem.event_date || displayItem.location || displayItem.department_name) && (
                                <div className="flex flex-wrap gap-4 text-xs opacity-70">
                                    {displayItem.published_date && <span>{__t("Published")}{":"}{' '}{formatMetaValue(displayItem.published_date)}</span>}
                                    {displayItem.event_date && <span>{__t("Event Date")}{":"}{' '}{formatMetaValue(displayItem.event_date)}</span>}
                                    {displayItem.location && <span>{__t("Location")}{":"}{' '}{displayItem.location}</span>}
                                    {displayItem.department_name && <span>{__t("Department")}{":"}{' '}{displayItem.department_name}</span>}
                                </div>
                            )}
                        </div>
                        {bodyText && (
                            <div className="text-sm leading-relaxed whitespace-pre-line opacity-90">
                                {bodyText}
                            </div>
                        )}
                        {(displayItem.file_url || displayItem.pdf_url || displayItem.attachment_url) && (
                            <div className="pt-2">
                                <a
                                    href={displayItem.file_url || displayItem.pdf_url || displayItem.attachment_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark"
                                >
                                    {__t("Download Attached Document")}{" →"}</a>
                            </div>
                        )}
                    </article>
                )}
                {typeof FooterSlot === 'function' ? (
                    <FooterSlot minEmptyHeight={props.puck?.isEditing ? 24 : 0} collisionAxis="y" className="flex flex-col gap-2" />
                ) : null}
            </div>
        </div>
    );
}
