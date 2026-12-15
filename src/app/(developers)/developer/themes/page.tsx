'use client';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { THEME_STARTER_BLUEPRINTS } from 'src/lib/themes/presets';
import { FiEdit3, FiGlobe, FiLayout, FiPlus, FiStar, FiTrash2 } from 'react-icons/fi';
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
    const [submitting, setSubmitting] = useState(false);

    const fetchThemes = async () => {
        try {
            setLoading(true);
            setError('');
            const res = await fetch('/api/marketing/developer/themes', { cache: 'no-store' });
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

    const handleCreateTheme = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canCreate || !newName.trim()) return;
        try {
            setSubmitting(true);
            setError('');
            const res = await fetch('/api/marketing/developer/themes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newName.trim(),
                    category: newCategory.trim() || 'Academic',
                    description: newDescription.trim(),
                    starterKey,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to create theme');
            setShowCreateForm(false);
            setNewName('');
            setNewDescription('');
            router.push(`/developer/themes/builder/${json.theme.id}`);
        } catch (err: any) {
            setError(err.message || 'Failed to create theme');
        } finally {
            setSubmitting(false);
        }
    };

    const handleTogglePublish = async (theme: any) => {
        if (!canEdit) return;
        try {
            setError('');
            const nextPublished = !theme.is_published;
            const res = await fetch(`/api/marketing/developer/themes/${theme.id}`, {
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
            const res = await fetch(`/api/marketing/developer/themes/${theme.id}`, {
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
            const res = await fetch(`/api/marketing/developer/themes?id=${theme.id}`, { method: 'DELETE' });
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
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 text-center text-xs space-y-2">
                <h2 className="text-sm font-semibold">{__t("Access Denied")}</h2>
                <p className="text-slate-500">{__t("You do not have permission to view or design platform themes.")}</p>
            </div>
        );
    }

    return (
        <div className="space-y-4 text-xs">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiLayout className="w-4 h-4 text-primary" />
                        <span>Custom Responsive Themes (Puck Studio)</span>
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {__t("Design multi-page responsive themes with custom Navbar, Footer, Sidebar, Cards, and Pages for tenant websites.")}</p>
                </div>

                {canCreate && (
                    <button
                        type="button"
                        onClick={() => setShowCreateForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium cursor-pointer"
                    >
                        <FiPlus className="w-3.5 h-3.5" />
                        <span>{showCreateForm ? 'Close Form' : 'New Custom Theme'}</span>
                    </button>
                )}
            </div>

            {(error || feedback) && (
                <div className={`p-3 rounded border flex items-center justify-between ${
                    error ? 'bg-secondary/10 border-secondary/25 text-secondary' : 'bg-primary/10 border-primary/25 text-primary'
                }`}>
                    <span>{error || feedback}</span>
                    <button type="button" onClick={() => { setError(''); setFeedback(''); }} className="underline cursor-pointer">
                        {__t("Dismiss")}</button>
                </div>
            )}

            {/* Inline Create Form (No Popup Modals) */}
            {showCreateForm && canCreate && (
                <form onSubmit={handleCreateTheme} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Create New Responsive Theme")}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Theme Name")}{" *"}</label>
                            <input
                                type="text"
                                required
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="e.g. Oxford Academic Horizon"
                                className="w-full border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 bg-white dark:bg-slate-950"
                            />
                        </div>
                        <div>
                            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Category")}</label>
                            <input
                                type="text"
                                value={newCategory}
                                onChange={(e) => setNewCategory(e.target.value)}
                                placeholder={__t("University, School, Coaching...")}
                                className="w-full border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 bg-white dark:bg-slate-950"
                            />
                        </div>
                        <div>
                            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Starter Blueprint")}</label>
                            <select
                                value={starterKey}
                                onChange={(e) => setStarterKey(e.target.value)}
                                className="w-full border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 bg-white dark:bg-slate-950"
                            >
                                <option value="default">Copy of DB Default Theme (Recommended)</option>
                                {THEME_STARTER_BLUEPRINTS.map((bp) => (
                                    <option key={bp.key} value={bp.key}>{bp.label} {__t("Preset")}</option>
                                ))}
                                <option value="blank">{__t("Blank Responsive Canvas")}</option>
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Description")}</label>
                        <textarea
                            rows={2}
                            value={newDescription}
                            onChange={(e) => setNewDescription(e.target.value)}
                            placeholder={__t("Describe the layout, card style, and intended institutions...")}
                            className="w-full border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 bg-white dark:bg-slate-950"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowCreateForm(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
                            {__t("Cancel")}</button>
                        <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded bg-primary hover:bg-primary text-white font-semibold cursor-pointer disabled:opacity-50">
                            {submitting ? 'Creating...' : 'Create & Open Puck Studio'}
                        </button>
                    </div>
                </form>
            )}

            {/* Filters */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                    {['ALL', 'PUBLISHED', 'DRAFT'].map((st) => (
                        <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                                statusFilter === st
                                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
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
                    className="border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 bg-white dark:bg-slate-950 w-60"
                />
            </div>

            {/* Themes Grid */}
            {filteredThemes.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-10 text-center text-slate-500 space-y-2">
                    <p className="font-medium text-slate-700 dark:text-slate-300">{__t("No themes found.")}</p>
                    <p>{__t("Create your first responsive Puck theme using the button above.")}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredThemes.map((t) => {
                        const tokens = t.design_tokens || {};
                        const cards = t.card_styles || {};
                        return (
                            <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col justify-between gap-4">
                                <div className="space-y-2.5">
                                    <div className="h-24 rounded border border-slate-200 dark:border-slate-700 p-3 flex flex-col justify-between text-white" style={{ background: `linear-gradient(135deg, ${tokens.primaryColor || '#1e40af'}, ${tokens.secondaryColor || '#0f172a'})` }}>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-black/25">
                                                {t.category || 'Academic'}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                {t.is_default && (
                                                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-primary text-white">
                                                        {__t("Default")}</span>
                                                )}
                                                <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${t.is_published ? 'bg-primary text-white' : 'bg-secondary/90 text-slate-950'}`}>
                                                    {t.is_published ? 'Published' : 'Draft'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="font-semibold text-sm truncate">{t.name}</div>
                                    </div>

                                    <p className="text-slate-600 dark:text-slate-400 line-clamp-2 min-h-[2rem]">
                                        {t.description || 'Responsive Puck theme with navbar, footer, sidebar, cards, and pages.'}
                                    </p>

                                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                            {__t("Pages")}{":"}{' '}{t.pages_count ?? 0}
                                        </span>
                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                            {__t("Card")}{":"}{' '}{cards.variant || 'elevated'}
                                        </span>
                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                            /{t.slug}
                                        </span>
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                                    <Link
                                        href={`/developer/themes/builder/${t.id}`}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary text-white font-semibold"
                                    >
                                        <FiEdit3 className="w-3.5 h-3.5" />
                                        <span>{__t("Open Puck Studio")}</span>
                                    </Link>

                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {canEdit && !t.is_default && (
                                            <button
                                                type="button"
                                                onClick={() => handleSetDefault(t)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-primary/40 text-primary bg-primary/10 hover:bg-primary/10 text-xs font-medium cursor-pointer"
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
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-medium ${
                                                    t.is_default
                                                        ? 'border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed'
                                                        : t.is_published
                                                            ? 'border-secondary/40 text-secondary bg-secondary/10 cursor-pointer'
                                                            : 'border-primary/40 text-primary bg-primary/10 cursor-pointer'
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
                                                className="p-1.5 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 cursor-pointer"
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
        </div>
    );
}
