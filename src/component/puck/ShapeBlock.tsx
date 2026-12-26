'use client';
import React, { useId } from 'react';
import { ComponentConfig } from 'src/lib/craft/types';
import { createColorPickerField } from 'src/component/themes/puckFields';
import {
    resolveItemWrapperClasses,
    TAILWIND_ITEM_LAYOUT_FIELDS,
} from 'src/lib/puck/tailwindStyleHelpers';

export type ShapeKind = 'rectangle' | 'square' | 'round' | 'star' | 'pill' | 'diamond' | 'hexagon';

function buildStarPoints(numPoints: number, outerR = 46, innerR = 20): string {
    const pts: string[] = [];
    const total = Math.max(4, Math.min(16, numPoints)) * 2;
    for (let i = 0; i < total; i++) {
        const angle = (i * Math.PI) / (total / 2) - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const x = 50 + r * Math.cos(angle);
        const y = 50 + r * Math.sin(angle);
        pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
    return pts.join(' ');
}

export function createShapeBlockConfig(options?: {
    label?: string;
    defaultWidth?: string;
    defaultHeight?: string;
    defaultShape?: ShapeKind;
    defaultColor?: string;
}): ComponentConfig<any> {
    const defW = options?.defaultWidth || '96px';
    const defH = options?.defaultHeight || '96px';
    const defShape = options?.defaultShape || 'star';
    const defColor = options?.defaultColor || 'var(--primary, #4f46e5)';

    return {
        label: options?.label || 'Shape (Star, Round, Square, Rect)',
        inline: true,
        fields: {
            shapeType: {
                type: 'select',
                label: 'Shape Type',
                options: [
                    { label: 'Star', value: 'star' },
                    { label: 'Round / Circle', value: 'round' },
                    { label: 'Square', value: 'square' },
                    { label: 'Rectangle', value: 'rectangle' },
                    { label: 'Pill / Capsule', value: 'pill' },
                    { label: 'Diamond', value: 'diamond' },
                    { label: 'Hexagon', value: 'hexagon' },
                ],
            },
            starPoints: {
                type: 'number',
                label: 'Star Points (for Star only, 4–12)',
            },
            widthCss: { type: 'text', label: 'Width (e.g. 96px or 100%)' },
            heightCss: { type: 'text', label: 'Height (e.g. 96px or auto)' },
            borderRadiusPx: { type: 'number', label: 'Corner / Box Radius (px)' },
            bgColor: createColorPickerField('Shape Fill / Background Color', '#4f46e5'),
            bgGradient: { type: 'text', label: 'CSS Gradient (optional for Box/Rect/Round)' },
            borderColor: createColorPickerField('Border / Stroke Color', 'transparent'),
            borderWidth: { type: 'number', label: 'Border / Stroke Width (px)' },
            borderStyle: {
                type: 'select',
                label: 'Border Style',
                options: [
                    { label: 'Solid', value: 'solid' },
                    { label: 'Dashed', value: 'dashed' },
                    { label: 'Dotted', value: 'dotted' },
                ],
            },
            shadow: {
                type: 'select',
                label: 'Box Shadow',
                options: [
                    { label: 'None', value: 'none' },
                    { label: 'Subtle', value: '0 2px 6px rgba(15,23,42,0.12)' },
                    { label: 'Medium', value: '0 6px 16px rgba(15,23,42,0.18)' },
                    { label: 'Deep', value: '0 12px 28px rgba(15,23,42,0.25)' },
                ],
            },
            opacity: { type: 'number', label: 'Opacity (0.1 – 1)' },
            rotation: { type: 'number', label: 'Rotation (deg)' },
            paddingCss: { type: 'text', label: 'Inner Content Padding (e.g. 12px)' },
            align: {
                type: 'radio',
                label: 'Align',
                options: [
                    { label: 'Left', value: 'left' },
                    { label: 'Center', value: 'center' },
                    { label: 'Right', value: 'right' },
                ],
            },
            content: { type: 'slot' },
            ...TAILWIND_ITEM_LAYOUT_FIELDS,
        },
        defaultProps: {
            shapeType: defShape,
            starPoints: 5,
            widthCss: defW,
            heightCss: defH,
            borderRadiusPx: defShape === 'rectangle' || defShape === 'square' ? 12 : 0,
            bgColor: defColor,
            bgGradient: '',
            borderColor: 'transparent',
            borderWidth: 0,
            borderStyle: 'solid',
            shadow: 'none',
            opacity: 1,
            rotation: 0,
            paddingCss: '8px',
            align: 'center',
            content: [],
        },
        render: (props: any) => {
            const ShapeInner = <RenderedShape props={props} />;
            return ShapeInner;
        },
    };
}

function RenderedShape({ props }: { props: any }) {
    const reactId = useId();
    const shapeType: ShapeKind = props.shapeType || 'star';
    const isEditing = Boolean(props.puck?.isEditing);
    const ContentSlot = props.content;
    const fill = props.bgColor?.trim() || 'var(--primary, #4f46e5)';
    const stroke = props.borderColor?.trim() || 'transparent';
    const strokeW = Math.max(0, Number(props.borderWidth) || 0);
    const radiusPx = Math.max(0, Number(props.borderRadiusPx) ?? 12);
    const opacityVal = props.opacity !== undefined && props.opacity !== '' ? Math.max(0, Math.min(1, Number(props.opacity))) : 1;
    const rotDeg = Number(props.rotation) || 0;
    const justify = props.align === 'left' ? 'flex-start' : props.align === 'right' ? 'flex-end' : 'center';
    const wrapCls = resolveItemWrapperClasses(props, 'w-full min-w-0');

    const wRaw = props.widthCss?.trim() || '96px';
    const hRaw = props.heightCss?.trim() || '96px';
    const resolvedWidth = shapeType === 'square' || shapeType === 'round' ? wRaw : wRaw;
    const resolvedHeight = shapeType === 'square' ? wRaw : hRaw;

    const commonBoxStyle: React.CSSProperties = {
        width: resolvedWidth,
        maxWidth: '100%',
        height: resolvedHeight === 'auto' ? undefined : resolvedHeight,
        minHeight: resolvedHeight === 'auto' ? '48px' : undefined,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: opacityVal,
        transform: rotDeg ? `rotate(${rotDeg}deg)` : undefined,
        boxShadow: props.shadow && props.shadow !== 'none' ? props.shadow : undefined,
        boxSizing: 'border-box',
    };

    const isSvgShape = shapeType === 'star' || shapeType === 'diamond' || shapeType === 'hexagon';

    if (isSvgShape) {
        const starPts = buildStarPoints(Number(props.starPoints) || 5);
        const pointsAttr =
            shapeType === 'diamond'
                ? '50,4 96,50 50,96 4,50'
                : shapeType === 'hexagon'
                    ? '50,4 93,27 93,73 50,96 7,73 7,27'
                    : starPts;
        const gradId = `shape-grad-${String(props.id || reactId).replace(/[^a-zA-Z0-9_-]/g, '')}`;

        return (
            <div ref={props.puck?.dragRef} className={wrapCls} style={{ display: 'flex', justifyContent: justify, padding: '2px' }}>
                <div style={{ ...commonBoxStyle, height: resolvedHeight === 'auto' ? resolvedWidth : resolvedHeight }}>
                    <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            overflow: 'visible',
                            pointerEvents: 'none',
                        }}
                    >
                        <defs>
                            {props.bgGradient?.trim() && (
                                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor={fill} />
                                    <stop offset="100%" stopColor={stroke !== 'transparent' ? stroke : '#f59e0b'} />
                                </linearGradient>
                            )}
                        </defs>
                        <polygon
                            points={pointsAttr}
                            fill={props.bgGradient?.trim() ? `url(#${gradId})` : fill}
                            stroke={stroke}
                            strokeWidth={strokeW}
                            strokeDasharray={
                                props.borderStyle === 'dashed'
                                    ? '4 3'
                                    : props.borderStyle === 'dotted'
                                        ? '1.5 2.5'
                                        : undefined
                            }
                            strokeLinejoin="round"
                        />
                    </svg>
                    {typeof ContentSlot === 'function' ? (
                        <div style={{ position: 'relative', zIndex: 2, width: '100%', padding: props.paddingCss || '8px' }}>
                            <ContentSlot
                                minEmptyHeight={isEditing ? 14 : 0}
                                collisionAxis="y"
                                className="w-full flex flex-col items-center justify-center gap-1"
                            />
                        </div>
                    ) : null}
                </div>
            </div>
        );
    }

    const computedRadius =
        shapeType === 'round' || shapeType === 'pill' ? '9999px' : `${radiusPx}px`;

    return (
        <div ref={props.puck?.dragRef} className={wrapCls} style={{ display: 'flex', justifyContent: justify, padding: '2px' }}>
            <div
                style={{
                    ...commonBoxStyle,
                    backgroundColor: fill,
                    backgroundImage: props.bgGradient?.trim() || undefined,
                    border: `${strokeW}px ${props.borderStyle || 'solid'} ${stroke}`,
                    borderRadius: computedRadius,
                    padding: props.paddingCss || '8px',
                    overflow: 'hidden',
                }}
            >
                {typeof ContentSlot === 'function' ? (
                    <ContentSlot
                        minEmptyHeight={isEditing ? 20 : 0}
                        collisionAxis="y"
                        className="w-full h-full flex flex-col items-center justify-center gap-1"
                    />
                ) : null}
            </div>
        </div>
    );
}
