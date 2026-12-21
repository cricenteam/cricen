'use client';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { THEME_STARTER_BLUEPRINTS } from 'src/lib/themes/presets';
import { FiEdit2, FiEdit3, FiGlobe, FiImage, FiLayout, FiPlus, FiStar, FiTrash2, FiUploadCloud, FiX } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function getModulePermissions(user: any, moduleKey: string | string[]) {
    if (!user) return { canView: false, canCreate: false, canEdit: false, canDelete: false };
    const isOwner = Number(user.id) === 1 || String(user.email || '').toLowerCase() === 'tanvir004006@gmail.com';
    if (isOwner) return { canView: true, canCreate: true, canEdit: true, canDelete: true };
    const keys = Array.isArray(moduleKey) ? moduleKey : [moduleKey];
    for (const k of keys) {
        const p = user.permissionsMap?.[k];
        if (p) {
            return {
                canView: Boolean(p.can_view),
                canCreate: Boolean(p.can_create),
                canEdit: Boolean(p.can_edit),
                canDelete: Boolean(p.can_delete),
            };
        }
    }
    const perms = (user.permissions || []).map((x: any) => String(x).toLowerCase().trim());
    const found = keys.some((k) => perms.includes(k.toLowerCase()));
    return found
        ? { canView: true, canCreate: true, canEdit: true, canDelete: true }
        : { canView: false, canCreate: false, canEdit: false, canDelete: false };
}

export default function DeveloperThemesPage() {
  const { t: __t } = useTranslation('common');
    const { user } = useContext<any>(Context) || {};
    const { canView, canCreate, canEdit, canDelete } = getModulePermissions(user, ['themes', 'theme']);
    const router = useRouter();

    const [themes, setThemes] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [feedback, setFeedback] = useState('');
    const [error, setError] = useState('');

    // Inline create form (no popup modal)
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newName, setNewName] = useState('');
    const [newCategory, setNewCategory] = useState('Academic');
    const [newDescription, setNewDescription] = useState('');
    const [starterKey, setStarterKey] = useState('default');
    const [newImage, setNewImage] = useState('');
    const [newImageId, setNewImageId] = useState('');
    const [uploadingCover, setUploadingCover] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Edit Theme Info Modal state
    const [editingTheme, setEditingTheme] = useState<any | null>(null);
    const [editName, setEditName] = useState('');
    const [editSlug, setEditSlug] = useState('');
    const [editCategory, setEditCategory] = useState('Academic');
    const [editDescription, setEditDescription] = useState('');
    const [editStatus, setEditStatus] = useState<'draft' | 'published' | 'archived'>('draft');
    const [editIsActive, setEditIsActive] = useState(true);
    const [editIsFeatured, setEditIsFeatured] = useState(false);
    const [editImage, setEditImage] = useState('');
    const [editImageId, setEditImageId] = useState('');
    const [editOriginalImageId, setEditOriginalImageId] = useState('');
    const [editUploading, setEditUploading] = useState(false);
    const [editSaving, setEditSaving] = useState(false);

    const fetchThemes = async () => {
        try {
            setLoading(true);
            setError('');
            const res = await fetch('/api/developer/themes', { cache: 'no-store' });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json?.error || 'Failed to load themes');
            }
            setThemes(json.themes || []);
        } catch (err: any) {
            setError(err.message || 'Failed to load themes');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (canView) fetchThemes();
        else setLoading(false);
    }, [canView]);

    const filteredThemes = useMemo(() => {
        return themes.filter((t) => {
            if (statusFilter !== 'ALL' && String(t.status || '').toUpperCase() !== statusFilter) return false;
            if (searchTerm.trim()) {
                const q = searchTerm.toLowerCase().trim();
                return (
                    String(t.name || '').toLowerCase().includes(q) ||
                    String(t.slug || '').toLowerCase().includes(q) ||
                    String(t.category || '').toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [themes, statusFilter, searchTerm]);

    const handleCoverUpload = async (file: File | null) => {
        if (!file) return;
        try {
            setUploadingCover(true);
            setError('');
            const fd = new FormData();
            fd.append('file', file);
            if (newImageId) fd.append('old_image_id', newImageId);
            const res = await fetch('/api/developer/themes/upload', {
                method: 'POST',
                body: fd,
            });
            const json = await res.json();
            if (!res.ok || !json.success || !json.image || !json.image_id) {
                throw new Error(json?.error || 'Failed to upload theme cover image');
            }
            setNewImage(json.image);
            setNewImageId(json.image_id);
        } catch (err: any) {
            setError(err.message || 'Cover image upload failed');
        } finally {
            setUploadingCover(false);
        }
    };

    const handleClearCover = async () => {
        if (newImageId) {
            fetch(`/api/developer/themes/upload?image_id=${encodeURIComponent(newImageId)}`, {
                method: 'DELETE',
            }).catch(() => {});
        }
        setNewImage('');
        setNewImageId('');
    };

    const handleCreateTheme = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canCreate || !newName.trim()) return;
        if (!newImage || !newImageId) {
            setError(__t('Please upload a cover image to Cloudinary before creating a theme.'));
            return;
        }
        try {
            setSubmitting(true);
            setError('');
            const res = await fetch('/api/developer/themes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newName.trim(),
                    category: newCategory.trim() || 'Academic',
                    description: newDescription.trim(),
                    starterKey,
                    image: newImage,
                    image_id: newImageId,
                    preview_image: newImage,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to create theme');
            setShowCreateForm(false);
            setNewName('');
            setNewDescription('');
            setNewImage('');
            setNewImageId('');
            router.push(`/developer/themes/builder/${json.theme.id}`);
        } catch (err: any) {
            setError(err.message || 'Failed to create theme');
        } finally {
            setSubmitting(false);
        }
    };

    const openEditModal = (theme: any) => {
        setError('');
        setEditingTheme(theme);
        setEditName(theme.name || '');
        setEditSlug(theme.slug || '');
        setEditCategory(theme.category || 'Academic');
        setEditDescription(theme.description || '');
        setEditStatus(theme.status || (theme.is_published ? 'published' : 'draft'));
        setEditIsActive(theme.is_active !== false);
        setEditIsFeatured(Boolean(theme.is_featured));
        const img = theme.cover_image || theme.image || theme.preview_image || '';
        const imgId = theme.cover_image_id || theme.image_id || '';
        setEditImage(img);
        setEditImageId(imgId);
        setEditOriginalImageId(imgId);
    };

    const closeEditModal = () => {
        if (editImageId && editImageId !== editOriginalImageId) {
            fetch(`/api/developer/themes/upload?image_id=${encodeURIComponent(editImageId)}`, {
                method: 'DELETE',
            }).catch(() => {});
        }
        setEditingTheme(null);
    };

    const handleEditModalUpload = async (file: File | null) => {
        if (!file) return;
        try {
            setEditUploading(true);
            setError('');
            const fd = new FormData();
            fd.append('file', file);
            if (editImageId && editImageId !== editOriginalImageId) {
                fd.append('old_image_id', editImageId);
            }
            const res = await fetch('/api/developer/themes/upload', {
                method: 'POST',
                body: fd,
            });
            const json = await res.json();
            if (!res.ok || !json.success || !json.image || !json.image_id) {
                throw new Error(json?.error || 'Failed to upload theme cover image');
            }
            setEditImage(json.image);
            setEditImageId(json.image_id);
        } catch (err: any) {
            setError(err.message || 'Cover image upload failed');
        } finally {
            setEditUploading(false);
        }
    };

    const handleEditModalRemoveImage = () => {
        if (editImageId && editImageId !== editOriginalImageId) {
            fetch(`/api/developer/themes/upload?image_id=${encodeURIComponent(editImageId)}`, {
                method: 'DELETE',
            }).catch(() => {});
        }
        setEditImage('');
        setEditImageId('');
    };

    const handleSaveEditModal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTheme || !canEdit) return;
        if (!editName.trim()) {
            setError(__t('Theme title is required.'));
            return;
        }
        try {
            setEditSaving(true);
            setError('');
            const finalStatus = editingTheme.is_default ? 'published' : editStatus;
            const res = await fetch(`/api/developer/themes/${editingTheme.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: editName.trim(),
                    slug: editSlug.trim() || undefined,
                    category: editCategory.trim() || 'Academic',
                    description: editDescription.trim() || null,
                    status: finalStatus,
                    is_published: finalStatus === 'published',
                    is_active: editingTheme.is_default ? true : editIsActive,
                    is_featured: editIsFeatured,
                    image: editImage || null,
                    image_id: editImageId || null,
                    preview_image: editImage || null,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success || !json.theme) {
                throw new Error(json?.error || 'Failed to update theme info');
            }
            setThemes((prev) => prev.map((item) => (Number(item.id) === Number(json.theme.id) ? json.theme : item)));
            setFeedback(`Updated theme "${json.theme.name}".`);
            setEditingTheme(null);
        } catch (err: any) {
            setError(err.message || 'Failed to update theme');
        } finally {
            setEditSaving(false);
        }
    };

    useEffect(() => {
        if (!editingTheme) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closeEditModal();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [editingTheme, editImageId, editOriginalImageId]);

    const handleTogglePublish = async (theme: any) => {
        if (!canEdit) return;
        try {
            setError('');
            const nextPublished = !theme.is_published;
            const res = await fetch(`/api/developer/themes/${theme.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    is_published: nextPublished,
                    status: nextPublished ? 'published' : 'draft',
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to update status');
            setThemes((prev) => prev.map((t) => (t.id === theme.id ? json.theme : t)));
            setFeedback(`Theme "${theme.name}" is now ${nextPublished ? 'Published' : 'Draft'}.`);
        } catch (err: any) {
            setError(err.message || 'Status update failed');
        }
    };

    const handleSetDefault = async (theme: any) => {
        if (!canEdit || theme.is_default) return;
        try {
            setError('');
            const res = await fetch(`/api/developer/themes/${theme.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    is_default: true,
                    is_published: true,
                    status: 'published',
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to set default theme');
            await fetchThemes();
            setFeedback(`Theme "${theme.name}" is now the active DB Default Theme.`);
        } catch (err: any) {
            setError(err.message || 'Set default failed');
        }
    };

    const handleDelete = async (theme: any) => {
        if (!canDelete) return;
        try {
            setError('');
            const res = await fetch(`/api/developer/themes?id=${theme.id}`, { method: 'DELETE' });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to delete theme');
            setThemes((prev) => prev.filter((t) => t.id !== theme.id));
            setFeedback(`Deleted theme "${theme.name}".`);
        } catch (err: any) {
            setError(err.message || 'Delete failed');
        }
    };

    if (loading) return <LoadingScreen label="Loading themes..." />;

    if (!canView) {
        return (
            <div className="magic-card p-6 text-center text-xs space-y-2">
                <h2 className="text-sm font-semibold text-fg">{__t("Access Denied")}</h2>
                <p className="text-fg-muted">{__t("You do not have permission to view or design platform themes.")}</p>
            </div>
        );
    }

    return (
        <div className="space-y-4 text-xs">
            <div className="magic-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="magic-pill magic-pill-primary">
                            <FiLayout className="w-3 h-3" />
                            <span>Puck Studio</span>
                        </span>
                        <span className="magic-pill tabular-nums">{themes.length} Themes</span>
                    </div>
                    <h1 className="text-base font-semibold text-fg tracking-tight flex items-center gap-2">
                        <span>Custom Responsive Themes (Puck Studio)</span>
                    </h1>
                    <p className="text-fg-muted mt-0.5">
                        {__t("Design multi-page responsive themes with custom Navbar, Footer, Sidebar, Cards, and Pages for tenant websites.")}</p>
                </div>

                {canCreate && (
                    <button
                        type="button"
                        onClick={() => setShowCreateForm((v) => !v)}
                        className="magic-btn-primary text-xs cursor-pointer"
                    >
                        <FiPlus className="w-3.5 h-3.5" />
                        <span>{showCreateForm ? 'Close Form' : 'New Custom Theme'}</span>
                    </button>
                )}
            </div>

            {(error || feedback) && (
                <div className={`p-3 rounded-lg border flex items-center justify-between ${
                    error ? 'bg-primary-soft border-primary-border text-primary' : 'bg-secondary-soft border-secondary-border text-secondary'
                }`}>
                    <span>{error || feedback}</span>
                    <button type="button" onClick={() => { setError(''); setFeedback(''); }} className="underline cursor-pointer">
                        {__t("Dismiss")}</button>
                </div>
            )}

            {/* Inline Create Form (No Popup Modals) */}
            {showCreateForm && canCreate && (
                <form onSubmit={handleCreateTheme} className="magic-card p-5 space-y-3">
                    <h2 className="text-sm font-semibold text-fg tracking-tight">{__t("Create New Responsive Theme")}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className="block font-medium text-fg mb-1">{__t("Theme Name")}{" *"}</label>
                            <input
                                type="text"
                                required
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="e.g. Oxford Academic Horizon"
                                className="input-style py-1.5 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block font-medium text-fg mb-1">{__t("Category")}</label>
                            <input
                                type="text"
                                value={newCategory}
                                onChange={(e) => setNewCategory(e.target.value)}
                                placeholder={__t("University, School, Coaching...")}
                                className="input-style py-1.5 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block font-medium text-fg mb-1">{__t("Starter Blueprint")}</label>
                            <select
                                value={starterKey}
                                onChange={(e) => setStarterKey(e.target.value)}
                                className="input-style py-1.5 text-xs"
                            >
                                <option value="default">Copy of DB Default Theme (Recommended)</option>
                                {THEME_STARTER_BLUEPRINTS.map((bp) => (
                                    <option key={bp.key} value={bp.key}>{bp.label} {__t("Preset")}</option>
                                ))}
                                <option value="blank">{__t("Blank Responsive Canvas")}</option>
                            </select>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                        <div>
                            <label className="block font-medium text-fg mb-1">{__t("Description")}</label>
                            <textarea
                                rows={3}
                                value={newDescription}
                                onChange={(e) => setNewDescription(e.target.value)}
                                placeholder={__t("Describe the layout, card style, and intended institutions...")}
                                className="input-style py-1.5 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block font-medium text-fg mb-1">
                                {__t("Cover Image (Cloudinary)")} <span className="text-primary">*</span>
                            </label>
                            {newImage ? (
                                <div className="flex items-center gap-3 p-2 rounded-lg border border-border bg-bg-subtle">
                                    <img
                                        src={newImage}
                                        alt="Theme cover preview"
                                        className="w-24 h-16 object-cover rounded border border-border shrink-0"
                                    />
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="text-[11px] font-mono text-fg-muted truncate">{newImageId}</div>
                                        <div className="flex items-center gap-2">
                                            <label className="magic-btn-secondary px-2 py-1 text-xs cursor-pointer">
                                                {uploadingCover ? __t('Uploading...') : __t('Replace')}
                                                <input
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                                    className="hidden"
                                                    disabled={uploadingCover}
                                                    onChange={(e) => handleCoverUpload(e.target.files?.[0] || null)}
                                                />
                                            </label>
                                            <button
                                                type="button"
                                                onClick={handleClearCover}
                                                className="px-2 py-1 rounded border border-primary-border bg-primary-soft text-primary cursor-pointer"
                                            >
                                                {__t("Remove")}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <label className="flex items-center justify-center gap-2 p-4 rounded-lg border-2 border-dashed border-border hover:border-primary text-fg-muted cursor-pointer bg-bg-subtle transition-colors">
                                    {uploadingCover ? (
                                        <span>{__t("Uploading cover image to Cloudinary...")}</span>
                                    ) : (
                                        <>
                                            <FiUploadCloud className="w-4 h-4 text-primary" />
                                            <span>{__t("Upload Theme Cover Image (PNG, JPG, WEBP)")}</span>
                                        </>
                                    )}
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                        className="hidden"
                                        disabled={uploadingCover}
                                        onChange={(e) => handleCoverUpload(e.target.files?.[0] || null)}
                                    />
                                </label>
                            )}
                        </div>
                    </div>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowCreateForm(false)} className="magic-btn-secondary text-xs cursor-pointer">
                            {__t("Cancel")}</button>
                        <button type="submit" disabled={submitting || uploadingCover || !newImage || !newImageId} className="magic-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-50">
                            {submitting ? 'Creating...' : 'Create & Open Puck Studio'}
                        </button>
                    </div>
                </form>
            )}

            {/* Filters */}
            <div className="magic-card p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                    {['ALL', 'PUBLISHED', 'DRAFT'].map((st) => (
                        <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                statusFilter === st
                                    ? 'bg-primary text-light'
                                    : 'bg-surface-muted text-fg-muted hover:text-fg'
                            }`}
                        >
                            {st}
                        </button>
                    ))}
                </div>
                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={__t("Search themes...")}
                    className="input-style py-1.5 w-60 text-xs"
                />
            </div>

            {/* Themes Grid */}
            {filteredThemes.length === 0 ? (
                <div className="magic-card p-10 text-center text-fg-muted space-y-2">
                    <p className="font-medium text-fg">{__t("No themes found.")}</p>
                    <p>{__t("Create your first responsive Puck theme using the button above.")}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredThemes.map((t) => {
                        const tokens = t.design_tokens || {};
                        const cards = t.card_styles || {};
                        return (
                            <div key={t.id} className="magic-card p-4 flex flex-col justify-between gap-4">
                                <div className="space-y-2.5">
                                    <div
                                        className="relative h-36 rounded-lg overflow-hidden border border-border p-3 flex flex-col justify-between text-light"
                                        style={{ background: `linear-gradient(135deg, ${tokens.primaryColor || '#A6192E'}, ${tokens.secondaryColor || '#279989'})` }}
                                    >
                                        {(t.image || t.preview_image) && (
                                            <>
                                                <img
                                                    src={t.image || t.preview_image}
                                                    alt={t.name}
                                                    className="absolute inset-0 w-full h-full object-cover"
                                                />
                                                <div className="absolute inset-0 bg-gradient-to-t from-dark/80 via-dark/35 to-dark/45" />
                                            </>
                                        )}
                                        <div className="relative z-10 flex items-center justify-between gap-2">
                                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-dark/55 backdrop-blur-xs text-light">
                                                {t.category || 'Academic'}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                {t.is_default && (
                                                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-primary text-light">
                                                        {__t("Default")}</span>
                                                )}
                                                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${t.is_published ? 'bg-secondary text-light' : 'bg-surface-muted text-fg'}`}>
                                                    {t.is_published ? 'Published' : 'Draft'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="relative z-10 flex items-center justify-between gap-2">
                                            <div className="font-semibold text-sm truncate text-light">{t.name}</div>
                                            {!(t.image || t.preview_image) && (
                                                <FiImage className="w-3.5 h-3.5 text-light/70 shrink-0" title={__t("No cover image")} />
                                            )}
                                        </div>
                                    </div>

                                    <p className="text-fg-muted line-clamp-2 min-h-[2rem]">
                                        {t.description || 'Responsive Puck theme with navbar, footer, sidebar, cards, and pages.'}
                                    </p>

                                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                                        <span className="magic-pill tabular-nums">
                                            {__t("Pages")}{":"}{' '}{t.pages_count ?? 0}
                                        </span>
                                        <span className="magic-pill">
                                            {__t("Card")}{":"}{' '}{cards.variant || 'elevated'}
                                        </span>
                                        <span className="magic-pill">
                                            /{t.slug}
                                        </span>
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <Link
                                            href={`/developer/themes/builder/${t.id}`}
                                            className="magic-btn-primary px-3 py-1.5 text-xs font-semibold"
                                        >
                                            <FiEdit3 className="w-3.5 h-3.5" />
                                            <span>{__t("Open Editor")}</span>
                                        </Link>
                                        <Link
                                            href={`/developer/themes/builder/${t.id}?editor=visual`}
                                            className="magic-btn-secondary px-2.5 py-1.5 text-xs font-medium"
                                            title={__t("Open Visual Puck Studio")}
                                        >
                                            <FiLayout className="w-3.5 h-3.5" />
                                            <span>{__t("Puck")}</span>
                                        </Link>
                                    </div>

                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {canEdit && (
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(t)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg text-xs font-medium cursor-pointer transition-colors"
                                                title={__t("Edit Theme Info & Cover Image")}
                                            >
                                                <FiEdit2 className="w-3 h-3" />
                                                <span>{__t("Edit Info")}</span>
                                            </button>
                                        )}
                                        {canEdit && !t.is_default && (
                                            <button
                                                type="button"
                                                onClick={() => handleSetDefault(t)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-primary-border text-primary bg-primary-soft hover:bg-primary hover:text-light text-xs font-medium cursor-pointer transition-colors"
                                                title={__t("Mark as Single Default Theme in DB")}
                                            >
                                                <FiStar className="w-3 h-3" />
                                                <span>{__t("Set Default")}</span>
                                            </button>
                                        )}
                                        {canEdit && (
                                            <button
                                                type="button"
                                                onClick={() => handleTogglePublish(t)}
                                                disabled={Boolean(t.is_default)}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                                                    t.is_default
                                                        ? 'border-border text-fg-subtle bg-surface-muted cursor-not-allowed'
                                                        : t.is_published
                                                            ? 'border-secondary-border text-secondary bg-secondary-soft cursor-pointer'
                                                            : 'border-primary-border text-primary bg-primary-soft cursor-pointer'
                                                }`}
                                            >
                                                <FiGlobe className="w-3 h-3" />
                                                <span>{t.is_published ? 'Unpublish' : 'Publish'}</span>
                                            </button>
                                        )}
                                        {canDelete && !t.is_default && (
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(t)}
                                                className="p-1.5 rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light cursor-pointer transition-colors"
                                                title={__t("Delete Theme")}
                                            >
                                                <FiTrash2 className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Edit Theme Info Popup Modal */}
            {editingTheme && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={__t('Update Theme Information')}
                    className="fixed inset-0 z-50 bg-dark/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) closeEditModal();
                    }}
                >
                    <form
                        onSubmit={handleSaveEditModal}
                        className="w-full max-w-2xl bg-surface border border-border rounded-xl overflow-hidden text-xs max-h-[90vh] flex flex-col"
                    >
                        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-bg-subtle">
                            <div>
                                <h2 className="text-sm font-semibold text-fg">
                                    {__t('Update Theme Info')}: {editingTheme.name}
                                </h2>
                                <p className="text-[11px] text-fg-muted">
                                    {__t('Edit theme title, slug, category, description, status, and Cloudinary cover image.')}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeEditModal}
                                className="p-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg-muted hover:text-fg cursor-pointer"
                                aria-label={__t('Close')}
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-medium text-fg mb-1">
                                        {__t('Theme Title')} <span className="text-primary">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                        className="input-style py-1.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-medium text-fg mb-1">{__t('Slug')}</label>
                                    <input
                                        type="text"
                                        value={editSlug}
                                        onChange={(e) => setEditSlug(e.target.value)}
                                        placeholder="auto-generated-slug"
                                        className="input-style py-1.5 text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block font-medium text-fg mb-1">{__t('Category')}</label>
                                    <input
                                        type="text"
                                        value={editCategory}
                                        onChange={(e) => setEditCategory(e.target.value)}
                                        placeholder={__t('School & College, University, Coaching...')}
                                        className="input-style py-1.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block font-medium text-fg mb-1">{__t('Status')}</label>
                                    <select
                                        value={editingTheme.is_default ? 'published' : editStatus}
                                        disabled={Boolean(editingTheme.is_default)}
                                        onChange={(e) => setEditStatus(e.target.value as any)}
                                        className="input-style py-1.5 text-xs disabled:opacity-60"
                                    >
                                        <option value="published">{__t('Published')}</option>
                                        <option value="draft">{__t('Draft')}</option>
                                        <option value="archived">{__t('Archived')}</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block font-medium text-fg mb-1">{__t('Description')}</label>
                                <textarea
                                    rows={3}
                                    value={editDescription}
                                    onChange={(e) => setEditDescription(e.target.value)}
                                    placeholder={__t('Describe the visual theme, layout blocks, and target institutions...')}
                                    className="input-style py-1.5 text-xs"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="block font-medium text-fg">
                                    {__t('Theme Cover Image (Cloudinary)')}
                                </label>
                                {editImage ? (
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg border border-border bg-bg-subtle">
                                        <img
                                            src={editImage}
                                            alt={editName || 'Theme cover'}
                                            className="w-32 h-20 object-cover rounded border border-border shrink-0"
                                        />
                                        <div className="min-w-0 flex-1 space-y-2">
                                            <div className="text-[11px] font-mono text-fg-muted truncate">
                                                {editImageId || editImage}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <label className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
                                                    <FiUploadCloud className="w-3.5 h-3.5" />
                                                    <span>{editUploading ? __t('Uploading...') : __t('Replace Image')}</span>
                                                    <input
                                                        type="file"
                                                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                                        className="hidden"
                                                        disabled={editUploading}
                                                        onChange={(e) => {
                                                            handleEditModalUpload(e.target.files?.[0] || null);
                                                            e.target.value = '';
                                                        }}
                                                    />
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={handleEditModalRemoveImage}
                                                    disabled={editUploading}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light text-xs font-medium cursor-pointer transition-colors"
                                                >
                                                    <FiTrash2 className="w-3 h-3" />
                                                    <span>{__t('Remove Image')}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <label className="flex items-center justify-center gap-2 p-5 rounded-lg border-2 border-dashed border-border hover:border-primary text-fg-muted cursor-pointer bg-bg-subtle transition-colors">
                                        {editUploading ? (
                                            <span>{__t('Uploading cover image to Cloudinary...')}</span>
                                        ) : (
                                            <>
                                                <FiUploadCloud className="w-4 h-4 text-primary" />
                                                <span>{__t('Upload Theme Cover Image to Cloudinary (PNG, JPG, WEBP)')}</span>
                                            </>
                                        )}
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                            className="hidden"
                                            disabled={editUploading}
                                            onChange={(e) => {
                                                handleEditModalUpload(e.target.files?.[0] || null);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-5 pt-1">
                                <label className="inline-flex items-center gap-2 text-xs font-medium text-fg cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={editingTheme.is_default ? true : editIsActive}
                                        disabled={Boolean(editingTheme.is_default)}
                                        onChange={(e) => setEditIsActive(e.target.checked)}
                                    />
                                    <span>{__t('Active Theme')}</span>
                                </label>
                                <label className="inline-flex items-center gap-2 text-xs font-medium text-fg cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={editIsFeatured}
                                        onChange={(e) => setEditIsFeatured(e.target.checked)}
                                    />
                                    <span>{__t('Featured in Gallery')}</span>
                                </label>
                            </div>
                        </div>

                        <div className="px-5 py-3 border-t border-border bg-bg-subtle flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={closeEditModal}
                                className="magic-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
                            >
                                {__t('Cancel')}
                            </button>
                            <button
                                type="submit"
                                disabled={editSaving || editUploading}
                                className="magic-btn-primary px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                                {editSaving ? __t('Saving...') : __t('Save Changes')}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
