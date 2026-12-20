'use client';
import { useState, useEffect, useContext } from 'react';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminSubscribersPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const [subs, setSubs] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [deletingId, setDeletingId] = useState<any>(null);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || permissions.includes('*');
    const canView = isOwner || permissions.includes('subscribers') || permissions.includes('subscriber');
    const canDelete = isOwner || permissions.includes('subscribers') || permissions.includes('subscriber');
    const fetchSubs = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/developer/subscribers');
            const data = await res.json();
            if (data.success) {
                setSubs(data.records || []);
            }
        }
        catch (e: any) {
            console.error(e);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        if (canView) {
            fetchSubs();
        }
        else {
            setLoading(false);
        }
    }, [canView]);
    const handleDelete = async (id: any) => {
        if (!canDelete) {
            console.warn('Access denied: subscribers permission required.');
            return;
        }
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/developer/subscribers?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                fetchSubs();
            }
            else if (data.error) {
                console.warn(data.error);
            }
        }
        catch (e: any) {
            console.error(e);
        }
        finally {
            setDeletingId(null);
        }
    };
    if (!canView) {
        return (<div className="w-full min-h-[60vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md magic-card border-primary-border p-6 text-center space-y-2">
          <h2 className="text-base font-semibold tracking-tight text-fg">{t("Access Restricted")}</h2>
          <p className="text-xs text-fg-muted">
            {t("Access requires the")}{' '}<span className="font-mono text-fg">{t("subscribers")}</span> {t("permission.")}</p>
        </div>
      </div>);
    }
    const filtered = subs.filter((s: any) => {
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        return s.email?.toLowerCase().includes(q) || s.source?.toLowerCase().includes(q);
    });
    const activeCount = subs.filter((s: any) => s.status === 'SUBSCRIBED').length;
    const unsubscribedCount = subs.filter((s: any) => s.status === 'UNSUBSCRIBED').length;
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold tracking-tight text-fg">{t("Newsletter Subscribers")}</h1>

          </div>
          <p className="text-xs text-fg-muted">
            {t("View audiences registered to receive platform updates, product news, and release notes.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchSubs} disabled={loading} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50">
            {t("Refresh")}</button>
        </div>
      </div>

      <div className="bg-bg-subtle border border-border rounded-xl p-3 text-xs text-fg-muted">
        <span className="font-medium text-fg">{t("Organic Subscriptions Only")}{":"}</span> {t("Subscribers enter the database via the public website footer form. Manual subscriber creation is disabled to preserve authentic user consent and deliverability.")}</div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="magic-card p-3.5 space-y-1">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Total Audience")}</p>
          <p className="text-base font-semibold text-fg tabular-nums">{subs.length}</p>
        </div>

        <div className="magic-card p-3.5 space-y-1">
          <p className="text-[10px] uppercase font-semibold text-secondary">{t("Active Subscribed")}</p>
          <p className="text-base font-semibold text-secondary tabular-nums">{activeCount}</p>
        </div>

        <div className="magic-card p-3.5 space-y-1">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Unsubscribed")}</p>
          <p className="text-base font-semibold text-fg-muted tabular-nums">{unsubscribedCount}</p>
        </div>
      </div>

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-border pb-3">
          <div className="w-full sm:w-72">
            <input type="text" aria-label={t("Search by email or acquisition channel")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
          </div>
          <div className="text-xs text-fg-muted font-medium tabular-nums">
            {t("Showing")}{' '}{filtered.length} {t("of")}{' '}{subs.length} {t("subscribers")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                <th className="pb-2 whitespace-nowrap">{t("ID")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Subscriber Email")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Status")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Channel")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Subscribed Date")}</th>
                {canDelete && <th className="pb-2 text-right whitespace-nowrap">{t("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-fg-muted">
              {loading ? (<tr>
                  <td colSpan={canDelete ? 6 : 5} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading subscribers..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={canDelete ? 6 : 5} className="py-12 text-center text-fg-subtle text-xs font-normal">
                    {searchTerm ? 'No subscribers matching your search.' : 'No subscribers in database yet.'}
                  </td>
                </tr>) : (filtered.map((s: any) => (<tr key={s.id} className="hover:bg-surface-hover transition-colors">
                    <td className="py-2.5 font-mono font-medium text-fg-subtle tabular-nums">#{s.id}</td>
                    <td className="py-2.5 font-mono text-fg font-medium">{s.email}</td>
                    <td className="py-2.5">
                      <span className={`magic-pill text-[9px] ${s.status === 'SUBSCRIBED'
                ? 'magic-pill-secondary'
                : ''}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-fg-muted font-mono text-[11px]">{s.source || 'FOOTER'}</td>
                    <td className="py-2.5 text-fg-subtle text-[11px] font-mono whitespace-nowrap tabular-nums">
                      {s.subscribed_at ? new Date(s.subscribed_at).toLocaleDateString() : '—'}
                    </td>
                    {canDelete && (<td className="py-2.5 text-right whitespace-nowrap">
                        {confirmInlineDeleteKey === ("handleDelete:" + String(s.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(s.id); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary px-2 py-0.5 text-[11px] cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="magic-btn-secondary px-2 py-0.5 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(s.id))} className="px-2 py-1 rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
                          {t("Delete")}</button>)}
                      </td>)}
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
