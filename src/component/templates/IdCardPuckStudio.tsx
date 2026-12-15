'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Puck, Viewports } from '@puckeditor/core';
import '@puckeditor/core/puck.css';
import {
    FiArrowLeft,
    FiDatabase,
    FiGrid,
    FiPlus,
    FiRefreshCw,
    FiSave,
    FiX,
} from 'react-icons/fi';
import { normalizePuckData, PuckDataShape } from 'src/lib/themes/types';
import {
    generateStarterIdCardPuckData,
    toCardPixels,
} from 'src/lib/templates/idCardPuckStarter';
import { ID_CARD_PUCK_CONFIG } from './idCardPuckConfig';
import { hasValidPuckContent } from 'src/lib/templates/documentPuckStarter';
import {
    COMPREHENSIVE_DEVELOPER_TAGS,
    COMPREHENSIVE_OFFICER_TAGS,
    COMPREHENSIVE_STUDENT_TAGS,
    COMPREHENSIVE_TEACHER_TAGS,
} from 'src/lib/templates/mergeTags';
import {
    CanvasSizeBoxes,
    StudioActionBar,
    useCreateViewportSyncOverride,
} from './puckCanvasControls';
import useTranslation from 'next-translate/useTranslation';

const CARD_SIZE_PRESETS = [
    { label: 'CR80 Landscape (86 × 54 mm)', w: 86, h: 54, u: 'mm' as const },
    { label: 'CR80 Portrait (54 × 86 mm)', w: 54, h: 86, u: 'mm' as const },
    { label: 'Staff Badge (70 × 100 mm)', w: 70, h: 100, u: 'mm' as const },
    { label: 'Event Pass (90 × 120 mm)', w: 90, h: 120, u: 'mm' as const },
    { label: 'Square Pass (80 × 80 mm)', w: 80, h: 80, u: 'mm' as const },
    { label: 'Custom Pixel (400 × 250 px)', w: 400, h: 250, u: 'px' as const },
];

function buildClientFallbackIdData(taskKey: string) {
    const clean = String(taskKey || '').toLowerCase();
    const tags = clean.includes('developer')
        ? COMPREHENSIVE_DEVELOPER_TAGS
        : clean.includes('teacher')
            ? COMPREHENSIVE_TEACHER_TAGS
            : clean.includes('officer')
                ? COMPREHENSIVE_OFFICER_TAGS
                : COMPREHENSIVE_STUDENT_TAGS;

    const sampleReplacements: Record<string, string> = {};
    for (const t of tags) sampleReplacements[t.tag] = t.sample;

    const photoTag = clean.includes('developer')
        ? '{{developer_photo}}'
        : clean.includes('teacher')
            ? '{{teacher_photo}}'
            : clean.includes('officer')
                ? '{{officer_photo}}'
                : '{{student_photo}}';

    const addableThings = [
        {
            id: 'fb-photo',
            label: 'Profile Photo',
            category: 'media',
            componentType: 'IdPhoto',
            tag: photoTag,
            defaultProps: {
                photoUrl: photoTag, fallbackText: 'ID', widthPx: 68, heightPx: 80, borderColor: '#4f46e5', borderWidth: 2, borderRadius: 8, objectFit: 'cover', align: 'center',
            },
        },
        {
            id: 'fb-qr',
            label: 'Verification QR Code',
            category: 'security',
            componentType: 'IdQrCode',
            tag: '{{qr_code}}',
            defaultProps: {
                value: '{{qr_code}}', sizePx: 48, fgColor: '#0f172a', bgColor: '#ffffff', showCaption: true, align: 'center',
            },
        },
        {
            id: 'fb-barcode',
            label: 'ID Barcode',
            category: 'security',
            componentType: 'IdBarcode',
            tag: '{{barcode}}',
            defaultProps: {
                value: '{{barcode}}', widthCss: '148px', heightPx: 30, barColor: '#0f172a', bgColor: '#ffffff', showText: true,
            },
        },
        {
            id: 'fb-badge',
            label: 'Badge Pill',
            category: 'layout',
            componentType: 'IdFieldBadge',
            defaultProps: {
                label: 'VERIFIED ID', bgColor: '#4f46e5', textColor: '#ffffff', borderColor: 'transparent', fontSize: 7.5, fontWeight: '800', paddingCss: '2px 8px', borderRadius: 999, align: 'center',
            },
        },
        {
            id: 'fb-box',
            label: 'Flex / Band Container',
            category: 'layout',
            componentType: 'IdSectionBox',
            defaultProps: {
                layoutDirection: 'flex flex-row', justifyContent: 'justify-between', alignItems: 'items-center', gapPx: 6, paddingCss: '6px 10px', widthMode: 'w-full', bgColor: '#f8fafc', content: [],
            },
        },
        {
            id: 'fb-line',
            label: 'Divider Line',
            category: 'layout',
            componentType: 'IdDividerLine',
            defaultProps: {
                thicknessPx: 1, marginY: 4, color: '#cbd5e1', styleType: 'solid', showLine: true,
            },
        },
        {
            id: 'fb-sig',
            label: 'Signature Line',
            category: 'security',
            componentType: 'IdSignature',
            tag: '{{signatory_title}}',
            defaultProps: {
                label: '{{signatory_title}}', lineWidthPx: 100, lineColor: '#334155', textColor: '#0f172a', fontSize: 7.5, align: 'center',
            },
        },
        ...tags.map((t, idx) => ({
            id: `fb-tag-${idx}`,
            label: t.label,
            category: 'identity',
            componentType: 'IdKeyValueRow',
            tag: t.tag,
            defaultProps: {
                label: t.label.split('(')[0].trim().slice(0, 14), fieldTag: t.tag, value: t.tag, fontSize: 8, labelColor: '#64748b', valueColor: '#0f172a', labelWidth: '56px', showDivider: true,
            },
        })),
    ];

    return {
        records: [{ id: 'sample-1', label: 'Sample Preview Record', subtitle: taskKey, replacements: sampleReplacements }],
        addableThings,
    };
}

export interface IdCardPuckStudioProps {
    mode: 'developer' | 'staff';
    initialTemplate: any;
    taskKey: string;
    apiDataUrl?: string;
    onSave: (payload: {
        name: string;
        description: string;
        dimension_width: number;
        dimension_height: number;
        dimension_unit: string;
        puck_data: PuckDataShape;
        puck_back_data: PuckDataShape;
        custom_puck_data: PuckDataShape;
        custom_puck_back_data: PuckDataShape;
        is_default?: boolean;
    }) => Promise<void>;
    onExitUrl: string;
}

export default function IdCardPuckStudio({
    mode,
    initialTemplate,
    taskKey,
    apiDataUrl,
    onSave,
    onExitUrl,
}: IdCardPuckStudioProps) {
  const { t: __t } = useTranslation('common');
    const [name, setName] = useState<string>(initialTemplate?.name || 'Untitled ID Card');
    const [description] = useState<string>(initialTemplate?.description || '');
    const [dimWidth, setDimWidth] = useState<number>(Number(initialTemplate?.dimension_width) || 86);
    const [dimHeight, setDimHeight] = useState<number>(Number(initialTemplate?.dimension_height) || 54);
    const [dimUnit, setDimUnit] = useState<'mm' | 'px' | 'in'>((initialTemplate?.dimension_unit as any) || 'mm');
    const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
    const [canvasRevision, setCanvasRevision] = useState<number>(0);

    const [showGrid, setShowGrid] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);

    // Optional slide-out API Addables drawer (does NOT wrap or fight Puck's DOM)
    const [showAddables, setShowAddables] = useState<boolean>(false);
    const [addableSearch, setAddableSearch] = useState<string>('');
    const [addableCat, setAddableCat] = useState<string>('all');
    const [loadingApi, setLoadingApi] = useState<boolean>(false);
    const [apiRecords, setApiRecords] = useState<any[]>([]);
    const [addableThings, setAddableThings] = useState<any[]>([]);
    const [selectedRecordId, setSelectedRecordId] = useState<string>('');
    const [useLivePreview, setUseLivePreview] = useState<boolean>(true);

    const { pxW: cardPxW, pxH: cardPxH } = useMemo(
        () => toCardPixels(dimWidth, dimHeight, dimUnit),
        [dimWidth, dimHeight, dimUnit]
    );

    const frontDataRef = useRef<PuckDataShape>(
        (() => {
            const raw = initialTemplate?.custom_puck_data || initialTemplate?.puck_data;
            return hasValidPuckContent(raw)
                ? normalizePuckData(raw)
                : generateStarterIdCardPuckData(taskKey, 'front', {
                      width: Number(initialTemplate?.dimension_width) || 86,
                      height: Number(initialTemplate?.dimension_height) || 54,
                      unit: initialTemplate?.dimension_unit || 'mm',
                  });
        })()
    );

    const backDataRef = useRef<PuckDataShape>(
        (() => {
            const raw = initialTemplate?.custom_puck_back_data || initialTemplate?.puck_back_data;
            return hasValidPuckContent(raw)
                ? normalizePuckData(raw)
                : generateStarterIdCardPuckData(taskKey, 'back', {
                      width: Number(initialTemplate?.dimension_width) || 86,
                      height: Number(initialTemplate?.dimension_height) || 54,
                      unit: initialTemplate?.dimension_unit || 'mm',
                  });
        })()
    );

    const fetchApiData = useCallback(async () => {
        setLoadingApi(true);
        try {
            const url = apiDataUrl || `/api/marketing/developer/templates/id-data?task=${encodeURIComponent(taskKey)}`;
            const res = await fetch(url, { cache: 'no-store' });
            const json = await res.json();
            if (res.ok && json.success) {
                const recs = Array.isArray(json.records) ? json.records : [];
                setApiRecords(recs);
                setAddableThings(Array.isArray(json.addableThings) ? json.addableThings : []);
                if (recs.length > 0) setSelectedRecordId((prev) => prev || String(recs[0].id));
                return;
            }
            const fb = buildClientFallbackIdData(taskKey);
            setApiRecords(fb.records);
            setAddableThings(fb.addableThings);
            setSelectedRecordId((prev) => prev || String(fb.records[0].id));
        } catch {
            const fb = buildClientFallbackIdData(taskKey);
            setApiRecords(fb.records);
            setAddableThings(fb.addableThings);
            setSelectedRecordId((prev) => prev || String(fb.records[0].id));
        } finally {
            setLoadingApi(false);
        }
    }, [apiDataUrl, taskKey]);

    useEffect(() => {
        fetchApiData();
    }, [fetchApiData]);

    const selectedRecord = useMemo(
        () => apiRecords.find((r) => String(r.id) === String(selectedRecordId)) || apiRecords[0] || null,
        [apiRecords, selectedRecordId]
    );

    const metadata = useMemo(
        () => ({
            dimensionWidth: dimWidth,
            dimensionHeight: dimHeight,
            dimensionUnit: dimUnit,
            cardWidthPx: cardPxW,
            cardHeightPx: cardPxH,
            showGrid,
            previewReplacements: useLivePreview ? selectedRecord?.replacements : undefined,
        }),
        [dimWidth, dimHeight, dimUnit, cardPxW, cardPxH, showGrid, useLivePreview, selectedRecord]
    );

    // Fixed non-responsive card viewport matching exact physical card dimensions
    const idViewports: Viewports = useMemo(
        () => [
            {
                width: cardPxW,
                height: cardPxH,
                label: `${dimWidth} × ${dimHeight} ${dimUnit}`,
            },
        ],
        [cardPxW, cardPxH, dimWidth, dimHeight, dimUnit]
    );

    const viewportSyncOverride = useCreateViewportSyncOverride(
        cardPxW,
        cardPxH,
        `${dimWidth} × ${dimHeight} ${dimUnit}`
    );

    const overrides = useMemo(
        () => ({
            puck: viewportSyncOverride,
            actionBar: StudioActionBar,
        }),
        [viewportSyncOverride]
    );

    const dndConfig = useMemo(() => ({ behavior: 'auto' as const, enableDragHandle: true }), []);
    const iframeConfig = useMemo(() => ({ enabled: true, waitForStyles: true }), []);

    const handleInsertAddable = (thing: any) => {
        const cur = normalizePuckData(activeSide === 'front' ? frontDataRef.current : backDataRef.current);
        const newId = `${thing.componentType}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

        const nextData: PuckDataShape = {
            ...cur,
            content: [
                ...(cur.content || []),
                {
                    type: thing.componentType,
                    props: {
                        ...(thing.defaultProps || {}),
                        id: newId,
                    },
                },
            ],
        };

        if (activeSide === 'front') frontDataRef.current = nextData;
        else backDataRef.current = nextData;
        setCanvasRevision((n) => n + 1);
        toast.success(`Added "${thing.label}" — drag it into any row or column!`);
    };

    const handleSaveAll = useCallback(
        async (overrideData?: any) => {
            const finalFront =
                activeSide === 'front' && overrideData ? normalizePuckData(overrideData) : frontDataRef.current;
            const finalBack =
                activeSide === 'back' && overrideData ? normalizePuckData(overrideData) : backDataRef.current;
            if (activeSide === 'front' && overrideData) frontDataRef.current = finalFront;
            if (activeSide === 'back' && overrideData) backDataRef.current = finalBack;

            setSaving(true);
            try {
                await onSave({
                    name: name.trim() || 'Untitled ID Card',
                    description,
                    dimension_width: Number(dimWidth) || 86,
                    dimension_height: Number(dimHeight) || 54,
                    dimension_unit: dimUnit,
                    puck_data: finalFront,
                    puck_back_data: finalBack,
                    custom_puck_data: finalFront,
                    custom_puck_back_data: finalBack,
                });
                toast.success('ID Card saved!');
            } catch (err: any) {
                toast.error(err?.message || 'Failed to save ID Card');
            } finally {
                setSaving(false);
            }
        },
        [activeSide, description, dimHeight, dimUnit, dimWidth, name, onSave]
    );

    const handleResetStarter = () => {
        const starter = generateStarterIdCardPuckData(taskKey, activeSide, {
            width: dimWidth,
            height: dimHeight,
            unit: dimUnit,
        });
        if (activeSide === 'front') frontDataRef.current = starter;
        else backDataRef.current = starter;
        setCanvasRevision((n) => n + 1);
        toast.success(`Loaded ${activeSide} starter layout`);
    };

    const filteredThings = useMemo(() => {
        const q = addableSearch.trim().toLowerCase();
        return addableThings.filter((item: any) => {
            const matchCat = addableCat === 'all' || item.category === addableCat;
            const matchQ =
                !q ||
                String(item.label || '').toLowerCase().includes(q) ||
                String(item.tag || '').toLowerCase().includes(q);
            return matchCat && matchQ;
        });
    }, [addableThings, addableCat, addableSearch]);

    const puckInitialData = useMemo(
        () => (activeSide === 'front' ? frontDataRef.current : backDataRef.current),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [activeSide, canvasRevision]
    );

    const handlePuckChange = useCallback(
        (nextData: any) => {
            const clean = normalizePuckData(nextData);
            if (activeSide === 'front') frontDataRef.current = clean;
            else backDataRef.current = clean;
        },
        [activeSide]
    );

    return (
        <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
            {/* Compact Studio Top Bar (Exact same pattern as PuckThemeStudio) */}
            <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <Link
                        href={onExitUrl}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium shrink-0"
                    >
                        <FiArrowLeft className="w-3.5 h-3.5" />
                        <span>{__t("Back")}</span>
                    </Link>

                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-xs font-semibold text-white w-40 sm:w-52"
                        placeholder={__t("ID Template Name")}
                    />

                    <span className="hidden lg:inline-block text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-700">
                        {mode === 'developer' ? 'ID Card Studio' : 'School ID Studio'}
                    </span>

                    <div className="flex items-center bg-slate-950 p-0.5 rounded border border-slate-800 text-xs shrink-0">
                        <button
                            type="button"
                            onClick={() => setActiveSide('front')}
                            className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                                activeSide === 'front' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            {__t("Front")}</button>
                        <button
                            type="button"
                            onClick={() => setActiveSide('back')}
                            className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                                activeSide === 'back' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            {__t("Back")}</button>
                    </div>
                </div>

                {/* Exact Size + Presets */}
                <CanvasSizeBoxes
                    dimWidth={dimWidth}
                    dimHeight={dimHeight}
                    dimUnit={dimUnit}
                    pixelW={cardPxW}
                    pixelH={cardPxH}
                    presets={CARD_SIZE_PRESETS}
                    minSize={10}
                    onApplyDimensions={(w, h, u) => {
                        setDimWidth(w);
                        setDimHeight(h);
                        setDimUnit(u);
                    }}
                />

                {/* Live API Data Preview + Controls + Save */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    <select
                        value={selectedRecordId}
                        onChange={(e) => setSelectedRecordId(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 max-w-[160px]"
                        title={__t("Preview API Record")}
                    >
                        {apiRecords.map((r: any) => (
                            <option key={String(r.id)} value={String(r.id)}>
                                {r.label}
                            </option>
                        ))}
                    </select>

                    <label className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-[11px] text-slate-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={useLivePreview}
                            onChange={(e) => setUseLivePreview(e.target.checked)}
                            className="accent-sky-500"
                        />
                        <span>{__t("Live Data")}</span>
                    </label>

                    <button
                        type="button"
                        onClick={() => setShowAddables((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs cursor-pointer ${
                            showAddables
                                ? 'bg-sky-600 border-sky-500 text-white'
                                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                        }`}
                    >
                        <FiDatabase className="w-3.5 h-3.5" />
                        <span>{__t("Add API Fields")}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setShowGrid((v) => !v)}
                        className={`p-1.5 rounded border text-xs cursor-pointer ${
                            showGrid
                                ? 'bg-sky-600/20 border-sky-500 text-sky-300'
                                : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                        title={__t("Toggle Grid")}
                    >
                        <FiGrid className="w-3.5 h-3.5" />
                    </button>

                    <button
                        type="button"
                        onClick={handleResetStarter}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                        <FiRefreshCw className="w-3.5 h-3.5" />
                        <span>{__t("Starter")}</span>
                    </button>

                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveAll()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                        <FiSave className="w-3.5 h-3.5" />
                        <span>{saving ? 'Saving...' : 'Save ID'}</span>
                    </button>
                </div>
            </div>

            {/* Workspace: Optional Addables Sidebar + Native Puck Editor */}
            <div className="flex-1 min-h-0 flex overflow-hidden">
                {showAddables && (
                    <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 text-xs">
                        <div className="p-2.5 border-b border-slate-800 flex items-center justify-between">
                            <span className="font-semibold text-sky-400 uppercase tracking-wider text-[11px]">
                                Addable API Fields ({filteredThings.length})
                            </span>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={fetchApiData}
                                    disabled={loadingApi}
                                    className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 hover:text-white cursor-pointer"
                                >
                                    {loadingApi ? '...' : 'Sync'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowAddables(false)}
                                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                                >
                                    <FiX className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                        <div className="p-2 border-b border-slate-800 space-y-1.5">
                            <input
                                type="text"
                                value={addableSearch}
                                onChange={(e) => setAddableSearch(e.target.value)}
                                placeholder={__t("Search fields...")}
                                className="w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-[11px] text-white"
                            />
                            <div className="flex flex-wrap gap-1">
                                {['all', 'identity', 'contact', 'media', 'security', 'layout', 'organization'].map((c) => (
                                    <button
                                        key={c}
                                        type="button"
                                        onClick={() => setAddableCat(c)}
                                        className={`px-1.5 py-0.5 rounded text-[9.5px] uppercase cursor-pointer ${
                                            addableCat === c ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'
                                        }`}
                                    >
                                        {c === 'organization' ? 'org' : c}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2 space-y-1">
                            {filteredThings.map((thing: any) => (
                                <button
                                    key={thing.id}
                                    type="button"
                                    onClick={() => handleInsertAddable(thing)}
                                    className="w-full text-left px-2 py-1.5 rounded bg-slate-800/80 hover:bg-sky-900/50 border border-slate-800 hover:border-sky-600/50 flex items-center justify-between gap-2 cursor-pointer"
                                >
                                    <div className="min-w-0">
                                        <div className="font-medium text-slate-100 truncate text-[11px]">{thing.label}</div>
                                        {thing.tag && (
                                            <div className="text-[9.5px] font-mono text-sky-400 truncate">{thing.tag}</div>
                                        )}
                                    </div>
                                    <FiPlus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="flex-1 min-w-0 min-h-0 overflow-hidden bg-white text-slate-900">
                    <Puck
                        key={`${taskKey}-${initialTemplate?.id}-${activeSide}-${canvasRevision}`}
                        config={ID_CARD_PUCK_CONFIG}
                        data={puckInitialData}
                        metadata={metadata}
                        viewports={idViewports}
                        dnd={dndConfig}
                        overrides={overrides}
                        iframe={iframeConfig}
                        height="100%"
                        headerTitle={`${name} (${activeSide.toUpperCase()} · ${dimWidth}×${dimHeight}${dimUnit})`}
                        onChange={handlePuckChange}
                        onPublish={(publishedData) => handleSaveAll(publishedData)}
                    />
                </div>
            </div>
        </div>
    );
}
