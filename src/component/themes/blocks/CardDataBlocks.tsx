'use client';
import React, { useContext } from 'react';
import Link from 'next/link';
import { ComponentConfig } from '@puckeditor/core';
import { FiArrowRight, FiAward, FiCalendar, FiDownload, FiFileText, FiImage } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { buildCardRecordHref, resolveCardFieldValue, useCardRecord } from 'src/component/themes/CardRecordContext';
import { WEBSITE_CARD_SCHEMAS } from 'src/lib/themes/cardSchemas';
import { createColorPickerField } from 'src/component/themes/puckFields';
import {
    FONT_FAMILY_OPTIONS,
    FONT_SIZE_OPTIONS,
    FONT_WEIGHT_OPTIONS,
    resolveItemWrapperClasses,
    resolveTailwindBoxStyle,
    TAILWIND_BOX_FIELDS,
    TAILWIND_ITEM_LAYOUT_FIELDS,
    TEXT_ALIGN_OPTIONS,
} from 'src/lib/puck/tailwindStyleHelpers';
import { InlinePuckText } from './InlinePuckText';

const COMMON_SCHEMA_COLUMN_OPTIONS = Array.from(
    new Map(
        WEBSITE_CARD_SCHEMAS.flatMap((s) =>
            s.columns.map((c) => [c.key, { label: `${c.label} (${c.key})`, value: c.key }])
        )
    ).values()
);

function useResolveTenantUrl() {
    const ctx = useContext<any>(TenantWebsiteContext);
    return (path: string) => {
        if (!path) return '#';
        if (path.startsWith('http://') || path.startsWith('https://')) return path;
        if (ctx?.tenantUrl) return ctx.tenantUrl(path);
        return path;
    };
}

function stripHtmlTags(raw: any): string {
    if (!raw) return '';
    return String(raw).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function formatDynamicValue(val: any, formatType: string): string {
    if (val === null || val === undefined || val === '') return '';
    if (formatType === 'date') {
        const d = new Date(val);
        if (!Number.isNaN(d.getTime())) {
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        }
    }
    if (formatType === 'number') {
        const n = Number(val);
        if (!Number.isNaN(n)) return n.toLocaleString();
    }
    if (formatType === 'strip_html') {
        return stripHtmlTags(val);
    }
    if (typeof val === 'boolean') return val ? 'Yes' : '';
    return String(val);
}

export const CardContainerBlock: ComponentConfig<any> = {
    label: 'Card Shell Box (DB Card)',
    inline: true,
    fields: {
        content: { type: 'slot' },
        layoutDirection: {
            type: 'select',
            label: 'Card Direction',
            options: [
                { label: 'Vertical Card (flex-col)', value: 'flex flex-col justify-between' },
                { label: 'Horizontal Row Card (flex-col md:flex-row)', value: 'flex flex-col md:flex-row md:items-center justify-between' },
            ],
        },
        gapClass: {
            type: 'select',
            label: 'Inner Gap',
            options: [
                { label: 'Compact (gap-2)', value: 'gap-2' },
                { label: 'Standard (gap-3.5)', value: 'gap-3.5' },
                { label: 'Spacious (gap-5)', value: 'gap-5' },
            ],
        },
        hoverEffect: {
            type: 'select',
            label: 'Hover Animation',
            options: [
                { label: 'Lift & Highlight Primary Border', value: 'hover:-translate-y-1 hover:shadow-lg hover:border-primary/50 transition-all duration-200' },
                { label: 'Primary Border Only', value: 'hover:border-primary/60 hover:shadow-md transition-all duration-200' },
                { label: 'None', value: '' },
            ],
        },
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Card Background Color'),
        textColor: createColorPickerField('Card Text Color'),
        borderColor: createColorPickerField('Card Border Color'),
    },
    defaultProps: {
        content: [],
        layoutDirection: 'flex flex-col justify-between',
        gapClass: 'gap-3.5',
        hoverEffect: 'hover:-translate-y-1 hover:shadow-lg hover:border-primary/50 transition-all duration-200',
        borderWidthClass: 'border',
        borderRadiusClass: 'rounded-2xl',
        shadowClass: 'shadow-xs',
        paddingClass: 'p-4 sm:p-5',
        minHeightClass: 'h-full',
        tailwindClasses: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 overflow-hidden',
    },
    render: (props: any) => {
        const ContentSlot = props.content;
        const themeCard = useThemeCardStyle();
        const box = resolveTailwindBoxStyle(
            props,
            `group ${props.hoverEffect || ''} ${themeCard.cardClassName}`
        );
        const finalRadius = box.style.borderRadius ?? themeCard.cardStyle?.borderRadius;
        return (
            <div
                ref={props.puck?.dragRef}
                className={box.className}
                style={{
                    ...themeCard.cardStyle,
                    ...box.style,
                    ...(finalRadius !== undefined ? { borderRadius: finalRadius } : {}),
                }}
            >
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={56}
                        collisionAxis="y"
                        className={`w-full h-full ${props.layoutDirection || 'flex flex-col justify-between'} ${props.gapClass || 'gap-3.5'}`}
                    />
                ) : null}
            </div>
        );
    },
};

export const CardDataTextBlock: ComponentConfig<any> = {
    label: 'Card DB Field Text',
    inline: true,
    fields: {
        fieldKey: {
            type: 'select',
            label: 'Schema Column (website_tables.psql)',
            options: [
                { label: 'Custom Template / Key Below', value: '_custom' },
                ...COMMON_SCHEMA_COLUMN_OPTIONS,
            ],
        },
        customFieldTemplate: {
            type: 'text',
            label: 'Custom Column Key or {{token}} Template',
        },
        prefixText: { type: 'text', label: 'Prefix Label (optional, e.g. Venue: )' },
        suffixText: { type: 'text', label: 'Suffix Text (optional, e.g. Seats)' },
        formatType: {
            type: 'select',
            label: 'Value Formatting',
            options: [
                { label: 'Plain Text', value: 'plain' },
                { label: 'Strip HTML Snippet', value: 'strip_html' },
                { label: 'Formatted Date', value: 'date' },
                { label: 'Formatted Number', value: 'number' },
            ],
        },
        tag: {
            type: 'select',
            label: 'HTML Tag',
            options: [
                { label: 'Title (H3)', value: 'h3' },
                { label: 'Heading (H4)', value: 'h4' },
                { label: 'Paragraph (p)', value: 'p' },
                { label: 'Inline Meta (span)', value: 'span' },
            ],
        },
        lineClamp: {
            type: 'select',
            label: 'Line Clamp',
            options: [
                { label: 'No Clamp', value: '' },
                { label: '1 Line', value: 'line-clamp-1' },
                { label: '2 Lines', value: 'line-clamp-2' },
                { label: '3 Lines', value: 'line-clamp-3' },
            ],
        },
        hideIfEmpty: {
            type: 'radio',
            label: 'Hide When Field Empty',
            options: [
                { label: 'Hide', value: true },
                { label: 'Keep Placeholder', value: false },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        fontFamilyClass: { type: 'select', label: 'Font Family', options: FONT_FAMILY_OPTIONS },
        fontSizeClass: { type: 'select', label: 'Font Size', options: FONT_SIZE_OPTIONS },
        fontWeightClass: { type: 'select', label: 'Font Weight', options: FONT_WEIGHT_OPTIONS },
        textAlignClass: { type: 'select', label: 'Alignment', options: TEXT_ALIGN_OPTIONS },
        textColor: createColorPickerField('Text Shade'),
        bgColor: createColorPickerField('Background Shade'),
        tailwindClasses: { type: 'text', label: 'Extra Tailwind Classes' },
    },
    defaultProps: {
        fieldKey: 'title',
        customFieldTemplate: '',
        prefixText: '',
        suffixText: '',
        formatType: 'strip_html',
        tag: 'h3',
        lineClamp: 'line-clamp-2',
        hideIfEmpty: true,
        fontFamilyClass: 'font-sans',
        fontSizeClass: 'text-sm sm:text-base',
        fontWeightClass: 'font-semibold',
        textAlignClass: 'text-left',
        tailwindClasses: 'text-slate-900 dark:text-white group-hover:text-primary transition-colors',
    },
    render: (props: any) => {
        const { record } = useCardRecord();
        const isEditing = Boolean(props.puck?.isEditing);
        const keyToResolve = props.fieldKey === '_custom' || !props.fieldKey ? props.customFieldTemplate : props.fieldKey;
        const rawVal = resolveCardFieldValue(record, keyToResolve || 'title');
        const formatted = formatDynamicValue(rawVal, props.formatType || 'strip_html');

        if (!formatted && props.hideIfEmpty !== false && !isEditing) {
            return <></>;
        }

        const display = formatted
            ? `${props.prefixText || ''}${formatted}${props.suffixText || ''}`
            : `[${keyToResolve || 'field'}]`;

        const box = resolveTailwindBoxStyle(props, props.lineClamp || '');
        const wrapCls = resolveItemWrapperClasses(props);
        const Tag: any = ['h3', 'h4', 'p', 'span'].includes(props.tag) ? props.tag : 'h3';

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <Tag className={box.className} style={box.style}>
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="prefixText"
                        rawValue={props.prefixText || ''}
                        renderedValue={display}
                        isEditing={isEditing}
                    />
                </Tag>
            </div>
        );
    },
};

export const CardDataBadgeBlock: ComponentConfig<any> = {
    label: 'Card DB Field Badge / Pill',
    inline: true,
    fields: {
        fieldKey: {
            type: 'select',
            label: 'Schema Column (website_tables.psql)',
            options: [
                { label: 'Custom Label / Key Below', value: '_custom' },
                ...COMMON_SCHEMA_COLUMN_OPTIONS,
            ],
        },
        customLabelOrKey: { type: 'text', label: 'Custom Static Text or Column Key' },
        prefixText: { type: 'text', label: 'Prefix (e.g. For )' },
        booleanTrueLabel: { type: 'text', label: 'Label When Boolean True (e.g. Pinned)' },
        formatType: {
            type: 'select',
            label: 'Value Formatting',
            options: [
                { label: 'Auto Text / Boolean', value: 'plain' },
                { label: 'Formatted Date', value: 'date' },
            ],
        },
        tone: {
            type: 'select',
            label: 'Primary / Secondary Color Shade',
            options: [
                { label: 'Primary Tint Pill', value: 'primary-tint' },
                { label: 'Secondary Tint Pill', value: 'secondary-tint' },
                { label: 'Primary Solid Pill', value: 'primary-solid' },
                { label: 'Secondary Solid Pill', value: 'secondary-solid' },
                { label: 'Neutral Light/Dark Outline', value: 'neutral' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
        tailwindClasses: { type: 'text', label: 'Extra Classes' },
    },
    defaultProps: {
        fieldKey: 'category',
        customLabelOrKey: '',
        prefixText: '',
        booleanTrueLabel: 'Featured',
        formatType: 'plain',
        tone: 'primary-tint',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const { record } = useCardRecord();
        const isEditing = Boolean(props.puck?.isEditing);
        const key = props.fieldKey === '_custom' || !props.fieldKey ? props.customLabelOrKey : props.fieldKey;
        const raw = record ? resolveCardFieldValue(record, key || 'category') : '';

        let label = '';
        if (typeof raw === 'boolean') {
            label = raw ? (props.booleanTrueLabel || 'Active') : '';
        } else {
            const fmt = formatDynamicValue(raw, props.formatType || 'plain');
            if (fmt) label = `${props.prefixText || ''}${fmt}`;
            else if (props.fieldKey === '_custom' && props.customLabelOrKey && !record?.[props.customLabelOrKey]) {
                label = props.customLabelOrKey;
            }
        }

        if (!label && !isEditing) return <></>;

        const toneCls =
            props.tone === 'primary-solid'
                ? 'bg-primary text-white border-primary'
                : props.tone === 'secondary-solid'
                    ? 'bg-secondary text-white border-secondary'
                    : props.tone === 'secondary-tint'
                        ? 'bg-secondary/10 dark:bg-secondary/20 text-secondary dark:text-secondary-light border-secondary/25'
                        : props.tone === 'neutral'
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            : 'bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-light border-primary/25';

        const wrapCls = resolveItemWrapperClasses(props, 'inline-flex');
        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${toneCls} ${props.tailwindClasses || ''}`}>
                    {props.formatType === 'date' && <FiCalendar className="w-3 h-3" />}
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="booleanTrueLabel"
                        rawValue={props.booleanTrueLabel || ''}
                        renderedValue={label || `[${key || 'badge'}]`}
                        isEditing={isEditing}
                    />
                </span>
            </div>
        );
    },
};

export const CardDataImageBlock: ComponentConfig<any> = {
    label: 'Card DB Record Image',
    inline: true,
    fields: {
        imageField: {
            type: 'select',
            label: 'Image Column (website_tables.psql)',
            options: [
                { label: 'Auto Detect (image / image_url / photo_url / thumbnail_url)', value: 'image' },
                { label: 'Event / Facility Image (image)', value: 'image' },
                { label: 'News / Award Image (image_url)', value: 'image_url' },
                { label: 'Teacher / Alumni Photo (photo_url)', value: 'photo_url' },
                { label: 'Course Thumbnail (thumbnail_url)', value: 'thumbnail_url' },
                { label: 'Club Logo (logo_url)', value: 'logo_url' },
            ],
        },
        aspectClass: {
            type: 'select',
            label: 'Aspect Ratio',
            options: [
                { label: 'Wide (16:9)', value: 'aspect-[16/9]' },
                { label: 'Classic (4:3)', value: 'aspect-[4/3]' },
                { label: 'Square (1:1)', value: 'aspect-square' },
                { label: 'Compact Banner (h-28)', value: 'h-28' },
            ],
        },
        objectFitClass: {
            type: 'select',
            label: 'Fit',
            options: [
                { label: 'Cover (object-cover)', value: 'object-cover' },
                { label: 'Contain (object-contain)', value: 'object-contain' },
            ],
        },
        showPlaceholderIfEmpty: {
            type: 'radio',
            label: 'Fallback Placeholder When No Image',
            options: [
                { label: 'Show Icon Box', value: true },
                { label: 'Hide Area', value: false },
            ],
        },
        borderRadiusClass: {
            type: 'select',
            label: 'Radius',
            options: [
                { label: 'Rounded XL', value: 'rounded-xl' },
                { label: 'Sharp Flush', value: 'rounded-none' },
                { label: 'Rounded Full Circle', value: 'rounded-full' },
            ],
        },
        overlaySlot: { type: 'slot' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        imageField: 'image',
        aspectClass: 'aspect-[16/9]',
        objectFitClass: 'object-cover',
        showPlaceholderIfEmpty: true,
        borderRadiusClass: 'rounded-xl',
        overlaySlot: [],
    },
    render: (props: any) => {
        const { cardKey, record } = useCardRecord();
        const isEditing = Boolean(props.puck?.isEditing);
        const imgUrl = resolveCardFieldValue(record, props.imageField || 'image');
        const alt = record?.title || record?.name || 'Card Visual';
        const OverlaySlot = props.overlaySlot;

        if (!imgUrl && props.showPlaceholderIfEmpty === false && !isEditing) {
            return <></>;
        }

        const Icon = cardKey === 'award' ? FiAward : cardKey === 'notice' ? FiFileText : cardKey === 'event' ? FiCalendar : FiImage;
        const initials = record?.name ? String(record.name).slice(0, 2).toUpperCase() : '';
        const wrapCls = resolveItemWrapperClasses(props, 'w-full');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <div className={`w-full ${props.aspectClass || 'aspect-[16/9]'} ${props.borderRadiusClass || 'rounded-xl'} bg-slate-100 dark:bg-slate-800 relative overflow-hidden flex items-center justify-center`}>
                    {imgUrl ? (
                        <img
                            draggable={false}
                            src={imgUrl}
                            alt={alt}
                            className={`w-full h-full ${props.objectFitClass || 'object-cover'} group-hover:scale-105 transition-transform duration-500`}
                        />
                    ) : (
                        <div className="flex flex-col items-center justify-center gap-1.5 text-primary/60 dark:text-primary-light/70 p-4">
                            {initials ? (
                                <span className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-sm text-primary dark:text-primary-light">
                                    {initials}
                                </span>
                            ) : (
                                <Icon className="w-7 h-7" />
                            )}
                            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                {props.imageField || 'image'}
                            </span>
                        </div>
                    )}
                    {typeof OverlaySlot === 'function' ? (
                        <OverlaySlot minEmptyHeight={20} collisionAxis="dynamic" className="absolute top-2.5 right-2.5 flex items-center gap-1.5" />
                    ) : null}
                </div>
            </div>
        );
    },
};

export const CardDataActionLinkBlock: ComponentConfig<any> = {
    label: 'Card DB Action Button / Link',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Button / Link Text' },
        actionType: {
            type: 'select',
            label: 'Target Action',
            options: [
                { label: 'Record Detail Page (Auto Slug/ID)', value: 'detail' },
                { label: 'Download PDF / Drive URL (Notices)', value: 'download' },
                { label: 'Custom Path Prefix', value: 'custom' },
            ],
        },
        customPathPrefix: { type: 'text', label: 'Custom Prefix (e.g. /events)' },
        variant: {
            type: 'select',
            label: 'Style Preset',
            options: [
                { label: 'Text Link with Arrow (Primary)', value: 'link' },
                { label: 'Primary Solid Full Width', value: 'primary-full' },
                { label: 'Primary Compact Pill', value: 'primary-sm' },
                { label: 'Secondary Solid Compact', value: 'secondary-sm' },
                { label: 'Outline Compact Button', value: 'outline-sm' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        label: 'View Details',
        actionType: 'detail',
        customPathPrefix: '',
        variant: 'link',
    },
    render: (props: any) => {
        const resolveHref = useResolveTenantUrl();
        const { cardKey, record, linkHref } = useCardRecord();
        const isEditing = Boolean(props.puck?.isEditing);

        let targetHref = linkHref || buildCardRecordHref(cardKey, record);
        if (props.actionType === 'download') {
            targetHref = record?.pdf_url || record?.drive_url || targetHref;
        } else if (props.actionType === 'custom' && props.customPathPrefix) {
            const param = record?.slug || record?.username || record?.id || '';
            targetHref = param ? `${props.customPathPrefix.replace(/\/$/, '')}/${param}` : props.customPathPrefix;
        }

        const isExternal = targetHref.startsWith('http://') || targetHref.startsWith('https://');
        const resolved = isExternal ? targetHref : resolveHref(targetHref);

        const variant = props.variant || 'link';
        const btnCls =
            variant === 'primary-full'
                ? 'w-full justify-center py-2.5 px-4 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold shadow-xs'
                : variant === 'primary-sm'
                    ? 'px-3.5 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold shadow-xs'
                    : variant === 'secondary-sm'
                        ? 'px-3.5 py-2 bg-secondary hover:bg-secondary-dark text-white rounded-xl text-xs font-semibold shadow-xs'
                        : variant === 'outline-sm'
                            ? 'px-3.5 py-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary rounded-xl text-xs font-semibold'
                            : 'text-xs font-semibold text-primary dark:text-primary-light justify-between w-full pt-2 border-t border-slate-100 dark:border-slate-800';

        const wrapCls = resolveItemWrapperClasses(props, variant === 'primary-full' || variant === 'link' ? 'w-full' : 'inline-flex');
        const Icon = props.actionType === 'download' ? FiDownload : FiArrowRight;

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <Link
                    draggable={false}
                    target={props.actionType === 'download' ? '_blank' : undefined}
                    onClick={(e) => {
                        if (isEditing) e.preventDefault();
                    }}
                    href={resolved}
                    className={`inline-flex items-center gap-1.5 transition-all ${btnCls}`}
                >
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="label"
                        rawValue={props.label || 'View Details'}
                        isEditing={isEditing}
                    />
                    <Icon className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
            </div>
        );
    },
};
