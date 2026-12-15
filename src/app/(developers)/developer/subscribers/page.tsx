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
            const res = await fetch('/api/marketing/developer/subscribers');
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
            const res = await fetch(`/api/marketing/developer/subscribers?id=${id}`, {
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
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-secondary/25 dark:border-secondary rounded p-6 text-center space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t("Access Restricted")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Access requires the")}{' '}<span className="font-mono text-slate-700 dark:text-slate-300">{t("subscribers")}</span> {t("permission.")}</p>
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">{t("Newsletter Subscribers")}</h1>

          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("View audiences registered to receive platform updates, product news, and release notes.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchSubs} disabled={loading} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer disabled:opacity-50">
            {t("Refresh")}</button>
        </div>
      </div>

      <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 text-xs text-slate-600 dark:text-slate-400">
        <span className="font-medium text-slate-800 dark:text-slate-200">{t("Organic Subscriptions Only")}{":"}</span> {t("Subscribers enter the database via the public website footer form. Manual subscriber creation is disabled to preserve authentic user consent and deliverability.")}</div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 space-y-1">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Total Audience")}</p>
          <p className="text-base font-semibold text-slate-900 dark:text-white">{subs.length}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 space-y-1">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary">{t("Active Subscribed")}</p>
          <p className="text-base font-semibold text-primary dark:text-primary">{activeCount}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 space-y-1">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Unsubscribed")}</p>
          <p className="text-base font-semibold text-slate-500 dark:text-slate-400">{unsubscribedCount}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="w-full sm:w-72">
            <input type="text" aria-label={t("Search by email or acquisition channel")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-slate-800"/>
          </div>
          <div className="text-xs text-slate-500 font-medium">
            {t("Showing")}{' '}{filtered.length} {t("of")}{' '}{subs.length} {t("subscribers")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-semibold">
                <th className="pb-2 whitespace-nowrap">{t("ID")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Subscriber Email")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Status")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Channel")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Subscribed Date")}</th>
                {canDelete && <th className="pb-2 text-right whitespace-nowrap">{t("Actions")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={canDelete ? 6 : 5} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading subscribers..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={canDelete ? 6 : 5} className="py-12 text-center text-slate-400 text-xs font-normal">
                    {searchTerm ? 'No subscribers matching your search.' : 'No subscribers in database yet.'}
                  </td>
                </tr>) : (filtered.map((s: any) => (<tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 font-mono font-medium text-slate-400">#{s.id}</td>
                    <td className="py-2.5 font-mono text-slate-800 dark:text-slate-200 font-medium">{s.email}</td>
                    <td className="py-2.5">
                      <span className={`inline-flex items-center px-1.5 py-0.2 rounded border text-[9px] font-medium ${s.status === 'SUBSCRIBED'
                ? 'bg-primary/10 text-primary border-primary/25'
                : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-400 font-mono text-[11px]">{s.source || 'FOOTER'}</td>
                    <td className="py-2.5 text-slate-500 text-[11px] font-mono whitespace-nowrap">
                      {s.subscribed_at ? new Date(s.subscribed_at).toLocaleDateString() : '—'}
                    </td>
                    {canDelete && (<td className="py-2.5 text-right whitespace-nowrap">
                        {confirmInlineDeleteKey === ("handleDelete:" + String(s.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(s.id); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(s.id))} className="px-2 py-1 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
                          {t("Delete")}</button>)}
                      </td>)}
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
