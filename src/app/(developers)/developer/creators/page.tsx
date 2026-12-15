'use client';
import Link from 'next/link';
import { useState, useEffect, useContext, useMemo } from 'react';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminCreatorsPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const [creators, setCreators] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [copiedEmail, setCopiedEmail] = useState<any>(null);
    const [actionLoadingId, setActionLoadingId] = useState<any>(null);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || permissions.includes('*');
    const isAuthorized = isOwner || permissions.includes('creators') || permissions.includes('creator');
    const fetchCreators = async (isRefresh: any = false) => {
        try {
            if (isRefresh)
                setLoading(true);
            const res = await fetch('/api/marketing/developer/creators');
            const data = await res.json();
            if (data.success) {
                setCreators(data.creators || []);
            }
        }
        catch (err: any) {
            console.error('Failed to fetch creators:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let ignore = false;
        if (!isAuthorized) {
            return;
        }
        fetch('/api/marketing/developer/creators')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!ignore) {
                if (data.success) {
                    setCreators(data.creators || []);
                }
                setLoading(false);
            }
        })
            .catch((err: any) => {
            if (!ignore) {
                console.error('Failed to fetch creators:', err);
                setLoading(false);
            }
        });
        return () => {
            ignore = true;
        };
    }, [isAuthorized]);
    const handleToggleActive = async (creatorId: any) => {
        try {
            setActionLoadingId(creatorId);
            const res = await fetch('/api/marketing/developer/creators', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ creatorId, toggle_active: true }),
            });
            const data = await res.json();
            if (data.success) {
                setCreators((prev: any) => prev.map((c: any) => c.id === creatorId ? { ...c, is_active: !c.is_active } : c));
            }
        }
        catch (err: any) {
            console.error('Failed to toggle status:', err);
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const handleCopyEmail = (email: any) => {
        navigator.clipboard.writeText(email);
        setCopiedEmail(email);
        setTimeout(() => setCopiedEmail(null), 2000);
    };
    const filteredCreators = useMemo(() => {
        return creators.filter((c: any) => {
            const matchesSearch = !searchTerm.trim() ||
                c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.current_package?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                String(c.id).includes(searchTerm.trim());
            const matchesStatus = statusFilter === 'all' ||
                (statusFilter === 'active' && c.is_active) ||
                (statusFilter === 'suspended' && !c.is_active);
            return matchesSearch && matchesStatus;
        });
    }, [creators, searchTerm, statusFilter]);
    const totalCount = creators.length;
    const activeCount = creators.filter((c: any) => c.is_active).length;
    const suspendedCount = totalCount - activeCount;
    const totalWebsites = creators.reduce((acc: any, c: any) => acc + Number(c.websites_count || 0), 0);
    if (!isAuthorized && user) {
        return (<div className="w-full min-h-[60vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-secondary/25 dark:border-secondary rounded p-6 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{t("Access Restricted")}</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t("Viewing the Creator Directory requires the")}{' '}<span className="font-mono text-slate-800 dark:text-slate-200">{t("creators")}</span> {t("permission.")}</p>
          <div className="pt-2">
            <Link href="/developer" className="inline-block px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium transition-colors">
              {t("Back to Developer Overview")}</Link>
          </div>
        </div>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1 text-xs text-slate-500">
            <Link href="/developer" className="hover:underline">{t("Developer Overview")}</Link>
            <span>/</span>
            <span className="text-slate-800 dark:text-slate-200 font-medium">{t("Creators Directory")}</span>
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">{t("Registered Creators")}</h1>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              {totalCount} {t("Total")}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Supervise registered portfolio creators, verify account statuses, inspect active packages, and audit provisioned websites.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fetchCreators(true)} disabled={loading} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
            {t("Refresh")}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Total Creators")}</div>
          <div className="text-base font-semibold text-slate-900 dark:text-white mt-1">{totalCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{t("Registered accounts")}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-primary dark:text-primary">{t("Active Creators")}</div>
          <div className="text-base font-semibold text-primary dark:text-primary mt-1">{activeCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{t("In good standing")}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary">{t("Suspended")}</div>
          <div className="text-base font-semibold text-secondary dark:text-secondary mt-1">{suspendedCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{t("Access disabled")}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Hosted Portfolios")}</div>
          <div className="text-base font-semibold text-slate-900 dark:text-white mt-1">{totalWebsites}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{t("Across all creators")}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="w-full sm:w-80">
            <input type="text" aria-label={t("Search creator by name, email, package or ID")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-slate-800 font-normal"/>
          </div>

          <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs">
            <button type="button" onClick={() => setStatusFilter('all')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${statusFilter === 'all'
            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-normal'}`}>
              All ({totalCount})
            </button>
            <button type="button" onClick={() => setStatusFilter('active')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${statusFilter === 'active'
            ? 'bg-primary text-white font-medium'
            : 'text-slate-600 dark:text-slate-400 hover:text-primary font-normal'}`}>
              Active ({activeCount})
            </button>
            <button type="button" onClick={() => setStatusFilter('suspended')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${statusFilter === 'suspended'
            ? 'bg-secondary text-white font-medium'
            : 'text-slate-600 dark:text-slate-400 hover:text-secondary font-normal'}`}>
              Suspended ({suspendedCount})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-semibold">
                <th className="pb-2 whitespace-nowrap">{t("Creator Name")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Email Address")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Status")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Current Package")}</th>
                <th className="pb-2 text-center whitespace-nowrap">{t("Websites")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Registered Date")}</th>
                <th className="pb-2 text-right whitespace-nowrap">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={7} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading registered creators..."/>
                  </td>
                </tr>) : filteredCreators.length === 0 ? (<tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 text-xs font-normal">
                    {t("No creators found matching your criteria.")}</td>
                </tr>) : (filteredCreators.map((creator: any) => {
            return (<tr key={creator.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {creator.name}
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {t("ID: #")}{creator.id}
                        </span>
                      </td>

                      <td className="py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-slate-700 dark:text-slate-300 text-xs">
                            {creator.email}
                          </span>
                          <button type="button" onClick={() => handleCopyEmail(creator.email)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-[11px] font-normal cursor-pointer" title={t("Copy email address")}>
                            {copiedEmail === creator.email ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        {creator.phone && (<div className="text-[11px] text-slate-400 font-mono">
                            {creator.phone}
                          </div>)}
                      </td>

                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center px-1.5 py-0.2 rounded border text-[9px] font-medium uppercase ${creator.is_active
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                            {creator.is_active ? 'Active' : 'Suspended'}
                          </span>

                          <button type="button" onClick={() => handleToggleActive(creator.id)} disabled={actionLoadingId === creator.id} className={`text-[10px] font-medium px-2 py-0.5 rounded border transition-colors cursor-pointer ${creator.is_active
                    ? 'border-secondary/25 text-secondary hover:bg-secondary/10'
                    : 'border-primary/25 text-primary hover:bg-primary/10'} disabled:opacity-50`}>
                            {actionLoadingId === creator.id
                    ? 'Updating...'
                    : creator.is_active
                        ? 'Suspend'
                        : 'Activate'}
                          </button>
                        </div>
                      </td>

                      <td className="py-2.5">
                        <div className="text-xs text-slate-800 dark:text-slate-200 font-medium">
                          {creator.current_package || 'No Plan'}
                        </div>
                        {creator.subscription_status && (<span className="text-[10px] text-slate-400 uppercase font-mono">
                            {creator.subscription_status}
                          </span>)}
                      </td>

                      <td className="py-2.5 text-center">
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {creator.websites_count || 0}
                        </span>
                      </td>

                      <td className="py-2.5 text-slate-500 text-[11px] font-mono whitespace-nowrap">
                        {creator.created_at
                    ? new Date(creator.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                    })
                    : '—'}
                      </td>

                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link href={`/developer/creators/${creator.id}`} className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium transition-colors">
                            {t("Full View")}</Link>

                          <Link href={`/creator/${creator.id}`} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors">
                            {t("Open Portal")}</Link>
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 gap-2">
          <div>
            {t("Showing")}{' '}{filteredCreators.length} {t("of")}{' '}{creators.length} {t("creators")}</div>
          <div className="flex items-center gap-3 text-[11px]">
            <span>{t("Active")}{":"}{' '}{activeCount}</span>
            <span>{t("Suspended")}{":"}{' '}{suspendedCount}</span>
          </div>
        </div>
      </div>
    </div>);
}
