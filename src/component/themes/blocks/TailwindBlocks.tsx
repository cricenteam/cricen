'use client';
import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { ComponentConfig } from '@puckeditor/core';
import { FiArrowRight, FiBookOpen, FiCheck, FiMail, FiMapPin, FiPhone } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import {
    FLEX_ALIGN_OPTIONS,
    FLEX_JUSTIFY_OPTIONS,
    JUSTIFY_ITEMS_OPTIONS,
    resolveItemWrapperClasses,
    resolveTailwindBoxStyle,
    TAILWIND_BOX_FIELDS,
    TAILWIND_ITEM_LAYOUT_FIELDS,
    TAILWIND_TEXT_FIELDS,
} from 'src/lib/puck/tailwindStyleHelpers';
import {
    API_ROUTE_OPTIONS,
    createApiFieldPickerField,
    createColorPickerField,
    createHomeModulePathField,
    createThemeImagePickerField,
} from 'src/component/themes/puckFields';
import { getApiSourceSpec } from 'src/lib/themes/apiDataSources';
import {
    fetchTenantPublicApiCached,
    formatBoundValue,
    resolveJsonPath,
} from 'src/lib/themes/liveApiFetchCache';
import { createShapeBlockConfig } from 'src/component/puck/ShapeBlock';
import { resolveCardFieldValue, useCardRecord } from 'src/component/themes/CardRecordContext';
import { InlinePuckText } from './InlinePuckText';

function useSafeTenantSiteHelpers() {
    const ctx = useContext<any>(TenantWebsiteContext);
    const cardCtx = useCardRecord();
    const schoolName = ctx?.website?.name || ctx?.websiteSettings?.school_name || 'Premier Academy';
    const institutionType = ctx?.website?.institution_type || 'Educational Institution';
    const motto = ctx?.websiteSettings?.motto || 'Dedicated to academic excellence, leadership, and lifelong curiosity.';
    const phone = ctx?.website?.contact_phone || ctx?.websiteSettings?.contact_phone || '+880 1700-000000';
    const email = ctx?.website?.contact_email || ctx?.websiteSettings?.contact_email || 'admissions@campus.edu';
    const address = ctx?.website?.address || ctx?.websiteSettings?.address || 'Academic Campus Road, Innovation District';

    const resolveHref = (path: string) => {
        if (!path) return '#';
        if (path.startsWith('http://') || path.startsWith('https://')) return path;
        if (ctx?.tenantUrl) return ctx.tenantUrl(path);
        return path;
    };

    const interpolate = (raw: string | undefined) => {
        if (!raw) return '';
        let out = String(raw)
            .replace(/\{\{\s*schoolName\s*\}\}/gi, schoolName)
            .replace(/\{\{\s*institutionType\s*\}\}/gi, institutionType)
            .replace(/\{\{\s*motto\s*\}\}/gi, motto)
            .replace(/\{\{\s*phone\s*\}\}/gi, phone)
            .replace(/\{\{\s*email\s*\}\}/gi, email)
            .replace(/\{\{\s*address\s*\}\}/gi, address);
        if (cardCtx?.record && out.includes('{{')) {
            out = out.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (full, key) => {
                const nested = resolveJsonPath(cardCtx.record, key);
                if (nested !== undefined && nested !== null) return formatBoundValue(nested);
                const resolved = resolveCardFieldValue(cardCtx.record, key);
                return resolved !== undefined && resolved !== null && resolved !== '' ? String(resolved) : full;
            });
            if (out.includes('{{')) {
                out = String(resolveCardFieldValue(cardCtx.record, out) || out);
            }
        }
        return out;
    };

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
        isLive: Boolean(ctx && ctx.getApiEndpoint),
        getApiEndpoint: ctx?.getApiEndpoint || null,
        hasRecordContext: Boolean(cardCtx?.record),
        schoolName,
        institutionType,
        motto,
        phone,
        email,
        address,
        resolveHref,
        isPathAllowed,
        interpolate,
    };
}

const API_BINDING_FIELDS = {
    apiSourceKey: {
        type: 'select' as const,
        label: 'Bind Live API Route (optional)',
        options: API_ROUTE_OPTIONS,
    },
    customApiEndpoint: {
        type: 'text' as const,
        label: 'Custom API Route (if Custom)',
    },
    apiFieldPath: createApiFieldPickerField(
        'API Response Field / Path',
        'apiSourceKey',
        'e.g. title, totalStudents, dept_head.name'
    ),
};

function useBoundApiValue(
    apiSourceKey: string | undefined,
    customApiEndpoint: string | undefined,
    apiFieldPath: string | undefined,
    site: ReturnType<typeof useSafeTenantSiteHelpers>
): string | null {
    const [boundVal, setBoundVal] = useState<string | null>(null);
    const sourceKey = String(apiSourceKey || '').trim();
    const fieldPath = String(apiFieldPath || '').trim();
    const spec = sourceKey && sourceKey !== 'custom' ? getApiSourceSpec(sourceKey) : undefined;
    const endpoint =
        sourceKey === 'custom'
            ? String(customApiEndpoint || '').trim().replace(/^\/+/, '')
            : spec?.endpoint || '';

    useEffect(() => {
        if (!sourceKey || !endpoint) {
            setBoundVal(null);
            return;
        }
        const effectivePath = fieldPath || spec?.defaultTitleField || '';
        if (!effectivePath) {
            setBoundVal(null);
            return;
        }

        if (!site.isLive || !site.getApiEndpoint) {
            const sample = spec?.sampleItems?.[0];
            if (sample) {
                const raw = resolveJsonPath(sample, effectivePath);
                setBoundVal(raw !== undefined && raw !== null ? formatBoundValue(raw) : null);
            } else {
                setBoundVal(null);
            }
            return;
        }

        let cancelled = false;
        const url = site.getApiEndpoint(endpoint);
        fetchTenantPublicApiCached(url)
            .then((json) => {
                if (cancelled || !json) return;
                const containers = [
                    spec?.responseKey ? json?.payload?.[spec.responseKey] : undefined,
                    spec?.responseKey ? json?.[spec.responseKey] : undefined,
                    json?.payload,
                    json,
                ];
                let picked: any = undefined;
                for (const c of containers) {
                    if (!c) continue;
                    if (Array.isArray(c) && c.length > 0) {
                        picked = resolveJsonPath(c[0], effectivePath);
                        if (picked !== undefined) break;
                    } else if (typeof c === 'object') {
                        picked = resolveJsonPath(c, effectivePath);
                        if (picked !== undefined) break;
                    }
                }
                if (picked === undefined) {
                    picked = resolveJsonPath(json, effectivePath);
                }
                if (!cancelled) {
                    setBoundVal(picked !== undefined && picked !== null ? formatBoundValue(picked) : null);
                }
            })
            .catch(() => {
                if (!cancelled) setBoundVal(null);
            });
        return () => {
            cancelled = true;
        };
    }, [sourceKey, endpoint, fieldPath, spec, site.isLive, site.getApiEndpoint]);

    return boundVal;
}

export const TailwindSectionBox: ComponentConfig<any> = {
    label: 'Tailwind Section / Flex & Grid Box',
    inline: true,
    fields: {
        content: { type: 'slot' },
        layoutDirection: {
            type: 'select',
            label: 'Container Layout Mode (Flex / Grid)',
            options: [
                { label: 'Vertical Stack (flex-col)', value: 'flex flex-col' },
                { label: 'Horizontal Row Wrap (flex-row flex-wrap)', value: 'flex flex-row flex-wrap' },
                { label: 'Horizontal Row No-Wrap (flex-row)', value: 'flex flex-row' },
                { label: 'Stack Mobile -> Row Desktop (flex-col md:flex-row)', value: 'flex flex-col md:flex-row' },
                { label: 'CSS Grid: 1 Col Mobile -> 2 Cols', value: 'grid grid-cols-1 sm:grid-cols-2' },
                { label: 'CSS Grid: 1 Col -> 2 -> 3 Cols', value: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' },
                { label: 'CSS Grid: 1 Col -> 2 -> 4 Cols', value: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' },
                { label: 'CSS Grid: 2 Cols -> 6 Cols', value: 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6' },
                { label: 'Standard Block', value: 'block' },
            ],
        },
        gridRowsClass: {
            type: 'select',
            label: 'Grid Explicit Rows (if Grid)',
            options: [
                { label: 'Auto Rows', value: '' },
                { label: '1 Row (md:grid-rows-1)', value: 'md:grid-rows-1' },
                { label: '2 Equal Rows (md:grid-rows-2)', value: 'md:grid-rows-2' },
                { label: '3 Equal Rows (md:grid-rows-3)', value: 'md:grid-rows-3' },
                { label: 'Auto Flow Dense (grid-flow-row-dense)', value: 'grid-flow-row-dense' },
            ],
        },
        justifyContent: {
            type: 'select',
            label: 'Horizontal / Main-Axis Align',
            options: FLEX_JUSTIFY_OPTIONS,
        },
        alignItems: {
            type: 'select',
            label: 'Vertical / Cross-Axis Align',
            options: FLEX_ALIGN_OPTIONS,
        },
        justifyItems: {
            type: 'select',
            label: 'Grid Cell Align (justify-items)',
            options: JUSTIFY_ITEMS_OPTIONS,
        },
        gapClass: {
            type: 'select',
            label: 'Inner Gap',
            options: [
                { label: 'None (gap-0)', value: 'gap-0' },
                { label: 'Extra Small (gap-2)', value: 'gap-2' },
                { label: 'Small (gap-3)', value: 'gap-3' },
                { label: 'Medium (gap-6)', value: 'gap-6' },
                { label: 'Large (gap-10)', value: 'gap-10' },
                { label: 'Row Tight / Col Wide (gap-y-3 gap-x-8)', value: 'gap-y-3 gap-x-8' },
            ],
        },
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Background Color'),
        textColor: createColorPickerField('Text Color', ''),
        borderColor: createColorPickerField('Border Color', ''),
    },
    defaultProps: {
        content: [],
        layoutDirection: 'flex flex-col',
        gridRowsClass: '',
        justifyContent: 'justify-start',
        alignItems: 'items-stretch',
        justifyItems: 'justify-items-stretch',
        gapClass: 'gap-6',
        maxWidthClass: 'max-w-6xl mx-auto',
        paddingClass: 'py-12 px-4 sm:px-6 lg:px-8',
        borderWidthClass: '',
        borderRadiusClass: '',
        shadowClass: '',
        bgColor: '',
        bgGradient: '',
        bgImageUrl: '',
        textColor: '',
        borderColor: '',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const ContentSlot = props.content;
        const outer = resolveTailwindBoxStyle(
            {
                ...props,
                maxWidthClass: '',
                paddingClass: '',
            },
            'w-full'
        );

        const innerWidth = props.maxWidthClass || 'max-w-6xl mx-auto';
        const innerPadding = props.paddingClass || 'py-12 px-4 sm:px-6 lg:px-8';
        const layout = props.layoutDirection || 'flex flex-col';
        const rowsCls = props.gridRowsClass || '';
        const justify = props.justifyContent || 'justify-start';
        const align = props.alignItems || 'items-stretch';
        const jItems = layout.includes('grid') ? (props.justifyItems || 'justify-items-stretch') : '';
        const gap = props.gapClass || 'gap-6';
        const collisionAxis = layout.includes('flex-row') || layout.includes('grid') ? 'dynamic' : 'y';

        return (
            <section ref={props.puck?.dragRef} className={outer.className} style={outer.style}>
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={96}
                        collisionAxis={collisionAxis}
                        className={`w-full ${innerWidth} ${innerPadding} ${layout} ${rowsCls} ${justify} ${align} ${jItems} ${gap}`}
                    />
                ) : null}
            </section>
        );
    },
};

export const TailwindFlexGridBox: ComponentConfig<any> = {
    label: 'Tailwind Responsive Columns & Rows',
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
                { label: '6 Columns', value: 6 },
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
        rowsDesktop: {
            type: 'select',
            label: 'Grid Rows',
            options: [
                { label: 'Auto Rows', value: '' },
                { label: '1 Row', value: 'lg:grid-rows-1' },
                { label: '2 Equal Rows', value: 'lg:grid-rows-2' },
                { label: '3 Equal Rows', value: 'lg:grid-rows-3' },
            ],
        },
        gapClass: {
            type: 'select',
            label: 'Grid Gap (Row & Column)',
            options: [
                { label: 'Tight (gap-3)', value: 'gap-3' },
                { label: 'Standard (gap-6)', value: 'gap-6' },
                { label: 'Spacious (gap-8)', value: 'gap-8' },
                { label: 'Compact Rows / Wide Cols (gap-y-4 gap-x-8)', value: 'gap-y-4 gap-x-8' },
            ],
        },
        gridAlignItems: {
            type: 'select',
            label: 'Row Vertical Align',
            options: FLEX_ALIGN_OPTIONS,
        },
        colJustifyContent: {
            type: 'select',
            label: 'Inside-Cell Vertical Align',
            options: FLEX_JUSTIFY_OPTIONS,
        },
        colAlignItems: {
            type: 'select',
            label: 'Inside-Cell Horizontal Align',
            options: FLEX_ALIGN_OPTIONS,
        },
        col_0: { type: 'slot' },
        col_1: { type: 'slot' },
        col_2: { type: 'slot' },
        col_3: { type: 'slot' },
        col_4: { type: 'slot' },
        col_5: { type: 'slot' },
        columnBgColor: createColorPickerField('Column Box Bg Color'),
        columnBorderColor: createColorPickerField('Column Box Border Color'),
        columnTailwindClasses: { type: 'text', label: 'Per-Column Tailwind Classes' },
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Container Background Color'),
        textColor: createColorPickerField('Container Text Color'),
        borderColor: createColorPickerField('Container Border Color'),
    },
    defaultProps: {
        columnsDesktop: 3,
        columnsTablet: 2,
        columnsMobile: 1,
        rowsDesktop: '',
        gapClass: 'gap-6',
        gridAlignItems: 'items-stretch',
        colJustifyContent: 'justify-start',
        colAlignItems: 'items-stretch',
        col_0: [],
        col_1: [],
        col_2: [],
        col_3: [],
        col_4: [],
        col_5: [],
        maxWidthClass: 'max-w-6xl mx-auto',
        paddingClass: 'py-8 px-4 sm:px-6 lg:px-8',
        columnBgColor: '',
        columnBorderColor: '',
        columnTailwindClasses: '',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const colsDesktop = Math.max(1, Math.min(6, Number(props.columnsDesktop) || 3));
        const colsTablet = Math.max(1, Math.min(3, Number(props.columnsTablet) || 2));
        const colsMobile = Math.max(1, Math.min(2, Number(props.columnsMobile) || 1));

        const mCls = colsMobile === 2 ? 'grid-cols-2' : 'grid-cols-1';
        const tCls = colsTablet === 1 ? 'sm:grid-cols-1' : colsTablet === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
        const dCls = colsDesktop === 1
            ? 'lg:grid-cols-1'
            : colsDesktop === 2
                ? 'lg:grid-cols-2'
                : colsDesktop === 4
                    ? 'lg:grid-cols-4'
                    : colsDesktop === 6
                        ? 'lg:grid-cols-6'
                        : 'lg:grid-cols-3';

        const wrapper = resolveTailwindBoxStyle(props, 'w-full');
        const colStyle: React.CSSProperties = {};
        if (props.columnBgColor) colStyle.backgroundColor = props.columnBgColor;
        if (props.columnBorderColor) {
            colStyle.borderColor = props.columnBorderColor;
            colStyle.borderStyle = 'solid';
            colStyle.borderWidth = '1px';
        }

        const slotComponents = [props.col_0, props.col_1, props.col_2, props.col_3, props.col_4, props.col_5];
        const slotIndices = Array.from({ length: colsDesktop }, (_, i) => i);

        return (
            <div ref={props.puck?.dragRef} className={wrapper.className} style={wrapper.style}>
                <div className={`w-full grid ${mCls} ${tCls} ${dCls} ${props.rowsDesktop || ''} ${props.gapClass || 'gap-6'} ${props.gridAlignItems || 'items-stretch'}`}>
                    {slotIndices.map((idx) => {
                        const ColSlot = slotComponents[idx];
                        return (
                            <div key={idx} className="min-w-0 h-full">
                                {typeof ColSlot === 'function' ? (
                                    <ColSlot
                                        minEmptyHeight={88}
                                        collisionAxis="y"
                                        className={`min-w-0 h-full flex flex-col gap-4 ${props.colJustifyContent || 'justify-start'} ${props.colAlignItems || 'items-stretch'} ${props.columnTailwindClasses || ''}`}
                                        style={colStyle}
                                    />
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    },
};

export const TailwindHeadingText: ComponentConfig<any> = {
    label: 'Tailwind Heading',
    inline: true,
    fields: {
        tag: {
            type: 'select',
            label: 'HTML Tag',
            options: [
                { label: 'H1 (Page Title)', value: 'h1' },
                { label: 'H2 (Section Title)', value: 'h2' },
                { label: 'H3 (Card Title)', value: 'h3' },
                { label: 'H4 (Sub-heading)', value: 'h4' },
            ],
        },
        eyebrow: { type: 'text', label: 'Optional Eyebrow / Tag' },
        text: { type: 'text', label: 'Heading Text' },
        accentColor: createColorPickerField('Eyebrow Shade'),
        ...API_BINDING_FIELDS,
        ...TAILWIND_TEXT_FIELDS,
        textColor: createColorPickerField('Text Color'),
        bgColor: createColorPickerField('Background Color'),
    },
    defaultProps: {
        tag: 'h2',
        eyebrow: '',
        text: 'Editable Responsive Heading',
        apiSourceKey: '',
        customApiEndpoint: '',
        apiFieldPath: '',
        fontFamilyClass: 'font-sans',
        fontSizeClass: 'text-3xl sm:text-4xl',
        fontWeightClass: 'font-semibold',
        textAlignClass: 'text-left',
        selfAlignClass: '',
        widthSpanClass: '',
        textColor: '',
        accentColor: '',
        bgColor: '',
        paddingClass: 'p-1',
        borderRadiusClass: '',
        tailwindClasses: 'tracking-tight text-slate-900 dark:text-white',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const apiBoundText = useBoundApiValue(props.apiSourceKey, props.customApiEndpoint, props.apiFieldPath, site);
        const isEditing = Boolean(props.puck?.isEditing);
        const resolved = resolveTailwindBoxStyle(props);
        const wrapperCls = resolveItemWrapperClasses(props);
        const Tag: any = ['h1', 'h2', 'h3', 'h4'].includes(props.tag) ? props.tag : 'h2';
        const displayText = apiBoundText !== null ? apiBoundText : site.interpolate(props.text);
        return (
            <div ref={props.puck?.dragRef} className={wrapperCls || 'text-left'}>
                {props.eyebrow && (
                    <span
                        className="text-xs uppercase tracking-[0.2em] font-semibold text-primary dark:text-primary-light block mb-1.5"
                        style={props.accentColor ? { color: props.accentColor } : undefined}
                    >
                        <InlinePuckText
                            nodeId={props.id}
                            propKey="eyebrow"
                            rawValue={props.eyebrow}
                            renderedValue={site.interpolate(props.eyebrow)}
                            isEditing={isEditing}
                        />
                    </span>
                )}
                <Tag className={resolved.className} style={resolved.style}>
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="text"
                        rawValue={props.text || ''}
                        renderedValue={displayText}
                        isEditing={isEditing}
                    />
                </Tag>
            </div>
        );
    },
};

export const TailwindTextBlock: ComponentConfig<any> = {
    label: 'Tailwind Paragraph / Text',
    inline: true,
    fields: {
        text: { type: 'textarea', label: 'Paragraph Text (supports {{schoolName}}, {{motto}})' },
        ...API_BINDING_FIELDS,
        ...TAILWIND_TEXT_FIELDS,
        textColor: createColorPickerField('Text Color'),
        bgColor: createColorPickerField('Background Color'),
    },
    defaultProps: {
        text: 'Write any campus announcement, policy description, academic guide, or callout copy here.',
        apiSourceKey: '',
        customApiEndpoint: '',
        apiFieldPath: '',
        fontFamilyClass: 'font-sans',
        fontSizeClass: 'text-sm',
        fontWeightClass: 'font-normal',
        textAlignClass: 'text-left',
        selfAlignClass: '',
        widthSpanClass: '',
        textColor: '',
        bgColor: '',
        paddingClass: 'p-1',
        borderRadiusClass: '',
        tailwindClasses: 'text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const apiBoundText = useBoundApiValue(props.apiSourceKey, props.customApiEndpoint, props.apiFieldPath, site);
        const isEditing = Boolean(props.puck?.isEditing);
        const resolved = resolveTailwindBoxStyle(props, 'whitespace-pre-line');
        const wrapCls = resolveItemWrapperClasses({
            visibilityClass: props.visibilityClass,
            selfAlignClass: props.selfAlignClass,
            widthSpanClass: props.widthSpanClass,
            rowSpanClass: props.rowSpanClass,
            flexBasisClass: props.flexBasisClass,
            orderClass: props.orderClass,
            marginClass: props.marginClass,
        });
        const displayText = apiBoundText !== null ? apiBoundText : site.interpolate(props.text);
        return (
            <p ref={props.puck?.dragRef} className={`${resolved.className} ${wrapCls}`.trim()} style={resolved.style}>
                <InlinePuckText
                    nodeId={props.id}
                    propKey="text"
                    rawValue={props.text || ''}
                    renderedValue={displayText}
                    isEditing={isEditing}
                    multiline
                />
            </p>
        );
    },
};

export const TailwindBadgePill: ComponentConfig<any> = {
    label: 'Tailwind Badge / Eyebrow Tag',
    inline: true,
    fields: {
        text: { type: 'text', label: 'Badge Text (supports {{institutionType}})' },
        ...API_BINDING_FIELDS,
        variant: {
            type: 'select',
            label: 'Badge Style',
            options: [
                { label: 'Eyebrow Text (Primary)', value: 'eyebrow' },
                { label: 'Primary Tinted Pill', value: 'primary-tint' },
                { label: 'Secondary Tinted Pill', value: 'secondary-tint' },
                { label: 'Primary Solid Pill', value: 'primary-solid' },
                { label: 'Secondary Solid Pill', value: 'secondary-solid' },
                { label: 'Outline Pill', value: 'outline' },
            ],
        },
        showDot: {
            type: 'radio',
            label: 'Leading Dot',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        textAlignClass: {
            type: 'select',
            label: 'Alignment',
            options: [
                { label: 'Left', value: 'text-left justify-start' },
                { label: 'Center', value: 'text-center justify-center' },
                { label: 'Right', value: 'text-right justify-end' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        textColor: createColorPickerField('Custom Text Shade'),
        bgColor: createColorPickerField('Custom Bg Shade'),
        tailwindClasses: { type: 'text', label: 'Extra Tailwind Classes' },
    },
    defaultProps: {
        text: '{{institutionType}}',
        variant: 'eyebrow',
        showDot: false,
        textAlignClass: 'text-left justify-start',
        selfAlignClass: '',
        widthSpanClass: '',
        textColor: '',
        bgColor: '',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const apiBoundText = useBoundApiValue(props.apiSourceKey, props.customApiEndpoint, props.apiFieldPath, site);
        const variant = props.variant || 'eyebrow';
        const badgeStyleCls =
            variant === 'primary-solid'
                ? 'px-3 py-1 rounded-full bg-primary text-white text-[11px] font-semibold tracking-wider uppercase'
                : variant === 'secondary-solid'
                    ? 'px-3 py-1 rounded-full bg-secondary text-white text-[11px] font-semibold tracking-wider uppercase'
                    : variant === 'primary-tint'
                        ? 'px-3 py-1 rounded-full bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-light border border-primary/20 text-[11px] font-semibold tracking-wider uppercase'
                        : variant === 'secondary-tint'
                            ? 'px-3 py-1 rounded-full bg-secondary/10 dark:bg-secondary/20 text-secondary dark:text-secondary-light border border-secondary/20 text-[11px] font-semibold tracking-wider uppercase'
                            : variant === 'outline'
                                ? 'px-3 py-1 rounded-full border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold tracking-wider uppercase'
                                : 'text-xs uppercase tracking-[0.22em] font-semibold text-primary dark:text-primary-light';
        const inlineStyle: React.CSSProperties = {};
        if (props.textColor) inlineStyle.color = props.textColor;
        if (props.bgColor) inlineStyle.backgroundColor = props.bgColor;
        const wrapCls = resolveItemWrapperClasses(props, `flex items-center ${props.textAlignClass || 'text-left justify-start'}`);
        const renderedVal = apiBoundText !== null ? apiBoundText : (site.interpolate(props.text) || 'Tag');
        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <span className={`inline-flex items-center gap-1.5 ${badgeStyleCls} ${props.tailwindClasses || ''}`} style={inlineStyle}>
                    {props.showDot && <span className="w-1.5 h-1.5 rounded-full bg-current opacity-85" />}
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="text"
                        rawValue={props.text || ''}
                        renderedValue={renderedVal}
                        isEditing={Boolean(props.puck?.isEditing)}
                    />
                </span>
            </div>
        );
    },
};

export const TailwindButton: ComponentConfig<any> = {
    label: 'Tailwind Single Button',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Button Label' },
        href: createHomeModulePathField('Home Module / Path / URL', '/admission/apply'),
        variant: {
            type: 'select',
            label: 'Style Preset (Primary / Secondary Shades)',
            options: [
                { label: 'Primary Solid', value: 'primary' },
                { label: 'Primary Light', value: 'primary-light' },
                { label: 'Primary Dark', value: 'primary-dark' },
                { label: 'Secondary Solid', value: 'secondary' },
                { label: 'Secondary Light', value: 'secondary-light' },
                { label: 'Secondary Dark', value: 'secondary-dark' },
                { label: 'Outline Bordered (Light/Dark)', value: 'outline' },
                { label: 'Outline White (On Dark Bg)', value: 'outline-light' },
                { label: 'Ghost White (On Dark Bg)', value: 'ghost-light' },
                { label: 'White Contrast', value: 'white' },
            ],
        },
        size: {
            type: 'select',
            label: 'Button Size',
            options: [
                { label: 'Compact (sm)', value: 'sm' },
                { label: 'Standard (md)', value: 'md' },
                { label: 'Large (lg)', value: 'lg' },
            ],
        },
        showArrow: {
            type: 'radio',
            label: 'Show Right Arrow',
            options: [
                { label: 'Yes', value: true },
                { label: 'No', value: false },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        ...API_BINDING_FIELDS,
        bgColor: createColorPickerField('Custom Bg Shade'),
        textColor: createColorPickerField('Custom Text Shade'),
        tailwindClasses: { type: 'text', label: 'Extra Tailwind Classes' },
    },
    defaultProps: {
        label: 'Apply Online',
        href: '/admission/apply',
        apiSourceKey: '',
        customApiEndpoint: '',
        apiFieldPath: '',
        variant: 'primary',
        size: 'md',
        showArrow: false,
        selfAlignClass: '',
        widthSpanClass: '',
        bgColor: '',
        textColor: '',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const apiBoundLabel = useBoundApiValue(props.apiSourceKey, props.customApiEndpoint, props.apiFieldPath, site);
        const isEditing = Boolean(props.puck?.isEditing);
        const resolvedTarget = site.interpolate(props.href || '/') || '/';
        if (!isEditing && !site.isPathAllowed(resolvedTarget)) {
            return <></>;
        }
        const v = props.variant || 'primary';
        const extra = String(props.tailwindClasses || '');
        let presetCls =
            v === 'primary-light'
                ? 'bg-primary-light hover:bg-primary text-white shadow-sm'
                : v === 'primary-dark'
                    ? 'bg-primary-dark hover:bg-primary text-white shadow-sm'
                    : v === 'secondary'
                        ? 'bg-secondary hover:bg-secondary-dark text-white shadow-sm'
                        : v === 'secondary-light'
                            ? 'bg-secondary-light hover:bg-secondary text-white shadow-sm'
                            : v === 'secondary-dark'
                                ? 'bg-secondary-dark hover:bg-secondary text-white shadow-sm'
                                : v === 'outline-light'
                                    ? 'border border-white/30 text-white hover:bg-white/15 bg-transparent'
                                    : v === 'ghost-light'
                                        ? 'border border-transparent text-white/95 hover:text-white hover:bg-white/15 bg-transparent'
                                        : v === 'outline'
                                            ? 'border border-slate-300 dark:border-slate-700 hover:border-primary text-slate-800 dark:text-slate-100 hover:text-primary dark:hover:text-primary-light bg-transparent'
                                            : v === 'white'
                                                ? 'bg-white text-slate-900 hover:bg-white/90 shadow-xs'
                                                : 'bg-primary hover:bg-primary-dark text-white shadow-sm';
        if (/\b(?:[a-z]+:)*text-(?!xs\b|sm\b|base\b|lg\b|xl\b|left\b|center\b|right\b)/.test(extra)) {
            presetCls = presetCls.replace(/\b(?:[a-z]+:)*text-(?:white|slate-\d+|primary(?:-light|-dark)?|secondary(?:-light|-dark)?)\b/g, '');
        }
        if (/\b(?:[a-z]+:)*bg-/.test(extra)) {
            presetCls = presetCls.replace(/\b(?:[a-z]+:)*bg-(?:primary(?:-light|-dark)?|secondary(?:-light|-dark)?|white|transparent|slate-\d+)\b/g, '');
        }
        if (/\b(?:[a-z]+:)*border-/.test(extra)) {
            presetCls = presetCls.replace(/\b(?:[a-z]+:)*border-(?:slate-\d+|white\/\d+|white|transparent|primary|secondary)\b/g, '');
        }
        const sizeCls =
            props.size === 'sm'
                ? 'px-3.5 py-2 text-xs rounded-lg'
                : props.size === 'lg'
                    ? 'px-6 py-3 text-xs sm:text-sm rounded-xl'
                    : 'px-5 py-2.5 text-xs sm:text-sm rounded-xl';
        const style: React.CSSProperties = {};
        if (props.bgColor) style.backgroundColor = props.bgColor;
        if (props.textColor) style.color = props.textColor;
        const wrapCls = resolveItemWrapperClasses(props, 'inline-flex');
        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <Link
                    draggable={false}
                    onClick={(e) => {
                        if (isEditing) e.preventDefault();
                    }}
                    href={site.resolveHref(site.interpolate(props.href || '/') || '/')}
                    style={style}
                    className={`inline-flex items-center justify-center gap-1.5 font-semibold transition-all ${sizeCls} ${presetCls} ${props.tailwindClasses || ''}`}
                >
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="label"
                        rawValue={props.label || 'Button'}
                        renderedValue={apiBoundLabel !== null ? apiBoundLabel : (site.interpolate(props.label) || 'Button')}
                        isEditing={isEditing}
                    />
                    {props.showArrow && <FiArrowRight className="w-3.5 h-3.5" />}
                </Link>
            </div>
        );
    },
};

export const TailwindActionGroup: ComponentConfig<any> = {
    label: 'Tailwind Horizontal Group (Buttons / Chips)',
    inline: true,
    fields: {
        content: { type: 'slot' },
        alignment: {
            type: 'select',
            label: 'Horizontal Alignment',
            options: FLEX_JUSTIFY_OPTIONS,
        },
        gapClass: {
            type: 'select',
            label: 'Gap Between Items',
            options: [
                { label: 'Compact (gap-2)', value: 'gap-2' },
                { label: 'Standard (gap-3)', value: 'gap-3' },
                { label: 'Wide (gap-5)', value: 'gap-5' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        tailwindClasses: { type: 'text', label: 'Extra Tailwind Classes' },
    },
    defaultProps: {
        content: [
            { type: 'TailwindButton', props: { label: 'Apply Online', href: '/admission/apply', variant: 'primary' } },
            { type: 'TailwindButton', props: { label: 'Learn More', href: '/about', variant: 'outline' } },
        ],
        alignment: 'justify-start',
        gapClass: 'gap-3',
        widthSpanClass: 'w-full',
        tailwindClasses: 'py-1',
    },
    render: (props: any) => {
        const ContentSlot = props.content;
        const wrapCls = resolveItemWrapperClasses(props, props.tailwindClasses || 'py-1');
        return (
            <div ref={props.puck?.dragRef} className={wrapCls || 'w-full py-1'}>
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={44}
                        collisionAxis="dynamic"
                        className={`flex flex-wrap items-center ${props.alignment || 'justify-start'} ${props.gapClass || 'gap-3'}`}
                    />
                ) : null}
            </div>
        );
    },
};

export const TailwindChecklistItem: ComponentConfig<any> = {
    label: 'Tailwind Checklist / Bullet Item',
    inline: true,
    fields: {
        text: { type: 'text', label: 'Item Text' },
        iconColor: createColorPickerField('Icon Shade Override'),
        textColor: createColorPickerField('Text Shade Override'),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        tailwindClasses: { type: 'text', label: 'Extra Classes' },
    },
    defaultProps: {
        text: 'Qualified subject specialist faculty & modern campus mentoring',
        iconColor: '',
        textColor: '',
        widthSpanClass: 'w-full',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const wrapCls = resolveItemWrapperClasses(props, `flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 ${props.tailwindClasses || ''}`);
        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={props.textColor ? { color: props.textColor } : undefined}>
                <span
                    className="w-5 h-5 rounded-full bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-light flex items-center justify-center shrink-0 mt-0.5"
                    style={props.iconColor ? { color: props.iconColor } : undefined}
                >
                    <FiCheck className="w-3 h-3" />
                </span>
                <InlinePuckText
                    nodeId={props.id}
                    propKey="text"
                    rawValue={props.text || ''}
                    renderedValue={site.interpolate(props.text)}
                    isEditing={Boolean(props.puck?.isEditing)}
                />
            </div>
        );
    },
};

export const TailwindLiveStatCard: ComponentConfig<any> = {
    label: 'Live KPI Stat Card',
    inline: true,
    fields: {
        metricKey: {
            type: 'select',
            label: 'Live DB Metric Source',
            options: [
                { label: 'Enrolled Students (totalStudents)', value: 'totalStudents' },
                { label: 'Faculty Members (totalTeachers)', value: 'totalTeachers' },
                { label: 'Class Programs (totalClasses)', value: 'totalClasses' },
                { label: 'Student Clubs (totalClubs)', value: 'totalClubs' },
                { label: 'Departments (totalDepartments)', value: 'totalDepartments' },
                { label: 'Bind Any API Route Below', value: 'api_custom' },
                { label: 'Custom Static Value', value: 'custom' },
            ],
        },
        ...API_BINDING_FIELDS,
        label: { type: 'text', label: 'Top Label' },
        customValue: { type: 'text', label: 'Value (if Custom or Fallback)' },
        subtitle: { type: 'text', label: 'Subtitle' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        bgColor: createColorPickerField('Card Background'),
        textColor: createColorPickerField('Value Text Shade'),
        accentColor: createColorPickerField('Label Shade'),
        borderColor: createColorPickerField('Card Border'),
        tailwindClasses: { type: 'text', label: 'Extra Card Classes' },
    },
    defaultProps: {
        metricKey: 'totalStudents',
        apiSourceKey: '',
        customApiEndpoint: '',
        apiFieldPath: '',
        label: 'Enrolled Students',
        customValue: '1,240',
        subtitle: 'Active Academic Cohort',
        widthSpanClass: 'w-full',
        bgColor: '',
        textColor: '',
        accentColor: '',
        borderColor: '',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const cardStyleInfo = useThemeCardStyle();
        const [liveVal, setLiveVal] = useState<number | null>(null);
        const boundApiVal = useBoundApiValue(
            props.metricKey === 'api_custom' ? props.apiSourceKey : '',
            props.customApiEndpoint,
            props.apiFieldPath,
            site
        );

        useEffect(() => {
            if (!site.isLive || !site.getApiEndpoint || props.metricKey === 'custom' || props.metricKey === 'api_custom') return;
            let cancelled = false;
            fetchTenantPublicApiCached(site.getApiEndpoint('stats'))
                .then((data) => {
                    const payload = data?.stats || data?.payload || data?.paylod;
                    if (!cancelled && data?.success && payload && props.metricKey in payload) {
                        setLiveVal(Number(payload[props.metricKey] || 0));
                    }
                })
                .catch(() => {});
            return () => {
                cancelled = true;
            };
        }, [site.isLive, site.getApiEndpoint, props.metricKey]);

        const displayVal =
            props.metricKey === 'api_custom'
                ? (boundApiVal ?? (props.customValue || '0'))
                : props.metricKey === 'custom'
                    ? props.customValue || '100%'
                    : liveVal !== null
                        ? liveVal.toLocaleString()
                        : props.customValue || (props.metricKey === 'totalTeachers' ? '68' : props.metricKey === 'totalClasses' ? '24' : '1,240');

        const style: React.CSSProperties = { ...cardStyleInfo.cardStyle };
        if (props.bgColor) style.backgroundColor = props.bgColor;
        if (props.borderColor) style.borderColor = props.borderColor;
        const wrapCls = resolveItemWrapperClasses(props, '');

        return (
            <div
                ref={props.puck?.dragRef}
                style={style}
                className={`border rounded-2xl p-5 text-center space-y-1.5 shadow-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 ${cardStyleInfo.cardClassName} ${wrapCls} ${props.tailwindClasses || ''}`}
            >
                <span className="text-xs uppercase tracking-[0.2em] font-semibold block text-primary dark:text-primary-light" style={props.accentColor ? { color: props.accentColor } : undefined}>
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="label"
                        rawValue={props.label || 'Metric'}
                        isEditing={Boolean(props.puck?.isEditing)}
                    />
                </span>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white" style={props.textColor ? { color: props.textColor } : undefined}>
                    {displayVal}
                </p>
                {(props.subtitle || props.puck?.isEditing) && (
                    <span className="text-[11px] block text-slate-500 dark:text-slate-400">
                        <InlinePuckText
                            nodeId={props.id}
                            propKey="subtitle"
                            rawValue={props.subtitle || ''}
                            placeholder="Optional subtitle"
                            isEditing={Boolean(props.puck?.isEditing)}
                        />
                    </span>
                )}
            </div>
        );
    },
};

export const TailwindContactItem: ComponentConfig<any> = {
    label: 'Live Campus Contact Item',
    inline: true,
    fields: {
        contactType: {
            type: 'select',
            label: 'Contact Source',
            options: [
                { label: 'Live Campus Phone', value: 'phone' },
                { label: 'Live Campus Email', value: 'email' },
                { label: 'Live Campus Address', value: 'address' },
                { label: 'Custom Info Text', value: 'custom' },
            ],
        },
        customText: { type: 'text', label: 'Override / Custom Text' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        tailwindClasses: { type: 'text', label: 'Extra Classes' },
    },
    defaultProps: {
        contactType: 'phone',
        customText: '',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const type = props.contactType || 'phone';
        const val =
            props.customText ||
            (type === 'email' ? site.email : type === 'address' ? site.address : site.phone);
        const Icon = type === 'email' ? FiMail : type === 'address' ? FiMapPin : FiPhone;
        const wrapCls = resolveItemWrapperClasses(props, `inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 ${props.tailwindClasses || ''}`);
        return (
            <span ref={props.puck?.dragRef} className={wrapCls}>
                <Icon className="w-3.5 h-3.5 text-primary dark:text-primary-light shrink-0" />
                <span>{site.interpolate(val)}</span>
            </span>
        );
    },
};

export const TailwindDividerLine: ComponentConfig<any> = {
    label: 'Tailwind Line / Divider',
    inline: true,
    fields: {
        lineStyle: {
            type: 'select',
            label: 'Line Style',
            options: [
                { label: 'Solid Line', value: 'border-solid' },
                { label: 'Dashed Line', value: 'border-dashed' },
                { label: 'Dotted Line', value: 'border-dotted' },
            ],
        },
        lineThickness: {
            type: 'select',
            label: 'Line Thickness',
            options: [
                { label: 'Hairline (1px)', value: 'border-t' },
                { label: 'Medium (2px)', value: 'border-t-2' },
                { label: 'Bold (4px)', value: 'border-t-4' },
            ],
        },
        lineWidthClass: {
            type: 'select',
            label: 'Line Width',
            options: [
                { label: 'Full (100%)', value: 'w-full' },
                { label: '3/4 Width (75%)', value: 'w-3/4' },
                { label: 'Half Width (50%)', value: 'w-1/2' },
                { label: 'Accent Short (96px)', value: 'w-24' },
            ],
        },
        lineTone: {
            type: 'select',
            label: 'Theme Color Shade',
            options: [
                { label: 'Neutral Light/Dark Border', value: 'border-slate-200 dark:border-slate-800' },
                { label: 'Primary', value: 'border-primary' },
                { label: 'Primary Light', value: 'border-primary-light' },
                { label: 'Primary Dark', value: 'border-primary-dark' },
                { label: 'Secondary', value: 'border-secondary' },
                { label: 'Secondary Light', value: 'border-secondary-light' },
                { label: 'Secondary Dark', value: 'border-secondary-dark' },
            ],
        },
        lineColor: createColorPickerField('Custom Line Shade Override'),
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        paddingClass: {
            type: 'select',
            label: 'Vertical Spacing',
            options: [
                { label: 'Tight (py-2)', value: 'py-2' },
                { label: 'Standard (py-4)', value: 'py-4' },
                { label: 'Spacious (py-8)', value: 'py-8' },
            ],
        },
        tailwindClasses: { type: 'text', label: 'Extra Classes' },
    },
    defaultProps: {
        lineStyle: 'border-solid',
        lineThickness: 'border-t-2',
        lineWidthClass: 'w-full',
        lineTone: 'border-primary/30 dark:border-primary-light/30',
        lineColor: '',
        selfAlignClass: 'self-center mx-auto',
        widthSpanClass: 'w-full',
        paddingClass: 'py-4',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const wrapCls = resolveItemWrapperClasses(props, `${props.paddingClass || 'py-4'} flex ${props.tailwindClasses || ''}`);
        const hrAlign = props.selfAlignClass?.includes('mr-auto')
            ? 'mr-auto'
            : props.selfAlignClass?.includes('ml-auto')
                ? 'ml-auto'
                : 'mx-auto';
        return (
            <div ref={props.puck?.dragRef} className={wrapCls || 'w-full py-4 flex'}>
                <hr
                    className={`${props.lineWidthClass || 'w-full'} ${hrAlign} border-0 ${props.lineThickness || 'border-t-2'} ${props.lineStyle || 'border-solid'} ${props.lineTone || 'border-slate-200 dark:border-slate-800'}`}
                    style={props.lineColor ? { borderColor: props.lineColor } : undefined}
                />
            </div>
        );
    },
};

export const TailwindCardBox: ComponentConfig<any> = {
    label: 'Tailwind Editable Card / Box',
    inline: true,
    fields: {
        content: { type: 'slot' },
        extra: { type: 'slot' },
        eyebrow: { type: 'text', label: 'Legacy Eyebrow Label (optional)' },
        badge: { type: 'text', label: 'Legacy Top Badge (optional)' },
        title: { type: 'text', label: 'Legacy Card Title (optional)' },
        subtitle: { type: 'text', label: 'Legacy Subtitle (optional)' },
        body: { type: 'textarea', label: 'Legacy Body Description (optional)' },
        imageUrl: createThemeImagePickerField('Top Image (Theme Library / URL)', 'https://...'),
        ctaLabel: { type: 'text', label: 'Legacy Button Label (optional)' },
        ctaHref: { type: 'text', label: 'Legacy Button Path' },
        accentColor: createColorPickerField('Accent Shade'),
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Card Background Color'),
        textColor: createColorPickerField('Card Text Color'),
        borderColor: createColorPickerField('Card Border Color'),
    },
    defaultProps: {
        content: [
            { type: 'TailwindBadgePill', props: { text: 'Highlight', variant: 'primary-tint' } },
            {
                type: 'TailwindHeadingText',
                props: {
                    tag: 'h3',
                    eyebrow: '',
                    text: 'Editable Design Card',
                    fontFamilyClass: 'font-sans',
                    fontSizeClass: 'text-lg',
                    fontWeightClass: 'font-semibold',
                    paddingClass: 'p-0',
                    tailwindClasses: 'tracking-tight text-slate-900 dark:text-white',
                },
            },
            {
                type: 'TailwindTextBlock',
                props: {
                    text: 'Drag, edit, add, or remove individual text, badges, images, dividers, and buttons inside this card.',
                    paddingClass: 'p-0',
                },
            },
            {
                type: 'TailwindButton',
                props: {
                    label: 'Learn More',
                    href: '/about',
                    variant: 'outline',
                    size: 'sm',
                    showArrow: true,
                },
            },
        ],
        extra: [],
        eyebrow: '',
        badge: '',
        title: '',
        subtitle: '',
        body: '',
        imageUrl: '',
        ctaLabel: '',
        ctaHref: '/about',
        accentColor: '',
        bgColor: '',
        bgGradient: '',
        bgImageUrl: '',
        textColor: '',
        borderColor: '',
        borderWidthClass: 'border',
        borderRadiusClass: 'rounded-2xl',
        shadowClass: 'shadow-xs',
        paddingClass: 'p-6',
        tailwindClasses: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const ContentSlot = props.content;
        const ExtraSlot = props.extra;
        const isEditing = Boolean(props.puck?.isEditing);
        const box = resolveTailwindBoxStyle(props, 'flex flex-col justify-between h-full');
        const hasLegacyFields = Boolean(props.eyebrow || props.badge || props.title || props.subtitle || props.body || props.imageUrl);
        return (
            <div ref={props.puck?.dragRef} className={box.className} style={box.style}>
                <div className="space-y-3 flex-1">
                    {hasLegacyFields && (
                        <div>
                            {props.imageUrl && (
                                <div className="w-full aspect-[16/9] mb-4 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                                    <img draggable={false} src={props.imageUrl} alt={props.title || 'Card'} className="w-full h-full object-cover" />
                                </div>
                            )}
                            {(props.eyebrow || props.badge) && (
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    {props.eyebrow && (
                                        <span
                                            className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-light"
                                            style={props.accentColor ? { color: props.accentColor } : undefined}
                                        >
                                            {props.eyebrow}
                                        </span>
                                    )}
                                    {props.badge && (
                                        <span
                                            className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-light"
                                            style={props.accentColor ? { color: props.accentColor } : undefined}
                                        >
                                            {props.badge}
                                        </span>
                                    )}
                                </div>
                            )}
                            {props.title && (
                                <h3 className="text-lg font-semibold tracking-tight mb-1">{props.title}</h3>
                            )}
                            {props.subtitle && (
                                <p className="text-xs opacity-75 mb-2 font-medium">{props.subtitle}</p>
                            )}
                            {props.body && (
                                <p className="text-xs sm:text-sm opacity-85 leading-relaxed whitespace-pre-line">{props.body}</p>
                            )}
                        </div>
                    )}

                    {typeof ContentSlot === 'function' ? (
                        <ContentSlot minEmptyHeight={48} collisionAxis="y" className="flex flex-col gap-3" />
                    ) : null}
                </div>

                {(typeof ExtraSlot === 'function' || props.ctaLabel) && (
                    <div className="mt-4 space-y-3">
                        {typeof ExtraSlot === 'function' ? (
                            <ExtraSlot minEmptyHeight={24} collisionAxis="y" className="flex flex-col gap-2" />
                        ) : null}
                        {props.ctaLabel && (
                            <div>
                                <Link
                                    draggable={false}
                                    onClick={(e) => {
                                        if (isEditing) e.preventDefault();
                                    }}
                                    href={site.resolveHref(props.ctaHref || '/')}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary dark:text-primary-light hover:underline"
                                    style={props.accentColor ? { color: props.accentColor } : undefined}
                                >
                                    <span>{props.ctaLabel}</span>
                                    <span>&rarr;</span>
                                </Link>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    },
};

export const TailwindButtonRow: ComponentConfig<any> = {
    label: 'Tailwind Action Buttons',
    inline: true,
    fields: {
        content: { type: 'slot' },
        alignment: {
            type: 'select',
            label: 'Horizontal Alignment',
            options: [
                { label: 'Left (justify-start)', value: 'justify-start' },
                { label: 'Center (justify-center)', value: 'justify-center' },
                { label: 'Right (justify-end)', value: 'justify-end' },
                { label: 'Space Between (justify-between)', value: 'justify-between' },
                { label: 'Center Mobile -> Left Desktop', value: 'justify-center md:justify-start' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        buttons: {
            type: 'array',
            label: 'Legacy Buttons (optional)',
            getItemSummary: (item: any) => item.label || 'Button',
            arrayFields: {
                label: { type: 'text', label: 'Label' },
                href: createHomeModulePathField('Home Module / Path / URL', '/admission/apply'),
                variant: {
                    type: 'select',
                    label: 'Style Preset (Primary / Secondary Shades)',
                    options: [
                        { label: 'Primary Solid', value: 'primary' },
                        { label: 'Primary Dark', value: 'primary-dark' },
                        { label: 'Secondary Solid', value: 'secondary' },
                        { label: 'Secondary Dark', value: 'secondary-dark' },
                        { label: 'Outline Bordered (Light/Dark)', value: 'outline' },
                        { label: 'White Contrast', value: 'white' },
                    ],
                },
                bgColor: createColorPickerField('Custom Bg Shade'),
                textColor: createColorPickerField('Custom Text Shade', '#ffffff'),
                tailwindClasses: { type: 'text', label: 'Custom Button Classes' },
            },
        },
        tailwindClasses: { type: 'text', label: 'Row Container Classes' },
    },
    defaultProps: {
        content: [
            { type: 'TailwindButton', props: { label: 'Apply Online', href: '/admission/apply', variant: 'primary' } },
            { type: 'TailwindButton', props: { label: 'Contact Campus', href: '/contact', variant: 'outline' } },
        ],
        alignment: 'justify-start',
        widthSpanClass: '',
        buttons: [],
        tailwindClasses: 'py-2',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const isEditing = Boolean(props.puck?.isEditing);
        const ContentSlot = props.content;
        const alignment = props.alignment || 'justify-start';
        const buttons = Array.isArray(props.buttons) ? props.buttons : [];
        const wrapCls = resolveItemWrapperClasses(props, `flex flex-wrap items-center gap-3 ${alignment} ${props.tailwindClasses || ''}`);
        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                {buttons
                    .filter((btn: any) => isEditing || site.isPathAllowed(site.interpolate(btn?.href || '/') || '/'))
                    .map((btn: any, i: number) => {
                    const presetCls =
                        btn.variant === 'secondary'
                            ? 'bg-secondary hover:bg-secondary-dark text-white shadow-sm'
                            : btn.variant === 'secondary-dark'
                                ? 'bg-secondary-dark hover:bg-secondary text-white shadow-sm'
                                : btn.variant === 'primary-dark'
                                    ? 'bg-primary-dark hover:bg-primary text-white shadow-sm'
                                    : btn.variant === 'outline'
                                        ? 'border border-slate-300 dark:border-slate-700 hover:border-primary text-slate-800 dark:text-slate-100 hover:text-primary dark:hover:text-primary-light'
                                        : btn.variant === 'white'
                                            ? 'bg-white text-slate-900 hover:bg-slate-100 shadow-xs'
                                            : 'bg-primary hover:bg-primary-dark text-white shadow-sm';

                    const customStyle: React.CSSProperties = {};
                    if (btn.bgColor) customStyle.backgroundColor = btn.bgColor;
                    if (btn.textColor) customStyle.color = btn.textColor;

                    return (
                        <Link
                            key={i}
                            draggable={false}
                            onClick={(e) => {
                                if (isEditing) e.preventDefault();
                            }}
                            href={site.resolveHref(btn.href || '/')}
                            style={customStyle}
                            className={`inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${presetCls} ${btn.tailwindClasses || ''}`}
                        >
                            {btn.label || 'Button'}
                        </Link>
                    );
                })}
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot minEmptyHeight={buttons.length > 0 && !isEditing ? 0 : 40} collisionAxis="dynamic" className={`flex flex-wrap items-center gap-3 ${alignment}`} />
                ) : null}
            </div>
        );
    },
};

export const TailwindMediaBox: ComponentConfig<any> = {
    label: 'Tailwind Media / Image Box',
    inline: true,
    fields: {
        imageUrl: createThemeImagePickerField('Image (Theme Library / Cloudinary / URL)', 'https://...'),
        ...API_BINDING_FIELDS,
        alt: { type: 'text', label: 'Alt Text' },
        caption: { type: 'text', label: 'Optional Caption' },
        aspectClass: {
            type: 'select',
            label: 'Aspect Ratio',
            options: [
                { label: 'Wide (16:9)', value: 'aspect-[16/9]' },
                { label: 'Banner (21:9)', value: 'aspect-[21/9]' },
                { label: 'Classic (4:3)', value: 'aspect-[4/3]' },
                { label: 'Square (1:1)', value: 'aspect-square' },
                { label: 'Auto Height', value: 'aspect-auto' },
            ],
        },
        objectFitClass: {
            type: 'select',
            label: 'Image Fit',
            options: [
                { label: 'Cover Fill (object-cover)', value: 'object-cover' },
                { label: 'Contain Full (object-contain)', value: 'object-contain' },
            ],
        },
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Frame Background Color'),
        borderColor: createColorPickerField('Frame Border Color'),
    },
    defaultProps: {
        imageUrl: '',
        apiSourceKey: '',
        customApiEndpoint: '',
        apiFieldPath: '',
        alt: 'Campus showcase',
        caption: '',
        aspectClass: 'aspect-[16/9]',
        objectFitClass: 'object-cover',
        widthSpanClass: 'w-full',
        borderRadiusClass: 'rounded-2xl',
        borderWidthClass: 'border',
        tailwindClasses: 'overflow-hidden bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-800',
    },
    render: (props: any) => {
        const site = useSafeTenantSiteHelpers();
        const apiImageVal = useBoundApiValue(props.apiSourceKey, props.customApiEndpoint, props.apiFieldPath, site);
        const rawInterpolatedImg = props.imageUrl ? site.interpolate(props.imageUrl) : '';
        const resolvedImgUrl =
            apiImageVal || (rawInterpolatedImg && !rawInterpolatedImg.includes('{{') ? rawInterpolatedImg : '');
        const box = resolveTailwindBoxStyle(props, `relative overflow-hidden ${props.aspectClass || 'aspect-[16/9]'}`);
        const wrapCls = resolveItemWrapperClasses({ visibilityClass: props.visibilityClass, selfAlignClass: props.selfAlignClass, widthSpanClass: props.widthSpanClass, rowSpanClass: props.rowSpanClass, flexBasisClass: props.flexBasisClass, orderClass: props.orderClass }, 'space-y-2');
        return (
            <figure ref={props.puck?.dragRef} className={wrapCls || 'w-full space-y-2'}>
                <div className={box.className} style={box.style}>
                    {resolvedImgUrl ? (
                        <img draggable={false} src={resolvedImgUrl} alt={site.interpolate(props.alt) || 'Image'} className={`w-full h-full ${props.objectFitClass || 'object-cover'}`} />
                    ) : (
                        <div className="w-full h-full min-h-[160px] p-6 flex flex-col items-center justify-center text-center gap-2 text-slate-500 dark:text-slate-400">
                            <div className="w-11 h-11 rounded-2xl bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-light flex items-center justify-center">
                                <FiBookOpen className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-medium">{site.interpolate(props.alt) || site.schoolName}</span>
                        </div>
                    )}
                </div>
                {props.caption && (
                    <figcaption className={`text-xs text-slate-500 dark:text-slate-400 ${props.textAlignClass || 'text-center'}`}>
                        <InlinePuckText
                            nodeId={props.id}
                            propKey="caption"
                            rawValue={props.caption}
                            renderedValue={site.interpolate(props.caption)}
                            isEditing={Boolean(props.puck?.isEditing)}
                        />
                    </figcaption>
                )}
            </figure>
        );
    },
};

export const TailwindShapeBlock = createShapeBlockConfig({
    label: 'Shape (Star, Round, Square, Rect)',
    defaultWidth: '100px',
    defaultHeight: '100px',
    defaultShape: 'star',
    defaultColor: 'var(--primary)',
});
