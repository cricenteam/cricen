'use client';
import React from 'react';
import { ComponentConfig, Config } from '@puckeditor/core';
import { normalizePuckData, PuckDataShape } from 'src/lib/themes/types';
import { toCardPixels } from 'src/lib/templates/idCardPuckStarter';
import { createColorPickerField } from 'src/component/themes/puckFields';
import { InlinePuckText } from 'src/component/themes/blocks/InlinePuckText';
import { createShapeBlockConfig } from 'src/component/puck/ShapeBlock';
import {
    FLEX_ALIGN_OPTIONS,
    FLEX_JUSTIFY_OPTIONS,
    resolveItemWrapperClasses,
    resolveTailwindBoxStyle,
    TAILWIND_BOX_FIELDS,
    TAILWIND_ITEM_LAYOUT_FIELDS,
} from 'src/lib/puck/tailwindStyleHelpers';

export function interpolateIdText(text: any, replacements?: Record<string, any>): string {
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

function interpolateIdValueDeep(val: any, replacements: Record<string, any>): any {
    if (typeof val === 'string') return interpolateIdText(val, replacements);
    if (Array.isArray(val)) return val.map((item) => interpolateIdValueDeep(item, replacements));
    if (val && typeof val === 'object') {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(val)) {
            out[k] = interpolateIdValueDeep(v, replacements);
        }
        return out;
    }
    return val;
}

export function interpolateIdCardPuckData(raw: any, replacements: Record<string, any>): PuckDataShape {
    const normalized = normalizePuckData(raw);
    return {
        root: { props: interpolateIdValueDeep(normalized.root?.props || {}, replacements) },
        content: (normalized.content || []).map((item) => ({
            ...item,
            props: interpolateIdValueDeep(item.props || {}, replacements),
        })),
        zones: interpolateIdValueDeep(normalized.zones || {}, replacements),
    };
}

function isRenderableUrl(src?: string): boolean {
    if (!src) return false;
    const clean = String(src).trim();
    if (!clean || clean.includes('{{')) return false;
    return (
        clean.startsWith('http://') ||
        clean.startsWith('https://') ||
        clean.startsWith('/') ||
        clean.startsWith('data:image/')
    );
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

function buildDeterministicMatrix(seedText: string, size = 13): boolean[][] {
    const str = String(seedText || 'ID-VERIFY');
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

function buildBarcodeBars(seedText: string): Array<{ x: number; w: number }> {
    const str = String(seedText || '*DEV2026*');
    const bars: Array<{ x: number; w: number }> = [];
    let cursor = 0;
    bars.push({ x: cursor, w: 2 });
    cursor += 3;
    bars.push({ x: cursor, w: 1 });
    cursor += 3;

    for (let i = 0; i < str.length && cursor < 180; i++) {
        const code = str.charCodeAt(i);
        const w1 = (code % 2) + 1;
        const g1 = ((code >> 1) % 2) + 1;
        const w2 = ((code >> 2) % 3) + 1;
        const g2 = ((code >> 4) % 2) + 1;
        bars.push({ x: cursor, w: w1 });
        cursor += w1 + g1;
        bars.push({ x: cursor, w: w2 });
        cursor += w2 + g2;
    }
    bars.push({ x: cursor, w: 1 });
    cursor += 2;
    bars.push({ x: cursor, w: 2 });
    return bars;
}

const ID_API_FIELD_OPTIONS = [
    { label: 'Custom Text / Tags Below', value: '_custom' },
    { label: 'Developer Name ({{developer_name}})', value: '{{developer_name}}' },
    { label: 'Developer ID ({{developer_id}})', value: '{{developer_id}}' },
    { label: 'Role ({{role_name}})', value: '{{role_name}}' },
    { label: 'Student Name ({{student_name}})', value: '{{student_name}}' },
    { label: 'Teacher Name ({{teacher_name}})', value: '{{teacher_name}}' },
    { label: 'Officer Name ({{officer_name}})', value: '{{officer_name}}' },
    { label: 'Card Number ({{card_number}})', value: '{{card_number}}' },
    { label: 'Reg No ({{registration_no}})', value: '{{registration_no}}' },
    { label: 'Roll No ({{roll_no}})', value: '{{roll_no}}' },
    { label: 'Employee ID ({{employee_id}})', value: '{{employee_id}}' },
    { label: 'Class ({{class_name}})', value: '{{class_name}}' },
    { label: 'Section ({{section_name}})', value: '{{section_name}}' },
    { label: 'Department ({{department}})', value: '{{department}}' },
    { label: 'Designation ({{designation}})', value: '{{designation}}' },
    { label: 'Blood Group ({{blood_group}})', value: '{{blood_group}}' },
    { label: 'Phone ({{phone}})', value: '{{phone}}' },
    { label: 'Email ({{email}})', value: '{{email}}' },
    { label: 'Emergency ({{emergency_contact}})', value: '{{emergency_contact}}' },
    { label: 'GitHub ({{github_profile}})', value: '{{github_profile}}' },
    { label: 'Valid Upto ({{valid_upto}})', value: '{{valid_upto}}' },
    { label: 'Issue Date ({{issue_date}})', value: '{{issue_date}}' },
    { label: 'Company Name ({{company_name}})', value: '{{company_name}}' },
    { label: 'Institution ({{institution_name}})', value: '{{institution_name}}' },
    { label: 'Website URL ({{website_url}})', value: '{{website_url}}' },
    { label: 'Signatory ({{signatory_title}})', value: '{{signatory_title}}' },
];

/* ============================================================================
 * SLOT-BASED CONTAINERS (EXACT THEME BUILDER STRUCTURE — FIXED CARD SIZING)
 * ============================================================================ */

export const IdSectionBox: ComponentConfig<any> = {
    label: 'ID Flex / Band Container',
    inline: true,
    fields: {
        content: { type: 'slot' },
        layoutDirection: {
            type: 'select',
            label: 'Layout Direction',
            options: [
                { label: 'Vertical Stack (flex-col)', value: 'flex flex-col' },
                { label: 'Horizontal Row (flex-row)', value: 'flex flex-row' },
                { label: 'Horizontal Wrap (flex-row flex-wrap)', value: 'flex flex-row flex-wrap' },
                { label: 'Grid: 2 Columns', value: 'grid grid-cols-2' },
                { label: 'Grid: 3 Columns', value: 'grid grid-cols-3' },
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
        gapPx: { type: 'number', label: 'Gap (px)' },
        paddingCss: { type: 'text', label: 'Padding (e.g. 6px 10px)' },
        marginCss: { type: 'text', label: 'Outer Margin (e.g. 0px or 4px)' },
        widthMode: {
            type: 'select',
            label: 'Width Behavior',
            options: [
                { label: 'Full Width (w-full)', value: 'w-full' },
                { label: 'Flex Fill Remaining (flex-1 min-w-0)', value: 'flex-1 min-w-0' },
                { label: 'Auto Content Width (w-auto)', value: 'w-auto' },
            ],
        },
        flexGrowCard: {
            type: 'radio',
            label: 'Fill Card Middle Space',
            options: [
                { label: 'Auto Height', value: false },
                { label: 'Expand (flex-1)', value: true },
            ],
        },
        bgColor: createColorPickerField('Background Color', ''),
        bgGradient: { type: 'text', label: 'CSS Gradient (optional)' },
        textColor: createColorPickerField('Text Color', ''),
        borderColor: createColorPickerField('Border Color', ''),
        borderWidth: { type: 'number', label: 'Border Width (px)' },
        borderRadius: { type: 'number', label: 'Box Corner Radius (px)' },
        tailwindClasses: { type: 'text', label: 'Extra Tailwind Classes' },
    },
    defaultProps: {
        content: [],
        layoutDirection: 'flex flex-row',
        justifyContent: 'justify-between',
        alignItems: 'items-center',
        gapPx: 6,
        paddingCss: '6px 10px',
        marginCss: '0px',
        widthMode: 'w-full',
        flexGrowCard: false,
        bgColor: '',
        bgGradient: '',
        textColor: '',
        borderColor: '',
        borderWidth: 0,
        borderRadius: 0,
        tailwindClasses: '',
    },
    render: (props: any) => {
        const ContentSlot = props.content;
        const layout = props.layoutDirection || 'flex flex-row';
        const collisionAxis = layout.includes('flex-row') || layout.includes('grid') ? 'dynamic' : 'y';
        const resolved = resolveTailwindBoxStyle(props);
        const rad = props.borderRadius !== undefined && props.borderRadius !== '' ? Number(props.borderRadius) || 0 : undefined;
        const containerStyle: React.CSSProperties = {
            ...resolved.style,
            padding: props.paddingCss || '6px 10px',
            margin: props.marginCss || undefined,
            borderRadius: rad !== undefined ? `${rad}px` : resolved.style.borderRadius,
            borderWidth: props.borderWidth ? `${Number(props.borderWidth)}px` : resolved.style.borderWidth,
            borderStyle: props.borderWidth ? 'solid' : resolved.style.borderStyle,
            overflow: rad ? 'hidden' : undefined,
            boxSizing: 'border-box',
        };
        const outerCls = `${props.widthMode || 'w-full'} ${props.flexGrowCard ? 'flex-1' : ''} ${resolved.className}`;

        return (
            <div ref={props.puck?.dragRef} className={outerCls} style={containerStyle}>
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={28}
                        collisionAxis={collisionAxis}
                        className={`w-full h-full ${layout} ${props.justifyContent || 'justify-between'} ${props.alignItems || 'items-center'}`}
                        style={{ gap: `${Number(props.gapPx) ?? 6}px` }}
                    />
                ) : null}
            </div>
        );
    },
};

export const IdColumnsBlock: ComponentConfig<any> = {
    label: 'ID Multi-Column Row',
    inline: true,
    fields: {
        columns: {
            type: 'select',
            label: 'Columns Count',
            options: [
                { label: '2 Columns', value: 2 },
                { label: '3 Columns', value: 3 },
                { label: '4 Columns', value: 4 },
            ],
        },
        templateColumns: { type: 'text', label: 'Column Sizes (e.g. 74px 1fr 54px)' },
        gapPx: { type: 'number', label: 'Column Gap (px)' },
        rowGapPx: { type: 'number', label: 'Inside-Col Vertical Gap (px)' },
        paddingCss: { type: 'text', label: 'Padding (e.g. 8px 10px)' },
        alignItems: {
            type: 'select',
            label: 'Row Vertical Align',
            options: [
                { label: 'Stretch', value: 'stretch' },
                { label: 'Center', value: 'center' },
                { label: 'Top', value: 'start' },
                { label: 'Bottom', value: 'end' },
            ],
        },
        flexGrowCard: {
            type: 'radio',
            label: 'Fill Card Middle Space',
            options: [
                { label: 'Auto Height', value: false },
                { label: 'Expand (flex-1)', value: true },
            ],
        },
        col_0: { type: 'slot' },
        col_1: { type: 'slot' },
        col_2: { type: 'slot' },
        col_3: { type: 'slot' },
        bgColor: createColorPickerField('Row Background Color', ''),
        bgGradient: { type: 'text', label: 'Row Gradient (optional)' },
        borderColor: createColorPickerField('Row Border Color', ''),
        borderWidth: { type: 'number', label: 'Row Border Width (px)' },
        borderRadius: { type: 'number', label: 'Row Corner Radius (px)' },
        columnBgColor: createColorPickerField('Column Box Background Color', ''),
        columnBorderColor: createColorPickerField('Column Box Border Color', ''),
        columnBorderRadius: { type: 'number', label: 'Column Box Radius (px)' },
        tailwindClasses: { type: 'text', label: 'Extra Tailwind Classes' },
    },
    defaultProps: {
        columns: 3,
        templateColumns: '74px 1fr 52px',
        gapPx: 8,
        rowGapPx: 3,
        paddingCss: '8px 10px',
        alignItems: 'center',
        flexGrowCard: true,
        col_0: [],
        col_1: [],
        col_2: [],
        col_3: [],
        bgColor: '',
        bgGradient: '',
        borderColor: '',
        borderWidth: 0,
        borderRadius: 0,
        columnBgColor: '',
        columnBorderColor: '',
        columnBorderRadius: 0,
        tailwindClasses: '',
    },
    render: (props: any) => {
        const cols = [2, 3, 4].includes(Number(props.columns)) ? Number(props.columns) : 2;
        const gridCols = props.templateColumns?.trim()
            ? props.templateColumns.trim()
            : `repeat(${cols}, minmax(0, 1fr))`;
        const resolved = resolveTailwindBoxStyle(props);
        const slotList = [props.col_0, props.col_1, props.col_2, props.col_3];
        const colIndices = Array.from({ length: cols }, (_, i) => i);
        const colBoxStyle: React.CSSProperties = {
            gap: `${Number(props.rowGapPx) ?? 3}px`,
            backgroundColor: props.columnBgColor || undefined,
            border: props.columnBorderColor ? `1px solid ${props.columnBorderColor}` : undefined,
            borderRadius: props.columnBorderRadius ? `${Number(props.columnBorderRadius)}px` : undefined,
            padding: props.columnBgColor || props.columnBorderColor ? '4px' : undefined,
            overflow: props.columnBorderRadius ? 'hidden' : undefined,
        };

        return (
            <div
                ref={props.puck?.dragRef}
                className={`w-full ${props.flexGrowCard ? 'flex-1' : ''} ${resolved.className}`}
                style={{
                    ...resolved.style,
                    display: 'grid',
                    gridTemplateColumns: gridCols,
                    gap: `${Number(props.gapPx) ?? 8}px`,
                    padding: props.paddingCss || '8px 10px',
                    alignItems: props.alignItems || 'center',
                    borderRadius: props.borderRadius ? `${Number(props.borderRadius)}px` : resolved.style.borderRadius,
                    borderWidth: props.borderWidth ? `${Number(props.borderWidth)}px` : resolved.style.borderWidth,
                    borderStyle: props.borderWidth ? 'solid' : resolved.style.borderStyle,
                    overflow: props.borderRadius ? 'hidden' : undefined,
                    boxSizing: 'border-box',
                }}
            >
                {colIndices.map((idx) => {
                    const ColSlot = slotList[idx];
                    return (
                        <div key={idx} className="min-w-0 h-full">
                            {typeof ColSlot === 'function' ? (
                                <ColSlot
                                    minEmptyHeight={36}
                                    collisionAxis="y"
                                    className="w-full h-full flex flex-col justify-center"
                                    style={colBoxStyle}
                                />
                            ) : null}
                        </div>
                    );
                })}
            </div>
        );
    },
};

/* ============================================================================
 * MOVABLE ATOMIC ID ELEMENTS (inline: true + ref={props.puck?.dragRef})
 * ============================================================================ */

export const IdText: ComponentConfig<any> = {
    label: 'API Field / Text',
    inline: true,
    fields: {
        fieldTag: {
            type: 'select',
            label: 'API Key (Quick Pick)',
            options: ID_API_FIELD_OPTIONS,
        },
        text: { type: 'textarea', label: 'Custom Text or {{merge_tag}}' },
        prefixText: { type: 'text', label: 'Prefix (e.g. Blood: )' },
        suffixText: { type: 'text', label: 'Suffix (optional)' },
        fontSize: { type: 'number', label: 'Font Size (px)' },
        fontWeight: {
            type: 'select',
            label: 'Font Weight',
            options: [
                { label: 'Regular (400)', value: '400' },
                { label: 'Medium (500)', value: '500' },
                { label: 'SemiBold (600)', value: '600' },
                { label: 'Bold (700)', value: '700' },
                { label: 'ExtraBold (800)', value: '800' },
            ],
        },
        fontFamily: {
            type: 'select',
            label: 'Font Family',
            options: [
                { label: 'Inter / Sans', value: 'Inter, system-ui, sans-serif' },
                { label: 'Monospace', value: 'ui-monospace, SFMono-Regular, monospace' },
                { label: 'Serif', value: 'Georgia, serif' },
            ],
        },
        color: createColorPickerField('Text Color', '#0f172a'),
        align: {
            type: 'radio',
            label: 'Text Align',
            options: [
                { label: 'Left', value: 'left' },
                { label: 'Center', value: 'center' },
                { label: 'Right', value: 'right' },
            ],
        },
        uppercase: {
            type: 'radio',
            label: 'Transform',
            options: [
                { label: 'Normal', value: false },
                { label: 'UPPERCASE', value: true },
            ],
        },
        letterSpacing: { type: 'number', label: 'Letter Spacing (px)' },
        lineHeight: { type: 'number', label: 'Line Height' },
        bgColor: createColorPickerField('Pill / Box Background (optional)', ''),
        borderRadius: { type: 'number', label: 'Box Radius (px)' },
        paddingCss: { type: 'text', label: 'Padding (e.g. 1px 4px)' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        fieldTag: '_custom',
        text: '{{developer_name}}',
        prefixText: '',
        suffixText: '',
        fontSize: 11,
        fontWeight: '700',
        fontFamily: 'Inter, system-ui, sans-serif',
        color: '#0f172a',
        align: 'left',
        uppercase: false,
        letterSpacing: 0,
        lineHeight: 1.2,
        bgColor: '',
        borderRadius: 0,
        paddingCss: '0px',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const chosenTag = props.fieldTag && props.fieldTag !== '_custom' ? props.fieldTag : props.text;
        const rawCombined = `${props.prefixText || ''}${chosenTag || ''}${props.suffixText || ''}`;
        const resolved = interpolateIdText(rawCombined, replacements);
        const wrapCls = resolveItemWrapperClasses(props, 'w-full min-w-0');

        return (
            <div
                ref={props.puck?.dragRef}
                className={wrapCls}
                style={{
                    fontSize: `${Number(props.fontSize) || 11}px`,
                    fontWeight: props.fontWeight || '700',
                    fontFamily: props.fontFamily || 'Inter, system-ui, sans-serif',
                    color: props.color || '#0f172a',
                    textAlign: props.align || 'left',
                    letterSpacing: `${Number(props.letterSpacing) || 0}px`,
                    lineHeight: Number(props.lineHeight) || 1.2,
                    textTransform: props.uppercase ? 'uppercase' : 'none',
                    backgroundColor: props.bgColor || undefined,
                    borderRadius: props.borderRadius ? `${Number(props.borderRadius)}px` : undefined,
                    padding: props.paddingCss || '0px',
                    whiteSpace: 'pre-line',
                    wordBreak: 'break-word',
                    boxSizing: 'border-box',
                }}
            >
                {props.fieldTag && props.fieldTag !== '_custom' ? (
                    resolved
                ) : (
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="text"
                        rawValue={props.text || ''}
                        renderedValue={resolved}
                        isEditing={isEditing}
                    />
                )}
            </div>
        );
    },
};

export const IdKeyValueRow: ComponentConfig<any> = {
    label: 'Single API Field Row (Label : Value)',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Field Label (e.g. ID No)' },
        fieldTag: {
            type: 'select',
            label: 'API Key Value',
            options: ID_API_FIELD_OPTIONS,
        },
        value: { type: 'text', label: 'Custom Value / {{tag}} (when Custom)' },
        fontSize: { type: 'number', label: 'Font Size (px)' },
        labelColor: createColorPickerField('Label Color', '#64748b'),
        valueColor: createColorPickerField('Value Color', '#0f172a'),
        labelWidth: { type: 'text', label: 'Label Width (e.g. 52px)' },
        showDivider: {
            type: 'radio',
            label: 'Bottom Hairline',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        label: 'ID No',
        fieldTag: '{{card_number}}',
        value: '{{card_number}}',
        fontSize: 8,
        labelColor: '#64748b',
        valueColor: '#0f172a',
        labelWidth: '54px',
        showDivider: true,
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const valToken = props.fieldTag && props.fieldTag !== '_custom' ? props.fieldTag : props.value;
        const resolvedVal = interpolateIdText(valToken, replacements);
        const resolvedLabel = interpolateIdText(props.label, replacements);
        const fs = Number(props.fontSize) || 8;
        const wrapCls = resolveItemWrapperClasses(props, 'w-full min-w-0');

        return (
            <div
                ref={props.puck?.dragRef}
                className={wrapCls}
                style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: '4px',
                    fontSize: `${fs}px`,
                    lineHeight: 1.25,
                    fontFamily: 'Inter, system-ui, sans-serif',
                    paddingBottom: props.showDivider ? '2px' : 0,
                    borderBottom: props.showDivider ? '1px solid #f1f5f9' : 'none',
                    boxSizing: 'border-box',
                }}
            >
                <span
                    style={{
                        color: props.labelColor || '#64748b',
                        fontWeight: 600,
                        width: props.labelWidth || '54px',
                        flexShrink: 0,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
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
                <span style={{ color: '#94a3b8', flexShrink: 0 }}>:</span>
                <span
                    style={{
                        color: props.valueColor || '#0f172a',
                        fontWeight: 700,
                        flex: 1,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {resolvedVal || '—'}
                </span>
            </div>
        );
    },
};

export const IdFieldBadge: ComponentConfig<any> = {
    label: 'Pass / Role Badge',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Badge Text / {{tag}}' },
        bgColor: createColorPickerField('Badge Fill', '#4f46e5'),
        textColor: createColorPickerField('Badge Text Color', '#ffffff'),
        borderColor: createColorPickerField('Border Color', ''),
        fontSize: { type: 'number', label: 'Font Size (px)' },
        fontWeight: {
            type: 'select',
            label: 'Weight',
            options: [
                { label: 'SemiBold (600)', value: '600' },
                { label: 'Bold (700)', value: '700' },
                { label: 'ExtraBold (800)', value: '800' },
            ],
        },
        paddingCss: { type: 'text', label: 'Padding (e.g. 2px 8px)' },
        borderRadius: { type: 'number', label: 'Corner Radius (px)' },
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
        label: 'DEVELOPER PASS',
        bgColor: '#4f46e5',
        textColor: '#ffffff',
        borderColor: 'transparent',
        fontSize: 7.5,
        fontWeight: '800',
        paddingCss: '2px 8px',
        borderRadius: 999,
        align: 'center',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const isEditing = Boolean(props.puck?.isEditing);
        const resolved = interpolateIdText(props.label, replacements);
        const wrapCls = resolveItemWrapperClasses(props, 'w-auto shrink-0');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ textAlign: props.align || 'center' }}>
                <span
                    style={{
                        display: 'inline-block',
                        backgroundColor: props.bgColor || '#4f46e5',
                        color: props.textColor || '#ffffff',
                        border: `1px solid ${props.borderColor || 'transparent'}`,
                        fontSize: `${Number(props.fontSize) || 7.5}px`,
                        fontWeight: props.fontWeight || '800',
                        borderRadius: `${Number(props.borderRadius) ?? 999}px`,
                        padding: props.paddingCss || '2px 8px',
                        letterSpacing: '0.5px',
                        textTransform: 'uppercase',
                        lineHeight: 1.2,
                        whiteSpace: 'nowrap',
                    }}
                >
                    <InlinePuckText
                        nodeId={props.id}
                        propKey="label"
                        rawValue={props.label || ''}
                        renderedValue={resolved}
                        isEditing={isEditing}
                    />
                </span>
            </div>
        );
    },
};

export const IdPhoto: ComponentConfig<any> = {
    label: 'ID Profile Photo',
    inline: true,
    fields: {
        photoUrl: { type: 'text', label: 'Photo URL or {{tag}}' },
        fallbackText: { type: 'text', label: 'Fallback Name / {{tag}}' },
        widthPx: { type: 'number', label: 'Width (px)' },
        heightPx: { type: 'number', label: 'Height (px)' },
        borderColor: createColorPickerField('Border Color', '#4f46e5'),
        borderWidth: { type: 'number', label: 'Border Width (px)' },
        borderRadius: { type: 'number', label: 'Corner Radius (px)' },
        objectFit: {
            type: 'select',
            label: 'Image Fit',
            options: [
                { label: 'Cover', value: 'cover' },
                { label: 'Contain', value: 'contain' },
            ],
        },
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
        photoUrl: '{{developer_photo}}',
        fallbackText: '{{developer_name}}',
        widthPx: 70,
        heightPx: 82,
        borderColor: '#4f46e5',
        borderWidth: 2,
        borderRadius: 8,
        objectFit: 'cover',
        align: 'center',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedUrl = interpolateIdText(props.photoUrl, replacements);
        const resolvedFallback = interpolateIdText(props.fallbackText, replacements);
        const w = Number(props.widthPx || props.width) || 70;
        const h = Number(props.heightPx || props.height) || 82;
        const initial =
            String(resolvedFallback || 'ID')
                .replace(/\{|\}/g, '')
                .trim()
                .charAt(0)
                .toUpperCase() || 'ID';
        const showImg = isRenderableUrl(resolvedUrl);
        const margin = props.align === 'left' ? '0 auto 0 0' : props.align === 'right' ? '0 0 0 auto' : '0 auto';
        const wrapCls = resolveItemWrapperClasses(props, '');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <div
                    style={{
                        width: `${w}px`,
                        height: `${h}px`,
                        margin,
                        borderRadius: `${Number(props.borderRadius) || 0}px`,
                        border: `${Number(props.borderWidth) || 0}px solid ${props.borderColor || '#4f46e5'}`,
                        overflow: 'hidden',
                        backgroundColor: '#e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxSizing: 'border-box',
                    }}
                >
                    {showImg ? (
                        <img
                            src={resolvedUrl}
                            alt={resolvedFallback || 'Photo'}
                            style={{ width: '100%', height: '100%', objectFit: props.objectFit || 'cover', display: 'block' }}
                        />
                    ) : (
                        <span style={{ fontSize: `${Math.max(12, Math.round(w * 0.35))}px`, fontWeight: 800, color: props.borderColor || '#334155' }}>
                            {initial}
                        </span>
                    )}
                </div>
            </div>
        );
    },
};

export const IdLogo: ComponentConfig<any> = {
    label: 'Brand / Org Logo',
    inline: true,
    fields: {
        logoUrl: { type: 'text', label: 'Logo URL / {{tag}}' },
        widthPx: { type: 'number', label: 'Width (px)' },
        heightPx: { type: 'number', label: 'Height (px)' },
        bgColor: createColorPickerField('Backdrop Color', '#ffffff'),
        borderRadius: { type: 'number', label: 'Radius (px)' },
        padding: { type: 'number', label: 'Padding (px)' },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        logoUrl: '{{company_logo}}',
        widthPx: 28,
        heightPx: 28,
        bgColor: '#ffffff',
        borderRadius: 6,
        padding: 2,
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedUrl = interpolateIdText(props.logoUrl, replacements);
        const w = Number(props.widthPx || props.width) || 28;
        const h = Number(props.heightPx || props.height) || 28;
        const showImg = isRenderableUrl(resolvedUrl);
        const wrapCls = resolveItemWrapperClasses(props, 'w-auto shrink-0');

        return (
            <div
                ref={props.puck?.dragRef}
                className={wrapCls}
                style={{
                    width: `${w}px`,
                    height: `${h}px`,
                    backgroundColor: props.bgColor || 'transparent',
                    borderRadius: `${Number(props.borderRadius) || 0}px`,
                    padding: `${Number(props.padding) || 0}px`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                }}
            >
                {showImg ? (
                    <img src={resolvedUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                ) : (
                    <span style={{ fontSize: '8px', fontWeight: 800, color: '#475569' }}>LOGO</span>
                )}
            </div>
        );
    },
};

export const IdQrCode: ComponentConfig<any> = {
    label: 'Verification QR Code',
    inline: true,
    fields: {
        value: { type: 'text', label: 'QR Data ({{qr_code}})' },
        sizePx: { type: 'number', label: 'QR Size (px)' },
        fgColor: createColorPickerField('Module Color', '#0f172a'),
        bgColor: createColorPickerField('Backdrop Color', '#ffffff'),
        showCaption: {
            type: 'radio',
            label: 'Show Scan Label',
            options: [
                { label: 'Yes', value: true },
                { label: 'No', value: false },
            ],
        },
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
        value: '{{qr_code}}',
        sizePx: 48,
        fgColor: '#0f172a',
        bgColor: '#ffffff',
        showCaption: false,
        align: 'center',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedVal = interpolateIdText(props.value, replacements);
        const grid = buildDeterministicMatrix(resolvedVal, 13);
        const sz = Number(props.sizePx || props.width) || 48;
        const fg = props.fgColor || '#0f172a';
        const bg = props.bgColor || '#ffffff';
        const margin = props.align === 'left' ? '0 auto 0 0' : props.align === 'right' ? '0 0 0 auto' : '0 auto';
        const wrapCls = resolveItemWrapperClasses(props, 'shrink-0');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <div
                    style={{
                        width: `${sz}px`,
                        height: `${props.showCaption ? sz + 10 : sz}px`,
                        margin,
                        backgroundColor: bg,
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        padding: '3px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxSizing: 'border-box',
                    }}
                >
                    <svg viewBox="0 0 13 13" style={{ width: '100%', height: props.showCaption ? '82%' : '100%', shapeRendering: 'crispEdges' }}>
                        <rect width="13" height="13" fill={bg} />
                        {grid.map((row, r) =>
                            row.map((cell, c) =>
                                cell ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill={fg} /> : null
                            )
                        )}
                    </svg>
                    {props.showCaption && (
                        <span style={{ fontSize: '5.5px', fontWeight: 700, color: '#475569', letterSpacing: '0.4px', marginTop: '1px' }}>
                            SCAN VERIFY
                        </span>
                    )}
                </div>
            </div>
        );
    },
};

export const IdBarcode: ComponentConfig<any> = {
    label: 'ID Barcode Strip',
    inline: true,
    fields: {
        value: { type: 'text', label: 'Barcode Value ({{barcode}})' },
        widthCss: { type: 'text', label: 'Width (e.g. 140px or 100%)' },
        heightPx: { type: 'number', label: 'Height (px)' },
        barColor: createColorPickerField('Bar Color', '#0f172a'),
        bgColor: createColorPickerField('Background Color', '#ffffff'),
        showText: {
            type: 'radio',
            label: 'Show Code Text',
            options: [
                { label: 'Yes', value: true },
                { label: 'No', value: false },
            ],
        },
        ...TAILWIND_ITEM_LAYOUT_FIELDS,
    },
    defaultProps: {
        value: '{{barcode}}',
        widthCss: '148px',
        heightPx: 30,
        barColor: '#0f172a',
        bgColor: '#ffffff',
        showText: true,
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedVal = interpolateIdText(props.value, replacements);
        const bars = buildBarcodeBars(resolvedVal);
        const totalW = bars.length > 0 ? bars[bars.length - 1].x + bars[bars.length - 1].w + 4 : 120;
        const h = Number(props.heightPx || props.height) || 30;
        const wrapCls = resolveItemWrapperClasses(props, '');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls}>
                <div
                    style={{
                        width: props.widthCss || '148px',
                        maxWidth: '100%',
                        height: `${h}px`,
                        backgroundColor: props.bgColor || '#ffffff',
                        borderRadius: '3px',
                        padding: '2px 4px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        boxSizing: 'border-box',
                    }}
                >
                    <svg viewBox={`0 0 ${totalW} 28`} preserveAspectRatio="none" style={{ width: '100%', height: props.showText ? '66%' : '100%' }}>
                        {bars.map((b, idx) => (
                            <rect key={idx} x={b.x + 2} y="0" width={b.w} height="28" fill={props.barColor || '#0f172a'} />
                        ))}
                    </svg>
                    {props.showText && (
                        <span style={{ fontSize: '6.5px', fontFamily: 'ui-monospace, monospace', fontWeight: 700, color: props.barColor || '#0f172a', letterSpacing: '0.5px', lineHeight: 1, marginTop: '2px' }}>
                            {resolvedVal}
                        </span>
                    )}
                </div>
            </div>
        );
    },
};

export const IdSignature: ComponentConfig<any> = {
    label: 'Signature Line',
    inline: true,
    fields: {
        label: { type: 'text', label: 'Signatory Label ({{signatory_title}})' },
        signatureImageUrl: { type: 'text', label: 'Signature Image URL (optional)' },
        lineWidthPx: { type: 'number', label: 'Line Width (px)' },
        lineColor: createColorPickerField('Line Color', '#334155'),
        textColor: createColorPickerField('Text Color', '#0f172a'),
        fontSize: { type: 'number', label: 'Font Size (px)' },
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
        label: '{{signatory_title}}',
        signatureImageUrl: '',
        lineWidthPx: 100,
        lineColor: '#334155',
        textColor: '#0f172a',
        fontSize: 7.5,
        align: 'center',
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolved = interpolateIdText(props.label, replacements);
        const resolvedImg = interpolateIdText(props.signatureImageUrl, replacements);
        const justify = props.align === 'left' ? 'flex-start' : props.align === 'right' ? 'flex-end' : 'center';
        const wrapCls = resolveItemWrapperClasses(props, 'w-full');

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ display: 'flex', justifyContent: justify }}>
                <div style={{ width: `${Number(props.lineWidthPx || props.width) || 100}px`, textAlign: 'center', fontFamily: 'Inter, system-ui, sans-serif' }}>
                    {isRenderableUrl(resolvedImg) ? (
                        <img src={resolvedImg} alt="Sig" style={{ height: '16px', margin: '0 auto 2px', objectFit: 'contain' }} />
                    ) : (
                        <div style={{ height: '10px' }} />
                    )}
                    <div
                        style={{
                            borderTop: `1px solid ${props.lineColor || '#334155'}`,
                            paddingTop: '2px',
                            fontSize: `${Number(props.fontSize) || 7.5}px`,
                            fontWeight: 700,
                            color: props.textColor || '#0f172a',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}
                    >
                        {resolved}
                    </div>
                </div>
            </div>
        );
    },
};

export const IdDividerLine: ComponentConfig<any> = {
    label: 'Divider Line / Spacer',
    inline: true,
    fields: {
        thicknessPx: { type: 'number', label: 'Thickness (px)' },
        marginY: { type: 'number', label: 'Vertical Padding (px)' },
        color: createColorPickerField('Line Color', '#cbd5e1'),
        styleType: {
            type: 'select',
            label: 'Line Style',
            options: [
                { label: 'Solid', value: 'solid' },
                { label: 'Dashed', value: 'dashed' },
                { label: 'Dotted', value: 'dotted' },
            ],
        },
        showLine: {
            type: 'radio',
            label: 'Show Line',
            options: [
                { label: 'Yes', value: true },
                { label: 'No (Spacer only)', value: false },
            ],
        },
    },
    defaultProps: {
        thicknessPx: 1,
        marginY: 4,
        color: '#cbd5e1',
        styleType: 'solid',
        showLine: true,
    },
    render: (props: any) => (
        <div
            ref={props.puck?.dragRef}
            className="w-full"
            style={{
                paddingTop: `${Number(props.marginY) ?? 4}px`,
                paddingBottom: `${Number(props.marginY) ?? 4}px`,
            }}
        >
            {props.showLine !== false && (
                <div
                    style={{
                        width: '100%',
                        borderTop: `${Math.max(1, Number(props.thicknessPx) || 1)}px ${props.styleType || 'solid'} ${props.color || '#cbd5e1'}`,
                    }}
                />
            )}
        </div>
    ),
};

export const IdKeyValueTable: ComponentConfig<any> = {
    label: 'Key-Value Info Table',
    inline: true,
    fields: {
        rowsText: { type: 'textarea', label: 'Rows (Label|Value per line)' },
        fontSize: { type: 'number', label: 'Font Size (px)' },
        labelColor: createColorPickerField('Label Color', '#64748b'),
        valueColor: createColorPickerField('Value Color', '#0f172a'),
        rowGap: { type: 'number', label: 'Row Padding (px)' },
        showDividers: {
            type: 'radio',
            label: 'Row Dividers',
            options: [
                { label: 'Show', value: true },
                { label: 'Hide', value: false },
            ],
        },
    },
    defaultProps: {
        rowsText: 'Dev ID|{{developer_id}}\nTeam|{{department}}\nPhone|{{phone}}\nValid|{{valid_upto}}',
        fontSize: 8,
        labelColor: '#64748b',
        valueColor: '#0f172a',
        rowGap: 2,
        showDividers: true,
    },
    render: (props: any) => {
        const replacements = props.puck?.metadata?.previewReplacements;
        const resolvedRowsText = interpolateIdText(props.rowsText || '', replacements);
        const rows = parsePipeRows(resolvedRowsText);
        const fs = Number(props.fontSize) || 8;
        const gap = Number(props.rowGap) ?? 2;

        return (
            <div ref={props.puck?.dragRef} className="w-full min-w-0" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: `${fs}px`, lineHeight: 1.25 }}>
                    <tbody>
                        {rows.map((r, idx) => (
                            <tr key={idx} style={{ borderBottom: props.showDividers ? '1px solid #f1f5f9' : 'none' }}>
                                <td style={{ color: props.labelColor || '#64748b', fontWeight: 600, padding: `${gap}px 2px`, width: '40%', whiteSpace: 'nowrap' }}>
                                    {r.label}
                                </td>
                                <td style={{ color: '#94a3b8', width: '6px', padding: `${gap}px 1px` }}>:</td>
                                <td style={{ color: props.valueColor || '#0f172a', fontWeight: 700, padding: `${gap}px 2px`, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '1px' }}>
                                    {r.value || '—'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    },
};

export const IdShapeBlock = createShapeBlockConfig({
    label: 'Shape (Star, Round, Square, Rect)',
    defaultWidth: '52px',
    defaultHeight: '52px',
    defaultShape: 'star',
    defaultColor: '#f59e0b',
});

export const ID_CARD_PUCK_CONFIG: Config<any> = {
    root: {
        fields: {
            bgColor: createColorPickerField('Card Background', '#ffffff'),
            bgGradient: { type: 'text', label: 'Card Gradient (CSS)' },
            bgImageUrl: { type: 'text', label: 'Card Background Image URL' },
            borderColor: createColorPickerField('Card Border Color', '#cbd5e1'),
            borderWidth: { type: 'number', label: 'Border Width (px)' },
            borderRadius: { type: 'number', label: 'Corner Radius (px)' },
        },
        defaultProps: {
            bgColor: '#ffffff',
            bgGradient: '',
            bgImageUrl: '',
            borderColor: '#cbd5e1',
            borderWidth: 1,
            borderRadius: 10,
        },
        render: ({
            children,
            puck,
            bgColor = '#ffffff',
            bgGradient = '',
            bgImageUrl = '',
            borderColor = '#cbd5e1',
            borderWidth = 1,
            borderRadius = 10,
        }: any) => {
            const meta = puck?.metadata || {};
            const dims = toCardPixels(meta.dimensionWidth || 86, meta.dimensionHeight || 54, meta.dimensionUnit || 'mm');
            const cardW = Number(meta.cardWidthPx) || dims.pxW;
            const cardH = Number(meta.cardHeightPx) || dims.pxH;
            const showGrid = Boolean(meta.showGrid && puck?.isEditing);

            return (
                <div
                    id="idcard-canvas-frame"
                    style={{
                        width: `${cardW}px`,
                        minHeight: `${cardH}px`,
                        height: `${cardH}px`,
                        display: 'flex',
                        flexDirection: 'column',
                        position: 'relative',
                        overflow: 'hidden',
                        backgroundColor: bgColor,
                        backgroundImage: bgGradient?.trim()
                            ? bgGradient.trim()
                            : bgImageUrl?.trim()
                                ? `url("${bgImageUrl.trim()}")`
                                : showGrid
                                    ? 'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)'
                                    : undefined,
                        backgroundSize: bgImageUrl?.trim() ? 'cover' : showGrid ? '12px 12px' : undefined,
                        backgroundPosition: bgImageUrl?.trim() ? 'center' : undefined,
                        border: `${Number(borderWidth) || 0}px solid ${borderColor}`,
                        borderRadius: `${Number(borderRadius) || 0}px`,
                        boxSizing: 'border-box',
                        fontFamily: 'Inter, system-ui, sans-serif',
                    }}
                >
                    {puck?.isEditing && (
                        <style>{`
                            #idcard-canvas-frame > div,
                            #idcard-canvas-frame > div > [data-puck-dropzone] {
                                display: flex;
                                flex-direction: column;
                                flex: 1 1 auto;
                                min-height: 100%;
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
        containers: {
            title: 'ID Layout Containers (Drag & Drop)',
            components: ['IdSectionBox', 'IdColumnsBlock'],
        },
        elements: {
            title: 'Movable ID Elements & API Fields',
            components: [
                'IdText',
                'IdKeyValueRow',
                'IdFieldBadge',
                'IdShapeBlock',
                'IdPhoto',
                'IdLogo',
                'IdQrCode',
                'IdBarcode',
                'IdSignature',
                'IdDividerLine',
                'IdKeyValueTable',
            ],
        },
    },
    components: {
        IdSectionBox,
        IdColumnsBlock,
        IdShapeBlock,
        IdText,
        IdKeyValueRow,
        IdFieldBadge,
        IdPhoto,
        IdLogo,
        IdQrCode,
        IdBarcode,
        IdSignature,
        IdDividerLine,
        IdKeyValueTable,
    },
};
