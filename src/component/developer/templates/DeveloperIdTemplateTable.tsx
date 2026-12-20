'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import {
    FiCheck,
    FiCreditCard,
    FiDownload,
    FiEdit3,
    FiFileText,
    FiLayout,
    FiPlus,
    FiRefreshCw,
    FiSave,
    FiSearch,
    FiUsers,
} from 'react-icons/fi';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { toCardPixels } from 'src/lib/templates/idCardPuckStarter';
import {
    exportElementAsJpeg,
    exportElementAsPdf,
    exportMultipleCardsAsPdf,
} from 'src/lib/export/documentExporter';
import useTranslation from 'next-translate/useTranslation';

export default function DeveloperIdTemplateTable() {
  const { t: __t } = useTranslation('common');
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'templates' | 'issue'>('templates');

    // Templates state
    const [templates, setTemplates] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [isNewModalOpen, setIsNewModalOpen] = useState(false);
    const [newName, setNewName] = useState('');
    const [newDescription, setNewDescription] = useState('');
    const [newWidth, setNewWidth] = useState<any>(86);
    const [newHeight, setNewHeight] = useState<any>(54);
    const [newUnit, setNewUnit] = useState<'mm' | 'px' | 'in'>('mm');
    const [isCreating, setIsCreating] = useState(false);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | number | null>(null);

    // Issue & Download Developer IDs state
    const [developers, setDevelopers] = useState<any[]>([]);
    const [companyInfo, setCompanyInfo] = useState<any>({
        name: 'Cricen Platform',
        logo_url: '/icon.png',
        website_url: '',
        signatory_title: 'Chief Executive Officer',
    });
    const [loadingDevs, setLoadingDevs] = useState(false);
    const [devSearch, setDevSearch] = useState('');
    const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
    const [selectedDevIds, setSelectedDevIds] = useState<number[]>([]);
    const [sideView, setSideView] = useState<'front' | 'back' | 'both'>('both');
    const [validUptoInput, setValidUptoInput] = useState('31 Dec 2028');
    const [devEdits, setDevEdits] = useState<Record<number, any>>({});
    const [issuing, setIssuing] = useState(false);
    const [exporting, setExporting] = useState(false);

    const cardFrontRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const cardBackRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const fetchTemplates = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ task: 'developer_id' });
            if (searchTerm.trim()) params.set('search', searchTerm.trim());
            const res = await fetch(`/api/developer/templates?${params.toString()}`, {
                cache: 'no-store',
            });
            const data = await res.json();
            if (data.success) {
                const list = data.records || [];
                setTemplates(list);
                if (!selectedTemplateId && list.length > 0) {
                    const def = list.find((t: any) => t.is_system_default) || list[0];
                    setSelectedTemplateId(String(def.id));
                }
            } else {
                toast.error(data.error || 'Failed to fetch developer ID templates');
            }
        } catch {
            toast.error('Network error loading developer ID templates');
        } finally {
            setLoading(false);
        }
    }, [searchTerm, selectedTemplateId]);

    const fetchDevelopersForId = useCallback(async () => {
        setLoadingDevs(true);
        try {
            const res = await fetch('/api/developer/developer-ids', { cache: 'no-store' });
            const data = await res.json();
            if (data.success) {
                const devs = data.developers || [];
                setDevelopers(devs);
                setSelectedDevIds(devs.map((d: any) => Number(d.id)));
                if (data.company) setCompanyInfo(data.company);
                const tpls = data.templates || [];
                if (tpls.length > 0) {
                    setTemplates((prev) => (prev.length > 0 ? prev : tpls));
                    if (!selectedTemplateId) {
                        const def = tpls.find((t: any) => t.is_system_default) || tpls[0];
                        setSelectedTemplateId(String(def.id));
                    }
                }
                const initEdits: Record<number, any> = {};
                for (const d of devs) {
                    initEdits[Number(d.id)] = {
                        designation: d.designation || d.role_name || 'Software Engineer',
                        department: d.department || 'Platform Engineering',
                        blood_group: d.blood_group || 'O+',
                        photo_url: d.photo_url || '',
                        emergency_contact: d.emergency_contact || d.phone || '',
                    };
                }
                setDevEdits(initEdits);
            } else {
                toast.error(data.error || 'Failed to load developers');
            }
        } catch {
            toast.error('Network error loading developers');
        } finally {
            setLoadingDevs(false);
        }
    }, [selectedTemplateId]);

    useEffect(() => {
        fetchTemplates();
    }, [fetchTemplates]);

    useEffect(() => {
        if (activeTab === 'issue') {
            fetchDevelopersForId();
        }
    }, [activeTab, fetchDevelopersForId]);

    const handleClone = async (id: number, name: string) => {
        try {
            const res = await fetch(`/api/developer/templates/${id}?task=developer_id`, {
                method: 'POST',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success(`Duplicated "${name}" successfully.`);
                fetchTemplates();
            } else {
                toast.error(data.error || 'Failed to duplicate');
            }
        } catch {
            toast.error('Error duplicating developer ID template');
        }
    };

    const handleDelete = async (id: number, name: string) => {
        try {
            const res = await fetch(`/api/developer/templates/${id}?task=developer_id`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success(`Deleted template "${name}".`);
                fetchTemplates();
            } else {
                toast.error(data.error || 'Failed to delete template');
            }
        } catch {
            toast.error('Error deleting developer ID template');
        }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) {
            toast.error('Template name is required.');
            return;
        }
        setIsCreating(true);
        try {
            const res = await fetch('/api/developer/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newName.trim(),
                    task: 'developer_id',
                    category: 'developer_id_card',
                    description: newDescription.trim(),
                    dimension_width: parseFloat(newWidth) || 86,
                    dimension_height: parseFloat(newHeight) || 54,
                    dimension_unit: newUnit,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success('Developer ID template created! Opening ID Studio...');
                setIsNewModalOpen(false);
                setNewName('');
                setNewDescription('');
                router.push(`/developer/templates/developer-id-card/builder/${data.record.id}`);
            } else {
                toast.error(data.error || 'Failed to create template');
            }
        } catch {
            toast.error('Error creating template');
        } finally {
            setIsCreating(false);
        }
    };

    const activeTemplate = useMemo(
        () => templates.find((t) => String(t.id) === String(selectedTemplateId)) || templates[0] || null,
        [templates, selectedTemplateId]
    );

    const filteredDevelopers = useMemo(() => {
        const q = devSearch.trim().toLowerCase();
        if (!q) return developers;
        return developers.filter(
            (d) =>
                String(d.name || '').toLowerCase().includes(q) ||
                String(d.email || '').toLowerCase().includes(q) ||
                String(d.role_name || '').toLowerCase().includes(q) ||
                String(d.card_number || '').toLowerCase().includes(q)
        );
    }, [developers, devSearch]);

    const buildReplacementsForDev = useCallback(
        (dev: any) => {
            const edit = devEdits[Number(dev.id)] || {};
            const cardNo = dev.card_number || `DEV-2026-${String(dev.id).padStart(4, '0')}`;
            const devCode = `DEV-${String(dev.id).padStart(4, '0')}`;
            const origin = companyInfo.website_url || (typeof window !== 'undefined' ? window.location.origin : '');
            const joinDate = dev.created_at
                ? new Date(dev.created_at).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
                : '—';
            const issueDate = dev.issue_date
                ? new Date(dev.issue_date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
                : new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });

            return {
                '{{developer_name}}': dev.name || 'Developer',
                '{{developer_id}}': devCode,
                '{{role_name}}': dev.role_name || 'Software Engineer',
                '{{designation}}': edit.designation ?? dev.designation ?? dev.role_name ?? 'Software Engineer',
                '{{department}}': edit.department ?? dev.department ?? 'Platform Engineering',
                '{{card_number}}': cardNo,
                '{{joining_date}}': joinDate,
                '{{issue_date}}': issueDate,
                '{{valid_upto}}': validUptoInput || dev.valid_upto || '31 Dec 2028',
                '{{card_status}}': String(dev.card_status === 'unissued' ? 'DRAFT' : dev.card_status || 'ACTIVE').toUpperCase(),
                '{{barcode}}': dev.barcode_data || `*${cardNo.replace(/[^A-Z0-9]/gi, '')}*`,
                '{{qr_code}}': dev.qr_data || `${origin}/developer?id=${encodeURIComponent(cardNo)}`,
                '{{developer_photo}}': edit.photo_url ?? dev.photo_url ?? '',
                '{{blood_group}}': edit.blood_group ?? dev.blood_group ?? 'O+',
                '{{bio}}': dev.bio || 'Platform Engineering Team',
                '{{email}}': dev.email || '',
                '{{phone}}': dev.phone || '',
                '{{emergency_contact}}': edit.emergency_contact ?? dev.emergency_contact ?? dev.phone ?? '—',
                '{{github_profile}}': dev.github_profile || '—',
                '{{linkedin_profile}}': dev.linkedin_profile || '—',
                '{{company_name}}': companyInfo.name || 'Cricen Platform',
                '{{company_logo}}': companyInfo.logo_url || '/icon.png',
                '{{website_url}}': origin,
                '{{signatory_title}}': companyInfo.signatory_title || 'Chief Executive Officer',
            };
        },
        [devEdits, companyInfo, validUptoInput]
    );

    const handleIssueSelected = async () => {
        if (selectedDevIds.length === 0) {
            toast.error('Select at least one developer.');
            return;
        }
        setIssuing(true);
        try {
            const payloadDevs = selectedDevIds.map((id) => {
                const edit = devEdits[id] || {};
                return {
                    developer_id: id,
                    designation: edit.designation,
                    department: edit.department,
                    blood_group: edit.blood_group,
                    photo_url: edit.photo_url,
                    emergency_contact: edit.emergency_contact,
                };
            });
            const res = await fetch('/api/developer/developer-ids', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    valid_upto: validUptoInput,
                    developers: payloadDevs,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Issued Developer ID cards!');
                fetchDevelopersForId();
            } else {
                toast.error(data.error || 'Failed to issue ID cards');
            }
        } catch {
            toast.error('Network error issuing ID cards');
        } finally {
            setIssuing(false);
        }
    };

    const handleDownloadSingle = async (dev: any, format: 'jpeg' | 'pdf', targetSide: 'front' | 'back') => {
        const refMap = targetSide === 'front' ? cardFrontRefs.current : cardBackRefs.current;
        const el = refMap[String(dev.id)];
        if (!el) {
            toast.error(`Card ${targetSide} preview is hidden.`);
            return;
        }
        const safeName = `${String(dev.name || 'developer').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-id-${targetSide}`;
        try {
            if (format === 'jpeg') {
                await exportElementAsJpeg(el, safeName, 3);
            } else {
                const wMm =
                    activeTemplate?.dimension_unit === 'mm'
                        ? Number(activeTemplate.dimension_width) || 86
                        : undefined;
                const hMm =
                    activeTemplate?.dimension_unit === 'mm'
                        ? Number(activeTemplate.dimension_height) || 54
                        : undefined;
                await exportElementAsPdf(el, safeName, { widthMm: wMm, heightMm: hMm, scale: 3 });
            }
            toast.success(`Downloaded ${safeName}.${format}`);
        } catch (err: any) {
            toast.error(err?.message || 'Export failed');
        }
    };

    const handleBatchExportPdf = async () => {
        const els: HTMLElement[] = [];
        for (const id of selectedDevIds) {
            if (sideView === 'front' || sideView === 'both') {
                const f = cardFrontRefs.current[String(id)];
                if (f) els.push(f);
            }
            if (sideView === 'back' || sideView === 'both') {
                const b = cardBackRefs.current[String(id)];
                if (b) els.push(b);
            }
        }
        if (els.length === 0) {
            toast.error('No rendered ID cards selected.');
            return;
        }
        setExporting(true);
        try {
            const wMm =
                activeTemplate?.dimension_unit === 'mm'
                    ? Number(activeTemplate.dimension_width) || 86
                    : undefined;
            const hMm =
                activeTemplate?.dimension_unit === 'mm'
                    ? Number(activeTemplate.dimension_height) || 54
                    : undefined;
            await exportMultipleCardsAsPdf(els, 'developer_id_cards_batch', {
                widthMm: wMm,
                heightMm: hMm,
                scale: 3,
            });
            toast.success('Exported batch Developer ID PDF!');
        } catch (err: any) {
            toast.error(err?.message || 'Batch export failed');
        } finally {
            setExporting(false);
        }
    };

    const activeCardPx = useMemo(() => {
        return toCardPixels(
            Number(activeTemplate?.dimension_width) || 86,
            Number(activeTemplate?.dimension_height) || 54,
            activeTemplate?.dimension_unit || 'mm'
        );
    }, [activeTemplate]);

    return (
        <div className="w-full space-y-5">
            {/* Header + Tabs */}
            <div className="magic-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="magic-pill magic-pill-primary">{__t("Dual-Sided Studio")}</span>
                        <span className="magic-pill tabular-nums">{templates.length} {__t("template")}{templates.length !== 1 ? 's' : ''}</span>
                    </div>
                    <h1 className="text-xl font-semibold text-fg tracking-tight">
                        {__t("Developer ID Cards & Studio")}</h1>
                    <p className="text-xs text-fg-muted mt-1">
                        {__t("Design fixed-size Developer ID cards with full free-area dragging, live API fields, and one-click PDF/JPEG export.")}</p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center bg-surface-muted p-1 rounded-lg border border-border text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('templates')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                                activeTab === 'templates'
                                    ? 'bg-primary text-light'
                                    : 'text-fg-muted hover:text-fg'
                            }`}
                        >
                            <FiLayout className="w-3.5 h-3.5" />
                            <span>ID Templates ({templates.length})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('issue')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                                activeTab === 'issue'
                                    ? 'bg-primary text-light'
                                    : 'text-fg-muted hover:text-fg'
                            }`}
                        >
                            <FiCreditCard className="w-3.5 h-3.5" />
                            <span>{__t("Issue & Download IDs")}</span>
                        </button>
                    </div>

                    {activeTab === 'templates' && (
                        <button
                            type="button"
                            onClick={() => setIsNewModalOpen(true)}
                            className="magic-btn-primary text-xs cursor-pointer"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>{__t("Create Developer ID")}</span>
                        </button>
                    )}
                </div>
            </div>

            {activeTab === 'templates' ? (
                <>
                    <div className="magic-card flex items-center justify-between gap-4 p-3">
                        <div className="relative w-full max-w-sm">
                            <FiSearch className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder={__t("Search developer ID templates...")}
                                className="input-style pl-8 py-1.5 text-xs"
                            />
                        </div>
                        <span className="text-xs text-fg-muted font-mono tabular-nums">
                            {templates.length} {__t("template")}{templates.length !== 1 ? 's' : ''}
                        </span>
                    </div>

                    {loading ? (
                        <div className="magic-card p-8 text-center text-xs text-fg-muted">
                            {__t("Loading Developer ID templates...")}</div>
                    ) : templates.length === 0 ? (
                        <div className="p-8 border border-dashed border-border rounded-xl bg-surface text-center space-y-3">
                            <p className="text-sm font-medium text-fg-muted">
                                {__t("No Developer ID templates found yet.")}</p>
                            <button
                                type="button"
                                onClick={() => setIsNewModalOpen(true)}
                                className="magic-btn-primary text-xs cursor-pointer"
                            >
                                {__t("Create First Developer ID Template")}</button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {templates.map((tpl) => {
                                const w = parseFloat(tpl.dimension_width) || 86;
                                const h = parseFloat(tpl.dimension_height) || 54;
                                const unit = tpl.dimension_unit || 'mm';
                                const { pxW, pxH } = toCardPixels(w, h, unit);
                                const scale = Math.min(1, 260 / pxW, 180 / pxH);

                                return (
                                    <div
                                        key={tpl.id}
                                        className="magic-card p-4 flex flex-col justify-between gap-3"
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <span className="magic-pill font-mono text-[10px] tabular-nums">
                                                    {__t("ID #")}{tpl.id}
                                                </span>
                                                <span className="magic-pill magic-pill-primary font-mono text-[10px] tabular-nums">
                                                    {w} × {h} {unit} ({w >= h ? 'Landscape' : 'Portrait'})
                                                </span>
                                            </div>

                                            {/* Mini Live Preview Box */}
                                            <div className="w-full h-44 bg-bg-subtle magic-dot-bg rounded-lg border border-border flex items-center justify-center overflow-hidden">
                                                <div
                                                    style={{
                                                        width: `${pxW}px`,
                                                        height: `${pxH}px`,
                                                        transform: `scale(${scale})`,
                                                        transformOrigin: 'center center',
                                                    }}
                                                >
                                                    <DocumentTemplateRenderer template={tpl} side="front" />
                                                </div>
                                            </div>

                                            <div>
                                                <h3 className="text-sm font-semibold text-fg tracking-tight">
                                                    {tpl.name}
                                                </h3>
                                                <p className="text-xs text-fg-muted line-clamp-2 mt-0.5">
                                                    {tpl.description || 'Dual-sided Developer ID layout.'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleClone(tpl.id, tpl.name)}
                                                    className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                                                >
                                                    {__t("Duplicate")}</button>
                                                {confirmDeleteId === tpl.id ? (
                                                    <span className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(tpl.id, tpl.name)}
                                                            className="px-2.5 py-1 text-[11px] rounded-md bg-primary text-light font-medium cursor-pointer"
                                                        >
                                                            {__t("Confirm")}</button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmDeleteId(null)}
                                                            className="magic-btn-secondary px-2 py-1 text-[11px] cursor-pointer"
                                                        >
                                                            {__t("Cancel")}</button>
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmDeleteId(tpl.id)}
                                                        className="px-2.5 py-1 text-[11px] rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light transition-colors cursor-pointer"
                                                    >
                                                        {__t("Delete")}</button>
                                                )}
                                            </div>

                                            <Link
                                                href={`/developer/templates/developer-id-card/builder/${tpl.id}`}
                                                className="magic-btn-primary px-3 py-1 text-xs cursor-pointer"
                                            >
                                                <FiEdit3 className="w-3 h-3" />
                                                <span>{__t("Open ID Studio")}</span>
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            ) : (
                /* ISSUE & DOWNLOAD TAB */
                <div className="space-y-4">
                    <div className="magic-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={selectedTemplateId}
                                onChange={(e) => setSelectedTemplateId(e.target.value)}
                                className="input-style w-auto py-1.5 text-xs"
                            >
                                {templates.map((t) => (
                                    <option key={t.id} value={String(t.id)}>
                                        {t.name} ({t.dimension_width}×{t.dimension_height} {t.dimension_unit})
                                    </option>
                                ))}
                            </select>

                            <input
                                type="text"
                                value={validUptoInput}
                                onChange={(e) => setValidUptoInput(e.target.value)}
                                placeholder={__t("Valid Upto")}
                                className="input-style w-32 py-1.5 text-xs"
                            />

                            <div className="flex items-center bg-surface-muted border border-border p-0.5 rounded-md text-xs">
                                {(['front', 'back', 'both'] as const).map((mode) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => setSideView(mode)}
                                        className={`px-2.5 py-1 rounded capitalize cursor-pointer transition-colors ${
                                            sideView === mode
                                                ? 'bg-primary text-light font-medium'
                                                : 'text-fg-muted hover:text-fg'
                                        }`}
                                    >
                                        {mode}
                                    </button>
                                ))}
                            </div>

                            <input
                                type="text"
                                value={devSearch}
                                onChange={(e) => setDevSearch(e.target.value)}
                                placeholder={__t("Filter developers...")}
                                className="input-style w-44 py-1.5 text-xs"
                            />
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            <button
                                type="button"
                                onClick={fetchDevelopersForId}
                                className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer"
                            >
                                <FiRefreshCw className="w-3.5 h-3.5" />
                                <span>{__t("Refresh")}</span>
                            </button>
                            <button
                                type="button"
                                disabled={issuing || selectedDevIds.length === 0}
                                onClick={handleIssueSelected}
                                className="magic-btn-primary py-1.5 px-3 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                                <FiSave className="w-3.5 h-3.5" />
                                <span>{issuing ? 'Issuing...' : `Issue Selected (${selectedDevIds.length})`}</span>
                            </button>
                            <button
                                type="button"
                                disabled={exporting || selectedDevIds.length === 0}
                                onClick={handleBatchExportPdf}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                            >
                                <FiDownload className="w-3.5 h-3.5" />
                                <span>{exporting ? 'Exporting...' : 'Batch Export PDF'}</span>
                            </button>
                        </div>
                    </div>

                    {loadingDevs ? (
                        <div className="magic-card p-8 text-center text-xs text-fg-muted">{__t("Loading developers & ID cards...")}</div>
                    ) : !activeTemplate ? (
                        <div className="p-8 text-center text-xs text-fg-muted border border-dashed border-border rounded-xl bg-surface">
                            {__t("Create a Developer ID template first to preview and issue cards.")}</div>
                    ) : (
                        <div className="space-y-4">
                            {filteredDevelopers.map((dev) => {
                                const devId = Number(dev.id);
                                const isChecked = selectedDevIds.includes(devId);
                                const edit = devEdits[devId] || {};
                                const replacements = buildReplacementsForDev(dev);

                                return (
                                    <div
                                        key={devId}
                                        className="magic-card p-4 space-y-4"
                                    >
                                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border pb-3">
                                            <label className="flex items-center gap-2.5 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() =>
                                                        setSelectedDevIds((prev) =>
                                                            prev.includes(devId)
                                                                ? prev.filter((x) => x !== devId)
                                                                : [...prev, devId]
                                                        )
                                                    }
                                                    className="accent-primary"
                                                />
                                                <div>
                                                    <div className="text-sm font-semibold text-fg flex items-center gap-2">
                                                        <span>{dev.name}</span>
                                                        <span className="magic-pill font-mono text-[10px] tabular-nums">
                                                            {dev.card_number || `DEV-${String(devId).padStart(4, '0')}`}
                                                        </span>
                                                        <span
                                                            className={`magic-pill text-[10px] uppercase font-semibold ${
                                                                dev.card_status === 'active'
                                                                    ? 'magic-pill-secondary'
                                                                    : 'magic-pill-primary'
                                                            }`}
                                                        >
                                                            {dev.card_status || 'unissued'}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-fg-muted font-mono">
                                                        {dev.email} · {dev.phone} · {dev.role_name || 'Developer'}
                                                    </div>
                                                </div>
                                            </label>

                                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadSingle(dev, 'jpeg', 'front')}
                                                    className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                                                >
                                                    {__t("Front JPEG")}</button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadSingle(dev, 'pdf', 'front')}
                                                    className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                                                >
                                                    {__t("Front PDF")}</button>
                                                {(sideView === 'back' || sideView === 'both') && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownloadSingle(dev, 'pdf', 'back')}
                                                        className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                                                    >
                                                        {__t("Back PDF")}</button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Quick Per-Developer Card Field Overrides */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                                            <input
                                                type="text"
                                                placeholder={__t("Designation")}
                                                value={edit.designation || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], designation: e.target.value },
                                                    }))
                                                }
                                                className="input-style py-1.5 text-xs"
                                            />
                                            <input
                                                type="text"
                                                placeholder={__t("Department")}
                                                value={edit.department || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], department: e.target.value },
                                                    }))
                                                }
                                                className="input-style py-1.5 text-xs"
                                            />
                                            <input
                                                type="text"
                                                placeholder={__t("Blood Group")}
                                                value={edit.blood_group || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], blood_group: e.target.value },
                                                    }))
                                                }
                                                className="input-style py-1.5 text-xs"
                                            />
                                            <input
                                                type="text"
                                                placeholder={__t("Emergency Contact")}
                                                value={edit.emergency_contact || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], emergency_contact: e.target.value },
                                                    }))
                                                }
                                                className="input-style py-1.5 text-xs"
                                            />
                                            <input
                                                type="text"
                                                placeholder={__t("Photo URL (optional)")}
                                                value={edit.photo_url || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], photo_url: e.target.value },
                                                    }))
                                                }
                                                className="input-style py-1.5 text-xs"
                                            />
                                        </div>

                                        {/* Exact Physical Size Rendered Cards */}
                                        <div className="flex flex-wrap items-start gap-6 p-4 rounded-lg bg-bg-subtle magic-dot-bg border border-border overflow-x-auto">
                                            {(sideView === 'front' || sideView === 'both') && (
                                                <div className="space-y-1.5 shrink-0">
                                                    <div className="text-[10px] font-mono uppercase text-fg-muted tabular-nums">
                                                        Front ({activeTemplate.dimension_width}×{activeTemplate.dimension_height} {activeTemplate.dimension_unit})
                                                    </div>
                                                    <div
                                                        ref={(el) => {
                                                            cardFrontRefs.current[String(devId)] = el;
                                                        }}
                                                        className="shadow-md"
                                                        style={{ width: `${activeCardPx.pxW}px`, height: `${activeCardPx.pxH}px` }}
                                                    >
                                                        <DocumentTemplateRenderer
                                                            template={activeTemplate}
                                                            side="front"
                                                            replacements={replacements}
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                            {(sideView === 'back' || sideView === 'both') && (
                                                <div className="space-y-1.5 shrink-0">
                                                    <div className="text-[10px] font-mono uppercase text-fg-muted tabular-nums">
                                                        Back ({activeTemplate.dimension_width}×{activeTemplate.dimension_height} {activeTemplate.dimension_unit})
                                                    </div>
                                                    <div
                                                        ref={(el) => {
                                                            cardBackRefs.current[String(devId)] = el;
                                                        }}
                                                        className="shadow-md"
                                                        style={{ width: `${activeCardPx.pxW}px`, height: `${activeCardPx.pxH}px` }}
                                                    >
                                                        <DocumentTemplateRenderer
                                                            template={activeTemplate}
                                                            side="back"
                                                            replacements={replacements}
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Create New Developer ID Modal */}
            {isNewModalOpen && (
                <div className="magic-card w-full p-5 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-border">
                            <h3 className="text-sm font-semibold text-fg tracking-tight">
                                {__t("Create Developer ID Card Template")}</h3>
                            <button
                                type="button"
                                onClick={() => setIsNewModalOpen(false)}
                                className="text-xs text-fg-muted hover:text-fg cursor-pointer"
                            >
                                {__t("Close")}</button>
                        </div>

                        <form onSubmit={handleCreate} className="space-y-4 text-xs">
                            <div>
                                <label className="font-medium text-fg block mb-1">
                                    {__t("Template Name")}{" *"}</label>
                                <input
                                    type="text"
                                    required
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="e.g. Executive Platform Engineer ID"
                                    className="input-style text-xs"
                                />
                            </div>

                            <div>
                                <label className="font-medium text-fg block mb-1">
                                    {__t("Description")}</label>
                                <textarea
                                    rows={2}
                                    value={newDescription}
                                    onChange={(e) => setNewDescription(e.target.value)}
                                    className="input-style text-xs resize-none"
                                />
                            </div>

                            <div className="space-y-2 pt-2 border-t border-border">
                                <span className="font-semibold text-fg block">
                                    {__t("Exact Physical Size & Orientation")}</span>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-fg-muted block mb-1">{__t("Width")}</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newWidth}
                                            onChange={(e) => setNewWidth(e.target.value)}
                                            className="input-style text-xs tabular-nums"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-fg-muted block mb-1">{__t("Height")}</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newHeight}
                                            onChange={(e) => setNewHeight(e.target.value)}
                                            className="input-style text-xs tabular-nums"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-fg-muted block mb-1">{__t("Unit")}</label>
                                        <select
                                            value={newUnit}
                                            onChange={(e) => setNewUnit(e.target.value as any)}
                                            className="input-style text-xs"
                                        >
                                            <option value="mm">mm (Millimeters)</option>
                                            <option value="px">px (Pixels)</option>
                                            <option value="in">in (Inches)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-fg-muted block mb-1">{__t("Orientation")}</label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const tmp = newWidth;
                                                setNewWidth(newHeight);
                                                setNewHeight(tmp);
                                            }}
                                            className="magic-btn-secondary w-full justify-between text-xs cursor-pointer"
                                        >
                                            <span className="capitalize">
                                                {parseFloat(newWidth) >= parseFloat(newHeight) ? 'Landscape' : 'Portrait'}
                                            </span>
                                            <span className="text-[10px] text-fg-subtle">{__t("⇄ Swap")}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-border">
                                <button
                                    type="button"
                                    onClick={() => setIsNewModalOpen(false)}
                                    className="magic-btn-secondary text-xs cursor-pointer"
                                >
                                    {__t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={isCreating}
                                    className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50"
                                >
                                    {isCreating ? 'Creating...' : 'Create & Open ID Studio'}
                                </button>
                            </div>
                        </form>
                    </div>
            )}
        </div>
    );
}
