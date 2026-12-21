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
            const res = await fetch('/api/developer/creators');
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
        fetch('/api/developer/creators')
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
            const res = await fetch('/api/developer/creators', {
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
        <div className="magic-card w-full max-w-md border-secondary-border p-6 text-center space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-fg">{t("Access Restricted")}</h2>
          <p className="text-xs text-fg-muted">
            {t("Viewing the Creator Directory requires the")}{' '}<span className="font-mono text-fg">{t("creators")}</span> {t("permission.")}</p>
          <div className="pt-2">
            <Link href="/developer" className="magic-btn-primary px-3 py-1.5 text-xs">
              {t("Back to Developer Overview")}</Link>
          </div>
        </div>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1 text-xs text-fg-subtle">
            <Link href="/developer" className="hover:underline hover:text-fg">{t("Developer Overview")}</Link>
            <span>/</span>
            <span className="text-fg font-medium">{t("Creators Directory")}</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base font-semibold tracking-tight text-fg">{t("Registered Creators")}</h1>
            <span className="magic-pill text-[10px] font-semibold uppercase tracking-wider tabular-nums">
              {totalCount} {t("Total")}</span>
          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Supervise registered portfolio creators, verify account statuses, inspect active packages, and audit provisioned websites.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fetchCreators(true)} disabled={loading} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50">
            {t("Refresh")}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="magic-card p-3.5">
          <div className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Total Creators")}</div>
          <div className="text-lg font-semibold text-fg mt-1 tabular-nums">{totalCount}</div>
          <div className="text-[11px] text-fg-subtle mt-0.5">{t("Registered accounts")}</div>
        </div>

        <div className="magic-card p-3.5">
          <div className="text-[10px] uppercase font-semibold text-secondary">{t("Active Creators")}</div>
          <div className="text-lg font-semibold text-secondary mt-1 tabular-nums">{activeCount}</div>
          <div className="text-[11px] text-fg-subtle mt-0.5">{t("In good standing")}</div>
        </div>

        <div className="magic-card p-3.5">
          <div className="text-[10px] uppercase font-semibold text-primary">{t("Suspended")}</div>
          <div className="text-lg font-semibold text-primary mt-1 tabular-nums">{suspendedCount}</div>
          <div className="text-[11px] text-fg-subtle mt-0.5">{t("Access disabled")}</div>
        </div>

        <div className="magic-card p-3.5">
          <div className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Hosted Portfolios")}</div>
          <div className="text-lg font-semibold text-fg mt-1 tabular-nums">{totalWebsites}</div>
          <div className="text-[11px] text-fg-subtle mt-0.5">{t("Across all creators")}</div>
        </div>
      </div>

      <div className="magic-card overflow-hidden">
        <div className="p-3 border-b border-border bg-bg-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="w-full sm:w-80">
            <input type="text" aria-label={t("Search creator by name, email, package or ID")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
          </div>

          <div className="inline-flex rounded-md border border-border bg-surface p-0.5 text-xs">
            <button type="button" onClick={() => setStatusFilter('all')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer tabular-nums ${statusFilter === 'all'
            ? 'bg-primary text-light font-medium'
            : 'text-fg-muted hover:text-fg font-normal'}`}>
              All ({totalCount})
            </button>
            <button type="button" onClick={() => setStatusFilter('active')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer tabular-nums ${statusFilter === 'active'
            ? 'bg-secondary text-light font-medium'
            : 'text-fg-muted hover:text-secondary font-normal'}`}>
              Active ({activeCount})
            </button>
            <button type="button" onClick={() => setStatusFilter('suspended')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer tabular-nums ${statusFilter === 'suspended'
            ? 'bg-primary text-light font-medium'
            : 'text-fg-muted hover:text-primary font-normal'}`}>
              Suspended ({suspendedCount})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Creator Name")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Email Address")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Status")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Current Package")}</th>
                <th className="px-4 py-2.5 text-center whitespace-nowrap">{t("Websites")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Registered Date")}</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-fg-muted">
              {loading ? (<tr>
                  <td colSpan={7} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading registered creators..."/>
                  </td>
                </tr>) : filteredCreators.length === 0 ? (<tr>
                  <td colSpan={7} className="py-12 text-center text-fg-subtle text-xs font-normal">
                    {t("No creators found matching your criteria.")}</td>
                </tr>) : (filteredCreators.map((creator: any) => {
            return (<tr key={creator.id} className="hover:bg-surface-hover transition-colors">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-fg">
                          {creator.name}
                        </div>
                        <span className="text-[11px] text-fg-subtle font-mono tabular-nums">
                          {t("ID: #")}{creator.id}
                        </span>
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-fg text-xs">
                            {creator.email}
                          </span>
                          <button type="button" onClick={() => handleCopyEmail(creator.email)} className="text-fg-subtle hover:text-fg text-[11px] font-normal cursor-pointer" title={t("Copy email address")}>
                            {copiedEmail === creator.email ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        {creator.phone && (<div className="text-[11px] text-fg-subtle font-mono tabular-nums">
                            {creator.phone}
                          </div>)}
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className={`magic-pill text-[9px] uppercase ${creator.is_active
                    ? 'magic-pill-secondary'
                    : 'magic-pill-primary'}`}>
                            {creator.is_active ? 'Active' : 'Suspended'}
                          </span>

                          <button type="button" onClick={() => handleToggleActive(creator.id)} disabled={actionLoadingId === creator.id} className={`text-[10px] font-medium px-2 py-0.5 rounded border transition-colors cursor-pointer ${creator.is_active
                    ? 'border-primary-border text-primary hover:bg-primary-soft'
                    : 'border-secondary-border text-secondary hover:bg-secondary-soft'} disabled:opacity-50`}>
                            {actionLoadingId === creator.id
                    ? 'Updating...'
                    : creator.is_active
                        ? 'Suspend'
                        : 'Activate'}
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="text-xs text-fg font-medium">
                          {creator.current_package || 'No Plan'}
                        </div>
                        {creator.subscription_status && (<span className="text-[10px] text-fg-subtle uppercase font-mono">
                            {creator.subscription_status}
                          </span>)}
                      </td>

                      <td className="px-4 py-2.5 text-center">
                        <span className="magic-pill text-[10px] font-medium font-mono tabular-nums">
                          {creator.websites_count || 0}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 text-fg-subtle text-[11px] font-mono whitespace-nowrap tabular-nums">
                        {creator.created_at
                    ? new Date(creator.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                    })
                    : '—'}
                      </td>

                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link href={`/developer/creators/${creator.id}`} className="magic-btn-primary px-2.5 py-1 text-xs">
                            {t("Full View")}</Link>

                          <Link href={`/creator/${creator.id}`} target="_blank" rel="noopener noreferrer" className="magic-btn-secondary px-2.5 py-1 text-xs">
                            {t("Open Portal")}</Link>
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 border-t border-border bg-bg-subtle flex flex-col sm:flex-row sm:items-center justify-between text-xs text-fg-muted gap-2 tabular-nums">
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
