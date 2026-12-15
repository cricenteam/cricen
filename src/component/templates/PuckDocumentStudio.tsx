'use client';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Puck, Viewports } from '@puckeditor/core';
import '@puckeditor/core/puck.css';
import {
    FiArrowLeft,
    FiCopy,
    FiEye,
    FiPlus,
    FiRefreshCw,
    FiSave,
    FiTag,
} from 'react-icons/fi';
import { normalizePuckData, PuckDataShape } from 'src/lib/themes/types';
import { DOCUMENT_PUCK_CONFIG } from './documentPuckConfig';
import {
    generateStarterDocumentPuckData,
    hasValidPuckContent,
} from 'src/lib/templates/documentPuckStarter';
import { toCardPixels } from 'src/lib/templates/idCardPuckStarter';
import { getDefaultMergeTagsForTask } from 'src/lib/templates/mergeTags';
import {
    CanvasSizeBoxes,
    StudioActionBar,
    useCreateViewportSyncOverride,
} from './puckCanvasControls';
import useTranslation from 'next-translate/useTranslation';

const DOCUMENT_DIMENSION_PRESETS = [
    { label: 'A4 Portrait (210 × 297 mm)', w: 210, h: 297, u: 'mm' as const },
    { label: 'A4 Landscape (297 × 210 mm)', w: 297, h: 210, u: 'mm' as const },
    { label: 'US Letter Landscape (11 × 8.5 in)', w: 11, h: 8.5, u: 'in' as const },
    { label: 'US Letter Portrait (8.5 × 11 in)', w: 8.5, h: 11, u: 'in' as const },
    { label: 'A5 Portrait (148 × 210 mm)', w: 148, h: 210, u: 'mm' as const },
    { label: 'Poster Square (1080 × 1080 px)', w: 1080, h: 1080, u: 'px' as const },
    { label: 'Poster Portrait (1080 × 1350 px)', w: 1080, h: 1350, u: 'px' as const },
];

const EXTRA_DOCUMENT_SAMPLES: Record<string, string> = {
    '{{school_name}}': 'Sunrise International Academy',
    '{{school_address}}': 'House 42, Academic Avenue, Dhaka 1212',
    '{{institution_logo}}': '/icon.png',
    '{{award_title}}': 'Certificate of Academic Excellence',
    '{{certificate_no}}': 'CERT-2026-0842',
    '{{recipient_name}}': 'Aarav Rahman',
    '{{achievement_description}}':
        'In recognition of outstanding academic merit, dedication, and exemplary achievement in the Annual Honors Convocation.',
    '{{event_date}}': '07 Dec 2026',
    '{{receipt_no}}': 'REC-2026-4109',
    '{{payment_date}}': '07 Dec 2026',
    '{{fee_month}}': 'December 2026',
    '{{total_amount}}': '৳ 12,500',
    '{{discount}}': '৳ 1,500',
    '{{paid_amount}}': '৳ 11,000',
    '{{due_balance}}': '৳ 0',
    '{{payment_method}}': 'Online / bKash',
    '{{circular_title}}': 'Annual Term Examination — 2026',
    '{{candidate_photo}}': '/default-avatar.png',
    '{{applicant_name}}': 'Aarav Rahman',
    '{{exam_roll}}': '260418',
    '{{application_no}}': 'ADM-2026-9921',
    '{{exam_date}}': '18 Dec 2026',
    '{{exam_time}}': '10:00 AM - 01:00 PM',
    '{{exam_venue}}': 'Main Campus Auditorium, Hall B',
    '{{headline}}': 'ADMISSIONS OPEN 2026',
    '{{subheadline}}': 'Empowering tomorrow’s scholars with modern STEM, humanities & global leadership.',
    '{{venue}}': 'Main Campus • Dhaka',
    '{{contact_info}}': '+880 1700-000000',
    '{{call_to_action}}': 'Apply Online Now',
    '{{website_url}}': 'https://academy.edu.bd',
};

function defaultDimensionsForTask(taskKey: string, initialTemplate: any): { w: number; h: number; u: 'mm' | 'px' | 'in' } {
    const rawW = Number(initialTemplate?.dimension_width);
    const rawH = Number(initialTemplate?.dimension_height);
    const rawU = initialTemplate?.dimension_unit;
    if (rawW > 0 && rawH > 0 && (rawU === 'mm' || rawU === 'px' || rawU === 'in')) {
        return { w: rawW, h: rawH, u: rawU };
    }
    const clean = String(taskKey || '').toLowerCase();
    if (clean.includes('certificate')) return { w: 297, h: 210, u: 'mm' };
    if (clean.includes('poster')) return { w: 1080, h: 1350, u: 'px' };
    return { w: 210, h: 297, u: 'mm' };
}

export interface PuckDocumentStudioProps {
    mode: 'developer' | 'staff';
    initialTemplate: any;
    taskKey: string;
    supportsBackSide?: boolean;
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

export default function PuckDocumentStudio({
    mode,
    initialTemplate,
    taskKey,
    supportsBackSide,
    onSave,
    onExitUrl,
}: PuckDocumentStudioProps) {
  const { t: __t } = useTranslation('common');
    const hasBack = supportsBackSide ?? String(taskKey || '').toLowerCase().includes('id');
    const initialDims = useMemo(() => defaultDimensionsForTask(taskKey, initialTemplate), [taskKey, initialTemplate]);

    const [name, setName] = useState<string>(initialTemplate?.name || 'Untitled Template');
    const [description] = useState<string>(initialTemplate?.description || '');
    const [dimWidth, setDimWidth] = useState<number>(initialDims.w);
    const [dimHeight, setDimHeight] = useState<number>(initialDims.h);
    const [dimUnit, setDimUnit] = useState<'mm' | 'px' | 'in'>(initialDims.u);
    const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
    const [canvasRevision, setCanvasRevision] = useState<number>(0);

    const [showTagsBar, setShowTagsBar] = useState<boolean>(false);
    const [useLivePreview, setUseLivePreview] = useState<boolean>(false);
    const [saving, setSaving] = useState<boolean>(false);

    const frontDataRef = useRef<PuckDataShape>(
        (() => {
            const raw = initialTemplate?.custom_puck_data || initialTemplate?.puck_data;
            return hasValidPuckContent(raw)
                ? normalizePuckData(raw)
                : generateStarterDocumentPuckData(taskKey, 'front');
        })()
    );

    const backDataRef = useRef<PuckDataShape>(
        (() => {
            if (!hasBack) return { root: { props: {} }, content: [], zones: {} };
            const raw = initialTemplate?.custom_puck_back_data || initialTemplate?.puck_back_data;
            return hasValidPuckContent(raw)
                ? normalizePuckData(raw)
                : generateStarterDocumentPuckData(taskKey, 'back');
        })()
    );

    const mergeTags = useMemo(() => {
        if (Array.isArray(initialTemplate?.available_merge_tags) && initialTemplate.available_merge_tags.length > 0) {
            return initialTemplate.available_merge_tags;
        }
        return getDefaultMergeTagsForTask(taskKey);
    }, [taskKey, initialTemplate?.available_merge_tags]);

    const previewReplacements = useMemo(() => {
        if (!useLivePreview) return undefined;
        const map: Record<string, string> = { ...EXTRA_DOCUMENT_SAMPLES };
        for (const t of mergeTags) {
            if (t && typeof t === 'object' && t.tag && t.sample) {
                map[t.tag] = String(t.sample);
            }
        }
        return map;
    }, [useLivePreview, mergeTags]);

    const { pxW: docPxW, pxH: docPxH } = useMemo(
        () => toCardPixels(dimWidth, dimHeight, dimUnit),
        [dimWidth, dimHeight, dimUnit]
    );

    const docViewports: Viewports = useMemo(
        () => [
            {
                width: Math.max(320, docPxW),
                height: 'auto',
                label: `${dimWidth} × ${dimHeight} ${dimUnit}`,
            },
            {
                width: 794,
                height: 'auto',
                label: 'A4 Portrait (794 px)',
            },
            {
                width: 1123,
                height: 'auto',
                label: 'A4 Landscape (1123 px)',
            },
        ],
        [docPxW, dimWidth, dimHeight, dimUnit]
    );

    const metadata = useMemo(
        () => ({
            dimensionWidth: dimWidth,
            dimensionHeight: dimHeight,
            dimensionUnit: dimUnit,
            docWidthPx: docPxW,
            docHeightPx: docPxH,
            previewReplacements,
        }),
        [dimWidth, dimHeight, dimUnit, docPxW, docPxH, previewReplacements]
    );

    const viewportSyncOverride = useCreateViewportSyncOverride(
        Math.max(320, docPxW),
        'auto',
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
                    name: name.trim() || 'Untitled Template',
                    description,
                    dimension_width: Number(dimWidth) || 210,
                    dimension_height: Number(dimHeight) || 297,
                    dimension_unit: dimUnit,
                    puck_data: finalFront,
                    puck_back_data: finalBack,
                    custom_puck_data: finalFront,
                    custom_puck_back_data: finalBack,
                });
                toast.success('Document Puck layout saved!');
            } catch (err: any) {
                toast.error(err?.message || 'Failed to save template');
            } finally {
                setSaving(false);
            }
        },
        [activeSide, description, dimHeight, dimUnit, dimWidth, name, onSave]
    );

    const handleResetStarter = () => {
        const starter = generateStarterDocumentPuckData(taskKey, activeSide);
        if (activeSide === 'front') frontDataRef.current = starter;
        else backDataRef.current = starter;
        setCanvasRevision((n) => n + 1);
        toast.success(`Loaded atomic Page-Builder starter for ${activeSide} side!`);
    };

    const handleCopyTag = async (tag: string) => {
        try {
            await navigator.clipboard.writeText(tag);
            toast.success(`Copied ${tag}`);
        } catch {
            toast.success(tag);
        }
    };

    const handleInsertTagBlock = (tagStr: string, label?: string) => {
        const cur = normalizePuckData(activeSide === 'front' ? frontDataRef.current : backDataRef.current);
        const newId = `tag-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

        const nextData: PuckDataShape = {
            ...cur,
            content: [
                ...(cur.content || []),
                {
                    type: 'DocKeyValueRowBlock',
                    props: {
                        id: newId,
                        label: label || tagStr.replace(/[{}]/g, ''),
                        fieldTag: tagStr,
                        value: tagStr,
                        fontSize: '12px',
                        labelColor: '#64748b',
                        valueColor: '#0f172a',
                        align: 'left',
                    },
                },
            ],
        };

        if (activeSide === 'front') frontDataRef.current = nextData;
        else backDataRef.current = nextData;
        setCanvasRevision((n) => n + 1);
        toast.success(`Inserted "${tagStr}" — drag it into any section, column, or frame!`);
    };

    const handlePuckChange = useCallback(
        (nextData: any) => {
            const clean = normalizePuckData(nextData);
            if (activeSide === 'front') frontDataRef.current = clean;
            else backDataRef.current = clean;
        },
        [activeSide]
    );

    const puckInitialData = activeSide === 'front' ? frontDataRef.current : backDataRef.current;

    return (
        <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
            {/* Top Toolbar */}
            <div className="h-12 px-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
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
                        placeholder={__t("Template Name")}
                    />

                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-700 shrink-0">
                        {mode === 'developer' ? 'Developer Puck' : 'School Puck'}
                    </span>
                </div>

                {/* Front / Back & Exact Page Size Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                    {hasBack && (
                        <div className="flex items-center bg-slate-950 p-0.5 rounded border border-slate-800 text-xs">
                            <button
                                type="button"
                                onClick={() => setActiveSide('front')}
                                className={`px-2 py-1 rounded font-medium cursor-pointer ${
                                    activeSide === 'front' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                {__t("Front")}</button>
                            <button
                                type="button"
                                onClick={() => setActiveSide('back')}
                                className={`px-2 py-1 rounded font-medium cursor-pointer ${
                                    activeSide === 'back' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                {__t("Back")}</button>
                        </div>
                    )}

                    <CanvasSizeBoxes
                        dimWidth={dimWidth}
                        dimHeight={dimHeight}
                        dimUnit={dimUnit}
                        pixelW={docPxW}
                        pixelH={docPxH}
                        presets={DOCUMENT_DIMENSION_PRESETS}
                        minSize={20}
                        onApplyDimensions={(w, h, u) => {
                            setDimWidth(w);
                            setDimHeight(h);
                            setDimUnit(u);
                        }}
                    />
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => setUseLivePreview((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2 py-1.5 rounded border text-xs cursor-pointer ${
                            useLivePreview
                                ? 'border-emerald-600 bg-emerald-950/60 text-emerald-300'
                                : 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                        title="Toggle between raw {{tags}} and sample document preview values"
                    >
                        <FiEye className="w-3.5 h-3.5" />
                        <span>{useLivePreview ? 'Live Sample' : 'Raw Tags'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setShowTagsBar((v) => !v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs cursor-pointer ${
                            showTagsBar
                                ? 'border-amber-500 bg-amber-950/60 text-amber-200'
                                : 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                    >
                        <FiTag className="w-3.5 h-3.5 text-amber-400" />
                        <span>{__t("Merge Tags")}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleResetStarter}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                        title={__t("Load Page-Builder atomic starter layout for current side")}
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
                        <span>{saving ? 'Saving...' : 'Save Layout'}</span>
                    </button>
                </div>
            </div>

            {/* Inline Merge Tags Copy + Insert Bar */}
            {showTagsBar && (
                <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto text-[11px] shrink-0">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider shrink-0 mr-1">
                        {__t("Insert / Copy Tag")}{":"}</span>
                    {mergeTags.slice(0, 26).map((t: any) => {
                        const tagStr = typeof t === 'string' ? t : t.tag;
                        const label = typeof t === 'string' ? t : t.label;
                        return (
                            <div
                                key={tagStr}
                                className="inline-flex items-center rounded bg-slate-800 border border-slate-700 shrink-0 overflow-hidden"
                            >
                                <button
                                    type="button"
                                    onClick={() => handleInsertTagBlock(tagStr, label)}
                                    title={`Insert movable text block for ${label}`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 hover:bg-emerald-700 text-emerald-300 font-medium cursor-pointer"
                                >
                                    <FiPlus className="w-2.5 h-2.5" />
                                    <span>{tagStr}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCopyTag(tagStr)}
                                    title={`Copy ${tagStr}`}
                                    className="px-1.5 py-0.5 hover:bg-sky-700 border-l border-slate-700 text-sky-300 cursor-pointer"
                                >
                                    <FiCopy className="w-2.5 h-2.5" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Main Page-Builder-Grade Puck Editor */}
            <div className="flex-1 min-h-0 overflow-hidden bg-white text-slate-900">
                <Puck
                    key={`${taskKey}-${initialTemplate?.id}-${activeSide}-${canvasRevision}`}
                    config={DOCUMENT_PUCK_CONFIG}
                    data={puckInitialData}
                    metadata={metadata}
                    viewports={docViewports}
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
    );
}
