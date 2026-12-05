'use client';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Puck } from '@puckeditor/core';
import '@puckeditor/core/puck.css';
import {
    FiArrowLeft,
    FiCheck,
    FiCopy,
    FiRefreshCw,
    FiSave,
    FiTag,
} from 'react-icons/fi';
import { normalizePuckData, PuckDataShape } from 'src/lib/themes/types';
import {
    DOCUMENT_PUCK_CONFIG,
    DOCUMENT_PUCK_VIEWPORTS,
} from './documentPuckConfig';
import {
    generateStarterDocumentPuckData,
    hasValidPuckContent,
} from 'src/lib/templates/documentPuckService';
import {
    COMPREHENSIVE_OFFICER_TAGS,
    COMPREHENSIVE_STUDENT_TAGS,
    COMPREHENSIVE_TC_TAGS,
    COMPREHENSIVE_TEACHER_TAGS,
    COMPREHENSIVE_TESTIMONIAL_TAGS,
} from 'src/lib/templates/mergeTags';

function getMergeTagsForTask(taskKey: string, initialTags?: any[]) {
    if (Array.isArray(initialTags) && initialTags.length > 0) return initialTags;
    const k = String(taskKey || '').toLowerCase();
    if (k.includes('teacher')) return COMPREHENSIVE_TEACHER_TAGS;
    if (k.includes('officer')) return COMPREHENSIVE_OFFICER_TAGS;
    if (k.includes('tc')) return COMPREHENSIVE_TC_TAGS;
    if (k.includes('testimonial')) return COMPREHENSIVE_TESTIMONIAL_TAGS;
    return COMPREHENSIVE_STUDENT_TAGS;
}

const DIMENSION_PRESETS = [
    { label: 'ID Card (86 × 54 mm)', w: 86, h: 54, u: 'mm' },
    { label: 'ID Portrait (54 × 86 mm)', w: 54, h: 86, u: 'mm' },
    { label: 'A4 Portrait (210 × 297 mm)', w: 210, h: 297, u: 'mm' },
    { label: 'A4 Landscape (297 × 210 mm)', w: 297, h: 210, u: 'mm' },
    { label: 'Poster Square (1080 × 1080 px)', w: 1080, h: 1080, u: 'px' },
    { label: 'Poster Portrait (1080 × 1350 px)', w: 1080, h: 1350, u: 'px' },
];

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
    const hasBack = supportsBackSide ?? String(taskKey || '').toLowerCase().includes('id');

    const [name, setName] = useState<string>(initialTemplate?.name || 'Untitled Template');
    const [description, setDescription] = useState<string>(initialTemplate?.description || '');
    const [dimWidth, setDimWidth] = useState<number>(Number(initialTemplate?.dimension_width) || 210);
    const [dimHeight, setDimHeight] = useState<number>(Number(initialTemplate?.dimension_height) || 297);
    const [dimUnit, setDimUnit] = useState<string>(initialTemplate?.dimension_unit || 'mm');
    const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
    const [showTagsBar, setShowTagsBar] = useState<boolean>(false);
    const [saving, setSaving] = useState<boolean>(false);

    const [frontData, setFrontData] = useState<PuckDataShape>(() => {
        const raw = initialTemplate?.custom_puck_data || initialTemplate?.puck_data;
        return hasValidPuckContent(raw)
            ? normalizePuckData(raw)
            : generateStarterDocumentPuckData(taskKey, 'front');
    });

    const [backData, setBackData] = useState<PuckDataShape>(() => {
        if (!hasBack) return { root: { props: {} }, content: [], zones: {} };
        const raw = initialTemplate?.custom_puck_back_data || initialTemplate?.puck_back_data;
        return hasValidPuckContent(raw)
            ? normalizePuckData(raw)
            : generateStarterDocumentPuckData(taskKey, 'back');
    });

    const mergeTags = useMemo(
        () => getMergeTagsForTask(taskKey, initialTemplate?.available_merge_tags),
        [taskKey, initialTemplate?.available_merge_tags]
    );

    const handleSaveAll = async (overrideData?: any) => {
        const finalFront = activeSide === 'front' && overrideData ? normalizePuckData(overrideData) : frontData;
        const finalBack = activeSide === 'back' && overrideData ? normalizePuckData(overrideData) : backData;
        if (activeSide === 'front' && overrideData) setFrontData(finalFront);
        if (activeSide === 'back' && overrideData) setBackData(finalBack);

        setSaving(true);
        try {
            await onSave({
                name: name.trim() || 'Untitled Template',
                description,
                dimension_width: dimWidth,
                dimension_height: dimHeight,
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
    };

    const handleResetStarter = () => {
        const starter = generateStarterDocumentPuckData(taskKey, activeSide);
        if (activeSide === 'front') setFrontData(starter);
        else setBackData(starter);
        toast.success(`Loaded ${activeSide} starter layout!`);
    };

    const handleCopyTag = async (tag: string) => {
        try {
            await navigator.clipboard.writeText(tag);
            toast.success(`Copied ${tag}`);
        } catch {
            toast.success(tag);
        }
    };

    const activeData = activeSide === 'front' ? frontData : backData;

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
                        <span>Back</span>
                    </Link>

                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-xs font-semibold text-white w-44 sm:w-56"
                        placeholder="Template Name"
                    />

                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-sky-950/70 text-sky-300 border border-sky-700 shrink-0">
                        {mode === 'developer' ? 'Developer Puck' : 'School Puck'}
                    </span>
                </div>

                {/* Front / Back Switcher & Size Preset */}
                <div className="flex items-center gap-2 shrink-0">
                    {hasBack && (
                        <div className="flex items-center bg-slate-950 p-0.5 rounded border border-slate-800 text-xs">
                            <button
                                type="button"
                                onClick={() => setActiveSide('front')}
                                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                                    activeSide === 'front' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                Front Side
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveSide('back')}
                                className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                                    activeSide === 'back' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                Back Side
                            </button>
                        </div>
                    )}

                    <select
                        value={`${dimWidth}x${dimHeight}x${dimUnit}`}
                        onChange={(e) => {
                            const found = DIMENSION_PRESETS.find((p) => `${p.w}x${p.h}x${p.u}` === e.target.value);
                            if (found) {
                                setDimWidth(found.w);
                                setDimHeight(found.h);
                                setDimUnit(found.u);
                            }
                        }}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
                    >
                        <option value={`${dimWidth}x${dimHeight}x${dimUnit}`}>
                            Size: {dimWidth} × {dimHeight} {dimUnit}
                        </option>
                        {DIMENSION_PRESETS.map((p) => (
                            <option key={p.label} value={`${p.w}x${p.h}x${p.u}`}>
                                {p.label}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => setShowTagsBar((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                        <FiTag className="w-3.5 h-3.5 text-amber-400" />
                        <span>Merge Tags</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleResetStarter}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                        title="Load starter Puck layout for current side"
                    >
                        <FiRefreshCw className="w-3.5 h-3.5" />
                        <span>Starter</span>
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

            {/* Inline Merge Tags Copy Bar */}
            {showTagsBar && (
                <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto text-[11px] shrink-0">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider shrink-0 mr-1">
                        Click tag to copy:
                    </span>
                    {mergeTags.slice(0, 24).map((t: any) => {
                        const tagStr = typeof t === 'string' ? t : t.tag;
                        const label = typeof t === 'string' ? t : t.label;
                        return (
                            <button
                                key={tagStr}
                                type="button"
                                onClick={() => handleCopyTag(tagStr)}
                                title={label}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-sky-700 border border-slate-700 text-sky-300 font-mono shrink-0 cursor-pointer"
                            >
                                <FiCopy className="w-2.5 h-2.5" />
                                <span>{tagStr}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Main Puck Editor */}
            <div className="flex-1 min-h-0 overflow-hidden bg-white text-slate-900">
                <Puck
                    key={`${taskKey}-${initialTemplate?.id}-${activeSide}`}
                    config={DOCUMENT_PUCK_CONFIG}
                    data={activeData}
                    viewports={DOCUMENT_PUCK_VIEWPORTS}
                    iframe={{ enabled: true, waitForStyles: true }}
                    height="100%"
                    headerTitle={`${name} (${activeSide.toUpperCase()})`}
                    onChange={(nextData) => {
                        const clean = normalizePuckData(nextData);
                        if (activeSide === 'front') setFrontData(clean);
                        else setBackData(clean);
                    }}
                    onPublish={(publishedData) => handleSaveAll(publishedData)}
                />
            </div>
        </div>
    );
}
