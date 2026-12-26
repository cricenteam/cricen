'use client';
import React from 'react';
import { CraftRender } from 'src/lib/craft/craftAdapter';
import { hasLayoutContent, interpolateCraftSerializedNodes, isCraftSerializedNodes } from 'src/lib/craft/converter';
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
    return hasLayoutContent(raw);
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

    if (hasLayoutContent(rawPuck)) {
        const parsedPuck = normalizePuckData(rawPuck);
        if (isIdCardPuckLayout(parsedPuck)) {
            const dimW = Number(template.dimension_width) || 86;
            const dimH = Number(template.dimension_height) || 54;
            const dimUnit = template.dimension_unit || 'mm';
            const { pxW, pxH } = toCardPixels(dimW, dimH, dimUnit);
            const interpolated = isCraftSerializedNodes(rawPuck)
                ? interpolateCraftSerializedNodes(rawPuck, replacements)
                : interpolateIdCardPuckData(parsedPuck, replacements);

            return (
                <div
                    className={`inline-block bg-surface text-fg ${className}`}
                    style={{ width: `${pxW}px`, height: `${pxH}px`, ...style }}
                >
                    <CraftRender
                        config={ID_CARD_PUCK_CONFIG}
                        data={interpolated}
                        metadata={{
                            dimensionWidth: dimW,
                            dimensionHeight: dimH,
                            dimensionUnit: dimUnit,
                            cardWidthPx: pxW,
                            cardHeightPx: pxH,
                            showGrid: false,
                            replacements,
                        }}
                    />
                </div>
            );
        }

        const dimW = Number(template.dimension_width) || 210;
        const dimH = Number(template.dimension_height) || 297;
        const dimUnit = template.dimension_unit || 'mm';
        const { pxW, pxH } = toCardPixels(dimW, dimH, dimUnit);
        const interpolated = isCraftSerializedNodes(rawPuck)
            ? interpolateCraftSerializedNodes(rawPuck, replacements)
            : interpolatePuckData(parsedPuck, replacements);
        return (
            <div className={`w-full h-full bg-surface text-fg ${className}`} style={style}>
                <CraftRender
                    config={DOCUMENT_PUCK_CONFIG}
                    data={interpolated}
                    metadata={{
                        dimensionWidth: dimW,
                        dimensionHeight: dimH,
                        dimensionUnit: dimUnit,
                        docWidthPx: pxW,
                        docHeightPx: pxH,
                        replacements,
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
        <div className={`w-full h-full bg-surface text-fg ${className}`} style={style}>
            {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
            <div style={{ width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
    );
}
