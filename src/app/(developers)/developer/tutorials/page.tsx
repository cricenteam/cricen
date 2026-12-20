'use client';
import { useState, useEffect, useContext, useRef } from 'react';
import Image from 'next/image';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
function extractYoutubeId(url: any) {
    if (!url)
        return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
}
export default function DeveloperTutorialsPage() {
  const { t: __t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const [tutorials, setTutorials] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [deletingId, setDeletingId] = useState<any>(null);
    const [togglingId, setTogglingId] = useState<any>(null);
    const [showForm, setShowForm] = useState<any>(false);
    const [editingTut, setEditingTut] = useState<any>(null);
    const [form, setForm] = useState<any>({
        title: '',
        description: '',
        youtube_link: '',
        is_published: true,
    });
    const [saving, setSaving] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>({ type: '', message: '' });
    const formRef = useRef<any>(null);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canManage = permissions.includes('tutorials') ||
        user?.role === 'admin' ||
        user?.role === 'manager';
    const fetchTutorials = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/developer/tutorials');
            const data = await res.json();
            if (data.success) {
                setTutorials(data.tutorials || data.records || []);
            }
        }
        catch (err: any) {
            console.error('Failed to load tutorials:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let active = true;
        fetch('/api/developer/tutorials')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!active)
                return;
            if (data.success) {
                setTutorials(data.tutorials || data.records || []);
            }
            setLoading(false);
        })
            .catch((err: any) => {
            if (!active)
                return;
            console.error('Failed to load tutorials:', err);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);
    const openCreateForm = () => {
        if (!canManage) {
            console.warn('Access denied: tutorials permission required.');
            return;
        }
        setEditingTut(null);
        setForm({
            title: '',
            description: '',
            youtube_link: '',
            is_published: true,
        });
        setFeedback({ type: '', message: '' });
        setShowForm(true);
        setTimeout(() => {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };
    const openEditForm = (tut: any) => {
        if (!canManage) {
            console.warn('Access denied: tutorials permission required.');
            return;
        }
        setEditingTut(tut);
        setForm({
            title: tut.title || '',
            description: tut.description || '',
            youtube_link: tut.youtube_link || '',
            is_published: tut.is_published !== false,
        });
        setFeedback({ type: '', message: '' });
        setShowForm(true);
        setTimeout(() => {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };
    const closeForm = () => {
        setShowForm(false);
        setEditingTut(null);
        setForm({
            title: '',
            description: '',
            youtube_link: '',
            is_published: true,
        });
        setFeedback({ type: '', message: '' });
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!canManage) {
            setFeedback({ type: 'error', message: 'Access denied: tutorials permission required to manage video guides.' });
            return;
        }
        if (!form.title.trim() || !form.youtube_link.trim()) {
            setFeedback({ type: 'error', message: 'Please provide both tutorial title and a valid YouTube video URL.' });
            return;
        }
        try {
            setSaving(true);
            setFeedback({ type: '', message: '' });
            const method = editingTut ? 'PUT' : 'POST';
            const payload = editingTut ? { id: editingTut.id, ...form } : form;
            const res = await fetch('/api/developer/tutorials', {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                closeForm();
                fetchTutorials();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save tutorial.' });
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', message: err.message || 'Error saving tutorial.' });
        }
        finally {
            setSaving(false);
        }
    };
    const handleTogglePublish = async (tut: any) => {
        if (!canManage) {
            console.warn('Access denied: tutorials permission required.');
            return;
        }
        const nextStatus = !tut.is_published;
        setTogglingId(tut.id);
        try {
            const res = await fetch('/api/developer/tutorials', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: tut.id, is_published: nextStatus }),
            });
            const data = await res.json();
            if (data.success) {
                setTutorials((prev: any) => prev.map((item: any) => (item.id === tut.id ? { ...item, is_published: nextStatus } : item)));
            }
            else {
                console.warn(data.error || 'Failed to update tutorial status.');
            }
        }
        catch (err: any) {
            console.warn(err.message || 'Failed to toggle status.');
        }
        finally {
            setTogglingId(null);
        }
    };
    const handleDelete = async (id: any, title: any) => {
        if (!canManage) {
            console.warn('Access denied: tutorials permission required.');
            return;
        }
        
        try {
            setDeletingId(id);
            const res = await fetch(`/api/developer/tutorials?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setTutorials((prev: any) => prev.filter((t: any) => t.id !== id));
                if (editingTut?.id === id) {
                    closeForm();
                }
            }
            else {
                console.warn(data.error || 'Failed to delete tutorial.');
            }
        }
        catch (err: any) {
            console.warn(err.message || 'Network error.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredTutorials = tutorials.filter((tut: any) => {
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        return ((tut.title || '').toLowerCase().includes(q) ||
            (tut.description || '').toLowerCase().includes(q) ||
            (tut.youtube_link || '').toLowerCase().includes(q));
    });
    const previewId = extractYoutubeId(form.youtube_link);
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {__t("Video Tutorials Management")}</h1>
            <span className="magic-pill text-[9px]">
              {__t("Learning Center")}</span>
            {!canManage && (<span className="magic-pill magic-pill-primary text-[9px]">
                {__t("Read-Only")}</span>)}
          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            {__t("Add YouTube video URLs to publish step-by-step guides on the public /tutorials portal.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchTutorials} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
            {__t("Refresh")}</button>
          {canManage && (<button type="button" onClick={showForm && !editingTut ? closeForm : openCreateForm} className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer">
              {showForm && !editingTut ? 'Close Form' : 'New Tutorial'}
            </button>)}
        </div>
      </div>

      {!canManage && (<div className="bg-primary-soft border border-primary-border text-primary rounded-xl p-3 text-xs font-medium">
          {__t("You are currently viewing video tutorials in read-only mode.")}</div>)}

      {showForm && (<div ref={formRef} className="magic-card p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-border">
            <h2 className="text-sm font-semibold tracking-tight text-fg">
              {editingTut ? `Edit Tutorial #${editingTut.id}` : 'Add Video Tutorial'}
            </h2>
            <button type="button" onClick={closeForm} className="text-fg-subtle hover:text-fg text-sm cursor-pointer">
              ✕
            </button>
          </div>

          {feedback.message && (<div className={`p-3 rounded-lg text-xs font-medium ${feedback.type === 'error'
                    ? 'bg-primary-soft text-primary border border-primary-border'
                    : 'bg-secondary-soft text-secondary border border-secondary-border'}`}>
              <span>{feedback.message}</span>
            </div>)}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-fg mb-1.5">
                  {__t("Tutorial Title")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" required value={form.title} onChange={(e: any) => setForm({ ...form, title: e.target.value })} className="input-style px-3 py-1.5 text-xs"/>
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg mb-1.5">
                  {__t("YouTube Video URL")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="url" required value={form.youtube_link} onChange={(e: any) => setForm({ ...form, youtube_link: e.target.value })} className="input-style px-3 py-1.5 text-xs"/>
              </div>
            </div>

            {previewId && (<div className="flex items-center gap-3 p-2.5 bg-bg-subtle rounded-lg border border-border">
                <div className="w-16 h-10 rounded overflow-hidden relative shrink-0 border border-border bg-dark">
                  <Image src={`https://img.youtube.com/vi/${previewId}/hqdefault.jpg`} alt="Preview" fill unoptimized className="object-cover"/>
                </div>
                <div className="min-w-0 text-xs text-fg-muted">
                  <span className="font-medium text-secondary">
                    {__t("YouTube Video Detected")}</span>
                  <div className="text-[10px] text-fg-subtle font-mono">{__t("ID")}{":"}{' '}{previewId}</div>
                </div>
              </div>)}

            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                {__t("Description / Overview")}</label>
              <textarea rows={3} value={form.description} onChange={(e: any) => setForm({ ...form, description: e.target.value })} className="input-style p-3 text-xs"/>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-border flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={form.is_published} onChange={(e: any) => setForm({ ...form, is_published: e.target.checked })} className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"/>
                <span className="text-xs text-fg font-normal">
                  {__t("Publish Immediately")}</span>
              </label>

              <div className="flex items-center gap-2">
                <button type="button" onClick={closeForm} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                  {__t("Cancel")}</button>
                <button type="submit" disabled={saving} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
                  {saving ? 'Saving...' : editingTut ? 'Update Tutorial' : 'Publish Tutorial'}
                </button>
              </div>
            </div>
          </form>
        </div>)}

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
            {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg text-xs cursor-pointer">
                ✕
              </button>)}
          </div>

          <div className="text-xs text-fg-muted font-medium shrink-0 tabular-nums">
            {__t("Showing")}{' '}<span className="font-semibold text-fg">{filteredTutorials.length}</span> {__t("of")}{' '}{tutorials.length} {__t("tutorials")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                <th className="pb-2 w-12">#</th>
                <th className="pb-2 w-20">{__t("Preview")}</th>
                <th className="pb-2">{__t("Tutorial Title & Details")}</th>
                <th className="pb-2 text-center w-24 hidden sm:table-cell">{__t("Status")}</th>
                <th className="pb-2 text-center w-24 hidden sm:table-cell">{__t("Date")}</th>
                <th className="pb-2 text-right w-28">{__t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal text-fg-muted">
              {loading ? (<tr>
                  <td colSpan={6} className="py-8 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading video guides..."/>
                  </td>
                </tr>) : filteredTutorials.length === 0 ? (<tr>
                  <td colSpan={6} className="py-8 text-center text-fg-subtle">
                    {__t("No tutorials found.")}</td>
                </tr>) : (filteredTutorials.map((tut: any) => {
            const videoId = extractYoutubeId(tut.youtube_link);
            const thumbUrl = videoId
                ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
                : null;
            const formattedDate = tut.created_at
                ? new Date(tut.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })
                : '—';
            return (<tr key={tut.id} className="hover:bg-surface-hover transition-colors">
                      <td className="py-2.5 font-mono text-[11px] text-fg-subtle tabular-nums">
                        #{tut.id}
                      </td>

                      <td className="py-2.5">
                        <div className="w-14 h-9 rounded-md overflow-hidden border border-border bg-dark flex items-center justify-center relative">
                          {thumbUrl ? (<Image src={thumbUrl} alt="" width={56} height={36} unoptimized className="w-full h-full object-cover"/>) : (<span className="text-[9px] text-fg-subtle font-mono">{__t("Video")}</span>)}
                        </div>
                      </td>

                      <td className="py-2.5">
                        <div className="space-y-0.5">
                          {canManage ? (<button type="button" onClick={() => openEditForm(tut)} className="text-xs font-semibold text-fg hover:underline text-left cursor-pointer">
                              {tut.title}
                            </button>) : (<span className="text-xs font-semibold text-fg">
                              {tut.title}
                            </span>)}

                          {tut.description ? (<p className="text-[11px] text-fg-muted line-clamp-1 max-w-md">
                              {tut.description}
                            </p>) : (<span className="text-[11px] text-fg-subtle italic">{__t("No description provided")}</span>)}
                        </div>
                      </td>

                      <td className="py-2.5 text-center hidden sm:table-cell">
                        {canManage ? (<button type="button" disabled={togglingId === tut.id} onClick={() => handleTogglePublish(tut)} className={`magic-pill text-[9px] cursor-pointer transition-colors ${tut.is_published
                        ? 'magic-pill-secondary'
                        : ''}`}>
                            {tut.is_published ? 'Published' : 'Draft'}
                          </button>) : (<span className={`magic-pill text-[9px] ${tut.is_published
                        ? 'magic-pill-secondary'
                        : ''}`}>
                            {tut.is_published ? 'Published' : 'Draft'}
                          </span>)}
                      </td>

                      <td className="py-2.5 text-center text-xs text-fg-muted hidden sm:table-cell font-mono tabular-nums">
                        {formattedDate}
                      </td>

                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {tut.youtube_link && (<a href={tut.youtube_link} target="_blank" rel="noreferrer" className="magic-btn-secondary px-2 py-1 text-xs">
                              {__t("Watch")}</a>)}

                          {canManage && (<>
                              <button type="button" onClick={() => openEditForm(tut)} className="magic-btn-secondary px-2 py-1 text-xs cursor-pointer">
                                {__t("Edit")}</button>
                              {confirmInlineDeleteKey === ("handleDelete:" + String(tut.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(tut.id, tut.title); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary px-2 py-0.5 text-[11px] cursor-pointer">{__t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="magic-btn-secondary px-2 py-0.5 text-[11px] cursor-pointer">{__t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(tut.id))} className="px-2 py-1 rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
                                {__t("Delete")}</button>)}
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
