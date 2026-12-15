'use client';
import { useState, useEffect, useContext, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperUpdatesPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const [updates, setUpdates] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [isEditorOpen, setIsEditorOpen] = useState<any>(false);
    const [editingUpdate, setEditingUpdate] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        version: '',
        title: '',
        release_date: new Date().toISOString().split('T')[0],
        description: '',
        changelog: '',
        is_published: true,
        notify_creators: true,
    });
    const [submitting, setSubmitting] = useState<any>(false);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [feedback, setFeedback] = useState<any>({ type: '', message: '' });
    const editorRef = useRef<any>(null);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canManage = permissions.includes('updates') || user?.role === 'admin' || user?.role === 'developer';
    const fetchUpdates = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/marketing/developer/updates');
            const data = await res.json();
            if (data.success) {
                setUpdates(data.records || []);
            }
        }
        catch (err: any) {
            console.error('Failed to fetch updates:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let active = true;
        fetch('/api/marketing/developer/updates')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!active)
                return;
            if (data.success) {
                setUpdates(data.records || []);
            }
            setLoading(false);
        })
            .catch((err: any) => {
            if (!active)
                return;
            console.error('Failed to fetch updates:', err);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);
    const openCreateInPage = () => {
        setEditingUpdate(null);
        setFormData({
            version: '',
            title: '',
            release_date: new Date().toISOString().split('T')[0],
            description: '',
            changelog: '',
            is_published: true,
            notify_creators: true,
        });
        setFeedback({ type: '', message: '' });
        setIsEditorOpen(true);
        setTimeout(() => {
            editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    };
    const openEditInPage = (update: any) => {
        setEditingUpdate(update);
        const dateFormatted = update.release_date
            ? new Date(update.release_date).toISOString().split('T')[0]
            : new Date().toISOString().split('T')[0];
        setFormData({
            version: update.version || '',
            title: update.title || '',
            release_date: dateFormatted,
            description: update.description || '',
            changelog: update.changelog || '',
            is_published: update.is_published !== false,
            notify_creators: false,
        });
        setFeedback({ type: '', message: '' });
        setIsEditorOpen(true);
        setTimeout(() => {
            editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    };
    const closeEditor = () => {
        setIsEditorOpen(false);
        setEditingUpdate(null);
        setFormData({
            version: '',
            title: '',
            release_date: new Date().toISOString().split('T')[0],
            description: '',
            changelog: '',
            is_published: true,
            notify_creators: true,
        });
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.version.trim() || !formData.title.trim()) {
            setFeedback({ type: 'error', message: 'Please provide both version (e.g. v1.2.0) and title.' });
            return;
        }
        setSubmitting(true);
        setFeedback({ type: '', message: '' });
        try {
            const method = editingUpdate ? 'PUT' : 'POST';
            const payload: any = {
                id: editingUpdate?.id,
                version: formData.version.trim(),
                title: formData.title.trim(),
                release_date: formData.release_date || null,
                description: formData.description.trim(),
                changelog: formData.changelog.trim(),
                is_published: Boolean(formData.is_published),
                notify_creators: Boolean(formData.notify_creators),
            };
            const res = await fetch('/api/marketing/developer/updates', {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: data.message || (editingUpdate ? 'Update saved successfully.' : 'Product update published successfully.'),
                });
                closeEditor();
                fetchUpdates();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save product update.' });
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', message: err.message || 'Network error occurred.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleToggleStatus = async (update: any) => {
        const nextState = !update.is_published;
        try {
            const res = await fetch('/api/marketing/developer/updates', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: update.id, is_published: nextState }),
            });
            const data = await res.json();
            if (data.success) {
                setUpdates((prev: any) => prev.map((u: any) => (u.id === update.id ? { ...u, is_published: nextState } : u)));
                setFeedback({
                    type: 'success',
                    message: `"${update.version} - ${update.title}" marked as ${nextState ? 'Published' : 'Draft'}.`,
                });
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to change status.' });
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', message: err.message || 'Network error.' });
        }
    };
    const handleDelete = async (id: any, title: any, version: any) => {
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/marketing/developer/updates?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: `Update "${version} - ${title}" deleted successfully.` });
                if (editingUpdate?.id === id) {
                    closeEditor();
                }
                fetchUpdates();
            }
            else {
                console.warn(data.error || 'Failed to delete update.');
            }
        }
        catch (err: any) {
            console.warn(err.message || 'Network error occurred.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const filtered = useMemo(() => {
        return updates.filter((u: any) => {
            const q = searchTerm.trim().toLowerCase();
            const matchesSearch = !q ||
                u.title?.toLowerCase().includes(q) ||
                u.version?.toLowerCase().includes(q) ||
                u.description?.toLowerCase().includes(q) ||
                u.changelog?.toLowerCase().includes(q);
            const matchesStatus = statusFilter === 'ALL' ||
                (statusFilter === 'PUBLISHED' && u.is_published !== false) ||
                (statusFilter === 'DRAFT' && u.is_published === false);
            return matchesSearch && matchesStatus;
        });
    }, [updates, searchTerm, statusFilter]);
    const totalCount = updates.length;
    const publishedCount = updates.filter((u: any) => u.is_published !== false).length;
    const draftCount = totalCount - publishedCount;
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("Product Updates & Changelog")}</h1>
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-slate-100 dark:bg-slate-800 text-slate-700 border-slate-200">
              {t("Releases")}</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("Publish, edit, and manage product versions, feature releases, announcements, and changelogs.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchUpdates} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 font-medium text-xs transition-colors cursor-pointer">
            {t("Refresh")}</button>

          {canManage && (<button type="button" onClick={() => {
                if (isEditorOpen && !editingUpdate) {
                    closeEditor();
                }
                else {
                    openCreateInPage();
                }
            }} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer">
              {isEditorOpen && !editingUpdate ? 'Close Form' : 'Post Update'}
            </button>)}
        </div>
      </div>

      {feedback.message && (<div className={`p-3 rounded flex items-center justify-between text-xs font-normal ${feedback.type === 'error'
                ? 'bg-secondary/10 text-secondary border border-secondary/25'
                : 'bg-primary/10 text-primary border border-primary/25'}`}>
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback({ type: '', message: '' })} className="text-slate-500 hover:text-slate-800 font-medium cursor-pointer">
            ✕
          </button>
        </div>)}

      {isEditorOpen && (<div ref={editorRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {editingUpdate ? `Edit Update: ${editingUpdate.version} - "${editingUpdate.title}"` : 'Post New Product Release / Update'}
            </h2>
            <button type="button" onClick={closeEditor} className="text-slate-400 hover:text-slate-600 text-sm cursor-pointer">
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Version Tag")}{' '}<span className="text-secondary">*</span>
                </label>
                <input type="text" required value={formData.version} onChange={(e: any) => setFormData({ ...formData, version: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-slate-800"/>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Release Date")}</label>
                <input type="date" value={formData.release_date} onChange={(e: any) => setFormData({ ...formData, release_date: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-slate-800"/>
              </div>

              <div className="sm:col-span-4 flex flex-col justify-end gap-1.5 pb-1">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input type="checkbox" checked={formData.is_published} onChange={(e: any) => setFormData({ ...formData, is_published: e.target.checked })} className="rounded border-slate-300 dark:border-slate-700 text-slate-900 focus:ring-slate-900 w-4 h-4 cursor-pointer"/>
                  <span className="text-xs text-slate-700 dark:text-slate-300 font-normal">
                    {t("Publish publicly on platform")}</span>
                </label>
                {formData.is_published && (
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" checked={Boolean(formData.notify_creators)} onChange={(e: any) => setFormData({ ...formData, notify_creators: e.target.checked })} className="rounded border-slate-300 dark:border-slate-700 text-slate-900 focus:ring-slate-900 w-4 h-4 cursor-pointer"/>
                    <span className="text-xs text-slate-700 dark:text-slate-300 font-normal">
                      Deliver &amp; email all active creators (Redis)
                    </span>
                  </label>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Release Title")}{' '}<span className="text-secondary">*</span>
              </label>
              <input type="text" required value={formData.title} onChange={(e: any) => setFormData({ ...formData, title: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Release Summary / Overview")}</label>
              <textarea rows={3} value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800 leading-relaxed font-sans"/>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Changelog / Release Notes")}</label>
              <textarea rows={5} value={formData.changelog} onChange={(e: any) => setFormData({ ...formData, changelog: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-3 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-slate-800 leading-relaxed"/>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={closeEditor} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50 cursor-pointer">
                {submitting ? 'Saving...' : editingUpdate ? 'Update Release' : 'Publish Release'}
              </button>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer">
                ✕
              </button>)}
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded">
            {[
            { key: 'ALL', label: `All (${totalCount})` },
            { key: 'PUBLISHED', label: `Published (${publishedCount})` },
            { key: 'DRAFT', label: `Drafts (${draftCount})` },
        ].map((tab: any) => (<button key={tab.key} type="button" onClick={() => setStatusFilter(tab.key)} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${statusFilter === tab.key
                ? 'bg-white dark:bg-slate-900 text-slate-900 font-medium shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'}`}>
                {tab.label}
              </button>))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-semibold">
                <th className="pb-2 w-12">#</th>
                <th className="pb-2 w-20">{t("Version")}</th>
                <th className="pb-2">{t("Update Title & Summary")}</th>
                <th className="pb-2 text-center w-24">{t("Status")}</th>
                <th className="pb-2 text-center w-28 hidden sm:table-cell">{t("Release Date")}</th>
                <th className="pb-2 text-right w-28">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={6} className="py-8 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading product releases..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    {t("No product updates found.")}</td>
                </tr>) : (filtered.map((update: any) => {
            const isCurrentlyEditing = editingUpdate?.id === update.id && isEditorOpen;
            const formattedDate = update.release_date || update.created_at
                ? new Date(update.release_date || update.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })
                : '—';
            return (<tr key={update.id} className={`hover:bg-slate-50 transition-colors ${isCurrentlyEditing ? 'bg-slate-50 dark:bg-slate-950 font-medium' : ''}`}>
                      <td className="py-2.5 font-mono text-[11px] text-slate-400">
                        #{update.id}
                      </td>

                      <td className="py-2.5">
                        <span className="font-mono text-xs font-medium text-slate-900 dark:text-white">
                          {update.version || 'v1.0.0'}
                        </span>
                      </td>

                      <td className="py-2.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            {canManage ? (<button type="button" onClick={() => openEditInPage(update)} className="text-xs font-semibold text-slate-900 dark:text-white hover:underline text-left cursor-pointer">
                                {update.title}
                              </button>) : (<span className="text-xs font-semibold text-slate-900 dark:text-white">
                                {update.title}
                              </span>)}
                            {isCurrentlyEditing && (<span className="text-[9px] font-medium px-1.5 py-0.2 rounded border bg-slate-100 dark:bg-slate-800 text-slate-700 border-slate-200">
                                {t("Editing")}</span>)}
                          </div>

                          {update.description ? (<p className="text-[11px] text-slate-500 line-clamp-1 max-w-md">
                              {update.description}
                            </p>) : update.changelog ? (<p className="text-[11px] text-slate-500 line-clamp-1 max-w-md font-mono">
                              {update.changelog}
                            </p>) : (<span className="text-[11px] text-slate-400 italic">{t("No summary added")}</span>)}
                        </div>
                      </td>

                      <td className="py-2.5 text-center">
                        <button type="button" onClick={() => canManage && handleToggleStatus(update)} disabled={!canManage} className={`text-[9px] font-medium px-1.5 py-0.5 rounded border transition-colors ${canManage ? 'cursor-pointer' : 'cursor-default'} ${update.is_published !== false
                    ? 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/10'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 border-slate-200 hover:bg-slate-200'}`}>
                          {update.is_published !== false ? 'Published' : 'Draft'}
                        </button>
                      </td>

                      <td className="py-2.5 text-center text-xs text-slate-500 hidden sm:table-cell font-mono">
                        {formattedDate}
                      </td>

                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={update.slug ? `/updates/${update.slug}` : '/updates'} target="_blank" rel="noreferrer" className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium">
                            {t("View")}</Link>

                          {canManage && (<>
                              <button type="button" onClick={() => openEditInPage(update)} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer">
                                {t("Edit")}</button>
                              {confirmInlineDeleteKey === ("handleDelete:" + String(update.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(update.id, update.title, update.version); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(update.id))} className="px-2 py-1 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium cursor-pointer disabled:opacity-50">
                                {t("Delete")}</button>)}
                            </>)}
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
