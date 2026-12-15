'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { ActionBar, useGetPuck } from '@puckeditor/core';
import {
    FiAlignCenter,
    FiAlignLeft,
    FiAlignRight,
    FiArrowDown,
    FiArrowUp,
    FiRepeat,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function findZoneArrayInData(data: any, zoneKey: string): any[] | null {
    if (!data) return null;
    if (!zoneKey || zoneKey === 'default-zone' || zoneKey === 'root:default-zone') {
        return Array.isArray(data.content) ? data.content : [];
    }
    if (data.zones && Array.isArray(data.zones[zoneKey])) {
        return data.zones[zoneKey];
    }
    const colonIdx = zoneKey.indexOf(':');
    if (colonIdx > 0) {
        const parentId = zoneKey.slice(0, colonIdx);
        const slotName = zoneKey.slice(colonIdx + 1);
        const searchNodes = (items: any[]): any[] | null => {
            if (!Array.isArray(items)) return null;
            for (const item of items) {
                if (!item || typeof item !== 'object') continue;
                if (item.props?.id === parentId && Array.isArray(item.props?.[slotName])) {
                    return item.props[slotName];
                }
                for (const v of Object.values(item.props || {})) {
                    if (Array.isArray(v)) {
                        const found = searchNodes(v);
                        if (found) return found;
                    }
                }
            }
            return null;
        };
        const fromContent = searchNodes(data.content || []);
        if (fromContent) return fromContent;
        for (const zArr of Object.values(data.zones || {})) {
            if (Array.isArray(zArr)) {
                const found = searchNodes(zArr);
                if (found) return found;
            }
        }
    }
    return null;
}

export function StudioActionBar({ label, children, parentAction, dragHandle }: any) {
    const getPuck = useGetPuck();

    const handleStep = (delta: -1 | 1) => {
        const store = getPuck();
        const selector = store.appState.ui.itemSelector;
        if (!selector) return;
        const zoneKey = selector.zone || 'default-zone';
        const zoneList = findZoneArrayInData(store.appState.data, zoneKey);
        const total = zoneList ? zoneList.length : 0;
        const nextIdx = selector.index + delta;
        if (nextIdx < 0 || nextIdx >= total) return;
        store.dispatch({
            type: 'reorder',
            sourceIndex: selector.index,
            destinationIndex: nextIdx,
            destinationZone: zoneKey,
        });
    };

    const handleQuickAlign = (align: 'left' | 'center' | 'right') => {
        const store = getPuck();
        const selector = store.appState.ui.itemSelector;
        const item = store.selectedItem;
        if (!selector || !item) return;
        const zoneKey = selector.zone || 'default-zone';
        const textCls = align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';
        const selfCls =
            align === 'center'
                ? 'self-center mx-auto'
                : align === 'right'
                    ? 'self-end ml-auto'
                    : 'self-start mr-auto';
        const flexJustify =
            align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start';
        const nextProps: Record<string, any> = {
            ...(item.props || {}),
            textAlignClass: textCls,
            selfAlignClass: selfCls,
            align,
        };
        if ('justifyContent' in nextProps) nextProps.justifyContent = flexJustify;
        if ('alignment' in nextProps) {
            const cur = String(nextProps.alignment || '');
            nextProps.alignment = cur.includes('justify-')
                ? flexJustify
                : cur.includes('text-')
                    ? textCls
                    : align;
        }
        store.dispatch({
            type: 'replace',
            destinationIndex: selector.index,
            destinationZone: zoneKey,
            data: { ...item, props: { ...nextProps, id: item.props?.id || String(selector.index) } },
        });
    };

    return (
        <ActionBar>
            <ActionBar.Group>
                {dragHandle}
                {parentAction}
                {label && <ActionBar.Label label={label} />}
            </ActionBar.Group>
            <ActionBar.Group>
                <ActionBar.Action label="Move Up" onClick={() => handleStep(-1)}>
                    <FiArrowUp className="w-3.5 h-3.5" />
                </ActionBar.Action>
                <ActionBar.Action label="Move Down" onClick={() => handleStep(1)}>
                    <FiArrowDown className="w-3.5 h-3.5" />
                </ActionBar.Action>
            </ActionBar.Group>
            <ActionBar.Group>
                <ActionBar.Action label="Align Left" onClick={() => handleQuickAlign('left')}>
                    <FiAlignLeft className="w-3.5 h-3.5" />
                </ActionBar.Action>
                <ActionBar.Action label="Align Center" onClick={() => handleQuickAlign('center')}>
                    <FiAlignCenter className="w-3.5 h-3.5" />
                </ActionBar.Action>
                <ActionBar.Action label="Align Right" onClick={() => handleQuickAlign('right')}>
                    <FiAlignRight className="w-3.5 h-3.5" />
                </ActionBar.Action>
            </ActionBar.Group>
            <ActionBar.Group>{children}</ActionBar.Group>
        </ActionBar>
    );
}

/* ============================================================================
 * PUCK VIEWPORT SYNCHRONIZER & CANVAS SIZE BOXES
 * ============================================================================ */

export function useCreateViewportSyncOverride(
    viewportWidthPx: number,
    viewportHeightPx: number | 'auto',
    label: string
) {
    return useCallback(
        ({ children }: { children: React.ReactNode }) => (
            <PuckViewportBridge
                viewportWidthPx={viewportWidthPx}
                viewportHeightPx={viewportHeightPx}
                label={label}
            >
                {children}
            </PuckViewportBridge>
        ),
        [viewportWidthPx, viewportHeightPx, label]
    );
}

function PuckViewportBridge({
    children,
    viewportWidthPx,
    viewportHeightPx,
    label,
}: {
    children: React.ReactNode;
    viewportWidthPx: number;
    viewportHeightPx: number | 'auto';
    label: string;
}) {
    const getPuck = useGetPuck();

    useEffect(() => {
        const puck = getPuck();
        const cur = puck.appState.ui?.viewports?.current;
        const targetW = Math.max(120, Math.round(viewportWidthPx));
        const targetH = viewportHeightPx === 'auto' ? 'auto' : Math.max(120, Math.round(viewportHeightPx));
        if (cur?.width === targetW && cur?.height === targetH) return;
        puck.dispatch({
            type: 'setUi',
            ui: {
                viewports: {
                    ...(puck.appState.ui?.viewports || { controlsVisible: true, options: [] }),
                    current: { width: targetW, height: targetH },
                    options: [{ width: targetW, height: targetH, label }],
                },
            },
        });
    }, [getPuck, viewportWidthPx, viewportHeightPx, label]);

    return <>{children}</>;
}

export interface CanvasSizePreset {
    label: string;
    w: number;
    h: number;
    u: 'mm' | 'px' | 'in';
}

export function CanvasSizeBoxes({
    dimWidth,
    dimHeight,
    dimUnit,
    pixelW,
    pixelH,
    presets,
    minSize = 10,
    onApplyDimensions,
}: {
    dimWidth: number;
    dimHeight: number;
    dimUnit: 'mm' | 'px' | 'in';
    pixelW: number;
    pixelH: number;
    presets: CanvasSizePreset[];
    minSize?: number;
    onApplyDimensions: (w: number, h: number, u: 'mm' | 'px' | 'in') => void;
}) {
  const { t } = useTranslation('common');
    const [draftW, setDraftW] = useState<string>(String(dimWidth));
    const [draftH, setDraftH] = useState<string>(String(dimHeight));

    useEffect(() => {
        setDraftW(String(dimWidth));
    }, [dimWidth]);

    useEffect(() => {
        setDraftH(String(dimHeight));
    }, [dimHeight]);

    const commitWidth = (raw: string) => {
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed) && parsed >= minSize) {
            onApplyDimensions(Math.min(5000, parsed), dimHeight, dimUnit);
        } else {
            setDraftW(String(dimWidth));
        }
    };

    const commitHeight = (raw: string) => {
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed) && parsed >= minSize) {
            onApplyDimensions(dimWidth, Math.min(5000, parsed), dimUnit);
        } else {
            setDraftH(String(dimHeight));
        }
    };

    const matchedPreset = presets.find(
        (p) => Math.abs(p.w - dimWidth) < 0.01 && Math.abs(p.h - dimHeight) < 0.01 && p.u === dimUnit
    );

    return (
        <div className="flex items-center gap-1.5 flex-wrap">
            <select
                value={matchedPreset ? matchedPreset.label : ''}
                onChange={(e) => {
                    const found = presets.find((p) => p.label === e.target.value);
                    if (found) {
                        onApplyDimensions(found.w, found.h, found.u);
                    }
                }}
                className="h-7 bg-slate-800 border border-slate-700 rounded px-2 text-xs text-slate-200 max-w-[165px]"
                title={t("Size Presets")}
            >
                <option value="">
                    Custom ({dimWidth}×{dimHeight} {dimUnit})
                </option>
                {presets.map((p) => (
                    <option key={p.label} value={p.label}>
                        {p.label}
                    </option>
                ))}
            </select>

            <div className="h-7 flex items-center gap-1 bg-slate-800 border border-slate-700 rounded px-1.5 text-xs">
                <span className="text-[10px] font-bold text-slate-400 select-none">W</span>
                <input
                    type="text"
                    inputMode="decimal"
                    value={draftW}
                    onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        setDraftW(val);
                        const parsed = parseFloat(val);
                        if (Number.isFinite(parsed) && parsed >= minSize) {
                            onApplyDimensions(Math.min(5000, parsed), dimHeight, dimUnit);
                        }
                    }}
                    onBlur={() => commitWidth(draftW)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            commitWidth(draftW);
                            (e.target as HTMLInputElement).blur();
                        }
                    }}
                    className="w-12 h-5 bg-slate-900 border border-slate-700 rounded px-1 text-center text-white font-mono text-[11px] focus:outline-none focus:border-sky-500"
                    title={t("Canvas Width")}
                />
                <span className="text-slate-500 select-none">×</span>
                <span className="text-[10px] font-bold text-slate-400 select-none">H</span>
                <input
                    type="text"
                    inputMode="decimal"
                    value={draftH}
                    onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        setDraftH(val);
                        const parsed = parseFloat(val);
                        if (Number.isFinite(parsed) && parsed >= minSize) {
                            onApplyDimensions(dimWidth, Math.min(5000, parsed), dimUnit);
                        }
                    }}
                    onBlur={() => commitHeight(draftH)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            commitHeight(draftH);
                            (e.target as HTMLInputElement).blur();
                        }
                    }}
                    className="w-12 h-5 bg-slate-900 border border-slate-700 rounded px-1 text-center text-white font-mono text-[11px] focus:outline-none focus:border-sky-500"
                    title={t("Canvas Height")}
                />
                <select
                    value={dimUnit}
                    onChange={(e) => onApplyDimensions(dimWidth, dimHeight, e.target.value as 'mm' | 'px' | 'in')}
                    className="h-5 bg-slate-900 border border-slate-700 rounded px-1 text-[11px] text-sky-300 font-mono focus:outline-none focus:border-sky-500"
                    title={t("Dimension Unit")}
                >
                    <option value="mm">{t("mm")}</option>
                    <option value="px">{t("px")}</option>
                    <option value="in">{t("in")}</option>
                </select>
                <button
                    type="button"
                    onClick={() => onApplyDimensions(dimHeight, dimWidth, dimUnit)}
                    className="p-1 text-slate-300 hover:text-white cursor-pointer"
                    title={t("Swap Width & Height (Portrait / Landscape)")}
                >
                    <FiRepeat className="w-3.5 h-3.5" />
                </button>
                <span className="hidden xl:inline text-[10px] font-mono text-slate-400 pl-1 border-l border-slate-700">
                    {pixelW}×{pixelH}{t("px")}</span>
            </div>
        </div>
    );
}
