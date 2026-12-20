'use client';
import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function UpdateDetailPage({ params }: any) {
  const { t } = useTranslation('common');
    const resolvedParams: any = use(params);
    const slug = resolvedParams?.slug;
    const router = useRouter();
    const [update, setUpdate] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [deleting, setDeleting] = useState<any>(false);
    const [confirmDeleteEntity, setConfirmDeleteEntity] = useState<boolean>(false);
    const [saving, setSaving] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const [successMsg, setSuccessMsg] = useState<any>('');
    const [editForm, setEditForm] = useState<any>({
        version: '',
        title: '',
        release_date: new Date().toISOString().split('T')[0],
        description: '',
        changelog: '',
        is_published: true,
    });
    useEffect(() => {
        if (!slug)
            return;
        let isMounted = true;
        fetch(`/api/developer/updates/${encodeURIComponent(slug)}`)
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!isMounted)
                return;
            if (data.success && (data.record || data.update)) {
                const rec = data.record || data.update;
                setUpdate(rec);
                const dateFormatted = rec.release_date
                    ? new Date(rec.release_date).toISOString().split('T')[0]
                    : new Date().toISOString().split('T')[0];
                setEditForm({
                    version: rec.version || '',
                    title: rec.title || '',
                    release_date: dateFormatted,
                    description: rec.description || '',
                    changelog: rec.changelog || '',
                    is_published: rec.is_published !== false,
                });
            }
            else {
                setError(data.error || 'Update not found');
            }
        })
            .catch((err: any) => {
            if (!isMounted)
                return;
            console.error('Error fetching update:', err);
            setError(err.message || 'Failed to load update');
        })
            .finally(() => {
            if (isMounted)
                setLoading(false);
        });
        return () => {
            isMounted = false;
        };
    }, [slug]);
    const handleSaveEdit = async (e: any) => {
        e.preventDefault();
        setSuccessMsg('');
        setError('');
        try {
            setSaving(true);
            const res = await fetch(`/api/developer/updates/${encodeURIComponent(slug)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: update.id,
                    version: editForm.version.trim(),
                    title: editForm.title.trim(),
                    release_date: editForm.release_date || null,
                    description: editForm.description.trim(),
                    changelog: editForm.changelog.trim(),
                    is_published: Boolean(editForm.is_published),
                }),
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg('Update saved successfully!');
                if (data.record?.slug && data.record.slug !== slug) {
                    router.replace(`/developer/updates/${data.record.slug}`);
                }
                else if (data.record) {
                    setUpdate(data.record);
                }
            }
            else {
                setError(data.error || 'Failed to update record');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error updating record');
        }
        finally {
            setSaving(false);
        }
    };
    const handleDelete = async () => {
        
        try {
            setDeleting(true);
            const res = await fetch(`/api/developer/updates/${encodeURIComponent(slug)}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                router.push('/developer/updates');
            }
            else {
                console.warn(data.error || 'Failed to delete update');
            }
        }
        catch (err: any) {
            console.warn(err.message || 'Network error deleting update');
        }
        finally {
            setDeleting(false);
        }
    };
    if (loading) {
        return <LoadingScreen fullScreen={false} label="Loading product update..."/>;
    }
    if (error || !update) {
        return (<div className="w-full magic-card p-6 text-center space-y-3">
        <h2 className="text-sm font-semibold tracking-tight text-fg">{t("Update Not Found")}</h2>
        <p className="text-xs text-fg-muted">{error || 'The requested release could not be loaded.'}</p>
        <Link href="/developer/updates" className="magic-btn-primary px-3 py-1.5 text-xs">
          {t("Back to Updates")}</Link>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-fg-muted mb-1">
            <Link href="/developer" className="hover:text-fg">{t("Dashboard")}</Link>
            <span>/</span>
            <Link href="/developer/updates" className="hover:text-fg">{t("Updates")}</Link>
            <span>/</span>
            <span className="text-fg font-medium">{update.version}</span>
          </div>
          <h1 className="text-base font-semibold tracking-tight text-fg">
            {t("Edit Release")}{":"}{' '}{update.version} {"- "}{t("&ldquo")}{";"}{update.title}{t("&rdquo")}{";"}</h1>
        </div>

        <div className="flex items-center gap-2">
          {update.slug && (<Link href={`/updates/${update.slug}`} target="_blank" rel="noreferrer" className="magic-btn-secondary px-3 py-1.5 text-xs">
              {t("View Public")}</Link>)}

          {confirmDeleteEntity ? (<span className="inline-flex items-center gap-1.5"><button type="button" onClick={handleDelete} disabled={deleting} className="magic-btn-primary px-2.5 py-1 text-xs cursor-pointer">{t("Confirm Delete")}</button><button type="button" onClick={() => setConfirmDeleteEntity(false)} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmDeleteEntity(true)} className="px-3 py-1.5 rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
            {deleting ? 'Deleting...' : 'Delete'}
          </button>)}
        </div>
      </div>

      {successMsg && (<div className="p-3 rounded-xl bg-secondary-soft text-secondary border border-secondary-border text-xs font-medium">
          {successMsg}
        </div>)}

      {error && (<div className="p-3 rounded-xl bg-primary-soft text-primary border border-primary-border text-xs font-medium">
          {error}
        </div>)}

      <div className="magic-card p-5">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-fg mb-1.5">
                {t("Version Tag")}{' '}<span className="text-primary">*</span>
              </label>
              <input type="text" required value={editForm.version} onChange={(e: any) => setEditForm({ ...editForm, version: e.target.value })} className="input-style px-3 py-1.5 text-xs font-mono"/>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-fg mb-1.5">
                {t("Release Date")}</label>
              <input type="date" value={editForm.release_date} onChange={(e: any) => setEditForm({ ...editForm, release_date: e.target.value })} className="input-style px-3 py-1.5 text-xs font-mono"/>
            </div>

            <div className="sm:col-span-4 flex items-end pb-1">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={editForm.is_published} onChange={(e: any) => setEditForm({ ...editForm, is_published: e.target.checked })} className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"/>
                <span className="text-xs text-fg font-normal">
                  {t("Published publicly")}</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg mb-1.5">
              {t("Release Title")}{' '}<span className="text-primary">*</span>
            </label>
            <input type="text" required value={editForm.title} onChange={(e: any) => setEditForm({ ...editForm, title: e.target.value })} className="input-style px-3 py-1.5 text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg mb-1.5">
              {t("Release Summary")}</label>
            <textarea rows={3} value={editForm.description} onChange={(e: any) => setEditForm({ ...editForm, description: e.target.value })} className="input-style p-3 text-xs leading-relaxed font-sans"/>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg mb-1.5">
              {t("Changelog / Detailed Release Notes")}</label>
            <textarea rows={6} value={editForm.changelog} onChange={(e: any) => setEditForm({ ...editForm, changelog: e.target.value })} className="input-style p-3 text-xs font-mono leading-relaxed"/>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Link href="/developer/updates" className="magic-btn-secondary px-3 py-1.5 text-xs">
              {t("Cancel")}</Link>
            <button type="submit" disabled={saving} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>);
}
