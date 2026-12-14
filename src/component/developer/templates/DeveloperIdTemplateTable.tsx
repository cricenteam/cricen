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

export default function DeveloperIdTemplateTable() {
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
            const res = await fetch(`/api/marketing/developer/templates?${params.toString()}`, {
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
            const res = await fetch('/api/marketing/developer/developer-ids', { cache: 'no-store' });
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
            const res = await fetch(`/api/marketing/developer/templates/${id}?task=developer_id`, {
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
            const res = await fetch(`/api/marketing/developer/templates/${id}?task=developer_id`, {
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
            const res = await fetch('/api/marketing/developer/templates', {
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
            const res = await fetch('/api/marketing/developer/developer-ids', {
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
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
                        Developer ID Cards &amp; Studio
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Design fixed-size Developer ID cards with full free-area dragging, live API fields, and one-click PDF/JPEG export.
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-1 rounded border border-slate-200 dark:border-slate-800 text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('templates')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded font-medium cursor-pointer ${
                                activeTab === 'templates'
                                    ? 'bg-slate-900 text-white dark:bg-primary'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <FiLayout className="w-3.5 h-3.5" />
                            <span>ID Templates ({templates.length})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('issue')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded font-medium cursor-pointer ${
                                activeTab === 'issue'
                                    ? 'bg-slate-900 text-white dark:bg-primary'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <FiCreditCard className="w-3.5 h-3.5" />
                            <span>Issue &amp; Download IDs</span>
                        </button>
                    </div>

                    {activeTab === 'templates' && (
                        <button
                            type="button"
                            onClick={() => setIsNewModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>Create Developer ID</span>
                        </button>
                    )}
                </div>
            </div>

            {activeTab === 'templates' ? (
                <>
                    <div className="flex items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded">
                        <div className="relative w-full max-w-sm">
                            <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search developer ID templates..."
                                className="w-full pl-8 pr-3 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-primary"
                            />
                        </div>
                        <span className="text-xs text-slate-500 font-mono">
                            {templates.length} template{templates.length !== 1 ? 's' : ''}
                        </span>
                    </div>

                    {loading ? (
                        <div className="p-8 text-center text-xs text-slate-500">
                            Loading Developer ID templates...
                        </div>
                    ) : templates.length === 0 ? (
                        <div className="p-8 border border-dashed border-slate-300 dark:border-slate-800 rounded text-center space-y-3">
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                                No Developer ID templates found yet.
                            </p>
                            <button
                                type="button"
                                onClick={() => setIsNewModalOpen(true)}
                                className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-medium cursor-pointer"
                            >
                                Create First Developer ID Template
                            </button>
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
                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col justify-between gap-3 shadow-xs"
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                                    ID #{tpl.id}
                                                </span>
                                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25">
                                                    {w} × {h} {unit} ({w >= h ? 'Landscape' : 'Portrait'})
                                                </span>
                                            </div>

                                            {/* Mini Live Preview Box */}
                                            <div className="w-full h-44 bg-slate-100 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden">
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
                                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                                    {tpl.name}
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                                                    {tpl.description || 'Dual-sided Developer ID layout.'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleClone(tpl.id, tpl.name)}
                                                    className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                                >
                                                    Duplicate
                                                </button>
                                                {confirmDeleteId === tpl.id ? (
                                                    <span className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(tpl.id, tpl.name)}
                                                            className="px-2 py-1 text-[11px] rounded bg-secondary text-white font-medium cursor-pointer"
                                                        >
                                                            Confirm
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmDeleteId(null)}
                                                            className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmDeleteId(tpl.id)}
                                                        className="px-2 py-1 text-[11px] rounded border border-secondary/25 dark:border-secondary text-secondary hover:bg-secondary/10 cursor-pointer"
                                                    >
                                                        Delete
                                                    </button>
                                                )}
                                            </div>

                                            <Link
                                                href={`/developer/templates/developer-id-card/builder/${tpl.id}`}
                                                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-primary hover:bg-primary text-white text-xs font-medium"
                                            >
                                                <FiEdit3 className="w-3 h-3" />
                                                <span>Open ID Studio</span>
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
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={selectedTemplateId}
                                onChange={(e) => setSelectedTemplateId(e.target.value)}
                                className="px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                                placeholder="Valid Upto"
                                className="w-32 px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                            />

                            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded text-xs">
                                {(['front', 'back', 'both'] as const).map((mode) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => setSideView(mode)}
                                        className={`px-2.5 py-1 rounded capitalize cursor-pointer ${
                                            sideView === mode
                                                ? 'bg-primary text-white font-medium'
                                                : 'text-slate-600 dark:text-slate-300'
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
                                placeholder="Filter developers..."
                                className="w-44 px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                            />
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            <button
                                type="button"
                                onClick={fetchDevelopersForId}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                <FiRefreshCw className="w-3.5 h-3.5" />
                                <span>Refresh</span>
                            </button>
                            <button
                                type="button"
                                disabled={issuing || selectedDevIds.length === 0}
                                onClick={handleIssueSelected}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                                <FiSave className="w-3.5 h-3.5" />
                                <span>{issuing ? 'Issuing...' : `Issue Selected (${selectedDevIds.length})`}</span>
                            </button>
                            <button
                                type="button"
                                disabled={exporting || selectedDevIds.length === 0}
                                onClick={handleBatchExportPdf}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                                <FiDownload className="w-3.5 h-3.5" />
                                <span>{exporting ? 'Exporting...' : 'Batch Export PDF'}</span>
                            </button>
                        </div>
                    </div>

                    {loadingDevs ? (
                        <div className="p-8 text-center text-xs text-slate-500">Loading developers &amp; ID cards...</div>
                    ) : !activeTemplate ? (
                        <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-800 rounded">
                            Create a Developer ID template first to preview and issue cards.
                        </div>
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
                                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4 shadow-xs"
                                    >
                                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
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
                                                    className="accent-sky-600"
                                                />
                                                <div>
                                                    <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                                        <span>{dev.name}</span>
                                                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                            {dev.card_number || `DEV-${String(devId).padStart(4, '0')}`}
                                                        </span>
                                                        <span
                                                            className={`text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded ${
                                                                dev.card_status === 'active'
                                                                    ? 'bg-primary text-primary'
                                                                    : 'bg-secondary text-secondary'
                                                            }`}
                                                        >
                                                            {dev.card_status || 'unissued'}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 font-mono">
                                                        {dev.email} · {dev.phone} · {dev.role_name || 'Developer'}
                                                    </div>
                                                </div>
                                            </label>

                                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadSingle(dev, 'jpeg', 'front')}
                                                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                                >
                                                    Front JPEG
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadSingle(dev, 'pdf', 'front')}
                                                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                                >
                                                    Front PDF
                                                </button>
                                                {(sideView === 'back' || sideView === 'both') && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownloadSingle(dev, 'pdf', 'back')}
                                                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                                    >
                                                        Back PDF
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Quick Per-Developer Card Field Overrides */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                                            <input
                                                type="text"
                                                placeholder="Designation"
                                                value={edit.designation || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], designation: e.target.value },
                                                    }))
                                                }
                                                className="px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Department"
                                                value={edit.department || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], department: e.target.value },
                                                    }))
                                                }
                                                className="px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Blood Group"
                                                value={edit.blood_group || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], blood_group: e.target.value },
                                                    }))
                                                }
                                                className="px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Emergency Contact"
                                                value={edit.emergency_contact || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], emergency_contact: e.target.value },
                                                    }))
                                                }
                                                className="px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Photo URL (optional)"
                                                value={edit.photo_url || ''}
                                                onChange={(e) =>
                                                    setDevEdits((prev) => ({
                                                        ...prev,
                                                        [devId]: { ...prev[devId], photo_url: e.target.value },
                                                    }))
                                                }
                                                className="px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                                            />
                                        </div>

                                        {/* Exact Physical Size Rendered Cards */}
                                        <div className="flex flex-wrap items-start gap-6 p-4 rounded bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                                            {(sideView === 'front' || sideView === 'both') && (
                                                <div className="space-y-1.5 shrink-0">
                                                    <div className="text-[10px] font-mono uppercase text-slate-500">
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
                                                    <div className="text-[10px] font-mono uppercase text-slate-500">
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
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full p-5 space-y-4 shadow-xs">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                Create Developer ID Card Template
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsNewModalOpen(false)}
                                className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                            >
                                Close
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="space-y-4 text-xs">
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                                    Template Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="e.g. Executive Platform Engineer ID"
                                    className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                                    Description
                                </label>
                                <textarea
                                    rows={2}
                                    value={newDescription}
                                    onChange={(e) => setNewDescription(e.target.value)}
                                    className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white resize-none"
                                />
                            </div>

                            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                                    Exact Physical Size &amp; Orientation
                                </span>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-slate-500 block mb-1">Width</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newWidth}
                                            onChange={(e) => setNewWidth(e.target.value)}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-slate-500 block mb-1">Height</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newHeight}
                                            onChange={(e) => setNewHeight(e.target.value)}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-slate-500 block mb-1">Unit</label>
                                        <select
                                            value={newUnit}
                                            onChange={(e) => setNewUnit(e.target.value as any)}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                        >
                                            <option value="mm">mm (Millimeters)</option>
                                            <option value="px">px (Pixels)</option>
                                            <option value="in">in (Inches)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-slate-500 block mb-1">Orientation</label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const tmp = newWidth;
                                                setNewWidth(newHeight);
                                                setNewHeight(tmp);
                                            }}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                                        >
                                            <span className="capitalize">
                                                {parseFloat(newWidth) >= parseFloat(newHeight) ? 'Landscape' : 'Portrait'}
                                            </span>
                                            <span className="text-[10px] text-slate-400">⇄ Swap</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsNewModalOpen(false)}
                                    className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreating}
                                    className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary text-white font-medium cursor-pointer disabled:opacity-50"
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
