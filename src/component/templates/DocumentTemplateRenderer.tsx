'use client';
import React from 'react';
import { Render } from '@puckeditor/core';
import { DOCUMENT_PUCK_CONFIG, interpolateDocumentText, interpolatePuckData } from './documentPuckConfig';
import { ID_CARD_PUCK_CONFIG, interpolateIdCardPuckData } from './idCardPuckConfig';
import { isIdCardPuckLayout, toCardPixels } from 'src/lib/templates/idCardPuckStarter';
import { isLayeredCanvasData } from 'src/lib/templates/layeredCanvas';
import LayeredCanvasRenderer from './LayeredCanvasRenderer';
import { normalizePuckData } from 'src/lib/themes/types';

export function hasDocumentPuckLayout(template: any, side: 'front' | 'back' = 'front'): boolean {
    if (!template) return false;
    const raw = side === 'back'
        ? (template.custom_puck_back_data || template.puck_back_data)
        : (template.custom_puck_data || template.puck_data);
    if (isLayeredCanvasData(raw)) return true;
    const parsed = normalizePuckData(raw);
    return Array.isArray(parsed.content) && parsed.content.length > 0;
}

interface DocumentTemplateRendererProps {
    template: any;
    side?: 'front' | 'back';
    replacements?: Record<string, any>;
    className?: string;
    style?: React.CSSProperties;
}

export default function DocumentTemplateRenderer({
    template,
    side = 'front',
    replacements = {},
    className = '',
    style,
}: DocumentTemplateRendererProps) {
    if (!template) return null;

    const rawPuck = side === 'back'
        ? (template.custom_puck_back_data || template.puck_back_data)
        : (template.custom_puck_data || template.puck_data);

    if (isLayeredCanvasData(rawPuck)) {
        return (
            <LayeredCanvasRenderer
                canvasData={rawPuck}
                replacements={replacements}
                className={className}
                style={style}
            />
        );
    }

    const parsedPuck = normalizePuckData(rawPuck);

    if (Array.isArray(parsedPuck.content) && parsedPuck.content.length > 0) {
        if (isIdCardPuckLayout(parsedPuck)) {
            const dimW = Number(template.dimension_width) || 86;
            const dimH = Number(template.dimension_height) || 54;
            const dimUnit = template.dimension_unit || 'mm';
            const { pxW, pxH } = toCardPixels(dimW, dimH, dimUnit);
            const interpolated = interpolateIdCardPuckData(parsedPuck, replacements);

            return (
                <div
                    className={`inline-block bg-white text-slate-900 ${className}`}
                    style={{ width: `${pxW}px`, height: `${pxH}px`, ...style }}
                >
                    <Render
                        config={ID_CARD_PUCK_CONFIG}
                        data={interpolated}
                        metadata={{
                            dimensionWidth: dimW,
                            dimensionHeight: dimH,
                            dimensionUnit: dimUnit,
                            cardWidthPx: pxW,
                            cardHeightPx: pxH,
                            showGrid: false,
                        }}
                    />
                </div>
            );
        }

        const dimW = Number(template.dimension_width) || 210;
        const dimH = Number(template.dimension_height) || 297;
        const dimUnit = template.dimension_unit || 'mm';
        const { pxW, pxH } = toCardPixels(dimW, dimH, dimUnit);
        const interpolated = interpolatePuckData(parsedPuck, replacements);
        return (
            <div className={`w-full h-full bg-white text-slate-900 ${className}`} style={style}>
                <Render
                    config={DOCUMENT_PUCK_CONFIG}
                    data={interpolated}
                    metadata={{
                        dimensionWidth: dimW,
                        dimensionHeight: dimH,
                        dimensionUnit: dimUnit,
                        docWidthPx: pxW,
                        docHeightPx: pxH,
                    }}
                />
            </div>
        );
    }

    // Legacy fallback for pre-existing HTML/SVG system templates
    const rawHtml = side === 'back'
        ? (template.html_back_content || template.custom_html_back || '')
        : (template.html_content || template.custom_html || '');
    const css = template.css_content || template.custom_css || '';
    const html = interpolateDocumentText(rawHtml, replacements);

    return (
        <div className={`w-full h-full bg-white text-slate-900 ${className}`} style={style}>
            {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
            <div style={{ width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
    );
}
