'use client';
import React from 'react';
import { ComponentConfig, Config, Viewports } from '@puckeditor/core';
import { normalizePuckData, PuckDataShape } from 'src/lib/themes/types';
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
import { createColorPickerField } from 'src/component/themes/puckFields';
import { InlinePuckText } from 'src/component/themes/blocks/InlinePuckText';
import { createShapeBlockConfig } from 'src/component/puck/ShapeBlock';
import { toCardPixels } from 'src/lib/templates/idCardPuckStarter';

export const DOCUMENT_PUCK_VIEWPORTS: Viewports = [
    { width: 794, height: 'auto', label: 'A4 Portrait (210×297 mm)' },
    { width: 1123, height: 'auto', label: 'A4 Landscape (297×210 mm)' },
    { width: 1080, height: 'auto', label: 'Poster (1080 px)' },
];

export function interpolateDocumentText(text: any, replacements?: Record<string, any>): string {
    if (text === null || text === undefined) return '';
    let str = String(text);
    if (!replacements) return str;
    for (const [rawKey, rawVal] of Object.entries(replacements)) {
        const cleanVal = rawVal === null || rawVal === undefined ? '' : String(rawVal);
        const keyWithBraces = rawKey.startsWith('{{') ? rawKey : `{{${rawKey}}}`;
        const escaped = keyWithBraces.replace(/([{}])/g, '\\$1');
        str = str.replace(new RegExp(escaped, 'g'), cleanVal);
    }
    return str;
}

function interpolateValueDeep(val: any, replacements: Record<string, any>): any {
    if (typeof val === 'string') return interpolateDocumentText(val, replacements);
    if (Array.isArray(val)) return val.map((item) => interpolateValueDeep(item, replacements));
    if (val && typeof val === 'object') {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(val)) {
            out[k] = interpolateValueDeep(v, replacements);
        }
        return out;
    }
    return val;
}

export function interpolatePuckData(raw: any, replacements: Record<string, any>): PuckDataShape {
    const normalized = normalizePuckData(raw);
    return {
        root: { props: interpolateValueDeep(normalized.root?.props || {}, replacements) },
        content: (normalized.content || []).map((item) => ({
            ...item,
            props: interpolateValueDeep(item.props || {}, replacements),
        })),
        zones: interpolateValueDeep(normalized.zones || {}, replacements),
    };
}

function parsePipeRows(text: string): Array<{ label: string; value: string }> {
    if (!text) return [];
    return text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const idx = line.indexOf('|');
            if (idx === -1) return { label: line, value: '' };
            return {
                label: line.slice(0, idx).trim(),
                value: line.slice(idx + 1).trim(),
            };
        });
}

function isRenderableImageUrl(src?: string): boolean {
    if (!src) return false;
    const clean = String(src).trim();
    if (!clean || clean.includes('{{')) return false;
    return clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('/') || clean.startsWith('data:image/');
}

function buildDocQrMatrix(seedText: string, size = 13): boolean[][] {
    const str = String(seedText || 'DOC-VERIFY');
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const grid: boolean[][] = [];
    for (let r = 0; r < size; r++) {
        const row: boolean[] = [];
        for (let c = 0; c < size; c++) {
            const inTL = r < 4 && c < 4;
            const inTR = r < 4 && c >= size - 4;
            const inBL = r >= size - 4 && c < 4;
            if (inTL || inTR || inBL) {
                const rr = r >= size - 4 ? r - (size - 4) : r;
                const cc = c >= size - 4 ? c - (size - 4) : c;
                const border = rr === 0 || rr === 3 || cc === 0 || cc === 3;
                const center = rr >= 1 && rr <= 2 && cc >= 1 && cc <= 2 && (rr === 1 || cc === 1);
                row.push(border || center);
            } else {
                hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
                row.push(((hash >>> 0) % 10) < 5);
            }
        }
        grid.push(row);
    }
    return grid;
}

const DOC_API_FIELD_OPTIONS = [
    { label: 'Custom Text / Tags Below', value: '_custom' },
    { label: 'School / Institution ({{school_name}})', value: '{{school_name}}' },
    { label: 'School Address ({{school_address}})', value: '{{school_address}}' },
    { label: 'Recipient Name ({{recipient_name}})', value: '{{recipient_name}}' },
    { label: 'Student Name ({{student_name}})', value: '{{student_name}}' },
    { label: 'Applicant Name ({{applicant_name}})', value: '{{applicant_name}}' },
    { label: 'Award Title ({{award_title}})', value: '{{award_title}}' },
    { label: 'Certificate ID ({{certificate_no}})', value: '{{certificate_no}}' },
    { label: 'TC Serial No ({{tc_serial}})', value: '{{tc_serial}}' },
    { label: 'Testimonial Ref ({{testimonial_no}})', value: '{{testimonial_no}}' },
    { label: 'Receipt No ({{receipt_no}})', value: '{{receipt_no}}' },
    { label: 'Issue Date ({{issue_date}})', value: '{{issue_date}}' },
    { label: 'Event Date ({{event_date}})', value: '{{event_date}}' },
    { label: 'Father Name ({{father_name}})', value: '{{father_name}}' },
    { label: 'Mother Name ({{mother_name}})', value: '{{mother_name}}' },
    { label: 'Registration No ({{registration_no}})', value: '{{registration_no}}' },
    { label: 'Class Name ({{class_name}})', value: '{{class_name}}' },
    { label: 'Exam Roll ({{exam_roll}})', value: '{{exam_roll}}' },
    { label: 'Application No ({{application_no}})', value: '{{application_no}}' },
    { label: 'Achievement Text ({{achievement_description}})', value: '{{achievement_description}}' },
    { label: 'Paid Amount ({{paid_amount}})', value: '{{paid_amount}}' },
    { label: 'Poster Headline ({{headline}})', value: '{{headline}}' },
    { label: 'Poster CTA ({{call_to_action}})', value: '{{call_to_action}}' },
];

/* ============================================================================
 * SLOT-BASED CONTAINERS (EXACT THEME BUILDER STRUCTURE)
 * ============================================================================ */

export const DocSectionBox: ComponentConfig<any> = {
    label: 'Section / Flex & Grid Box',
    inline: true,
    fields: {
        content: { type: 'slot' },
        layoutDirection: {
            type: 'select',
            label: 'Container Layout Mode',
            options: [
                { label: 'Vertical Stack (flex-col)', value: 'flex flex-col' },
                { label: 'Horizontal Row Wrap (flex-row flex-wrap)', value: 'flex flex-row flex-wrap' },
                { label: 'Horizontal Row (flex-row)', value: 'flex flex-row' },
                { label: 'Grid: 2 Columns', value: 'grid grid-cols-2' },
                { label: 'Grid: 3 Columns', value: 'grid grid-cols-3' },
                { label: 'Grid: 4 Columns', value: 'grid grid-cols-4' },
            ],
        },
        justifyContent: {
            type: 'select',
            label: 'Main-Axis Align (Justify)',
            options: FLEX_JUSTIFY_OPTIONS,
        },
        alignItems: {
            type: 'select',
            label: 'Cross-Axis Align (Items)',
            options: FLEX_ALIGN_OPTIONS,
        },
        justifyItems: {
            type: 'select',
            label: 'Grid Cell Align (justify-items)',
            options: JUSTIFY_ITEMS_OPTIONS,
        },
        gapCss: { type: 'text', label: 'Gap (e.g. 12px)' },
        flexGrowPage: {
            type: 'radio',
            label: 'Expand Page Middle Height',
            options: [
                { label: 'Auto Height', value: false },
                { label: 'Expand (flex-1)', value: true },
            ],
        },
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Background Color', ''),
        textColor: createColorPickerField('Text Color', ''),
        borderColor: createColorPickerField('Border Color', ''),
    },
    defaultProps: {
        content: [],
        layoutDirection: 'flex flex-col',
        justifyContent: 'justify-center',
        alignItems: 'items-center',
        justifyItems: 'justify-items-stretch',
        gapCss: '10px',
        flexGrowPage: false,
        paddingClass: 'p-6',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const ContentSlot = props.content;
        const layout = props.layoutDirection || 'flex flex-col';
        const collisionAxis = layout.includes('flex-row') || layout.includes('grid') ? 'dynamic' : 'y';
        const resolved = resolveTailwindBoxStyle(props);
        const jItems = layout.includes('grid') ? (props.justifyItems || 'justify-items-stretch') : '';

        return (
            <section
                ref={props.puck?.dragRef}
                className={`w-full ${props.flexGrowPage ? 'flex-1' : ''} ${resolved.className}`}
                style={resolved.style}
            >
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={44}
                        collisionAxis={collisionAxis}
                        className={`w-full h-full ${layout} ${props.justifyContent || 'justify-center'} ${props.alignItems || 'items-center'} ${jItems}`}
                        style={{ gap: props.gapCss || '10px' }}
                    />
                ) : null}
            </section>
        );
    },
};

export const DocColumnsBlock: ComponentConfig<any> = {
    label: 'Multi-Column Row (2–4 Cols)',
    inline: true,
    fields: {
        columns: {
            type: 'select',
            label: 'Column Count',
            options: [
                { label: '2 Columns', value: 2 },
                { label: '3 Columns', value: 3 },
                { label: '4 Columns', value: 4 },
            ],
        },
        templateColumns: { type: 'text', label: 'Column Sizes (e.g. 1fr auto 1fr)' },
        gapCss: { type: 'text', label: 'Column Gap (e.g. 16px)' },
        rowAlignItems: {
            type: 'select',
            label: 'Row Vertical Align',
            options: [
                { label: 'Bottom (end)', value: 'end' },
                { label: 'Center', value: 'center' },
                { label: 'Top (start)', value: 'start' },
                { label: 'Stretch', value: 'stretch' },
            ],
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
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Row Background Color', ''),
        borderColor: createColorPickerField('Row Border Color', ''),
    },
    defaultProps: {
        columns: 3,
        templateColumns: '',
        gapCss: '16px',
        rowAlignItems: 'end',
        colJustifyContent: 'justify-center',
        colAlignItems: 'items-stretch',
        paddingClass: 'p-6',
        col_0: [],
        col_1: [],
        col_2: [],
        col_3: [],
        tailwindClasses: '',
    },
    render: (props: any) => {
        const cols = [2, 3, 4].includes(Number(props.columns)) ? Number(props.columns) : 3;
        const gridCols = props.templateColumns?.trim()
            ? props.templateColumns.trim()
            : `repeat(${cols}, minmax(0, 1fr))`;
        const resolved = resolveTailwindBoxStyle(props, 'w-full');
        const slotList = [props.col_0, props.col_1, props.col_2, props.col_3];
        const indices = Array.from({ length: cols }, (_, i) => i);

        return (
            <div ref={props.puck?.dragRef} className={resolved.className} style={resolved.style}>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: gridCols,
                        gap: props.gapCss || '16px',
                        alignItems: props.rowAlignItems || 'end',
                        width: '100%',
                    }}
                >
                    {indices.map((idx) => {
                        const ColSlot = slotList[idx];
                        return (
                            <div key={idx} className="min-w-0 h-full">
                                {typeof ColSlot === 'function' ? (
                                    <ColSlot
                                        minEmptyHeight={44}
                                        collisionAxis="y"
                                        className={`w-full h-full flex flex-col gap-2 ${props.colJustifyContent || 'justify-center'} ${props.colAlignItems || 'items-stretch'}`}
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

export const DocCardFrameBlock: ComponentConfig<any> = {
    label: 'Styled Frame / Certificate Body Card',
    inline: true,
    fields: {
        content: { type: 'slot' },
        title: { type: 'text', label: 'Optional Frame Title' },
        gapCss: { type: 'text', label: 'Inner Item Gap (e.g. 12px)' },
        flexGrowPage: {
            type: 'radio',
            label: 'Expand Page Middle Height',
            options: [
                { label: 'Auto Height', value: false },
                { label: 'Expand (flex-1)', value: true },
            ],
        },
        ...TAILWIND_BOX_FIELDS,
        bgColor: createColorPickerField('Card Fill Color', '#fffef9'),
        textColor: createColorPickerField('Text Color', ''),
        borderColor: createColorPickerField('Border Color', '#f59e0b'),
    },
    defaultProps: {
        content: [],
        title: '',
        gapCss: '12px',
        flexGrowPage: false,
        bgColor: '#fffef9',
        borderColor: '#f59e0b',
        borderWidthClass: 'border',
        borderRadiusClass: 'rounded-xl',
        paddingClass: 'p-6',
        marginClass: 'm-4',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const ContentSlot = props.content;
        const resolved = resolveTailwindBoxStyle(props);
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedTitle = interpolateDocumentText(props.title, replacements);

        return (
            <div
                ref={props.puck?.dragRef}
                className={`${props.flexGrowPage ? 'flex-1' : ''} ${resolved.className}`}
                style={resolved.style}
            >
                {resolvedTitle && (
                    <div className="text-xs font-bold uppercase tracking-wider mb-3 opacity-80">
                        {resolvedTitle}
                    </div>
                )}
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={64}
                        collisionAxis="y"
                        className="w-full h-full flex flex-col justify-center"
                        style={{ gap: props.gapCss || '12px' }}
                    />
                ) : null}
            </div>
        );
    },
};

/* ============================================================================
 * MOVABLE ATOMIC DOCUMENT ELEMENTS (inline: true + ref={props.puck?.dragRef})
 * ============================================================================ */

export const DocHeadingBlock: ComponentConfig<any> = {
    label: 'Heading / Name / Certificate Title',
    inline: true,
    fields: {
        fieldTag: {
            type: 'select',
            label: 'API Key (Quick Pick)',
            options: DOC_API_FIELD_OPTIONS,
        },
        text: { type: 'text', label: 'Heading Text (supports {{tags}})' },
        fontSize: { type: 'text', label: 'Font Size (e.g. 28px)' },
        fontWeight: {
            type: 'select',
            label: 'Weight',
            options: [
                { label: 'Medium', value: '500' },
                { label: 'Semi-Bold', value: '600' },
                { label: 'Bold', value: '700' },
                { label: 'Extra Bold', value: '800' },
                { label: 'Black', value: '900' },
            ],
        },
        fontFamily: {
            type: 'select',
            label: 'Font Family',
            options: [
                { label: 'Classic Serif (Georgia)', value: 'Georgia, serif' },
                { label: 'Sans (Inter)', value: 'Inter, system-ui, sans-serif' },
                { label: 'Monospace', value: 'ui-monospace, monospace' },
            ],
        },
        color: createColorPickerField('Heading Color', '#b45309'),
        align: {
            type: 'radio',
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        uppercase: {
            type: 'radio',
            label: 'Case',
            options: [
                { label: 'Normal', value: false },
                { label: 'UPPERCASE', value: true },
            ],
        },
        letterSpacing: { type: 'text', label: 'Letter Spacing (e.g. 0.5px)' },
        underlineColor: createColorPickerField('Bottom Accent Line Color (optional)', ''),
        padding: { type: 'text', label: 'Padding (e.g. 4px 16px)' },
        ...TAILWIND_TEXT_FIELDS,
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        fieldTag: '_custom',
        text: '{{recipient_name}}',
        fontSize: '28px',
        fontWeight: '800',
        fontFamily: 'Georgia, serif',
        color: '#b45309',
        align: 'center',
        uppercase: false,
        letterSpacing: '0.5px',
        underlineColor: '#d97706',
        padding: '4px 18px',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const token = props.fieldTag && props.fieldTag !== '_custom' ? props.fieldTag : props.text;
        const resolvedText = interpolateDocumentText(token, replacements);
        const resolved = resolveTailwindBoxStyle({
            ...props,
            textColor: props.textColor || props.color || '#0f172a',
        });
        const wrapCls = resolveItemWrapperClasses(props, 'w-full min-w-0');
        const alignVal = props.align || 'center';

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ textAlign: alignVal }}>
                <div
                    className={resolved.className}
                    style={{
                        display: props.underlineColor?.trim() ? 'inline-block' : 'block',
                        padding: props.padding || '4px 12px',
                        fontSize: props.fontSize || '24px',
                        fontWeight: props.fontWeight || '700',
                        fontFamily: props.fontFamily || 'Georgia, serif',
                        letterSpacing: props.letterSpacing || '0px',
                        textTransform: props.uppercase ? 'uppercase' : 'none',
                        borderBottom: props.underlineColor?.trim()
                            ? `2px solid ${props.underlineColor.trim()}`
                            : undefined,
                        lineHeight: 1.25,
                        ...resolved.style,
                    }}
                >
                    {props.fieldTag && props.fieldTag !== '_custom' ? (
                        resolvedText
                    ) : (
                        <InlinePuckText
                            nodeId={props.id}
                            propKey="text"
                            rawValue={props.text || ''}
                            renderedValue={resolvedText}
                            isEditing={isEditing}
                        />
                    )}
                </div>
            </div>
        );
    },
};

export const DocTextBlock: ComponentConfig<any> = {
    label: 'Text / Paragraph / API Tag',
    inline: true,
    fields: {
        fieldTag: {
            type: 'select',
            label: 'API Key (Quick Pick)',
            options: DOC_API_FIELD_OPTIONS,
        },
        text: { type: 'textarea', label: 'Text Content (supports {{tags}})' },
        fontSize: { type: 'text', label: 'Font Size (e.g. 13px)' },
        fontWeight: {
            type: 'select',
            label: 'Weight',
            options: [
                { label: 'Normal', value: '400' },
                { label: 'Medium', value: '500' },
                { label: 'Semi-Bold', value: '600' },
                { label: 'Bold', value: '700' },
                { label: 'Extra Bold', value: '800' },
            ],
        },
        fontFamily: {
            type: 'select',
            label: 'Font Family',
            options: [
                { label: 'Sans (Inter)', value: 'Inter, system-ui, sans-serif' },
                { label: 'Classic Serif (Georgia)', value: 'Georgia, serif' },
                { label: 'Monospace', value: 'ui-monospace, monospace' },
            ],
        },
        color: createColorPickerField('Text Color', '#0f172a'),
        align: {
            type: 'radio',
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
                { label: 'Justify', value: 'justify' },
            ],
        },
        lineHeight: { type: 'text', label: 'Line Height (e.g. 1.65)' },
        padding: { type: 'text', label: 'Padding (e.g. 4px 12px)' },
        ...TAILWIND_TEXT_FIELDS,
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        fieldTag: '_custom',
        text: 'Custom document text or {{student_name}}',
        fontSize: '13px',
        fontWeight: '500',
        fontFamily: 'Inter, system-ui, sans-serif',
        color: '#0f172a',
        align: 'center',
        lineHeight: '1.65',
        padding: '4px 12px',
        tailwindClasses: '',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const token = props.fieldTag && props.fieldTag !== '_custom' ? props.fieldTag : props.text;
        const resolvedText = interpolateDocumentText(token, replacements);
        const resolved = resolveTailwindBoxStyle({
            ...props,
            textColor: props.textColor || props.color || '#0f172a',
        });
        const wrapCls = resolveItemWrapperClasses(props, 'w-full min-w-0');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <div
                    className={resolved.className}
                    style={{
                        padding: props.paddingClass ? undefined : (props.padding || '4px 12px'),
                        fontSize: props.fontSizeClass ? undefined : (props.fontSize || '13px'),
                        fontWeight: props.fontWeightClass ? undefined : (props.fontWeight || '500'),
                        fontFamily: props.fontFamily || 'Inter, system-ui, sans-serif',
                        textAlign: props.textAlignClass ? undefined : (props.align || 'center'),
                        whiteSpace: 'pre-line',
                        lineHeight: props.lineHeight || 1.65,
                        ...resolved.style,
                    }}
                >
                    {props.fieldTag && props.fieldTag !== '_custom' ? (
                        resolvedText
                    ) : (
                        <InlinePuckText
                            nodeId={props.id}
                            propKey="text"
                            rawValue={props.text || ''}
                            renderedValue={resolvedText}
                            isEditing={isEditing}
                            multiline
                        />
                    )}
                </div>
            </div>
        );
    },
};

export const DocKeyValueRowBlock: ComponentConfig<any> = {
    label: 'Single Field Row (Label : Value)',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Label (e.g. Certificate ID)' },
        fieldTag: {
            type: 'select',
            label: 'API Key Value',
            options: DOC_API_FIELD_OPTIONS,
        },
        value: { type: 'text', label: 'Custom Value / {{tag}}' },
        fontSize: { type: 'text', label: 'Font Size (e.g. 12px)' },
        labelColor: createColorPickerField('Label Color', '#64748b'),
        valueColor: createColorPickerField('Value Color', '#0f172a'),
        align: {
            type: 'radio',
            label: 'Row Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        label: 'Certificate ID',
        fieldTag: '{{certificate_no}}',
        value: '{{certificate_no}}',
        fontSize: '12px',
        labelColor: '#64748b',
        valueColor: '#0f172a',
        align: 'left',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const token = props.fieldTag && props.fieldTag !== '_custom' ? props.fieldTag : props.value;
        const resolvedVal = interpolateDocumentText(token, replacements);
        const resolvedLabel = interpolateDocumentText(props.label, replacements);
        const justify = props.align === 'right' ? 'flex-end' : props.align === 'center' ? 'center' : 'flex-start';
        const wrapCls = resolveItemWrapperClasses(props, 'w-full min-w-0');

        return (
            <div
                ref={props.puck?.dragRef}
                className={wrapCls}
                style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: justify,
                    gap: '6px',
                    fontSize: props.fontSize || '12px',
                    fontFamily: 'Inter, system-ui, sans-serif',
                }}
            >
                <span style={{ color: props.labelColor || '#64748b', fontWeight: 600 }}>
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="label"
                        rawValue={props.label || ''}
                        renderedValue={resolvedLabel}
                        isEditing={isEditing}
                    />
                    :
                </span>
                <span style={{ color: props.valueColor || '#0f172a', fontWeight: 700 }}>
                    {resolvedVal || '—'}
                </span>
            </div>
        );
    },
};

export const DocBadgeTagBlock: ComponentConfig<any> = {
    label: 'Badge / Ribbon Pill',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Badge Text or {{tag}}' },
        bgColor: createColorPickerField('Background Fill', '#f59e0b'),
        textColor: createColorPickerField('Text Color', '#0f172a'),
        borderColor: createColorPickerField('Border Color', ''),
        fontSize: { type: 'text', label: 'Font Size (e.g. 11px)' },
        align: {
            type: 'radio',
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        tailwindClasses: { type: 'text', label: 'Custom Tailwind Classes' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        label: '{{award_title}}',
        bgColor: '#f59e0b',
        textColor: '#0f172a',
        borderColor: 'transparent',
        fontSize: '11px',
        align: 'center',
        tailwindClasses: 'px-5 py-1.5 rounded-full font-extrabold uppercase tracking-wider',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const resolvedLabel = interpolateDocumentText(props.label, replacements);
        const wrapCls = resolveItemWrapperClasses(props, 'w-full');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ textAlign: props.align || 'center', padding: '4px 10px' }}>
                <span
                    className={`inline-block ${props.tailwindClasses || ''}`}
                    style={{
                        backgroundColor: props.bgColor || '#f59e0b',
                        color: props.textColor || '#0f172a',
                        border: props.borderColor ? `1px solid ${props.borderColor}` : undefined,
                        fontSize: props.fontSize || '11px',
                    }}
                >
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="label"
                        rawValue={props.label || ''}
                        renderedValue={resolvedLabel}
                        isEditing={isEditing}
                    />
                </span>
            </div>
        );
    },
};

export const DocImageBlock: ComponentConfig<any> = {
    label: 'Logo / Candidate Photo',
    inline: true,
    fields: {
        imageUrl: { type: 'text', label: 'Image URL or {{tag}}' },
        widthPx: { type: 'text', label: 'Width (e.g. 64px)' },
        heightPx: { type: 'text', label: 'Height (e.g. 64px)' },
        borderRadius: { type: 'text', label: 'Radius (e.g. 10px or 9999px)' },
        borderColor: createColorPickerField('Border Color', '#cbd5e1'),
        borderWidth: { type: 'number', label: 'Border Width (px)' },
        align: {
            type: 'radio',
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        imageUrl: '{{institution_logo}}',
        widthPx: '64px',
        heightPx: '64px',
        borderRadius: '10px',
        borderColor: '#cbd5e1',
        borderWidth: 1,
        align: 'center',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedUrl = interpolateDocumentText(props.imageUrl, replacements);
        const w = props.widthPx || '64px';
        const h = props.heightPx || '64px';
        const margin = props.align === 'left' ? '0 auto 0 0' : props.align === 'right' ? '0 0 0 auto' : '0 auto';
        const wrapCls = resolveItemWrapperClasses(props, '');

        const boxStyle: React.CSSProperties = {
            width: w,
            height: h,
            borderRadius: props.borderRadius || '8px',
            border: `${Number(props.borderWidth) || 0}px solid ${props.borderColor || 'transparent'}`,
            margin,
            boxSizing: 'border-box',
        };

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                {!isRenderableImageUrl(resolvedUrl) ? (
                    <div
                        style={{
                            ...boxStyle,
                            background: '#f1f5f9',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '10px',
                            fontWeight: 700,
                            color: '#64748b',
                        }}
                    >
                        LOGO / PHOTO
                    </div>
                ) : (
                    <img
                        src={resolvedUrl}
                        alt="Document Visual"
                        style={{ ...boxStyle, objectFit: 'cover', display: 'block' }}
                    />
                )}
            </div>
        );
    },
};

export const DocSealStampBlock: ComponentConfig<any> = {
    label: 'Official Seal / Stamp Circle',
    inline: true,
    fields: {
        topText: { type: 'text', label: 'Top Label' },
        bottomText: { type: 'text', label: 'Bottom Label' },
        sizePx: { type: 'number', label: 'Diameter (px)' },
        color: createColorPickerField('Seal Ink Color', '#b45309'),
        align: {
            type: 'radio',
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        topText: 'OFFICIAL',
        bottomText: 'SEAL',
        sizePx: 76,
        color: '#b45309',
        align: 'center',
    },
    render: (props: any) => {
        const size = Number(props.sizePx) || 76;
        const ink = props.color || '#b45309';
        const justify = props.align === 'left' ? 'flex-start' : props.align === 'right' ? 'flex-end' : 'center';
        const wrapCls = resolveItemWrapperClasses(props, '');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ display: 'flex', justifyContent: justify, padding: '4px' }}>
                <div
                    style={{
                        width: `${size}px`,
                        height: `${size}px`,
                        borderRadius: '9999px',
                        border: `2px dashed ${ink}`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: ink,
                        fontWeight: 800,
                        fontSize: `${Math.max(8, Math.round(size * 0.13))}px`,
                        letterSpacing: '0.8px',
                        textTransform: 'uppercase',
                        textAlign: 'center',
                        transform: 'rotate(-8deg)',
                        boxShadow: `inset 0 0 0 3px #ffffff, inset 0 0 0 4px ${ink}`,
                    }}
                >
                    <span>{props.topText || 'OFFICIAL'}</span>
                    <span>{props.bottomText || 'SEAL'}</span>
                </div>
            </div>
        );
    },
};

export const DocSignatureBlock: ComponentConfig<any> = {
    label: 'Signature & Authority Title',
    inline: true,
    fields: {
        title: { type: 'text', label: 'Authority Title' },
        subtitle: { type: 'text', label: 'Subtitle (optional)' },
        signatureImageUrl: { type: 'text', label: 'Signature Image URL (optional)' },
        lineWidth: { type: 'text', label: 'Line Width (e.g. 160px)' },
        lineColor: createColorPickerField('Line Color', '#334155'),
        textColor: createColorPickerField('Text Color', '#0f172a'),
        align: {
            type: 'radio',
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        title: 'Principal / Director',
        subtitle: '',
        signatureImageUrl: '',
        lineWidth: '160px',
        lineColor: '#334155',
        textColor: '#0f172a',
        align: 'center',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const resolvedTitle = interpolateDocumentText(props.title, replacements);
        const resolvedSub = interpolateDocumentText(props.subtitle, replacements);
        const resolvedSigImg = interpolateDocumentText(props.signatureImageUrl, replacements);
        const justify = props.align === 'left' ? 'flex-start' : props.align === 'right' ? 'flex-end' : 'center';
        const wrapCls = resolveItemWrapperClasses(props, 'w-full');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ display: 'flex', justifyContent: justify, padding: '8px 4px', fontFamily: 'Inter, system-ui, sans-serif' }}>
                <div style={{ textAlign: 'center', width: props.lineWidth || '160px' }}>
                    {isRenderableImageUrl(resolvedSigImg) ? (
                        <img src={resolvedSigImg} alt="Signature" style={{ height: '28px', margin: '0 auto 4px', objectFit: 'contain' }} />
                    ) : (
                        <div style={{ height: '22px' }} />
                    )}
                    <div
                        style={{
                            borderTop: `1.5px solid ${props.lineColor || '#334155'}`,
                            paddingTop: '5px',
                            fontSize: '11px',
                            fontWeight: 700,
                            color: props.textColor || '#0f172a',
                        }}
                    >
                        <InlinePuckText
                            nodeId={props.id}
                            propKey="title"
                            rawValue={props.title || ''}
                            renderedValue={resolvedTitle}
                            isEditing={isEditing}
                        />
                    </div>
                    {resolvedSub && (
                        <div style={{ fontSize: '9.5px', color: '#64748b', marginTop: '2px' }}>{resolvedSub}</div>
                    )}
                </div>
            </div>
        );
    },
};

export const DocQrVerifyBlock: ComponentConfig<any> = {
    label: 'Verification QR Code Box',
    inline: true,
    fields: {
        value: { type: 'text', label: 'QR / Reference Value' },
        caption: { type: 'text', label: 'Caption Label' },
        sizePx: { type: 'number', label: 'QR Size (px)' },
        fgColor: createColorPickerField('QR Ink Color', '#0f172a'),
        align: {
            type: 'radio',
            label: 'Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        value: '{{certificate_no}}',
        caption: '{{certificate_no}}',
        sizePx: 54,
        fgColor: '#0f172a',
        align: 'left',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedVal = interpolateDocumentText(props.value, replacements);
        const resolvedCaption = interpolateDocumentText(props.caption, replacements);
        const grid = buildDocQrMatrix(resolvedVal, 13);
        const sz = Number(props.sizePx) || 54;
        const fg = props.fgColor || '#0f172a';
        const justify = props.align === 'left' ? 'flex-start' : props.align === 'right' ? 'flex-end' : 'center';
        const wrapCls = resolveItemWrapperClasses(props, '');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ display: 'flex', justifyContent: justify, padding: '4px' }}>
                <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                    <div style={{ width: `${sz}px`, height: `${sz}px`, padding: '3px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px' }}>
                        <svg viewBox="0 0 13 13" style={{ width: '100%', height: '100%', shapeRendering: 'crispEdges' }}>
                            <rect width="13" height="13" fill="#ffffff" />
                            {grid.map((row, r) =>
                                row.map((cell, c) =>
                                    cell ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill={fg} /> : null
                                )
                            )}
                        </svg>
                    </div>
                    {resolvedCaption && (
                        <span style={{ fontSize: '9px', fontFamily: 'monospace', color: '#475569' }}>
                            {resolvedCaption}
                        </span>
                    )}
                </div>
            </div>
        );
    },
};

export const DocDetailsTableBlock: ComponentConfig<any> = {
    label: 'Particulars / Receipt Table',
    inline: true,
    fields: {
        title: { type: 'text', label: 'Section Title' },
        rowsText: { type: 'textarea', label: 'Rows (one per line: Label|Value)' },
        paddingCss: { type: 'text', label: 'Padding (e.g. 12px 24px)' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        title: 'Document Particulars',
        rowsText: 'Student Name|{{student_name}}\nRegistration No|{{registration_no}}\nTotal Amount|{{total_amount}}\nPaid Amount|{{paid_amount}}',
        paddingCss: '12px 24px',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedTitle = interpolateDocumentText(props.title, replacements);
        const resolvedRows = interpolateDocumentText(props.rowsText || '', replacements);
        const rows = parsePipeRows(resolvedRows);
        const wrapCls = resolveItemWrapperClasses(props, 'w-full');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ padding: props.paddingCss || '12px 24px', fontFamily: 'Inter, system-ui, sans-serif' }}>
                {resolvedTitle && (
                    <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: '#475569', marginBottom: '8px' }}>
                        {resolvedTitle}
                    </div>
                )}
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', border: '1px solid #e2e8f0' }}>
                    <tbody>
                        {rows.map((r, idx) => (
                            <tr key={idx} style={{ background: idx % 2 === 0 ? '#f8fafc' : '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '7px 12px', fontWeight: 600, color: '#475569', width: '40%', borderRight: '1px solid #e2e8f0' }}>{r.label}</td>
                                <td style={{ padding: '7px 12px', fontWeight: 700, color: '#0f172a' }}>{r.value || '—'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    },
};

export const DocDividerSpacer: ComponentConfig<any> = {
    label: 'Divider Line / Spacer',
    inline: true,
    fields: {
        verticalPadding: { type: 'text', label: 'Vertical Padding (e.g. 10px)' },
        lineColor: createColorPickerField('Line Color', '#e2e8f0'),
        thickness: { type: 'number', label: 'Line Thickness (px)' },
        showLine: {
            type: 'radio',
            label: 'Line',
            options: [
                { label: 'Yes', value: true },
                { label: 'No (Spacer only)', value: false },
            ],
        },
    },
    defaultProps: {
        verticalPadding: '10px',
        lineColor: '#e2e8f0',
        thickness: 1,
        showLine: true,
    },
    render: (props: any) => {
        const vPad = props.verticalPadding || '10px';
        return (
            <div ref={props.puck?.dragRef} className="w-full" style={{ padding: `${vPad} 16px`, boxSizing: 'border-box' }}>
                {props.showLine !== false && (
                    <hr style={{ border: 'none', borderTop: `${Number(props.thickness) || 1}px solid ${props.lineColor || '#e2e8f0'}`, margin: 0 }} />
                )}
            </div>
        );
    },
};

export const DocShapeBlock = createShapeBlockConfig({
    label: 'Shape (Star, Round, Square, Rect)',
    defaultWidth: '96px',
    defaultHeight: '96px',
    defaultShape: 'star',
    defaultColor: '#f59e0b',
});

export const DOCUMENT_PUCK_CONFIG: Config<any> = {
    root: {
        fields: {
            bgColor: createColorPickerField('Document Background', '#ffffff'),
            bgGradient: { type: 'text', label: 'Gradient CSS (optional)' },
            bgImageUrl: { type: 'text', label: 'Watermark / Background Image URL' },
            borderColor: createColorPickerField('Frame Border Color', '#cbd5e1'),
            borderWidth: { type: 'number', label: 'Border Width (px)' },
            borderRadius: { type: 'number', label: 'Corner Radius (px)' },
            padding: { type: 'text', label: 'Inner Frame Padding (e.g. 0px)' },
            tailwindClasses: { type: 'text', label: 'Custom Canvas Tailwind Classes' },
        },
        defaultProps: {
            bgColor: '#ffffff',
            bgGradient: '',
            bgImageUrl: '',
            borderColor: '#cbd5e1',
            borderWidth: 2,
            borderRadius: 8,
            padding: '0px',
            tailwindClasses: '',
        },
        render: ({ children, puck, bgColor = '#ffffff', bgGradient = '', bgImageUrl = '', borderColor = '#cbd5e1', borderWidth = 2, borderRadius = 8, padding = '0px', tailwindClasses = '' }: any) => {
            const meta = puck?.metadata || {};
            const dims = toCardPixels(meta.dimensionWidth || 210, meta.dimensionHeight || 297, meta.dimensionUnit || 'mm');
            const docW = Number(meta.docWidthPx) || dims.pxW;
            const minH = Number(meta.docHeightPx) || dims.pxH;

            return (
                <div
                    id="doc-canvas-frame"
                    className={tailwindClasses}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        position: 'relative',
                        backgroundColor: bgColor,
                        backgroundImage: bgGradient?.trim()
                            ? bgGradient.trim()
                            : bgImageUrl?.trim()
                                ? `url("${bgImageUrl.trim()}")`
                                : undefined,
                        backgroundSize: bgImageUrl?.trim() ? 'cover' : undefined,
                        backgroundPosition: bgImageUrl?.trim() ? 'center' : undefined,
                        border: `${Number(borderWidth) || 0}px solid ${borderColor}`,
                        borderRadius: `${Number(borderRadius) || 0}px`,
                        padding: padding || '0px',
                        overflow: 'hidden',
                        width: puck?.isEditing ? '100%' : `${docW}px`,
                        maxWidth: '100%',
                        minHeight: `${minH}px`,
                        boxSizing: 'border-box',
                    }}
                >
                    {puck?.isEditing && (
                        <style>{`
                            #doc-canvas-frame > div,
                            #doc-canvas-frame > div > [data-puck-dropzone] {
                                display: flex;
                                flex-direction: column;
                                flex: 1 1 auto;
                                min-height: ${minH}px;
                                width: 100%;
                            }
                        `}</style>
                    )}
                    {children}
                </div>
            );
        },
    },
    categories: {
        layoutContainers: {
            title: 'Layout Containers & Columns (Drag & Drop)',
            components: ['DocSectionBox', 'DocColumnsBlock', 'DocCardFrameBlock'],
        },
        atomicElements: {
            title: 'Movable Document & API Elements',
            components: [
                'DocHeadingBlock',
                'DocTextBlock',
                'DocKeyValueRowBlock',
                'DocBadgeTagBlock',
                'DocShapeBlock',
                'DocImageBlock',
                'DocSealStampBlock',
                'DocSignatureBlock',
                'DocQrVerifyBlock',
                'DocDetailsTableBlock',
                'DocDividerSpacer',
            ],
        },
    },
    components: {
        DocSectionBox,
        DocColumnsBlock,
        DocCardFrameBlock,
        DocShapeBlock,
        DocHeadingBlock,
        DocTextBlock,
        DocKeyValueRowBlock,
        DocBadgeTagBlock,
        DocImageBlock,
        DocSealStampBlock,
        DocSignatureBlock,
        DocQrVerifyBlock,
        DocDetailsTableBlock,
        DocDividerSpacer,
    },
};
