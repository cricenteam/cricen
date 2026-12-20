'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
    FiArrowLeft,
    FiCode,
    FiDatabase,
    FiFileText,
    FiFolder,
    FiLayout,
    FiMonitor,
    FiSliders,
    FiPlus,
    FiRefreshCw,
    FiSave,
    FiSmartphone,
    FiZap,
    FiTablet,
    FiTrash2,
} from 'react-icons/fi';
import { MODULAR_API_CATALOG, ApiCatalogEndpointSpec } from 'src/lib/themes/engine/apiCatalog';
import { DataBindingSpec, ModularFileKind, ThemeFileRecord } from 'src/lib/themes/engine/types';

interface ModularThemeStudioProps {
    mode: 'developer' | 'creator';
    themeId: number;
    backHref: string;
    canEdit: boolean;
    onSwitchToVisual?: () => void;
}

const FOLDER_GROUPS: Array<{ kind: ModularFileKind; folder: string; label: string; ext: string }> = [
    { kind: 'layout', folder: 'layouts', label: 'Layouts', ext: '.tpl' },
    { kind: 'partial', folder: 'partials', label: 'Partials', ext: '.tpl' },
    { kind: 'page', folder: 'pages', label: 'Pages', ext: '.tpl' },
    { kind: 'style', folder: 'styles', label: 'Styles', ext: '.css' },
];

type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export default function ModularThemeStudio({
    mode,
    themeId,
    backHref,
    canEdit,
    onSwitchToVisual,
}: ModularThemeStudioProps) {
    const apiBase = useMemo(
        () =>
            mode === 'developer'
                ? `/api/marketing/developer/themes/${themeId}/files`
                : `/api/marketing/creator/themes/${themeId}/files`,
        [mode, themeId]
    );

    const [files, setFiles] = useState<ThemeFileRecord[]>([]);
    const [activeFileId, setActiveFileId] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [dirtyIds, setDirtyIds] = useState<Set<number>>(new Set());
    const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const [centerTab, setCenterTab] = useState<'code' | 'bindings' | 'meta'>('code');
    const [viewport, setViewport] = useState<ViewportMode>('desktop');
    const [previewParamSlug, setPreviewParamSlug] = useState('fall-academic-orientation');
    const [previewHtml, setPreviewHtml] = useState('');
    const [previewCss, setPreviewCss] = useState('');

    // Inline create form state (no modal)
    const [showNewForm, setShowNewForm] = useState(false);
    const [newKind, setNewKind] = useState<ModularFileKind>('page');
    const [newFileName, setNewFileName] = useState('about.tpl');
    const [newRoutePath, setNewRoutePath] = useState('/about');
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

    // Quick API binding picker state
    const [selectedCatalogApi, setSelectedCatalogApi] = useState<string>('notices');
    const [newBindingAlias, setNewBindingAlias] = useState<string>('notices');
    const [newBindingSingle, setNewBindingSingle] = useState<boolean>(false);
    const [newBindingFiltersText, setNewBindingFiltersText] = useState<string>('limit=6&sort=desc');

    const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const activeFile = useMemo(
        () => files.find((f) => Number(f.id) === Number(activeFileId)) || null,
        [files, activeFileId]
    );

    const layoutFiles = useMemo(
        () => files.filter((f) => f.file_kind === 'layout'),
        [files]
    );

    const loadFiles = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(apiBase, { cache: 'no-store' });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setStatusMessage({ type: 'err', text: json.error || 'Failed to load theme files' });
                setFiles([]);
                return;
            }
            const loaded: ThemeFileRecord[] = Array.isArray(json.files) ? json.files : [];
            setFiles(loaded);
            if (loaded.length > 0) {
                const defaultFile =
                    loaded.find((f) => f.file_kind === 'page' && f.is_homepage) ||
                    loaded.find((f) => f.file_kind === 'page') ||
                    loaded[0];
                setActiveFileId((prev) =>
                    prev && loaded.some((f) => Number(f.id) === Number(prev)) ? prev : defaultFile.id
                );
            } else {
                setActiveFileId(null);
            }
        } catch {
            setStatusMessage({ type: 'err', text: 'Network error while fetching modular files' });
        } finally {
            setLoading(false);
        }
    }, [apiBase]);

    useEffect(() => {
        loadFiles();
    }, [loadFiles]);

    const runPreview = useCallback(
        async (targetFile: ThemeFileRecord | null, allDraftFiles: ThemeFileRecord[], slugVal: string) => {
            if (!targetFile) {
                setPreviewHtml('');
                setPreviewCss('');
                return;
            }
            setPreviewLoading(true);
            try {
                const previewTarget =
                    targetFile.file_kind === 'page'
                        ? targetFile
                        : allDraftFiles.find((f) => f.file_kind === 'page' && f.is_homepage) ||
                          allDraftFiles.find((f) => f.file_kind === 'page') ||
                          targetFile;

                const res = await fetch(apiBase, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'preview',
                        file: previewTarget,
                        allFiles: allDraftFiles,
                        params: { slug: slugVal },
                    }),
                });
                const json = await res.json();
                if (res.ok && json.success) {
                    setPreviewHtml(String(json.html || ''));
                    setPreviewCss(String(json.css || ''));
                }
            } catch {
                // Ignore transient preview errors while typing
            } finally {
                setPreviewLoading(false);
            }
        },
        [apiBase]
    );

    useEffect(() => {
        if (!activeFile) return;
        if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
        previewTimerRef.current = setTimeout(() => {
            runPreview(activeFile, files, previewParamSlug);
        }, 420);
        return () => {
            if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
        };
    }, [activeFile, files, previewParamSlug, runPreview]);

    const updateActiveFileField = (patch: Partial<ThemeFileRecord>) => {
        if (!activeFile || !canEdit) return;
        setFiles((prev) =>
            prev.map((f) => (Number(f.id) === Number(activeFile.id) ? { ...f, ...patch } : f))
        );
        setDirtyIds((prev) => {
            const next = new Set(prev);
            next.add(activeFile.id);
            return next;
        });
    };

    const handleSaveActiveFile = async () => {
        if (!activeFile || !canEdit || saving) return;
        setSaving(true);
        setStatusMessage(null);
        try {
            const res = await fetch(`${apiBase}/${activeFile.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    folder_path: activeFile.folder_path,
                    file_name: activeFile.file_name,
                    file_kind: activeFile.file_kind,
                    route_path: activeFile.file_kind === 'page' ? activeFile.route_path || null : null,
                    layout_file_id: activeFile.file_kind === 'page' ? activeFile.layout_file_id || null : null,
                    data_bindings: activeFile.data_bindings || [],
                    content: activeFile.content || '',
                    meta_title: activeFile.meta_title ?? null,
                    meta_description: activeFile.meta_description ?? null,
                    is_homepage: Boolean(activeFile.is_homepage),
                    is_published: activeFile.is_published !== false,
                    sort_order: activeFile.sort_order ?? 0,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setStatusMessage({ type: 'err', text: json.error || 'Failed to save file' });
                return;
            }
            const saved: ThemeFileRecord = json.file;
            setFiles((prev) => prev.map((f) => (Number(f.id) === Number(saved.id) ? saved : f)));
            setDirtyIds((prev) => {
                const next = new Set(prev);
                next.delete(saved.id);
                return next;
            });
            setStatusMessage({ type: 'ok', text: `Saved ${saved.folder_path}/${saved.file_name}` });
        } catch {
            setStatusMessage({ type: 'err', text: 'Network error saving file' });
        } finally {
            setSaving(false);
        }
    };

    const handleCreateFile = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canEdit || saving) return;
        const group = FOLDER_GROUPS.find((g) => g.kind === newKind) || FOLDER_GROUPS[2];
        const cleanName = newFileName.trim();
        if (!cleanName) return;

        setSaving(true);
        setStatusMessage(null);
        try {
            const defaultContent =
                newKind === 'style'
                    ? `.cricen-theme-root {\n  /* Custom scoped styles */\n}\n`
                    : newKind === 'layout'
                    ? `{% include "partials/navbar.tpl" %}\n<main class="ct-main-shell">\n  <div class="ct-container">\n    {{ content }}\n  </div>\n</main>\n{% include "partials/footer.tpl" %}`
                    : newKind === 'partial'
                    ? `<section class="ct-card">\n  <h3>Reusable Partial</h3>\n</section>`
                    : `<section class="ct-section">\n  <div class="ct-section-head">\n    <h2>New Modular Page</h2>\n  </div>\n  <p>Edit this template and bind API data below.</p>\n</section>`;

            const res = await fetch(apiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    folder_path: group.folder,
                    file_name: cleanName,
                    file_kind: newKind,
                    route_path: newKind === 'page' ? newRoutePath.trim() || `/${cleanName.replace(/\.tpl$/i, '')}` : null,
                    layout_file_id: newKind === 'page' ? layoutFiles[0]?.id ?? null : null,
                    data_bindings: [],
                    content: defaultContent,
                    is_homepage: false,
                    is_published: true,
                    sort_order: files.length,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setStatusMessage({ type: 'err', text: json.error || 'Failed to create file' });
                return;
            }
            const created: ThemeFileRecord = json.file;
            setFiles((prev) => {
                const exists = prev.some((f) => Number(f.id) === Number(created.id));
                return exists
                    ? prev.map((f) => (Number(f.id) === Number(created.id) ? created : f))
                    : [...prev, created];
            });
            setActiveFileId(created.id);
            setShowNewForm(false);
            setStatusMessage({ type: 'ok', text: `Created ${created.folder_path}/${created.file_name}` });
        } catch {
            setStatusMessage({ type: 'err', text: 'Failed to create modular file' });
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteFile = async (fileId: number) => {
        if (!canEdit || saving) return;
        setSaving(true);
        try {
            const res = await fetch(`${apiBase}/${fileId}`, { method: 'DELETE' });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setStatusMessage({ type: 'err', text: json.error || 'Failed to delete file' });
                return;
            }
            setFiles((prev) => {
                const next = prev.filter((f) => Number(f.id) !== Number(fileId));
                if (Number(activeFileId) === Number(fileId)) {
                    setActiveFileId(next[0]?.id ?? null);
                }
                return next;
            });
            setConfirmDeleteId(null);
            setStatusMessage({ type: 'ok', text: 'File deleted' });
        } catch {
            setStatusMessage({ type: 'err', text: 'Network error deleting file' });
        } finally {
            setSaving(false);
        }
    };

    const handleCatalogSelect = (spec: ApiCatalogEndpointSpec) => {
        setSelectedCatalogApi(spec.api);
        const safeAlias = spec.api
            .replace('/[slug]', '')
            .replace(/[^a-zA-Z0-9_]/g, '_')
            .replace(/^_+|_+$/g, '');
        setNewBindingAlias(spec.single ? safeAlias.replace(/s$/, '') || 'item' : safeAlias || 'items');
        setNewBindingSingle(Boolean(spec.single));
        if (spec.api === 'notices/[slug]') {
            setNewBindingFiltersText('slug={{ params.slug }}&limit=1');
        } else if (spec.supportedFilters.includes('limit')) {
            setNewBindingFiltersText('limit=6&sort=desc');
        } else {
            setNewBindingFiltersText('');
        }
    };

    const handleAddBinding = () => {
        if (!activeFile || !canEdit) return;
        const cleanAlias = newBindingAlias.trim().replace(/[^a-zA-Z0-9_]/g, '');
        if (!cleanAlias) return;

        const filtersObj: Record<string, string | number | boolean> = {};
        for (const pair of newBindingFiltersText.split('&').map((p) => p.trim()).filter(Boolean)) {
            const [k, ...rest] = pair.split('=');
            if (!k) continue;
            const rawVal = rest.join('=').trim();
            if (rawVal === 'true') filtersObj[k.trim()] = true;
            else if (rawVal === 'false') filtersObj[k.trim()] = false;
            else if (/^\d+$/.test(rawVal)) filtersObj[k.trim()] = Number(rawVal);
            else filtersObj[k.trim()] = rawVal;
        }

        const cleanApi = `/api/public/${selectedCatalogApi.replace('/[slug]', '')}`;
        const nextSpec: DataBindingSpec = {
            as: cleanAlias,
            api: cleanApi,
            filters: filtersObj,
            single: newBindingSingle,
        };
        const currentBindings = Array.isArray(activeFile.data_bindings) ? activeFile.data_bindings : [];
        const filtered = currentBindings.filter((b) => b.as !== cleanAlias);
        updateActiveFileField({ data_bindings: [...filtered, nextSpec] });
    };

    const handleRemoveBinding = (alias: string) => {
        if (!activeFile || !canEdit) return;
        const next = (activeFile.data_bindings || []).filter((b) => b.as !== alias);
        updateActiveFileField({ data_bindings: next });
    };

    const handleInsertLoopSnippet = (binding: DataBindingSpec) => {
        if (!activeFile || !canEdit) return;
        const snippet = binding.single
            ? `\n<div class="ct-card">\n  <h3>{{ ${binding.as}.title | default:${binding.as}.name }}</h3>\n  <p>{{ ${binding.as}.description | strip_tags }}</p>\n</div>\n`
            : `\n<div class="ct-grid">\n  {% for item in ${binding.as} %}\n    <article class="ct-card">\n      <h3>{{ item.title | default:item.name }}</h3>\n      <p>{{ item.description | strip_tags | truncate:120 }}</p>\n    </article>\n  {% else %}\n    <div class="ct-card">No records found.</div>\n  {% endfor %}\n</div>\n`;
        updateActiveFileField({ content: `${activeFile.content || ''}${snippet}` });
        setCenterTab('code');
    };

    const srcDocHtml = useMemo(() => {
        const cleanBody = previewHtml || '<div style="padding:2rem;text-align:center;color:#64748b;">Select or edit a modular page file to preview live output.</div>';
        return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
          *, *::before, *::after { box-sizing: border-box; }
          body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
          :root { --brand-primary: #1E3A8A; --brand-secondary: #0F172A; --brand-accent: #0284C7; }
          ${previewCss}
        </style></head><body><div class="cricen-theme-root">${cleanBody}</div></body></html>`;
    }, [previewHtml, previewCss]);

    const previewWidthClass =
        viewport === 'mobile' ? 'w-[390px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

    return (
        <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
            {/* Top Toolbar */}
            <header className="h-14 px-4 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                    <Link
                        href={backHref}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                    >
                        <FiArrowLeft className="w-3.5 h-3.5" />
                        Back
                    </Link>
                    <div className="flex items-center gap-2 truncate">
                        <FiCode className="w-4 h-4 text-sky-400 shrink-0" />
                        <span className="text-sm font-semibold text-white truncate">
                            Modular Theme IDE — Theme #{themeId}
                        </span>
                        <span className="hidden sm:inline-flex px-2 py-0.5 rounded text-[11px] font-medium bg-slate-800 text-sky-300 border border-slate-700">
                            {mode === 'developer' ? 'Base Blueprint' : 'Website Custom Theme'}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {statusMessage && (
                        <span
                            className={`text-xs px-2.5 py-1 rounded-md border ${
                                statusMessage.type === 'ok'
                                    ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                                    : 'bg-rose-950/60 border-rose-700 text-rose-300'
                            }`}
                        >
                            {statusMessage.text}
                        </span>
                    )}

                    {onSwitchToVisual && (
                        <button
                            type="button"
                            onClick={onSwitchToVisual}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                        >
                            <FiLayout className="w-3.5 h-3.5" />
                            Visual Builder
                        </button>
                    )}

                    <div className="hidden md:flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
                        <button
                            type="button"
                            onClick={() => setViewport('desktop')}
                            className={`p-1.5 rounded ${viewport === 'desktop' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}`}
                            title="Desktop 100%"
                        >
                            <FiMonitor className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewport('tablet')}
                            className={`p-1.5 rounded ${viewport === 'tablet' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}`}
                            title="Tablet 768px"
                        >
                            <FiTablet className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewport('mobile')}
                            className={`p-1.5 rounded ${viewport === 'mobile' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'}`}
                            title="Mobile 390px"
                        >
                            <FiSmartphone className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => runPreview(activeFile, files, previewParamSlug)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${previewLoading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>

                    {canEdit && activeFile && (
                        <button
                            type="button"
                            onClick={handleSaveActiveFile}
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white"
                        >
                            <FiSave className="w-3.5 h-3.5" />
                            {saving ? 'Saving...' : dirtyIds.has(activeFile.id) ? 'Save Changes *' : 'Save File'}
                        </button>
                    )}
                </div>
            </header>

            {/* Main 3-Pane IDE Body */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
                {/* LEFT: Folder Tree */}
                <aside className="lg:col-span-2 border-r border-slate-800 bg-slate-900/70 flex flex-col min-h-[320px] lg:max-h-[calc(100vh-3.5rem)] overflow-y-auto">
                    <div className="p-3 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Theme Files ({files.length})
                        </span>
                        {canEdit && (
                            <button
                                type="button"
                                onClick={() => setShowNewForm((s) => !s)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-sky-600 hover:bg-sky-500 text-white"
                            >
                                <FiPlus className="w-3 h-3" />
                                New
                            </button>
                        )}
                    </div>

                    {showNewForm && canEdit && (
                        <form onSubmit={handleCreateFile} className="p-3 border-b border-slate-800 bg-slate-900 space-y-2">
                            <select
                                value={newKind}
                                onChange={(e) => {
                                    const k = e.target.value as ModularFileKind;
                                    setNewKind(k);
                                    const grp = FOLDER_GROUPS.find((g) => g.kind === k);
                                    setNewFileName(k === 'style' ? 'custom.css' : `custom${grp?.ext || '.tpl'}`);
                                }}
                                className="w-full px-2 py-1.5 rounded bg-slate-800 border border-slate-700 text-xs text-slate-100"
                            >
                                <option value="page">Page (pages/*.tpl)</option>
                                <option value="partial">Partial (partials/*.tpl)</option>
                                <option value="layout">Layout (layouts/*.tpl)</option>
                                <option value="style">Style (styles/*.css)</option>
                            </select>
                            <input
                                type="text"
                                value={newFileName}
                                onChange={(e) => setNewFileName(e.target.value)}
                                placeholder="e.g. about.tpl"
                                className="w-full px-2 py-1.5 rounded bg-slate-800 border border-slate-700 text-xs text-slate-100"
                                required
                            />
                            {newKind === 'page' && (
                                <input
                                    type="text"
                                    value={newRoutePath}
                                    onChange={(e) => setNewRoutePath(e.target.value)}
                                    placeholder="Route e.g. /about"
                                    className="w-full px-2 py-1.5 rounded bg-slate-800 border border-slate-700 text-xs text-slate-100"
                                />
                            )}
                            <div className="flex gap-1.5">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex-1 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
                                >
                                    Create
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowNewForm(false)}
                                    className="px-2.5 py-1.5 rounded bg-slate-800 text-xs text-slate-300"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}

                    {loading ? (
                        <div className="p-4 text-xs text-slate-400">Loading template tree...</div>
                    ) : (
                        <div className="p-2 space-y-3">
                            {FOLDER_GROUPS.map((group) => {
                                const groupFiles = files.filter(
                                    (f) => f.file_kind === group.kind || f.folder_path === group.folder
                                );
                                return (
                                    <div key={group.folder}>
                                        <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                                            <FiFolder className="w-3.5 h-3.5 text-amber-400" />
                                            <span>{group.folder}/</span>
                                        </div>
                                        <div className="mt-1 space-y-0.5 pl-2">
                                            {groupFiles.length === 0 ? (
                                                <div className="px-2 py-1 text-[11px] text-slate-600 italic">Empty</div>
                                            ) : (
                                                groupFiles.map((file) => {
                                                    const isSelected = Number(file.id) === Number(activeFileId);
                                                    const isDirty = dirtyIds.has(file.id);
                                                    return (
                                                        <div
                                                            key={file.id}
                                                            className={`group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs cursor-pointer ${
                                                                isSelected
                                                                    ? 'bg-sky-600/20 text-sky-300 border border-sky-500/40'
                                                                    : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
                                                            }`}
                                                            onClick={() => setActiveFileId(file.id)}
                                                        >
                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                {file.file_kind === 'style' ? (
                                                                    <FiSliders className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                                                                ) : (
                                                                    <FiFileText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                                                )}
                                                                <span className="truncate font-mono text-[11.5px]">
                                                                    {file.file_name}
                                                                    {isDirty ? ' *' : ''}
                                                                </span>
                                                            </div>
                                                            {canEdit && (
                                                                confirmDeleteId === file.id ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleDeleteFile(file.id);
                                                                        }}
                                                                        className="px-1.5 py-0.5 rounded bg-rose-600 text-[10px] text-white"
                                                                    >
                                                                        Confirm
                                                                    </button>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setConfirmDeleteId(file.id);
                                                                        }}
                                                                        className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-400"
                                                                        title="Delete file"
                                                                    >
                                                                        <FiTrash2 className="w-3 h-3" />
                                                                    </button>
                                                                )
                                                            )}
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </aside>

                {/* CENTER: Code Editor + Data Bindings + Metadata */}
                <section className="lg:col-span-5 border-r border-slate-800 flex flex-col min-h-[500px] lg:max-h-[calc(100vh-3.5rem)] bg-slate-950">
                    {activeFile ? (
                        <>
                            {/* Editor Sub-tabs */}
                            <div className="px-3 py-2 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setCenterTab('code')}
                                        className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 ${
                                            centerTab === 'code'
                                                ? 'bg-slate-800 text-white border border-slate-700'
                                                : 'text-slate-400 hover:text-slate-200'
                                        }`}
                                    >
                                        <FiCode className="w-3.5 h-3.5" />
                                        Template Code
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCenterTab('bindings')}
                                        className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 ${
                                            centerTab === 'bindings'
                                                ? 'bg-slate-800 text-white border border-slate-700'
                                                : 'text-slate-400 hover:text-slate-200'
                                        }`}
                                    >
                                        <FiDatabase className="w-3.5 h-3.5" />
                                        API Bindings ({(activeFile.data_bindings || []).length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCenterTab('meta')}
                                        className={`px-2.5 py-1 rounded text-xs font-medium ${
                                            centerTab === 'meta'
                                                ? 'bg-slate-800 text-white border border-slate-700'
                                                : 'text-slate-400 hover:text-slate-200'
                                        }`}
                                    >
                                        Route & SEO
                                    </button>
                                </div>

                                <span className="font-mono text-[11px] text-slate-400">
                                    {activeFile.folder_path}/{activeFile.file_name}
                                </span>
                            </div>

                            {centerTab === 'code' && (
                                <div className="flex-1 flex flex-col min-h-0">
                                    <div className="px-3 py-1.5 bg-slate-900/30 border-b border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                                        <FiZap className="w-3 h-3 text-sky-400 shrink-0" />
                                        <span>Syntax:</span>
                                        <code className="text-sky-300">{'{{ variable }}'}</code>
                                        <code className="text-sky-300">{'{% include "partials/name.tpl" %}'}</code>
                                        <code className="text-sky-300">{'{% for x in items %}...{% endfor %}'}</code>
                                        <code className="text-sky-300">{'{% if cond %}...{% endif %}'}</code>
                                    </div>
                                    <textarea
                                        value={activeFile.content || ''}
                                        onChange={(e) => updateActiveFileField({ content: e.target.value })}
                                        readOnly={!canEdit}
                                        spellCheck={false}
                                        className="flex-1 w-full p-4 bg-slate-950 text-slate-100 font-mono text-[12.5px] leading-relaxed resize-none focus:outline-none"
                                    />
                                </div>
                            )}

                            {centerTab === 'bindings' && (
                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    <div className="space-y-2">
                                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                            Active File Bindings
                                        </h3>
                                        {(activeFile.data_bindings || []).length === 0 ? (
                                            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-400">
                                                No API bindings attached to this file yet. Select an endpoint below to attach real data.
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {(activeFile.data_bindings || []).map((b) => (
                                                    <div
                                                        key={b.as}
                                                        className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                                                    >
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <code className="text-xs font-bold text-sky-300">
                                                                    {`{{ ${b.as} }}`}
                                                                </code>
                                                                <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                                                    {b.single ? 'Single Object' : 'List Array'}
                                                                </span>
                                                            </div>
                                                            <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                                                                {b.api}{' '}
                                                                {b.filters && Object.keys(b.filters).length > 0
                                                                    ? `?${Object.entries(b.filters)
                                                                          .map(([k, v]) => `${k}=${v}`)
                                                                          .join('&')}`
                                                                    : ''}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleInsertLoopSnippet(b)}
                                                                className="px-2 py-1 rounded bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-[11px] text-sky-300"
                                                            >
                                                                Insert Snippet
                                                            </button>
                                                            {canEdit && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRemoveBinding(b.as)}
                                                                    className="p-1 rounded text-slate-400 hover:text-rose-400"
                                                                >
                                                                    <FiTrash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {canEdit && (
                                        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                                            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                                                Attach Data from API Catalog
                                            </h3>
                                            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                                                {MODULAR_API_CATALOG.map((spec) => (
                                                    <button
                                                        key={spec.api}
                                                        type="button"
                                                        onClick={() => handleCatalogSelect(spec)}
                                                        className={`text-left px-2.5 py-2 rounded-lg border text-xs ${
                                                            selectedCatalogApi === spec.api
                                                                ? 'bg-sky-600/20 border-sky-500 text-sky-200'
                                                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                                                        }`}
                                                    >
                                                        <div className="font-semibold truncate">{spec.label}</div>
                                                        <div className="text-[10px] font-mono text-slate-400 truncate">
                                                            /api/public/{spec.api}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                <div>
                                                    <label className="block text-[11px] text-slate-400 mb-1">
                                                        Template Variable Alias (as)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={newBindingAlias}
                                                        onChange={(e) => setNewBindingAlias(e.target.value)}
                                                        className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] text-slate-400 mb-1">
                                                        Query Filters (e.g. limit=6&sort=desc)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={newBindingFiltersText}
                                                        onChange={(e) => setNewBindingFiltersText(e.target.value)}
                                                        className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                                                    />
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between pt-1">
                                                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={newBindingSingle}
                                                        onChange={(e) => setNewBindingSingle(e.target.checked)}
                                                        className="rounded border-slate-700 bg-slate-950"
                                                    />
                                                    Return Single Object (not array)
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={handleAddBinding}
                                                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
                                                >
                                                    Attach Binding
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {centerTab === 'meta' && (
                                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[11px] text-slate-400 mb-1">File Name</label>
                                            <input
                                                type="text"
                                                value={activeFile.file_name}
                                                readOnly={!canEdit}
                                                onChange={(e) => updateActiveFileField({ file_name: e.target.value })}
                                                className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] text-slate-400 mb-1">Folder Path</label>
                                            <input
                                                type="text"
                                                value={activeFile.folder_path}
                                                readOnly={!canEdit}
                                                onChange={(e) => updateActiveFileField({ folder_path: e.target.value })}
                                                className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                                            />
                                        </div>
                                    </div>

                                    {activeFile.file_kind === 'page' && (
                                        <>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[11px] text-slate-400 mb-1">
                                                        Route Path (supports [slug])
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={activeFile.route_path || ''}
                                                        readOnly={!canEdit}
                                                        onChange={(e) => updateActiveFileField({ route_path: e.target.value })}
                                                        placeholder="/notices or /notices/[slug]"
                                                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white font-mono"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] text-slate-400 mb-1">
                                                        Parent Layout
                                                    </label>
                                                    <select
                                                        value={activeFile.layout_file_id || ''}
                                                        disabled={!canEdit}
                                                        onChange={(e) =>
                                                            updateActiveFileField({
                                                                layout_file_id: e.target.value ? Number(e.target.value) : null,
                                                            })
                                                        }
                                                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                                                    >
                                                        <option value="">No Layout Wrapper</option>
                                                        {layoutFiles.map((lf) => (
                                                            <option key={lf.id} value={lf.id}>
                                                                {lf.folder_path}/{lf.file_name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-6 pt-1">
                                                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(activeFile.is_homepage)}
                                                        disabled={!canEdit}
                                                        onChange={(e) => updateActiveFileField({ is_homepage: e.target.checked })}
                                                    />
                                                    Set as Homepage (/)
                                                </label>
                                                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={activeFile.is_published !== false}
                                                        disabled={!canEdit}
                                                        onChange={(e) => updateActiveFileField({ is_published: e.target.checked })}
                                                    />
                                                    Published
                                                </label>
                                            </div>

                                            <div>
                                                <label className="block text-[11px] text-slate-400 mb-1">Meta Title</label>
                                                <input
                                                    type="text"
                                                    value={activeFile.meta_title || ''}
                                                    readOnly={!canEdit}
                                                    onChange={(e) => updateActiveFileField({ meta_title: e.target.value })}
                                                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-[11px] text-slate-400 mb-1">Meta Description</label>
                                                <textarea
                                                    rows={3}
                                                    value={activeFile.meta_description || ''}
                                                    readOnly={!canEdit}
                                                    onChange={(e) => updateActiveFileField({ meta_description: e.target.value })}
                                                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-400">
                            Select a template or stylesheet file on the left, or click + New to start building your modular theme.
                        </div>
                    )}
                </section>

                {/* RIGHT: Live Preview Frame */}
                <section className="lg:col-span-5 bg-slate-900/50 flex flex-col min-h-[480px] lg:max-h-[calc(100vh-3.5rem)]">
                    <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/80">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Live Isolated Preview
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400">params.slug:</span>
                            <input
                                type="text"
                                value={previewParamSlug}
                                onChange={(e) => setPreviewParamSlug(e.target.value)}
                                className="w-36 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-sky-300"
                            />
                        </div>
                    </div>

                    <div className="flex-1 p-3 overflow-auto flex justify-center bg-slate-950/60">
                        <div
                            className={`${previewWidthClass} max-w-full h-full min-h-[440px] bg-white rounded-xl overflow-hidden shadow-2xl border border-slate-700 transition-all duration-200`}
                        >
                            <iframe
                                title="Modular Theme Live Preview"
                                srcDoc={srcDocHtml}
                                sandbox="allow-same-origin"
                                className="w-full h-full min-h-[440px] border-0 bg-white"
                            />
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
