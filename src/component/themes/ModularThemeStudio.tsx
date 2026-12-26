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
    FiTablet,
    FiTrash2,
    FiUploadCloud,
    FiX,
    FiZap,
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
                ? `/api/developer/themes/${themeId}/files`
                : `/api/creator/themes/${themeId}/files`,
        [mode, themeId]
    );
    const themeApiBase = useMemo(
        () =>
            mode === 'developer'
                ? `/api/developer/themes/${themeId}`
                : `/api/creator/themes/${themeId}`,
        [mode, themeId]
    );

    const [themeMeta, setThemeMeta] = useState<any>(null);
    const [showMetaModal, setShowMetaModal] = useState(false);
    const [metaName, setMetaName] = useState('');
    const [metaSlug, setMetaSlug] = useState('');
    const [metaCategory, setMetaCategory] = useState('Academic');
    const [metaDescription, setMetaDescription] = useState('');
    const [metaStatus, setMetaStatus] = useState<'draft' | 'published' | 'archived'>('draft');
    const [metaImage, setMetaImage] = useState('');
    const [metaImageId, setMetaImageId] = useState('');
    const [metaOriginalImageId, setMetaOriginalImageId] = useState('');
    const [metaPrimaryColor, setMetaPrimaryColor] = useState('#1E3A8A');
    const [metaSecondaryColor, setMetaSecondaryColor] = useState('#0F172A');
    const [metaAccentColor, setMetaAccentColor] = useState('#0284C7');
    const [metaUploading, setMetaUploading] = useState(false);
    const [metaSaving, setMetaSaving] = useState(false);

    const [files, setFiles] = useState<ThemeFileRecord[]>([]);
    const [activeFileId, setActiveFileId] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [dirtyIds, setDirtyIds] = useState<Set<number>>(new Set());
    const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const [centerTab, setCenterTab] = useState<'code' | 'bindings' | 'meta'>('code');
    const [mobilePane, setMobilePane] = useState<'files' | 'editor' | 'preview'>('editor');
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
    const [selectedCatalogApi, setSelectedCatalogApi] = useState<string>('home/notices');
    const [newBindingAlias, setNewBindingAlias] = useState<string>('notices');
    const [newBindingSingle, setNewBindingSingle] = useState<boolean>(false);
    const [newBindingFiltersText, setNewBindingFiltersText] = useState<string>('limit=6&sort=desc');

    const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const previewAbortRef = useRef<AbortController | null>(null);
    const previewSeqRef = useRef<number>(0);
    const loadOnceKeyRef = useRef<string>('');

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
            const [res, themeRes] = await Promise.all([
                fetch(apiBase, { cache: 'no-store' }),
                fetch(themeApiBase, { cache: 'no-store' }),
            ]);
            const json = await res.json();
            const themeJson = await themeRes.json().catch(() => ({}));
            if (themeRes.ok && themeJson?.success && themeJson.theme) {
                const th = themeJson.theme;
                setThemeMeta(th);
                setMetaName(th.name || '');
                setMetaSlug(th.slug || '');
                setMetaCategory(th.category || 'Academic');
                setMetaDescription(th.description || '');
                setMetaStatus(th.status || (th.is_published ? 'published' : 'draft'));
                const img = th.cover_image || th.image || '';
                const imgId = th.cover_image_id || th.image_id || '';
                setMetaImage(img);
                setMetaImageId(imgId);
                setMetaOriginalImageId(imgId);
                setMetaPrimaryColor(th.design_tokens?.primaryColor || '#1E3A8A');
                setMetaSecondaryColor(th.design_tokens?.secondaryColor || '#0F172A');
                setMetaAccentColor(th.design_tokens?.accentColor || '#0284C7');
            }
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
    }, [apiBase, themeApiBase]);

    const openThemeInfoModal = () => {
        if (themeMeta) {
            setMetaName(themeMeta.name || '');
            setMetaSlug(themeMeta.slug || '');
            setMetaCategory(themeMeta.category || 'Academic');
            setMetaDescription(themeMeta.description || '');
            setMetaStatus(themeMeta.status || (themeMeta.is_published ? 'published' : 'draft'));
            const img = themeMeta.cover_image || themeMeta.image || '';
            const imgId = themeMeta.cover_image_id || themeMeta.image_id || '';
            setMetaImage(img);
            setMetaImageId(imgId);
            setMetaOriginalImageId(imgId);
            setMetaPrimaryColor(themeMeta.design_tokens?.primaryColor || '#1E3A8A');
            setMetaSecondaryColor(themeMeta.design_tokens?.secondaryColor || '#0F172A');
            setMetaAccentColor(themeMeta.design_tokens?.accentColor || '#0284C7');
        }
        setShowMetaModal(true);
    };

    const closeThemeInfoModal = () => {
        if (metaImageId && metaImageId !== metaOriginalImageId) {
            const uploadBase = mode === 'developer' ? '/api/developer/themes/upload' : '/api/creator/themes/upload';
            fetch(`${uploadBase}?image_id=${encodeURIComponent(metaImageId)}`, { method: 'DELETE' }).catch(() => {});
        }
        setShowMetaModal(false);
    };

    const handleMetaCoverUpload = async (file: File | null) => {
        if (!file || !canEdit) return;
        setMetaUploading(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            if (metaImageId && metaImageId !== metaOriginalImageId) {
                fd.append('old_image_id', metaImageId);
            }
            const uploadBase = mode === 'developer' ? '/api/developer/themes/upload' : '/api/creator/themes/upload';
            const res = await fetch(uploadBase, { method: 'POST', body: fd });
            const json = await res.json();
            if (!res.ok || !json.success || !json.image) {
                throw new Error(json?.error || 'Upload failed');
            }
            setMetaImage(json.image);
            setMetaImageId(json.image_id || '');
        } catch (err: any) {
            setStatusMessage({ type: 'err', text: err.message || 'Cover upload failed' });
        } finally {
            setMetaUploading(false);
        }
    };

    const handleSaveThemeMeta = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canEdit || metaSaving) return;
        setMetaSaving(true);
        setStatusMessage(null);
        try {
            const nextTokens = {
                ...(themeMeta?.design_tokens || {}),
                primaryColor: metaPrimaryColor,
                secondaryColor: metaSecondaryColor,
                accentColor: metaAccentColor,
            };
            const finalStatus = themeMeta?.is_default ? 'published' : metaStatus;
            const res = await fetch(themeApiBase, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: metaName.trim(),
                    slug: metaSlug.trim() || undefined,
                    category: metaCategory.trim() || 'Academic',
                    description: metaDescription.trim() || null,
                    status: finalStatus,
                    is_published: finalStatus === 'published',
                    image: metaImage || null,
                    image_id: metaImageId || null,
                    design_tokens: nextTokens,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success || !json.theme) {
                throw new Error(json?.error || 'Failed to update theme settings');
            }
            setThemeMeta(json.theme);
            setMetaOriginalImageId(json.theme.cover_image_id || json.theme.image_id || '');
            setShowMetaModal(false);
            setStatusMessage({ type: 'ok', text: `Saved theme settings for "${json.theme.name}"` });
            runPreview(activeFile, files, previewParamSlug);
        } catch (err: any) {
            setStatusMessage({ type: 'err', text: err.message || 'Failed to update theme settings' });
        } finally {
            setMetaSaving(false);
        }
    };

    useEffect(() => {
        const key = `${apiBase}|${themeApiBase}`;
        if (loadOnceKeyRef.current === key) return;
        loadOnceKeyRef.current = key;
        loadFiles();
    }, [apiBase, themeApiBase, loadFiles]);

    const runPreview = useCallback(
        async (targetFile: ThemeFileRecord | null, allDraftFiles: ThemeFileRecord[], slugVal: string) => {
            if (!targetFile) {
                setPreviewHtml('');
                setPreviewCss('');
                return;
            }
            if (previewAbortRef.current) {
                previewAbortRef.current.abort();
            }
            const controller = new AbortController();
            previewAbortRef.current = controller;
            const reqSeq = ++previewSeqRef.current;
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
                    signal: controller.signal,
                    body: JSON.stringify({
                        action: 'preview',
                        file: previewTarget,
                        allFiles: allDraftFiles,
                        params: { slug: slugVal },
                    }),
                });
                const json = await res.json();
                if (previewSeqRef.current === reqSeq && res.ok && json.success) {
                    setPreviewHtml(String(json.html || ''));
                    setPreviewCss(String(json.css || ''));
                }
            } catch (err: any) {
                if (err?.name !== 'AbortError') {
                    // Ignore transient preview errors while typing
                }
            } finally {
                if (previewSeqRef.current === reqSeq) {
                    setPreviewLoading(false);
                }
            }
        },
        [apiBase]
    );

    useEffect(() => {
        if (loading || !activeFile) return;
        if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
        previewTimerRef.current = setTimeout(() => {
            runPreview(activeFile, files, previewParamSlug);
        }, 420);
        return () => {
            if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
        };
    }, [loading, activeFile, files, previewParamSlug, runPreview]);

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
        if (spec.api === 'home/notices/[slug]') {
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

        const normalizedPath = selectedCatalogApi.replace('/[slug]', '').replace(/^\/+/, '');
        const cleanApi = normalizedPath.startsWith('home/') || normalizedPath.startsWith('public/')
            ? `/api/${normalizedPath}`
            : `/api/public/${normalizedPath}`;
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

    const safeHex = (val: string, fallback: string) =>
        /^#[0-9a-fA-F]{3,8}$/.test(String(val || '').trim()) ? String(val).trim() : fallback;

    const srcDocHtml = useMemo(() => {
        const cleanBody = previewHtml || '<div style="padding:2rem;text-align:center;color:#64748b;">Select or edit a modular page file to preview live output.</div>';
        const pCol = safeHex(metaPrimaryColor, '#1E3A8A');
        const sCol = safeHex(metaSecondaryColor, '#0F172A');
        const aCol = safeHex(metaAccentColor, '#0284C7');
        return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
          *, *::before, *::after { box-sizing: border-box; }
          body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
          :root { --brand-primary: ${pCol}; --brand-secondary: ${sCol}; --brand-accent: ${aCol}; }
          ${previewCss}
        </style></head><body><div class="cricen-theme-root">${cleanBody}</div></body></html>`;
    }, [previewHtml, previewCss, metaPrimaryColor, metaSecondaryColor, metaAccentColor]);

    const previewWidthClass =
        viewport === 'mobile' ? 'w-[390px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

    return (
        <div className="min-h-screen flex flex-col bg-bg text-fg">
            {/* Top Toolbar */}
            <header className="min-h-14 py-2 px-3 sm:px-4 border-b border-border bg-surface flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                    <Link
                        href={backHref}
                        className="magic-btn-secondary px-2.5 py-1.5 text-xs font-medium"
                    >
                        <FiArrowLeft className="w-3.5 h-3.5" />
                        Back
                    </Link>
                    <div className="flex items-center gap-2 truncate">
                        <FiCode className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-sm font-semibold text-fg tracking-tight truncate">
                            {themeMeta?.name ? `${themeMeta.name}` : `Theme #${themeId}`}
                        </span>
                        <span className="hidden sm:inline-flex magic-pill magic-pill-primary text-[11px] font-medium">
                            {mode === 'developer' ? 'Base Blueprint' : 'Website Custom Theme'}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {statusMessage && (
                        <span
                            className={`text-xs px-2.5 py-1 rounded-md border ${
                                statusMessage.type === 'ok'
                                    ? 'bg-secondary-soft border-secondary-border text-secondary'
                                    : 'bg-primary-soft border-primary-border text-primary'
                            }`}
                        >
                            {statusMessage.text}
                        </span>
                    )}

                    {canEdit && (
                        <button
                            type="button"
                            onClick={openThemeInfoModal}
                            className="magic-btn-secondary px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                        >
                            <FiSliders className="w-3.5 h-3.5" />
                            Theme Info
                        </button>
                    )}

                    {onSwitchToVisual && (
                        <button
                            type="button"
                            onClick={onSwitchToVisual}
                            className="magic-btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer"
                        >
                            <FiLayout className="w-3.5 h-3.5" />
                            Visual Builder
                        </button>
                    )}

                    <div className="flex items-center bg-surface-muted rounded-lg p-0.5 border border-border">
                        <button
                            type="button"
                            onClick={() => setViewport('desktop')}
                            className={`p-1.5 rounded cursor-pointer transition-colors ${viewport === 'desktop' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`}
                            title="Desktop 100%"
                        >
                            <FiMonitor className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewport('tablet')}
                            className={`p-1.5 rounded cursor-pointer transition-colors ${viewport === 'tablet' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`}
                            title="Tablet 768px"
                        >
                            <FiTablet className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewport('mobile')}
                            className={`p-1.5 rounded cursor-pointer transition-colors ${viewport === 'mobile' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`}
                            title="Mobile 390px"
                        >
                            <FiSmartphone className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => runPreview(activeFile, files, previewParamSlug)}
                        className="magic-btn-secondary px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${previewLoading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>

                    {canEdit && activeFile && (
                        <button
                            type="button"
                            onClick={handleSaveActiveFile}
                            disabled={saving}
                            className="magic-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                            <FiSave className="w-3.5 h-3.5" />
                            {saving ? 'Saving...' : dirtyIds.has(activeFile.id) ? 'Save Changes *' : 'Save File'}
                        </button>
                    )}
                </div>
            </header>

            {/* Mobile / Tablet (< lg) Pane Switcher */}
            <div className="lg:hidden px-3 py-2 bg-bg-subtle border-b border-border flex items-center gap-1.5 shrink-0">
                {(['files', 'editor', 'preview'] as const).map((pane) => (
                    <button
                        key={pane}
                        type="button"
                        onClick={() => setMobilePane(pane)}
                        className={`flex-1 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer border transition-colors ${
                            mobilePane === pane
                                ? 'bg-primary text-light border-primary'
                                : 'bg-surface text-fg-muted border-border hover:text-fg'
                        }`}
                    >
                        {pane === 'files' ? `Files (${files.length})` : pane === 'editor' ? 'Code & Bindings' : 'Live Preview'}
                    </button>
                ))}
            </div>

            {/* Main 3-Pane IDE Body */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
                {/* LEFT: Folder Tree */}
                <aside className={`${mobilePane === 'files' ? 'flex' : 'hidden'} lg:flex lg:col-span-2 border-r border-border bg-bg-subtle flex-col min-h-[320px] lg:max-h-[calc(100vh-3.5rem)] overflow-y-auto`}>
                    <div className="p-3 border-b border-border flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                            Theme Files ({files.length})
                        </span>
                        {canEdit && (
                            <button
                                type="button"
                                onClick={() => setShowNewForm((s) => !s)}
                                className="magic-btn-primary px-2 py-1 text-[11px] font-semibold cursor-pointer"
                            >
                                <FiPlus className="w-3 h-3" />
                                New
                            </button>
                        )}
                    </div>

                    {showNewForm && canEdit && (
                        <form onSubmit={handleCreateFile} className="p-3 border-b border-border bg-surface space-y-2">
                            <select
                                value={newKind}
                                onChange={(e) => {
                                    const k = e.target.value as ModularFileKind;
                                    setNewKind(k);
                                    const grp = FOLDER_GROUPS.find((g) => g.kind === k);
                                    setNewFileName(k === 'style' ? 'custom.css' : `custom${grp?.ext || '.tpl'}`);
                                }}
                                className="input-style px-2 py-1.5 text-xs"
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
                                className="input-style px-2 py-1.5 text-xs"
                                required
                            />
                            {newKind === 'page' && (
                                <input
                                    type="text"
                                    value={newRoutePath}
                                    onChange={(e) => setNewRoutePath(e.target.value)}
                                    placeholder="Route e.g. /about"
                                    className="input-style px-2 py-1.5 text-xs"
                                />
                            )}
                            <div className="flex gap-1.5">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="magic-btn-primary flex-1 py-1.5 text-xs font-semibold cursor-pointer"
                                >
                                    Create
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowNewForm(false)}
                                    className="magic-btn-secondary px-2.5 py-1.5 text-xs cursor-pointer"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}

                    {loading ? (
                        <div className="p-4 text-xs text-fg-muted">Loading template tree...</div>
                    ) : (
                        <div className="p-2 space-y-3">
                            {FOLDER_GROUPS.map((group) => {
                                const groupFiles = files.filter(
                                    (f) => f.file_kind === group.kind || f.folder_path === group.folder
                                );
                                return (
                                    <div key={group.folder}>
                                        <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-fg-muted uppercase tracking-wide">
                                            <FiFolder className="w-3.5 h-3.5 text-secondary" />
                                            <span>{group.folder}/</span>
                                        </div>
                                        <div className="mt-1 space-y-0.5 pl-2">
                                            {groupFiles.length === 0 ? (
                                                <div className="px-2 py-1 text-[11px] text-fg-subtle italic">Empty</div>
                                            ) : (
                                                groupFiles.map((file) => {
                                                    const isSelected = Number(file.id) === Number(activeFileId);
                                                    const isDirty = dirtyIds.has(file.id);
                                                    return (
                                                        <div
                                                            key={file.id}
                                                            className={`group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                                                                isSelected
                                                                    ? 'bg-primary-soft text-primary border border-primary-border'
                                                                    : 'text-fg hover:bg-surface-hover border border-transparent'
                                                            }`}
                                                            onClick={() => setActiveFileId(file.id)}
                                                        >
                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                {file.file_kind === 'style' ? (
                                                                    <FiSliders className="w-3.5 h-3.5 text-secondary shrink-0" />
                                                                ) : (
                                                                    <FiFileText className="w-3.5 h-3.5 text-primary shrink-0" />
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
                                                                        className="px-1.5 py-0.5 rounded bg-primary text-[10px] text-light cursor-pointer"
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
                                                                        className="opacity-0 group-hover:opacity-100 p-0.5 text-fg-muted hover:text-primary cursor-pointer"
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
                <section className={`${mobilePane === 'editor' ? 'flex' : 'hidden'} lg:flex lg:col-span-5 border-r border-border flex-col min-h-[500px] lg:max-h-[calc(100vh-3.5rem)] bg-bg`}>
                    {activeFile ? (
                        <>
                            {/* Editor Sub-tabs */}
                            <div className="px-3 py-2 border-b border-border bg-surface flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setCenterTab('code')}
                                        className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                                            centerTab === 'code'
                                                ? 'bg-primary-soft text-primary border border-primary-border'
                                                : 'text-fg-muted hover:text-fg'
                                        }`}
                                    >
                                        <FiCode className="w-3.5 h-3.5" />
                                        Template Code
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCenterTab('bindings')}
                                        className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                                            centerTab === 'bindings'
                                                ? 'bg-primary-soft text-primary border border-primary-border'
                                                : 'text-fg-muted hover:text-fg'
                                        }`}
                                    >
                                        <FiDatabase className="w-3.5 h-3.5" />
                                        API Bindings ({(activeFile.data_bindings || []).length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCenterTab('meta')}
                                        className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                                            centerTab === 'meta'
                                                ? 'bg-primary-soft text-primary border border-primary-border'
                                                : 'text-fg-muted hover:text-fg'
                                        }`}
                                    >
                                        Route & SEO
                                    </button>
                                </div>

                                <span className="font-mono text-[11px] text-fg-muted">
                                    {activeFile.folder_path}/{activeFile.file_name}
                                </span>
                            </div>

                            {centerTab === 'code' && (
                                <div className="flex-1 flex flex-col min-h-0">
                                    <div className="px-3 py-1.5 bg-bg-subtle border-b border-border text-[11px] text-fg-muted flex items-center gap-2 flex-wrap">
                                        <FiZap className="w-3 h-3 text-primary shrink-0" />
                                        <span>Syntax:</span>
                                        <code className="text-primary">{'{{ variable }}'}</code>
                                        <code className="text-primary">{'{% include "partials/name.tpl" %}'}</code>
                                        <code className="text-primary">{'{% for x in items %}...{% endfor %}'}</code>
                                        <code className="text-primary">{'{% if cond %}...{% endif %}'}</code>
                                    </div>
                                    <textarea
                                        value={activeFile.content || ''}
                                        onChange={(e) => updateActiveFileField({ content: e.target.value })}
                                        readOnly={!canEdit}
                                        spellCheck={false}
                                        className="flex-1 w-full p-4 bg-bg text-fg font-mono text-[12.5px] leading-relaxed resize-none focus:outline-none"
                                    />
                                </div>
                            )}

                            {centerTab === 'bindings' && (
                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    <div className="space-y-2">
                                        <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                                            Active File Bindings
                                        </h3>
                                        {(activeFile.data_bindings || []).length === 0 ? (
                                            <div className="magic-card p-3 text-xs text-fg-muted">
                                                No API bindings attached to this file yet. Select an endpoint below to attach real data.
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                {(activeFile.data_bindings || []).map((b) => (
                                                    <div
                                                        key={b.as}
                                                        className="magic-card p-3 flex items-center justify-between gap-2"
                                                    >
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <code className="text-xs font-bold text-primary">
                                                                    {`{{ ${b.as} }}`}
                                                                </code>
                                                                <span className="magic-pill text-[11px]">
                                                                    {b.single ? 'Single Object' : 'List Array'}
                                                                </span>
                                                            </div>
                                                            <div className="text-[11px] text-fg-muted font-mono truncate mt-0.5">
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
                                                                className="px-2 py-1 rounded bg-primary-soft hover:bg-primary border border-primary-border text-[11px] text-primary hover:text-light transition-colors cursor-pointer"
                                                            >
                                                                Insert Snippet
                                                            </button>
                                                            {canEdit && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRemoveBinding(b.as)}
                                                                    className="p-1 rounded text-fg-muted hover:text-primary cursor-pointer"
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
                                        <div className="magic-card p-4 space-y-3">
                                            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
                                                Attach Data from API Catalog
                                            </h3>
                                            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                                                {MODULAR_API_CATALOG.map((spec) => (
                                                    <button
                                                        key={spec.api}
                                                        type="button"
                                                        onClick={() => handleCatalogSelect(spec)}
                                                        className={`text-left px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                                                            selectedCatalogApi === spec.api
                                                                ? 'bg-primary-soft border-primary-border text-primary'
                                                                : 'bg-bg-subtle border-border text-fg hover:border-border-hover'
                                                        }`}
                                                    >
                                                        <div className="font-semibold truncate">{spec.label}</div>
                                                        <div className="text-[10px] font-mono text-fg-muted truncate">
                                                            /api/[domain]/{spec.api}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                <div>
                                                    <label className="block text-[11px] text-fg-muted mb-1">
                                                        Template Variable Alias (as)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={newBindingAlias}
                                                        onChange={(e) => setNewBindingAlias(e.target.value)}
                                                        className="input-style px-2.5 py-1.5 text-xs font-mono"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] text-fg-muted mb-1">
                                                        Query Filters (e.g. limit=6&sort=desc)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={newBindingFiltersText}
                                                        onChange={(e) => setNewBindingFiltersText(e.target.value)}
                                                        className="input-style px-2.5 py-1.5 text-xs font-mono"
                                                    />
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between pt-1">
                                                <label className="inline-flex items-center gap-2 text-xs text-fg cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={newBindingSingle}
                                                        onChange={(e) => setNewBindingSingle(e.target.checked)}
                                                        className="accent-primary"
                                                    />
                                                    Return Single Object (not array)
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={handleAddBinding}
                                                    className="magic-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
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
                                            <label className="block text-[11px] text-fg-muted mb-1">File Name</label>
                                            <input
                                                type="text"
                                                value={activeFile.file_name}
                                                readOnly={!canEdit}
                                                onChange={(e) => updateActiveFileField({ file_name: e.target.value })}
                                                className="input-style px-2.5 py-1.5 text-xs font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] text-fg-muted mb-1">Folder Path</label>
                                            <input
                                                type="text"
                                                value={activeFile.folder_path}
                                                readOnly={!canEdit}
                                                onChange={(e) => updateActiveFileField({ folder_path: e.target.value })}
                                                className="input-style px-2.5 py-1.5 text-xs font-mono"
                                            />
                                        </div>
                                    </div>

                                    {activeFile.file_kind === 'page' && (
                                        <>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-[11px] text-fg-muted mb-1">
                                                        Route Path (supports [slug])
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={activeFile.route_path || ''}
                                                        readOnly={!canEdit}
                                                        onChange={(e) => updateActiveFileField({ route_path: e.target.value })}
                                                        placeholder="/notices or /notices/[slug]"
                                                        className="input-style px-2.5 py-1.5 text-xs font-mono"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] text-fg-muted mb-1">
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
                                                        className="input-style px-2.5 py-1.5 text-xs"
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
                                                <label className="inline-flex items-center gap-2 text-xs text-fg cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(activeFile.is_homepage)}
                                                        disabled={!canEdit}
                                                        onChange={(e) => updateActiveFileField({ is_homepage: e.target.checked })}
                                                        className="accent-primary"
                                                    />
                                                    Set as Homepage (/)
                                                </label>
                                                <label className="inline-flex items-center gap-2 text-xs text-fg cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={activeFile.is_published !== false}
                                                        disabled={!canEdit}
                                                        onChange={(e) => updateActiveFileField({ is_published: e.target.checked })}
                                                        className="accent-primary"
                                                    />
                                                    Published
                                                </label>
                                            </div>

                                            <div>
                                                <label className="block text-[11px] text-fg-muted mb-1">Meta Title</label>
                                                <input
                                                    type="text"
                                                    value={activeFile.meta_title || ''}
                                                    readOnly={!canEdit}
                                                    onChange={(e) => updateActiveFileField({ meta_title: e.target.value })}
                                                    className="input-style px-2.5 py-1.5 text-xs"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-[11px] text-fg-muted mb-1">Meta Description</label>
                                                <textarea
                                                    rows={3}
                                                    value={activeFile.meta_description || ''}
                                                    readOnly={!canEdit}
                                                    onChange={(e) => updateActiveFileField({ meta_description: e.target.value })}
                                                    className="input-style px-2.5 py-1.5 text-xs"
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="flex-1 flex items-center justify-center p-6 text-xs text-fg-muted">
                            Select a template or stylesheet file on the left, or click + New to start building your modular theme.
                        </div>
                    )}
                </section>

                {/* RIGHT: Live Preview Frame */}
                <section className={`${mobilePane === 'preview' ? 'flex' : 'hidden'} lg:flex lg:col-span-5 bg-bg-subtle flex-col min-h-[480px] lg:max-h-[calc(100vh-3.5rem)]`}>
                    <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2 bg-surface">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                            Live Isolated Preview
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] text-fg-muted">params.slug:</span>
                            <input
                                type="text"
                                value={previewParamSlug}
                                onChange={(e) => setPreviewParamSlug(e.target.value)}
                                className="input-style w-36 px-2 py-0.5 text-[11px] font-mono text-primary"
                            />
                        </div>
                    </div>

                    <div className="flex-1 p-3 overflow-auto flex justify-center bg-bg-subtle magic-dot-bg">
                        <div
                            className={`${previewWidthClass} max-w-full h-full min-h-[440px] bg-surface rounded-xl overflow-hidden shadow-2xl border border-border transition-all duration-200`}
                        >
                            <iframe
                                title="Modular Theme Live Preview"
                                srcDoc={srcDocHtml}
                                sandbox=""
                                className="w-full h-full min-h-[440px] border-0 bg-surface"
                            />
                        </div>
                    </div>
                </section>
            </div>

            {showMetaModal && (
                <div
                    role="dialog"
                    aria-modal="true"
                    className="fixed inset-0 z-50 bg-dark/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) closeThemeInfoModal();
                    }}
                >
                    <form
                        onSubmit={handleSaveThemeMeta}
                        className="w-full max-w-xl bg-surface border border-border rounded-xl overflow-hidden text-xs max-h-[90vh] flex flex-col"
                    >
                        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-bg-subtle">
                            <h2 className="text-sm font-semibold text-fg">
                                Theme Settings & Cloudinary Cover
                            </h2>
                            <button
                                type="button"
                                onClick={closeThemeInfoModal}
                                className="p-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg-muted cursor-pointer"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-5 space-y-3 overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-medium text-fg mb-1">Title *</label>
                                    <input
                                        type="text"
                                        required
                                        value={metaName}
                                        onChange={(e) => setMetaName(e.target.value)}
                                        className="input-style py-1.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-medium text-fg mb-1">Slug</label>
                                    <input
                                        type="text"
                                        value={metaSlug}
                                        onChange={(e) => setMetaSlug(e.target.value)}
                                        className="input-style py-1.5 text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-medium text-fg mb-1">Category</label>
                                    <input
                                        type="text"
                                        value={metaCategory}
                                        onChange={(e) => setMetaCategory(e.target.value)}
                                        className="input-style py-1.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-medium text-fg mb-1">Status</label>
                                    <select
                                        value={themeMeta?.is_default ? 'published' : metaStatus}
                                        disabled={Boolean(themeMeta?.is_default)}
                                        onChange={(e) => setMetaStatus(e.target.value as any)}
                                        className="input-style py-1.5 text-xs"
                                    >
                                        <option value="published">Published</option>
                                        <option value="draft">Draft</option>
                                        <option value="archived">Archived</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block font-medium text-fg mb-1">Description</label>
                                <textarea
                                    rows={2}
                                    value={metaDescription}
                                    onChange={(e) => setMetaDescription(e.target.value)}
                                    className="input-style py-1.5 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                                <label className="flex items-center gap-2">
                                    <span className="text-fg-muted">Primary</span>
                                    <input type="color" value={metaPrimaryColor} onChange={(e) => setMetaPrimaryColor(e.target.value)} className="w-7 h-7 rounded border border-border cursor-pointer" />
                                </label>
                                <label className="flex items-center gap-2">
                                    <span className="text-fg-muted">Secondary</span>
                                    <input type="color" value={metaSecondaryColor} onChange={(e) => setMetaSecondaryColor(e.target.value)} className="w-7 h-7 rounded border border-border cursor-pointer" />
                                </label>
                                <label className="flex items-center gap-2">
                                    <span className="text-fg-muted">Accent</span>
                                    <input type="color" value={metaAccentColor} onChange={(e) => setMetaAccentColor(e.target.value)} className="w-7 h-7 rounded border border-border cursor-pointer" />
                                </label>
                            </div>
                            <div className="space-y-2">
                                <span className="block font-medium text-fg">Cover Image (Cloudinary)</span>
                                {metaImage ? (
                                    <div className="flex items-center gap-3 p-2.5 rounded-lg border border-border bg-bg-subtle">
                                        <img src={metaImage} alt="Cover preview" className="w-24 h-16 object-cover rounded border border-border shrink-0" />
                                        <div className="flex-1 min-w-0 space-y-1.5">
                                            <div className="text-[11px] font-mono text-fg-muted truncate">{metaImageId || metaImage}</div>
                                            <div className="flex items-center gap-2">
                                                <label className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
                                                    <FiUploadCloud className="w-3.5 h-3.5" />
                                                    <span>{metaUploading ? 'Uploading...' : 'Replace'}</span>
                                                    <input
                                                        type="file"
                                                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                                        className="hidden"
                                                        disabled={metaUploading}
                                                        onChange={(e) => {
                                                            handleMetaCoverUpload(e.target.files?.[0] || null);
                                                            e.target.value = '';
                                                        }}
                                                    />
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setMetaImage('');
                                                        setMetaImageId('');
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-primary-border bg-primary-soft text-primary text-xs cursor-pointer"
                                                >
                                                    <FiTrash2 className="w-3 h-3" />
                                                    <span>Remove</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <label className="flex items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-border hover:border-primary text-fg-muted cursor-pointer bg-bg-subtle">
                                        <FiUploadCloud className="w-4 h-4 text-primary" />
                                        <span>{metaUploading ? 'Uploading...' : 'Upload Cover Image (Cloudinary)'}</span>
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                            className="hidden"
                                            disabled={metaUploading}
                                            onChange={(e) => {
                                                handleMetaCoverUpload(e.target.files?.[0] || null);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                )}
                            </div>
                        </div>
                        <div className="px-5 py-3 border-t border-border bg-bg-subtle flex justify-end gap-2">
                            <button type="button" onClick={closeThemeInfoModal} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                                Cancel
                            </button>
                            <button type="submit" disabled={metaSaving || metaUploading} className="magic-btn-primary px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50">
                                {metaSaving ? 'Saving...' : 'Save Settings'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
