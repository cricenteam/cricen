'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiCheck, FiCopy, FiEdit3, FiPlus, FiTrash2 } from 'react-icons/fi';

export default function StaffCategoryTemplatePicker({
    category,
    categoryLabel,
    description,
    downloadRoute,
    sampleReplacements = {},
}: any) {
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const router = useRouter();
    const [systemTemplates, setSystemTemplates] = useState<any[]>([]);
    const [websiteTemplates, setWebsiteTemplates] = useState<any[]>([]);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [selectedSource, setSelectedSource] = useState<'website' | 'system'>('website');
    const [selectedTemplateId, setSelectedTemplateId] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activating, setActivating] = useState(false);
    const [extractingId, setExtractingId] = useState<any>(null);
    const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front');

    // Inline create custom template form (no popup modal)
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [customName, setCustomName] = useState('');
    const [customDesc, setCustomDesc] = useState('');
    const [creating, setCreating] = useState(false);

    const hasBackSide = String(category || '').includes('id_card');

    const loadTemplates = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/templates?category=${encodeURIComponent(category)}`), {
                cache: 'no-store',
            });
            const data = await res.json();
            if (res.ok && data.success) {
                const sysList = data.system_templates || [];
                const webList = data.website_templates || [];
                setSystemTemplates(sysList);
                setWebsiteTemplates(webList);
                setActiveTemplate(data.active_template || null);

                if (webList.length > 0) {
                    const def = webList.find((w: any) => w.is_default) || webList[0];
                    setSelectedSource('website');
                    setSelectedTemplateId(def.id);
                } else if (sysList.length > 0) {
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
    };

    useEffect(() => {
        loadTemplates();
    }, [category]);

    const handleActivateSystem = async (templateId: any) => {
        setActivating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    system_template_id: templateId,
                    category,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Template activated as school default.');
                loadTemplates();
            } else {
                toast.error(data.error || 'Failed to activate template');
            }
        } catch {
            toast.error('Error activating template');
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
                    category,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Institution template set as default!');
                loadTemplates();
            } else {
                toast.error(data.error || 'Failed to update default');
            }
        } catch {
            toast.error('Error setting default template');
        } finally {
            setActivating(false);
        }
    };

    const handleExtractAndEdit = async (sysTpl: any, openStudio = true) => {
        setExtractingId(sysTpl.id);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'extract_template',
                    system_template_id: sysTpl.id,
                    category,
                    name: `${sysTpl.name} (School Copy)`,
                    set_default: websiteTemplates.length === 0,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success && data.record?.id) {
                toast.success(data.message || 'Extracted separate editable template!');
                if (openStudio) {
                    router.push(tenantUrl(`/staff-panel/templates/editor/${encodeURIComponent(category)}/${data.record.id}`));
                } else {
                    loadTemplates();
                }
            } else {
                toast.error(data.error || 'Failed to extract template');
            }
        } catch {
            toast.error('Network error extracting template');
        } finally {
            setExtractingId(null);
        }
    };

    const handleCreateCustom = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!customName.trim()) return;
        setCreating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/templates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_custom',
                    category,
                    name: customName.trim(),
                    description: customDesc.trim(),
                    set_default: websiteTemplates.length === 0,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success && data.record?.id) {
                toast.success('Created custom template! Opening Puck Editor...');
                setShowCreateForm(false);
                setCustomName('');
                setCustomDesc('');
                router.push(tenantUrl(`/staff-panel/templates/editor/${encodeURIComponent(category)}/${data.record.id}`));
            } else {
                toast.error(data.error || 'Failed to create template');
            }
        } catch {
            toast.error('Error creating custom template');
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteWebsiteTemplate = async (wt: any) => {
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/templates?category=${encodeURIComponent(category)}&id=${wt.id}`), {
                method: 'DELETE',
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(`Deleted "${wt.name}".`);
                loadTemplates();
            } else {
                toast.error(data.error || 'Failed to delete template');
            }
        } catch {
            toast.error('Error deleting template');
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
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white">
                        {categoryLabel} Templates (Puck Editor)
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {description}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowCreateForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                    >
                        <FiPlus className="w-3.5 h-3.5" />
                        <span>{showCreateForm ? 'Close Form' : 'Create Custom with Puck'}</span>
                    </button>

                    {downloadRoute && (
                        <Link
                            href={tenantUrl(downloadRoute)}
                            className="px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium text-xs transition-colors"
                        >
                            Go to Document Generator
                        </Link>
                    )}
                </div>
            </div>

            {showCreateForm && (
                <form onSubmit={handleCreateCustom} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3 text-xs">
                    <h2 className="font-semibold text-sm text-slate-900 dark:text-white">Create Custom {categoryLabel} Template</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <input
                            type="text"
                            required
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                            placeholder={`e.g. Campus Custom ${categoryLabel}`}
                            className="border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 bg-white dark:bg-slate-950"
                        />
                        <input
                            type="text"
                            value={customDesc}
                            onChange={(e) => setCustomDesc(e.target.value)}
                            placeholder="Optional description"
                            className="border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 bg-white dark:bg-slate-950"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowCreateForm(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
                            Cancel
                        </button>
                        <button type="submit" disabled={creating} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50">
                            {creating ? 'Creating...' : 'Create & Open Puck Studio'}
                        </button>
                    </div>
                </form>
            )}

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-500">Saved School Copies:</span>
                    <span className="font-mono font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                        {websiteTemplates.length}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-slate-500">Developer Templates:</span>
                    <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        {systemTemplates.length}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-slate-500">Active Default:</span>
                    <span className="font-semibold text-secondary-dark dark:text-secondary-light">
                        {activeTemplate ? activeTemplate.name : 'System Standard'}
                    </span>
                </div>
            </div>

            {loading ? (
                <div className="p-12 flex items-center justify-center">
                    <div className="loader loader-md" />
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-5 space-y-4">
                        {/* My School's Extracted & Custom Templates */}
                        <div className="space-y-2.5">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                School&apos;s Saved Templates ({websiteTemplates.length})
                            </h2>
                            {websiteTemplates.length === 0 ? (
                                <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-xs text-slate-500">
                                    No custom saved templates yet. Extract any developer template below or click &ldquo;Create Custom with Puck&rdquo;.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {websiteTemplates.map((wt) => {
                                        const isSelected = selectedSource === 'website' && selectedTemplateId === wt.id;
                                        return (
                                            <div
                                                key={wt.id}
                                                onClick={() => {
                                                    setSelectedSource('website');
                                                    setSelectedTemplateId(wt.id);
                                                }}
                                                className={`bg-white dark:bg-slate-900 border rounded-xl p-3 cursor-pointer transition-all space-y-2.5 ${
                                                    isSelected
                                                        ? 'border-primary ring-2 ring-primary/20'
                                                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">{wt.name}</h3>
                                                            {wt.is_default && (
                                                                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20">
                                                                    Active Default
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[10px] font-mono text-slate-400">
                                                            {wt.dimension_width} × {wt.dimension_height} {wt.dimension_unit}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]" onClick={(e) => e.stopPropagation()}>
                                                    <Link
                                                        href={tenantUrl(`/staff-panel/templates/editor/${encodeURIComponent(category)}/${wt.id}`)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-white font-semibold"
                                                    >
                                                        <FiEdit3 className="w-3 h-3" />
                                                        <span>Edit in Puck</span>
                                                    </Link>
                                                    <div className="flex items-center gap-1.5">
                                                        {!wt.is_default && (
                                                            <button
                                                                type="button"
                                                                disabled={activating}
                                                                onClick={() => handleSetWebsiteDefault(wt.id)}
                                                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer"
                                                            >
                                                                <FiCheck className="w-3 h-3" />
                                                                <span>Set Default</span>
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteWebsiteTemplate(wt)}
                                                            className="p-1 rounded border border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 cursor-pointer"
                                                            title="Delete Copy"
                                                        >
                                                            <FiTrash2 className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Developer Published System Templates */}
                        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Developer Library ({systemTemplates.length})
                            </h2>
                            {systemTemplates.length === 0 ? (
                                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 text-center text-xs text-slate-500">
                                    No developer system templates available yet for {categoryLabel}.
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {systemTemplates.map((tpl) => {
                                        const isSelected = selectedSource === 'system' && selectedTemplateId === tpl.id;
                                        return (
                                            <div
                                                key={tpl.id}
                                                onClick={() => {
                                                    setSelectedSource('system');
                                                    setSelectedTemplateId(tpl.id);
                                                }}
                                                className={`bg-white dark:bg-slate-900 border rounded-xl p-3 cursor-pointer transition-all space-y-2 ${
                                                    isSelected
                                                        ? 'border-primary ring-2 ring-primary/20'
                                                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                                                }`}
                                            >
                                                <div>
                                                    <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">{tpl.name}</h3>
                                                    {tpl.description && (
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{tpl.description}</p>
                                                    )}
                                                    <span className="text-[10px] font-mono text-slate-400">
                                                        {tpl.dimension_width} × {tpl.dimension_height} {tpl.dimension_unit}
                                                    </span>
                                                </div>

                                                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]" onClick={(e) => e.stopPropagation()}>
                                                    <button
                                                        type="button"
                                                        disabled={extractingId === tpl.id}
                                                        onClick={() => handleExtractAndEdit(tpl, true)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50"
                                                    >
                                                        <FiCopy className="w-3 h-3" />
                                                        <span>{extractingId === tpl.id ? 'Extracting...' : 'Extract & Edit in Puck'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={activating}
                                                        onClick={() => handleActivateSystem(tpl.id)}
                                                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer"
                                                    >
                                                        Use Default
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Live Preview Canvas */}
                    <div className="lg:col-span-7 space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Live Document Preview ({currentTpl?.name || 'None'})
                            </h2>

                            <div className="flex items-center gap-2">
                                {hasBackSide && (
                                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded border border-slate-200 dark:border-slate-700 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => setPreviewSide('front')}
                                            className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                                                previewSide === 'front' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs' : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            Front
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPreviewSide('back')}
                                            className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                                                previewSide === 'back' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs' : 'text-slate-600 dark:text-slate-400'
                                            }`}
                                        >
                                            Back
                                        </button>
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
                                        width: currentTpl.dimension_unit === 'px'
                                            ? `${Math.min(Number(currentTpl.dimension_width) || 600, 620)}px`
                                            : `${(parseFloat(currentTpl.dimension_width) || 86) * 3.78}px`,
                                        minHeight: currentTpl.dimension_unit === 'px'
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
                                <p className="text-xs text-slate-400">Select or create a template to preview.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
