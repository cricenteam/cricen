'use client';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiCheck, FiLayers, FiCheckCircle, FiLock } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

interface StaffCategoryTemplatePickerProps {
    category: string;
    categoryLabel: string;
    description: string;
    downloadRoute?: string;
    sampleReplacements?: Record<string, string>;
}

export default function StaffCategoryTemplatePicker({
    category,
    categoryLabel,
    description,
    downloadRoute,
    sampleReplacements = {},
}: StaffCategoryTemplatePickerProps) {
  const { t: __t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [loading, setLoading] = useState(true);
    const [activating, setActivating] = useState(false);
    const [systemTemplates, setSystemTemplates] = useState<any[]>([]);
    const [websiteTemplates, setWebsiteTemplates] = useState<any[]>([]);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [selectedSource, setSelectedSource] = useState<'website' | 'system'>('system');
    const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
    const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front');

    const supportsBackSide =
        category.includes('id_card') || category.includes('club_member_card');

    const loadTemplates = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(
                getApiEndpoint(`staff/panel/templates?category=${encodeURIComponent(category)}`),
                { cache: 'no-store' }
            );
            const data = await res.json();
            if (res.ok && data.success) {
                const sysList = data.system_templates || [];
                const webList = data.website_templates || [];
                setSystemTemplates(sysList);
                setWebsiteTemplates(webList);
                setActiveTemplate(data.active_template || null);

                const defSysId = data.active_template?.system_template_id;
                if (defSysId && sysList.some((s: any) => s.id === defSysId)) {
                    setSelectedSource('system');
                    setSelectedTemplateId(defSysId);
                } else if (webList.length > 0) {
                    const def = webList.find((w: any) => w.is_default) || webList[0];
                    setSelectedSource('website');
                    setSelectedTemplateId(def.id);
                } else if (sysList[0]) {
                    setSelectedSource('system');
                    setSelectedTemplateId(sysList[0].id);
                }
            } else {
                toast.error(data.error || 'Failed to load templates');
            }
        } catch {
            toast.error('Network error loading templates');
        } finally {
            setLoading(false);
        }
    }, [category, getApiEndpoint]);

    useEffect(() => {
        loadTemplates();
    }, [loadTemplates]);

    const handleSelectSystemTemplate = async (sysId: number) => {
        setActivating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    system_template_id: sysId,
                    category,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || `${categoryLabel} template selected!`);
                setSelectedSource('system');
                setSelectedTemplateId(sysId);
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

    const handleSelectWebsiteTemplate = async (websiteTemplateId: number) => {
        setActivating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'set_default',
                    website_template_id: websiteTemplateId,
                    category,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || `${categoryLabel} template selected!`);
                setSelectedSource('website');
                setSelectedTemplateId(websiteTemplateId);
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

    const defaultVars = {
        '{{school_name}}': website?.name || 'Academic Institution',
        '{{institution_name}}': website?.name || 'Academic Institution',
        '{{school_address}}': website?.address || 'Campus Secretariat, Main Road',
        '{{institution_address}}': website?.address || 'Campus Secretariat, Main Road',
        '{{school_logo}}': website?.logo || website?.logo_url || '',
        '{{institution_logo}}': website?.logo || website?.logo_url || '',
        '{{issue_date}}': new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
        '{{emergency_contact}}': website?.contact_phone || website?.phone || '+1 (555) 019-2834',
        '{{valid_upto}}': 'December 2028',
        '{{expiry_date}}': '31 Dec 2028',
        '{{card_number}}': 'ID-2026-0091',
        '{{website_url}}': website?.domain ? 'https://' + website.domain : 'https://campus.edu',
        '{{signatory_title}}': 'Principal / Registrar',
    };
    const mergedReplacements = { ...defaultVars, ...sampleReplacements };

    const currentTpl =
        selectedSource === 'website'
            ? websiteTemplates.find((t) => t.id === selectedTemplateId) || websiteTemplates[0] || systemTemplates[0]
            : systemTemplates.find((t) => t.id === selectedTemplateId) || systemTemplates[0] || activeTemplate;

    return (
        <div className="w-full space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiLayers className="text-primary dark:text-primary-light" />
                        <span>{categoryLabel} {__t("Templates")}</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {description}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        <FiLock className="w-3 h-3 text-slate-400" />
                        <span>Read-Only (Developer Managed)</span>
                    </span>

                    {downloadRoute && (
                        <Link
                            href={tenantUrl(downloadRoute)}
                            className="px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium text-xs transition-colors"
                        >
                            {__t("Go to Issue & Download")}</Link>
                    )}
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">{__t("Available Templates")}{":"}</span>
                    <span className="font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                        {systemTemplates.length}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-slate-500">{__t("Selected Active Template")}{":"}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-secondary-dark dark:text-secondary-light">
                        <FiCheckCircle className="w-3.5 h-3.5" />
                        {activeTemplate ? activeTemplate.name : 'System Default'}
                    </span>
                </div>
            </div>

            {loading ? (
                <div className="p-12 flex items-center justify-center">
                    <div className="loader loader-md" />
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-5 space-y-3">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Select a Template ({systemTemplates.length})
                        </h2>

                        {systemTemplates.length === 0 ? (
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 text-center text-xs text-slate-500">
                                {__t("No developer templates published yet for")}{' '}{categoryLabel}.
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {systemTemplates.map((tpl) => {
                                    const isInspecting = selectedSource === 'system' && selectedTemplateId === tpl.id;
                                    const matchedWebsiteCopy = websiteTemplates.find(
                                        (wt) => Number(wt.system_template_id) === Number(tpl.id)
                                    );
                                    const isCurrentlyActive =
                                        (activeTemplate?.system_template_id &&
                                            Number(activeTemplate.system_template_id) === Number(tpl.id)) ||
                                        Boolean(matchedWebsiteCopy?.is_default);

                                    return (
                                        <div
                                            key={tpl.id}
                                            onClick={() => {
                                                setSelectedSource('system');
                                                setSelectedTemplateId(tpl.id);
                                            }}
                                            className={`bg-white dark:bg-slate-900 border rounded-xl p-3 cursor-pointer transition-all space-y-2 ${
                                                isInspecting
                                                    ? 'border-primary ring-2 ring-primary/20'
                                                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                        {tpl.name}
                                                    </h3>
                                                    {tpl.description && (
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                                                            {tpl.description}
                                                        </p>
                                                    )}
                                                    <span className="text-[10px] font-mono text-slate-400 block mt-1">
                                                        {tpl.dimension_width} × {tpl.dimension_height} {tpl.dimension_unit}
                                                    </span>
                                                </div>

                                                {isCurrentlyActive && (
                                                    <span className="text-[9px] font-semibold px-2 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20 shrink-0">
                                                        {__t("Selected")}</span>
                                                )}
                                            </div>

                                            <div
                                                className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                {matchedWebsiteCopy && !matchedWebsiteCopy.is_default ? (
                                                    <button
                                                        type="button"
                                                        disabled={activating}
                                                        onClick={() => handleSelectWebsiteTemplate(matchedWebsiteCopy.id)}
                                                        className="inline-flex items-center gap-1 px-3 py-1 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50"
                                                    >
                                                        <FiCheck className="w-3 h-3" />
                                                        <span>{__t("Select Template")}</span>
                                                    </button>
                                                ) : !isCurrentlyActive ? (
                                                    <button
                                                        type="button"
                                                        disabled={activating}
                                                        onClick={() => handleSelectSystemTemplate(tpl.id)}
                                                        className="inline-flex items-center gap-1 px-3 py-1 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50"
                                                    >
                                                        <FiCheck className="w-3 h-3" />
                                                        <span>{__t("Select Template")}</span>
                                                    </button>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light font-semibold">
                                                        <FiCheck className="w-3 h-3" />
                                                        <span>{__t("Active Default")}</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-7 space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Template Preview ({currentTpl?.name || 'None'})
                            </h2>

                            <div className="flex items-center gap-2">
                                {supportsBackSide && (
                                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded border border-slate-200 dark:border-slate-700 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => setPreviewSide('front')}
                                            className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                                                previewSide === 'front'
                                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs'
                                                    : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            {__t("Front")}</button>
                                        <button
                                            type="button"
                                            onClick={() => setPreviewSide('back')}
                                            className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                                                previewSide === 'back'
                                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs'
                                                    : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            {__t("Back")}</button>
                                    </div>
                                )}

                                {currentTpl && (
                                    <span className="text-[10px] font-mono text-slate-500">
                                        {currentTpl.dimension_width} × {currentTpl.dimension_height} {currentTpl.dimension_unit}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex items-center justify-center min-h-[480px] overflow-auto">
                            {currentTpl ? (
                                <div
                                    className="bg-white shadow-lg border border-slate-300 rounded-lg overflow-hidden"
                                    style={{
                                        width:
                                            currentTpl.dimension_unit === 'px'
                                                ? `${Math.min(Number(currentTpl.dimension_width) || 600, 620)}px`
                                                : `${(parseFloat(currentTpl.dimension_width) || 86) * 3.78}px`,
                                        minHeight:
                                            currentTpl.dimension_unit === 'px'
                                                ? `${Math.min(Number(currentTpl.dimension_height) || 400, 620)}px`
                                                : `${(parseFloat(currentTpl.dimension_height) || 54) * 3.78}px`,
                                        maxWidth: '100%',
                                    }}
                                >
                                    <DocumentTemplateRenderer
                                        template={currentTpl}
                                        side={previewSide}
                                        replacements={mergedReplacements}
                                    />
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400">{__t("Select a template to preview.")}</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
