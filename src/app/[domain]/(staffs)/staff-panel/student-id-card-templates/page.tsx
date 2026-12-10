'use client';
import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import {
    FiCheck,
    FiSave,
    FiLayers,
    FiCreditCard,
    FiArrowRight,
    FiCheckCircle,
    FiEye,
    FiZoomIn,
    FiZoomOut,
    FiLock,
} from 'react-icons/fi';

export default function StudentIdCardTemplatesPage() {
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [systemTemplates, setSystemTemplates] = useState<any[]>([]);
    const [websiteTemplates, setWebsiteTemplates] = useState<any[]>([]);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [selectedSource, setSelectedSource] = useState<'website' | 'system'>('system');
    const [selectedTemplateId, setSelectedTemplateId] = useState<any>(null);
    const [templatesLoading, setTemplatesLoading] = useState<boolean>(true);
    const [activating, setActivating] = useState<boolean>(false);
    const [orientationFilter, setOrientationFilter] = useState<'all' | 'portrait' | 'landscape'>('all');
    const [previewSide, setPreviewSide] = useState<'both' | 'front' | 'back'>('both');
    const [previewScale, setPreviewScale] = useState<number>(1);
    const [classAssignments, setClassAssignments] = useState<any[]>([]);
    const [savingClasses, setSavingClasses] = useState<boolean>(false);
    const [bulkClassTemplateId, setBulkClassTemplateId] = useState<string>('default');

    const loadTemplates = async () => {
        setTemplatesLoading(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates?category=student_id_card'), { cache: 'no-store' });
            const data = await res.json();
            if (res.ok && data.success) {
                const sysList = data.system_templates || [];
                const webList = data.website_templates || [];
                setSystemTemplates(sysList);
                setWebsiteTemplates(webList);
                setActiveTemplate(data.active_template || null);
                setClassAssignments(data.class_assignments || []);

                const defSysId = data.active_template?.system_template_id;
                if (defSysId && sysList.some((s: any) => s.id === defSysId)) {
                    setSelectedSource('system');
                    setSelectedTemplateId(defSysId);
                } else if (webList.length > 0) {
                    const defWeb = webList.find((w: any) => w.is_default) || webList[0];
                    setSelectedSource('website');
                    setSelectedTemplateId(defWeb.id);
                } else if (sysList[0]) {
                    setSelectedSource('system');
                    setSelectedTemplateId(sysList[0].id);
                }
            } else {
                toast.error(data.error || 'Failed to fetch templates');
            }
        } catch {
            toast.error('Network error loading templates');
        } finally {
            setTemplatesLoading(false);
        }
    };

    useEffect(() => {
        loadTemplates();
    }, []);

    const handleClassAssignmentChange = (classId: any, systemTemplateId: any) => {
        setClassAssignments((prev) =>
            prev.map((c) =>
                c.class_id === classId
                    ? { ...c, system_template_id: systemTemplateId === 'default' ? null : Number(systemTemplateId) }
                    : c
            )
        );
    };

    const handleBulkApplyToAll = () => {
        setClassAssignments((prev) =>
            prev.map((c) => ({
                ...c,
                system_template_id: bulkClassTemplateId === 'default' ? null : Number(bulkClassTemplateId),
            }))
        );
        toast.success('Applied to all classes. Click "Save Class Assignments" to save.');
    };

    const handleSaveClassAssignments = async () => {
        setSavingClasses(true);
        try {
            const assignments = classAssignments.map((c) => ({
                class_id: c.class_id,
                system_template_id: c.system_template_id,
            }));
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'assign_classes',
                    category: 'student_id_card',
                    class_assignments: assignments,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Class-specific templates saved successfully!');
                loadTemplates();
            } else {
                toast.error(data.error || 'Failed to save class assignments');
            }
        } catch {
            toast.error('Error saving class template assignments');
        } finally {
            setSavingClasses(false);
        }
    };

    const handleSelectSystemTemplate = async (templateId: number) => {
        setActivating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    system_template_id: templateId,
                    category: 'student_id_card',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Template selected as school default!');
                setSelectedSource('system');
                setSelectedTemplateId(templateId);
                loadTemplates();
            } else {
                toast.error(data.error || 'Failed to select template');
            }
        } catch {
            toast.error('Error selecting template');
        } finally {
            setActivating(false);
        }
    };

    const handleSetWebsiteDefault = async (websiteTemplateId: number) => {
        setActivating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'set_default',
                    website_template_id: websiteTemplateId,
                    category: 'student_id_card',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Template selected as school default!');
                setSelectedSource('website');
                setSelectedTemplateId(websiteTemplateId);
                loadTemplates();
            } else {
                toast.error(data.error || 'Failed to update default');
            }
        } catch {
            toast.error('Error selecting template');
        } finally {
            setActivating(false);
        }
    };

    const currentTpl =
        (selectedSource === 'website'
            ? websiteTemplates.find((t) => t.id === selectedTemplateId)
            : systemTemplates.find((t) => t.id === selectedTemplateId)) ||
        activeTemplate ||
        websiteTemplates[0] ||
        systemTemplates[0];

    const isCurrentLandscape = useMemo(() => {
        if (!currentTpl) return false;
        return parseFloat(currentTpl.dimension_width || 54) >= parseFloat(currentTpl.dimension_height || 86);
    }, [currentTpl]);

    const filteredTemplates = useMemo(() => {
        if (orientationFilter === 'all') return systemTemplates;
        return systemTemplates.filter((t) => {
            const isLand = parseFloat(t.dimension_width || 54) >= parseFloat(t.dimension_height || 86);
            return orientationFilter === 'landscape' ? isLand : !isLand;
        });
    }, [systemTemplates, orientationFilter]);

    const sampleReplacements: Record<string, any> = useMemo(() => ({
        '{{student_name}}': 'Julianna Hayes',
        '{{registration_no}}': 'REG-2026-0041',
        '{{roll_no}}': '01',
        '{{student_unique_id}}': 'STU-2026-101',
        '{{class_name}}': 'Grade 10',
        '{{section_name}}': 'Section A',
        '{{session_name}}': '2026-2027',
        '{{department_name}}': 'Science',
        '{{blood_group}}': 'B+',
        '{{date_of_birth}}': '12 May 2010',
        '{{student_photo}}': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
        '{{school_name}}': website?.name || 'Educational Institution',
        '{{institution_name}}': website?.name || 'Educational Institution',
        '{{school_logo}}': website?.logo_url || 'https://api.iconify.design/lucide:graduation-cap.svg',
        '{{institution_logo}}': website?.logo_url || 'https://api.iconify.design/lucide:graduation-cap.svg',
        '{{valid_upto}}': 'Dec 2027',
        '{{expiry_date}}': '31 Dec 2027',
        '{{card_number}}': 'STU-2026-0041',
        '{{emergency_contact}}': website?.phone || '+1 (555) 019-2834',
        '{{emergency_phone}}': website?.phone || '+1 (555) 019-2834',
        '{{institution_address}}': website?.address || 'Main Campus Secretariat',
        '{{school_address}}': website?.address || 'Main Campus Secretariat',
        '{{website_url}}': website?.domain ? 'https://' + website.domain : 'https://campus.edu',
    }), [website]);

    const getCardPixelDimensions = (tpl: any, scale = 1) => {
        if (!tpl) return { width: 204 * scale, height: 325 * scale, isLandscape: false };
        const isLand = parseFloat(tpl.dimension_width || 54) >= parseFloat(tpl.dimension_height || 86);
        const w = isLand ? 325 : 204;
        const h = isLand ? 204 : 325;
        return {
            width: Math.round(w * scale),
            height: Math.round(h * scale),
            isLandscape: isLand,
        };
    };

    const previewDims = getCardPixelDimensions(currentTpl, previewScale);
    const academicConfig = website?.academic_config || website?.academicConfig || { use_class: true };

    return (
        <div className="w-full space-y-6 pb-16 animate-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiCreditCard className="text-primary dark:text-primary-light" />
                        <span>Student ID Card Templates</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Preview published identity card designs and select your institutional or class-level defaults.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        <FiLock className="w-3 h-3 text-slate-400" />
                        <span>Read-Only (Developer Managed)</span>
                    </span>
                    <Link
                        href={tenantUrl('/staff-panel/student-id-card-download')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium text-xs transition-colors cursor-pointer shadow-xs"
                    >
                        <span>Issue &amp; Download ID Cards</span>
                        <FiArrowRight className="text-xs" />
                    </Link>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                                Available Templates ({systemTemplates.length})
                            </h2>
                            {activeTemplate && (
                                <span className="inline-flex items-center gap-1 text-[10px] bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20 font-medium px-2 py-0.5 rounded-full">
                                    <FiCheckCircle className="text-xs text-secondary dark:text-secondary-light" />
                                    Active Default: {activeTemplate.name}
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Click any template card to preview front &amp; back layouts or set as school default.
                        </p>
                    </div>

                    <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                        <button
                            type="button"
                            onClick={() => setOrientationFilter('all')}
                            className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                                orientationFilter === 'all'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            All ({systemTemplates.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setOrientationFilter('portrait')}
                            className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                                orientationFilter === 'portrait'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            Portrait (54×86mm)
                        </button>
                        <button
                            type="button"
                            onClick={() => setOrientationFilter('landscape')}
                            className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                                orientationFilter === 'landscape'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            Landscape (86×54mm)
                        </button>
                    </div>
                </div>

                {templatesLoading ? (
                    <div className="p-12 flex justify-center">
                        <div className="loader loader-sm" />
                    </div>
                ) : filteredTemplates.length === 0 ? (
                    <div className="p-12 text-center text-xs text-slate-400">
                        No student ID card templates found for this filter.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filteredTemplates.map((tpl) => {
                            const isInspecting = selectedSource === 'system' && selectedTemplateId === tpl.id;
                            const matchedWebsiteCopy = websiteTemplates.find(
                                (wt) => Number(wt.system_template_id) === Number(tpl.id)
                            );
                            const isActive =
                                (activeTemplate?.system_template_id &&
                                    Number(activeTemplate.system_template_id) === Number(tpl.id)) ||
                                Boolean(matchedWebsiteCopy?.is_default);
                            const isLand = parseFloat(tpl.dimension_width || 54) >= parseFloat(tpl.dimension_height || 86);

                            return (
                                <div
                                    key={tpl.id}
                                    onClick={() => {
                                        setSelectedSource('system');
                                        setSelectedTemplateId(tpl.id);
                                    }}
                                    className={`group rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden bg-white dark:bg-slate-900 ${
                                        isInspecting
                                            ? 'border-primary ring-2 ring-primary/20 shadow-md'
                                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm'
                                    }`}
                                >
                                    <div className="p-3 bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center border-b border-slate-100 dark:border-slate-800">
                                        <div
                                            className={`relative overflow-hidden rounded shadow-xs border border-slate-300 dark:border-slate-700 bg-white transition-transform group-hover:scale-[1.02] ${
                                                isLand ? 'w-[180px] h-[114px]' : 'w-[114px] h-[180px]'
                                            }`}
                                        >
                                            <DocumentTemplateRenderer
                                                template={tpl}
                                                side="front"
                                                replacements={sampleReplacements}
                                                className="w-full h-full"
                                            />
                                        </div>
                                    </div>

                                    <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1 group-hover:text-primary transition-colors">
                                                    {tpl.name}
                                                </h3>
                                                {isActive && (
                                                    <span className="text-[9px] bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20 font-semibold px-1.5 py-0.5 rounded shrink-0">
                                                        Selected
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                                                {tpl.description || 'Official student identity card template.'}
                                            </p>
                                        </div>

                                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-[10px]">
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono text-slate-400">
                                                    {tpl.dimension_width} × {tpl.dimension_height} {tpl.dimension_unit} ({isLand ? 'Landscape' : 'Portrait'})
                                                </span>
                                                {isInspecting && (
                                                    <span className="text-primary font-bold flex items-center gap-0.5">
                                                        <FiEye /> Previewing
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center justify-end gap-1.5">
                                                {matchedWebsiteCopy && !matchedWebsiteCopy.is_default ? (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleSetWebsiteDefault(matchedWebsiteCopy.id);
                                                        }}
                                                        disabled={activating}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                                                    >
                                                        <FiCheck /> Select Template
                                                    </button>
                                                ) : !isActive ? (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleSelectSystemTemplate(tpl.id);
                                                        }}
                                                        disabled={activating}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                                                    >
                                                        <FiCheck /> Select Template
                                                    </button>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light font-semibold">
                                                        <FiCheck /> Active Default
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {currentTpl && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 shadow-2xs flex flex-col items-center space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full pb-3 border-b border-slate-100 dark:border-slate-800 gap-3">
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                                    Live Template Preview: {currentTpl.name}
                                </h3>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    {currentTpl.dimension_width} × {currentTpl.dimension_height} {currentTpl.dimension_unit} ({isCurrentLandscape ? 'Landscape' : 'Portrait'})
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded border border-slate-200 dark:border-slate-700 text-xs">
                                {(['both', 'front', 'back'] as const).map((sideOption) => (
                                    <button
                                        key={sideOption}
                                        type="button"
                                        onClick={() => setPreviewSide(sideOption)}
                                        className={`px-2.5 py-1 rounded font-medium capitalize transition cursor-pointer ${
                                            previewSide === sideOption
                                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                                                : 'text-slate-600 dark:text-slate-400'
                                        }`}
                                    >
                                        {sideOption}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded border border-slate-200 dark:border-slate-700 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setPreviewScale((s) => Math.max(0.85, s - 0.15))}
                                    className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                                    title="Zoom Out"
                                >
                                    <FiZoomOut />
                                </button>
                                <span className="text-[10px] font-mono px-1 font-semibold text-slate-600 dark:text-slate-300">
                                    {Math.round(previewScale * 100)}%
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPreviewScale((s) => Math.min(1.45, s + 0.15))}
                                    className="p-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
                                    title="Zoom In"
                                >
                                    <FiZoomIn />
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-8 p-6 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl w-full overflow-x-auto min-h-[320px]">
                        {(previewSide === 'both' || previewSide === 'front') && (
                            <div className="flex flex-col items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                    <FiCreditCard className="text-primary" /> Front Side
                                </span>
                                <div
                                    className="overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 shadow-md bg-white transition-all"
                                    style={{ width: `${previewDims.width}px`, height: `${previewDims.height}px`, maxWidth: '100%' }}
                                >
                                    <DocumentTemplateRenderer
                                        template={currentTpl}
                                        side="front"
                                        replacements={sampleReplacements}
                                        className="w-full h-full"
                                    />
                                </div>
                            </div>
                        )}

                        {(previewSide === 'both' || previewSide === 'back') && (
                            <div className="flex flex-col items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                    <FiLayers className="text-secondary dark:text-secondary-light" /> Back Side
                                </span>
                                <div
                                    className="overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 shadow-md bg-white transition-all"
                                    style={{ width: `${previewDims.width}px`, height: `${previewDims.height}px`, maxWidth: '100%' }}
                                >
                                    <DocumentTemplateRenderer
                                        template={currentTpl}
                                        side="back"
                                        replacements={sampleReplacements}
                                        className="w-full h-full"
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {academicConfig?.use_class !== false && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div>
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                <FiLayers className="text-slate-600 dark:text-slate-300" />
                                Class-Wise Template Selection
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                Select which published Student ID card template each class uses.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={bulkClassTemplateId}
                                onChange={(e) => setBulkClassTemplateId(e.target.value)}
                                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none"
                            >
                                <option value="default">Use School Default ({activeTemplate?.name || 'Default'})</option>
                                {systemTemplates.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="button"
                                onClick={handleBulkApplyToAll}
                                className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                            >
                                Apply to All
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveClassAssignments}
                                disabled={savingClasses}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium text-xs shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
                            >
                                <FiSave className="text-xs" />
                                {savingClasses ? 'Saving...' : 'Save Class Selections'}
                            </button>
                        </div>
                    </div>

                    {classAssignments.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                            No institutional classes configured yet.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                                        <th className="py-2.5 px-3 w-16">#</th>
                                        <th className="py-2.5 px-3">Class Name</th>
                                        <th className="py-2.5 px-3">Class Code</th>
                                        <th className="py-2.5 px-3">Selected ID Card Template</th>
                                        <th className="py-2.5 px-3 text-right">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                                    {classAssignments.map((cls, idx) => {
                                        const isAssigned = Boolean(cls.system_template_id);
                                        const selectedVal = cls.system_template_id ? String(cls.system_template_id) : 'default';
                                        return (
                                            <tr key={cls.class_id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                                <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                                                <td className="py-2.5 px-3 font-semibold">{cls.class_name}</td>
                                                <td className="py-2.5 px-3 text-slate-500 font-mono">{cls.class_code || '—'}</td>
                                                <td className="py-2.5 px-3">
                                                    <select
                                                        value={selectedVal}
                                                        onChange={(e) => handleClassAssignmentChange(cls.class_id, e.target.value)}
                                                        className="w-full max-w-sm text-xs px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-primary"
                                                    >
                                                        <option value="default">
                                                            School Default ({activeTemplate?.name || 'Institutional Default'})
                                                        </option>
                                                        {systemTemplates.map((t) => (
                                                            <option key={t.id} value={t.id}>
                                                                {t.name} ({parseFloat(t.dimension_width) >= parseFloat(t.dimension_height) ? 'Landscape' : 'Portrait'})
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="py-2.5 px-3 text-right">
                                                    {isAssigned ? (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary dark:text-primary-light bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
                                                            Class Selected
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                                                            Using Default
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
