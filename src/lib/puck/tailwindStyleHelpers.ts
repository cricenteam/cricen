import React from 'react';
import { createColorPickerField } from 'src/component/themes/puckFields';

/**
 * Shared Tailwind + CSS Design Field Groups & Style Resolver
 * Used by both Theme Puck Blocks (Developer / Creator) and Document Puck Blocks (Developer / Staff).
 * All Tailwind preset classes appear as literal strings here so Tailwind v4 scans and compiles them automatically.
 */

export const MAX_WIDTH_OPTIONS = [
    { label: 'Default / Inherit', value: '' },
    { label: 'Compact (max-w-3xl)', value: 'max-w-3xl mx-auto' },
    { label: 'Readable (max-w-4xl)', value: 'max-w-4xl mx-auto' },
    { label: 'Medium (max-w-5xl)', value: 'max-w-5xl mx-auto' },
    { label: 'Standard (max-w-6xl)', value: 'max-w-6xl mx-auto' },
    { label: 'Wide (max-w-7xl)', value: 'max-w-7xl mx-auto' },
    { label: 'Full Bleed (w-full)', value: 'max-w-full w-full' },
];

export const PADDING_OPTIONS = [
    { label: 'Inherit / Default', value: '' },
    { label: 'None (0px)', value: 'p-0' },
    { label: 'Tight (12px)', value: 'p-3' },
    { label: 'Compact (16px)', value: 'p-4' },
    { label: 'Comfortable (24px)', value: 'p-6' },
    { label: 'Spacious (32px)', value: 'p-8' },
    { label: 'Extra Spacious (48px)', value: 'p-12' },
    { label: 'Section Compact (py-8 px-4)', value: 'py-8 px-4 sm:px-6 lg:px-8' },
    { label: 'Section Standard (py-14 px-6)', value: 'py-14 px-4 sm:px-6 lg:px-8' },
    { label: 'Section Hero (py-20 px-6)', value: 'py-20 px-4 sm:px-6 lg:px-8' },
];

export const MARGIN_OPTIONS = [
    { label: 'Inherit / None', value: '' },
    { label: 'Vertical Small (my-3)', value: 'my-3' },
    { label: 'Vertical Medium (my-6)', value: 'my-6' },
    { label: 'Vertical Large (my-10)', value: 'my-10' },
    { label: 'All Sides Small (m-2)', value: 'm-2' },
    { label: 'All Sides Medium (m-4)', value: 'm-4' },
];

export const RADIUS_OPTIONS = [
    { label: 'Default', value: '' },
    { label: 'Sharp (rounded-none)', value: 'rounded-none' },
    { label: 'Small (rounded-md)', value: 'rounded-md' },
    { label: 'Medium (rounded-xl)', value: 'rounded-xl' },
    { label: 'Large (rounded-2xl)', value: 'rounded-2xl' },
    { label: 'Extra Large (rounded-3xl)', value: 'rounded-3xl' },
    { label: 'Pill / Full (rounded-full)', value: 'rounded-full' },
];

export const SHADOW_OPTIONS = [
    { label: 'Default', value: '' },
    { label: 'None (shadow-none)', value: 'shadow-none' },
    { label: 'Subtle (shadow-xs)', value: 'shadow-xs' },
    { label: 'Small (shadow-sm)', value: 'shadow-sm' },
    { label: 'Medium (shadow-md)', value: 'shadow-md' },
    { label: 'Large (shadow-lg)', value: 'shadow-lg' },
    { label: 'Deep (shadow-xl)', value: 'shadow-xl' },
];

export const BORDER_WIDTH_OPTIONS = [
    { label: 'Default', value: '' },
    { label: 'None (border-0)', value: 'border-0' },
    { label: 'Thin 1px (border)', value: 'border' },
    { label: 'Medium 2px (border-2)', value: 'border-2' },
    { label: 'Thick 4px (border-4)', value: 'border-4' },
];

export const FONT_FAMILY_OPTIONS = [
    { label: 'Theme Default', value: '' },
    { label: 'Sans-Serif (font-sans)', value: 'font-sans' },
    { label: 'Editorial Serif (font-serif)', value: 'font-serif' },
    { label: 'Monospace (font-mono)', value: 'font-mono' },
];

export const FONT_SIZE_OPTIONS = [
    { label: 'Default', value: '' },
    { label: 'XS (text-xs)', value: 'text-xs' },
    { label: 'SM (text-sm)', value: 'text-sm' },
    { label: 'Base (text-base)', value: 'text-base' },
    { label: 'LG (text-lg)', value: 'text-lg' },
    { label: 'XL (text-xl)', value: 'text-xl' },
    { label: '2XL (text-2xl)', value: 'text-2xl' },
    { label: '3XL (text-3xl)', value: 'text-3xl' },
    { label: '4XL Responsive (text-3xl sm:text-4xl)', value: 'text-3xl sm:text-4xl' },
    { label: '5XL Responsive (text-3xl sm:text-5xl)', value: 'text-3xl sm:text-5xl' },
];

export const FONT_WEIGHT_OPTIONS = [
    { label: 'Default', value: '' },
    { label: 'Light (font-light)', value: 'font-light' },
    { label: 'Normal (font-normal)', value: 'font-normal' },
    { label: 'Medium (font-medium)', value: 'font-medium' },
    { label: 'Semibold (font-semibold)', value: 'font-semibold' },
    { label: 'Bold (font-bold)', value: 'font-bold' },
    { label: 'Extrabold (font-extrabold)', value: 'font-extrabold' },
];

export const TEXT_ALIGN_OPTIONS = [
    { label: 'Default', value: '' },
    { label: 'Left', value: 'text-left' },
    { label: 'Center', value: 'text-center' },
    { label: 'Right', value: 'text-right' },
    { label: 'Justify', value: 'text-justify' },
    { label: 'Center Mobile -> Left Desktop', value: 'text-center md:text-left' },
    { label: 'Left Mobile -> Center Desktop', value: 'text-left md:text-center' },
    { label: 'Center Mobile -> Right Desktop', value: 'text-center md:text-right' },
];

export const SELF_ALIGN_OPTIONS = [
    { label: 'Auto / Stretch', value: '' },
    { label: 'Align Left (mr-auto)', value: 'self-start mr-auto' },
    { label: 'Align Center (mx-auto)', value: 'self-center mx-auto' },
    { label: 'Align Right (ml-auto)', value: 'self-end ml-auto' },
    { label: 'Stretch Full (self-stretch w-full)', value: 'self-stretch w-full' },
];

export const RESPONSIVE_WIDTH_OPTIONS = [
    { label: 'Default / Auto', value: '' },
    { label: 'Full Width (w-full)', value: 'w-full' },
    { label: 'Fit Content (w-fit)', value: 'w-fit max-w-full' },
    { label: 'Half on Desktop (1/2)', value: 'w-full md:w-1/2' },
    { label: 'One-Third on Desktop (1/3)', value: 'w-full md:w-1/3' },
    { label: 'Two-Thirds on Desktop (2/3)', value: 'w-full md:w-2/3' },
    { label: 'One-Quarter on Desktop (1/4)', value: 'w-full sm:w-1/2 lg:w-1/4' },
    { label: 'Grid Col Span 2 (md:col-span-2)', value: 'w-full md:col-span-2' },
    { label: 'Grid Col Span 3 (lg:col-span-3)', value: 'w-full lg:col-span-3' },
    { label: 'Grid Col Span 4 (lg:col-span-4)', value: 'w-full lg:col-span-4' },
    { label: 'Grid Span Full Row (col-span-full)', value: 'w-full col-span-full' },
];

export const ROW_SPAN_OPTIONS = [
    { label: 'Default (1 Row)', value: '' },
    { label: 'Span 2 Rows (md:row-span-2)', value: 'md:row-span-2' },
    { label: 'Span 3 Rows (md:row-span-3)', value: 'md:row-span-3' },
];

export const FLEX_BASIS_OPTIONS = [
    { label: 'Auto Sizing', value: '' },
    { label: 'Flex Grow Fill (flex-1 min-w-0)', value: 'flex-1 min-w-0' },
    { label: 'No Shrink (shrink-0)', value: 'shrink-0' },
    { label: 'Flex Basis 1/2 (md:basis-1/2)', value: 'w-full md:basis-[calc(50%-0.75rem)]' },
    { label: 'Flex Basis 1/3 (md:basis-1/3)', value: 'w-full md:basis-[calc(33.333%-1rem)]' },
    { label: 'Flex Basis 1/4 (lg:basis-1/4)', value: 'w-full sm:basis-[calc(50%-0.75rem)] lg:basis-[calc(25%-1.125rem)]' },
];

export const ORDER_OPTIONS = [
    { label: 'Natural Order', value: '' },
    { label: 'First (order-first)', value: 'order-first' },
    { label: 'Order 1 (order-1)', value: 'order-1' },
    { label: 'Order 2 (order-2)', value: 'order-2' },
    { label: 'Order 3 (order-3)', value: 'order-3' },
    { label: 'Last (order-last)', value: 'order-last' },
    { label: 'Desktop First (md:order-first)', value: 'md:order-first' },
    { label: 'Desktop Last (md:order-last)', value: 'md:order-last' },
];

export const JUSTIFY_ITEMS_OPTIONS = [
    { label: 'Stretch Cells', value: 'justify-items-stretch' },
    { label: 'Align Start / Left', value: 'justify-items-start' },
    { label: 'Align Center', value: 'justify-items-center' },
    { label: 'Align End / Right', value: 'justify-items-end' },
];

export const VISIBILITY_OPTIONS = [
    { label: 'Always Visible (All Devices)', value: '' },
    { label: 'Desktop / Tablet Only (hidden md:block)', value: 'hidden md:block' },
    { label: 'Mobile Only (block md:hidden)', value: 'block md:hidden' },
    { label: 'Hidden Everywhere', value: 'hidden' },
];

export const FLEX_JUSTIFY_OPTIONS = [
    { label: 'Start / Left', value: 'justify-start' },
    { label: 'Center', value: 'justify-center' },
    { label: 'End / Right', value: 'justify-end' },
    { label: 'Space Between', value: 'justify-between' },
    { label: 'Space Around', value: 'justify-around' },
    { label: 'Space Evenly', value: 'justify-evenly' },
];

export const FLEX_ALIGN_OPTIONS = [
    { label: 'Stretch', value: 'items-stretch' },
    { label: 'Top / Start', value: 'items-start' },
    { label: 'Middle / Center', value: 'items-center' },
    { label: 'Bottom / End', value: 'items-end' },
];

export const MIN_HEIGHT_OPTIONS = [
    { label: 'Auto Height', value: '' },
    { label: 'Compact (120px)', value: 'min-h-[120px]' },
    { label: 'Medium (240px)', value: 'min-h-[240px]' },
    { label: 'Tall (360px)', value: 'min-h-[360px]' },
    { label: 'Full Stretch (h-full)', value: 'h-full' },
];

export const OPACITY_OPTIONS = [
    { label: '100% (Solid)', value: '' },
    { label: '90%', value: 'opacity-90' },
    { label: '75%', value: 'opacity-75' },
    { label: '50%', value: 'opacity-50' },
];

export const TAILWIND_ITEM_LAYOUT_FIELDS = {
    selfAlignClass: {
        type: 'select' as const,
        label: 'Item Self Align',
        options: SELF_ALIGN_OPTIONS,
    },
    widthSpanClass: {
        type: 'select' as const,
        label: 'Responsive Width / Col Span',
        options: RESPONSIVE_WIDTH_OPTIONS,
    },
    rowSpanClass: {
        type: 'select' as const,
        label: 'Grid Row Span',
        options: ROW_SPAN_OPTIONS,
    },
    flexBasisClass: {
        type: 'select' as const,
        label: 'Flex Item Sizing',
        options: FLEX_BASIS_OPTIONS,
    },
    orderClass: {
        type: 'select' as const,
        label: 'Responsive Display Order',
        options: ORDER_OPTIONS,
    },
    marginClass: {
        type: 'select' as const,
        label: 'Outer Margin',
        options: MARGIN_OPTIONS,
    },
    visibilityClass: {
        type: 'select' as const,
        label: 'Device Visibility',
        options: VISIBILITY_OPTIONS,
    },
};

export const TAILWIND_BOX_FIELDS = {
    ...TAILWIND_ITEM_LAYOUT_FIELDS,
    minHeightClass: {
        type: 'select' as const,
        label: 'Box Height / Stretch',
        options: MIN_HEIGHT_OPTIONS,
    },
    opacityClass: {
        type: 'select' as const,
        label: 'Box Opacity',
        options: OPACITY_OPTIONS,
    },
    textAlignClass: {
        type: 'select' as const,
        label: 'Content Text Alignment',
        options: TEXT_ALIGN_OPTIONS,
    },
    bgColor: createColorPickerField('Background Color (Theme Shade / Custom)', ''),
    bgGradient: { type: 'text' as const, label: 'Background Gradient CSS (e.g. linear-gradient(135deg, var(--primary), var(--secondary)))' },
    bgImageUrl: { type: 'text' as const, label: 'Background Image URL' },
    textColor: createColorPickerField('Text Color (Theme Shade / Custom)', ''),
    borderColor: createColorPickerField('Border Color (Theme Shade / Custom)', ''),
    borderWidthClass: {
        type: 'select' as const,
        label: 'Border Thickness (Tailwind)',
        options: BORDER_WIDTH_OPTIONS,
    },
    borderWidthPx: {
        type: 'number' as const,
        label: 'Exact Border Width (px)',
    },
    borderRadiusClass: {
        type: 'select' as const,
        label: 'Box Corner Radius (Preset)',
        options: RADIUS_OPTIONS,
    },
    borderRadiusPx: {
        type: 'number' as const,
        label: 'Exact Box Radius (px)',
    },
    shadowClass: {
        type: 'select' as const,
        label: 'Box Shadow (Tailwind)',
        options: SHADOW_OPTIONS,
    },
    paddingClass: {
        type: 'select' as const,
        label: 'Padding / Spacing (Tailwind)',
        options: PADDING_OPTIONS,
    },
    marginClass: {
        type: 'select' as const,
        label: 'Margin (Tailwind)',
        options: MARGIN_OPTIONS,
    },
    maxWidthClass: {
        type: 'select' as const,
        label: 'Container Width (Tailwind)',
        options: MAX_WIDTH_OPTIONS,
    },
    tailwindClasses: {
        type: 'text' as const,
        label: 'Custom Tailwind CSS Classes (e.g. bg-slate-900 text-white p-8 rounded-3xl border border-sky-500/30)',
    },
};

export const TAILWIND_TEXT_FIELDS = {
    ...TAILWIND_ITEM_LAYOUT_FIELDS,
    fontFamilyClass: {
        type: 'select' as const,
        label: 'Font Family',
        options: FONT_FAMILY_OPTIONS,
    },
    fontSizeClass: {
        type: 'select' as const,
        label: 'Font Size',
        options: FONT_SIZE_OPTIONS,
    },
    fontWeightClass: {
        type: 'select' as const,
        label: 'Font Weight',
        options: FONT_WEIGHT_OPTIONS,
    },
    textAlignClass: {
        type: 'select' as const,
        label: 'Text Alignment (Responsive)',
        options: TEXT_ALIGN_OPTIONS,
    },
    textColor: createColorPickerField('Text Color (Theme Shade / Custom)', ''),
    bgColor: createColorPickerField('Background Color (Theme Shade / Custom)', ''),
    bgGradient: { type: 'text' as const, label: 'Background Gradient CSS (optional)' },
    paddingClass: {
        type: 'select' as const,
        label: 'Padding',
        options: PADDING_OPTIONS,
    },
    marginClass: {
        type: 'select' as const,
        label: 'Margin',
        options: MARGIN_OPTIONS,
    },
    borderRadiusClass: {
        type: 'select' as const,
        label: 'Box Corner Radius (Preset)',
        options: RADIUS_OPTIONS,
    },
    borderRadiusPx: {
        type: 'number' as const,
        label: 'Exact Box Radius (px)',
    },
    tailwindClasses: {
        type: 'text' as const,
        label: 'Custom Tailwind CSS Classes',
    },
};

const SPACING_SCALE_PX: Record<string, string> = {
    '0': '0px',
    '0.5': '2px',
    '1': '4px',
    '1.5': '6px',
    '2': '8px',
    '2.5': '10px',
    '3': '12px',
    '3.5': '14px',
    '4': '16px',
    '5': '20px',
    '6': '24px',
    '7': '28px',
    '8': '32px',
    '9': '36px',
    '10': '40px',
    '11': '44px',
    '12': '48px',
    '14': '56px',
    '16': '64px',
    '20': '80px',
    '24': '96px',
};

const NAMED_COLORS: Record<string, string> = {
    primary: 'var(--primary)',
    'primary-light': 'var(--primary-light)',
    'primary-dark': 'var(--primary-dark)',
    secondary: 'var(--secondary)',
    'secondary-light': 'var(--secondary-light)',
    'secondary-dark': 'var(--secondary-dark)',
    white: '#ffffff',
    black: '#000000',
    transparent: 'transparent',
    'slate-50': '#f8fafc',
    'slate-100': '#f1f5f9',
    'slate-200': '#e2e8f0',
    'slate-300': '#cbd5e1',
    'slate-400': '#94a3b8',
    'slate-500': '#64748b',
    'slate-600': '#475569',
    'slate-700': '#334155',
    'slate-800': '#1e293b',
    'slate-900': '#0f172a',
    'slate-950': '#020617',
};

function parseTailwindColorToken(token: string): string | null {
    if (!token) return null;
    if (token.startsWith('[') && token.endsWith(']')) {
        return token.slice(1, -1).replace(/_/g, ' ');
    }
    return NAMED_COLORS[token] || null;
}

/**
 * Fallback runtime translator for arbitrary/custom Tailwind tokens entered by creators/staff
 * in the Puck Inspector when Tailwind CSS static build hasn't seen that token string.
 */
export function parseDynamicTailwindFallback(tailwindClasses?: string): React.CSSProperties {
    if (!tailwindClasses || typeof tailwindClasses !== 'string') return {};
    const style: React.CSSProperties = {};
    const tokens = tailwindClasses.trim().split(/\s+/);

    for (const raw of tokens) {
        if (!raw || raw.includes(':')) continue; // responsive/hover modifiers are handled by compiled classes directly
        const bracketMatch = raw.match(/^(bg|text|border|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|rounded|gap|w|min-h)-\[(.+)\]$/);
        if (bracketMatch) {
            const [, prefix, valRaw] = bracketMatch;
            const val = valRaw.replace(/_/g, ' ');
            if (prefix === 'bg') style.backgroundColor = val;
            else if (prefix === 'text') {
                if (/^(#|rgb|hsl)/.test(val)) style.color = val;
                else style.fontSize = val;
            }
            else if (prefix === 'border') style.borderColor = val;
            else if (prefix === 'p') style.padding = val;
            else if (prefix === 'px') { style.paddingLeft = val; style.paddingRight = val; }
            else if (prefix === 'py') { style.paddingTop = val; style.paddingBottom = val; }
            else if (prefix === 'pt') style.paddingTop = val;
            else if (prefix === 'pb') style.paddingBottom = val;
            else if (prefix === 'pl') style.paddingLeft = val;
            else if (prefix === 'pr') style.paddingRight = val;
            else if (prefix === 'm') style.margin = val;
            else if (prefix === 'mx') { style.marginLeft = val; style.marginRight = val; }
            else if (prefix === 'my') { style.marginTop = val; style.marginBottom = val; }
            else if (prefix === 'mt') style.marginTop = val;
            else if (prefix === 'mb') style.marginBottom = val;
            else if (prefix === 'rounded') style.borderRadius = val;
            else if (prefix === 'gap') style.gap = val;
            else if (prefix === 'w') style.width = val;
            else if (prefix === 'min-h') style.minHeight = val;
            continue;
        }

        if (raw.startsWith('bg-')) {
            const c = parseTailwindColorToken(raw.slice(3));
            if (c) style.backgroundColor = c;
        } else if (raw.startsWith('text-')) {
            const c = parseTailwindColorToken(raw.slice(5));
            if (c) style.color = c;
        } else if (raw.startsWith('border-')) {
            const rest = raw.slice(7);
            const c = parseTailwindColorToken(rest);
            if (c) {
                style.borderColor = c;
                if (!style.borderWidth) style.borderStyle = 'solid';
            }
        } else if (/^p-\d+(\.\d+)?$/.test(raw)) {
            const v = SPACING_SCALE_PX[raw.slice(2)];
            if (v) style.padding = v;
        } else if (/^px-\d+(\.\d+)?$/.test(raw)) {
            const v = SPACING_SCALE_PX[raw.slice(3)];
            if (v) { style.paddingLeft = v; style.paddingRight = v; }
        } else if (/^py-\d+(\.\d+)?$/.test(raw)) {
            const v = SPACING_SCALE_PX[raw.slice(3)];
            if (v) { style.paddingTop = v; style.paddingBottom = v; }
        } else if (/^gap-\d+(\.\d+)?$/.test(raw)) {
            const v = SPACING_SCALE_PX[raw.slice(4)];
            if (v) style.gap = v;
        }
    }

    return style;
}

export function resolveTailwindBoxStyle(props: Record<string, any>, extraClasses = ''): {
    className: string;
    style: React.CSSProperties;
} {
    const classes = [
        props?.visibilityClass,
        props?.selfAlignClass,
        props?.widthSpanClass,
        props?.rowSpanClass,
        props?.flexBasisClass,
        props?.orderClass,
        props?.maxWidthClass,
        props?.minHeightClass,
        props?.opacityClass,
        props?.paddingClass,
        props?.marginClass,
        props?.borderRadiusClass,
        props?.borderWidthClass,
        props?.shadowClass,
        props?.fontFamilyClass,
        props?.fontSizeClass,
        props?.fontWeightClass,
        props?.textAlignClass,
        extraClasses,
        props?.tailwindClasses,
    ]
        .filter(Boolean)
        .join(' ')
        .trim();

    const dynamicFallback = parseDynamicTailwindFallback(props?.tailwindClasses);
    const style: React.CSSProperties = { ...dynamicFallback };

    if (props?.bgGradient?.trim()) {
        style.backgroundImage = props.bgGradient.trim();
    } else if (props?.bgImageUrl?.trim()) {
        style.backgroundImage = `url("${props.bgImageUrl.trim()}")`;
        style.backgroundSize = 'cover';
        style.backgroundPosition = 'center';
    }
    if (props?.bgColor?.trim()) {
        style.backgroundColor = props.bgColor.trim();
    }
    if (props?.textColor?.trim()) {
        style.color = props.textColor.trim();
    }
    if (props?.borderColor?.trim()) {
        style.borderColor = props.borderColor.trim();
        if (!style.borderStyle) style.borderStyle = 'solid';
    }
    if (props?.borderWidthPx !== undefined && props?.borderWidthPx !== '') {
        style.borderWidth = `${Math.max(0, Number(props.borderWidthPx) || 0)}px`;
        if (!style.borderStyle) style.borderStyle = 'solid';
    }
    const RADIUS_CLASS_MAP: Record<string, string> = {
        'rounded-none': '0px',
        'rounded-md': '6px',
        'rounded-xl': '12px',
        'rounded-2xl': '16px',
        'rounded-3xl': '24px',
        'rounded-full': '9999px',
    };
    if (props?.borderRadiusPx !== undefined && props?.borderRadiusPx !== '') {
        style.borderRadius = `${Math.max(0, Number(props.borderRadiusPx) || 0)}px`;
    } else if (props?.borderRadiusClass && RADIUS_CLASS_MAP[props.borderRadiusClass]) {
        style.borderRadius = RADIUS_CLASS_MAP[props.borderRadiusClass];
    }

    return { className: classes, style };
}

export function resolveItemWrapperClasses(props: Record<string, any>, extraClasses = ''): string {
    return [
        props?.visibilityClass,
        props?.selfAlignClass,
        props?.widthSpanClass,
        props?.rowSpanClass,
        props?.flexBasisClass,
        props?.orderClass,
        props?.marginClass,
        props?.textAlignClass,
        extraClasses,
    ]
        .filter(Boolean)
        .join(' ')
        .trim();
}
