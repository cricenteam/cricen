'use client';
import { useState, useEffect } from 'react';
import LeadForm from 'src/component/marketing/developer/forms/LeadForm';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminLeadsPage() {
  const { t } = useTranslation('common');
    const [leads, setLeads] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [showForm, setShowForm] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [deletingId, setDeletingId] = useState<any>(null);
    const fetchLeads = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/developer/leads');
            const data = await res.json();
            if (data.success) {
                setLeads(data.records || []);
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
        fetchLeads();
    }, []);
    const handleDelete = async (id: any) => {
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/developer/leads?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                fetchLeads();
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
    const filtered = leads.filter((l: any) => {
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        return (l.name?.toLowerCase().includes(q) ||
            l.email?.toLowerCase().includes(q) ||
            l.company?.toLowerCase().includes(q) ||
            l.notes?.toLowerCase().includes(q));
    });
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold tracking-tight text-fg">{t("Sales & Growth Leads")}</h1>

          </div>
          <p className="text-xs text-fg-muted">{t("Inbound prospect inquiries, enterprise evaluations, and high-value sales opportunities.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchLeads} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
            {t("Refresh")}</button>
          <button type="button" onClick={() => setShowForm(!showForm)} className={`px-3 py-1.5 text-xs cursor-pointer ${showForm
            ? 'magic-btn-secondary'
            : 'magic-btn-primary'}`}>
            {showForm ? 'Hide Form' : 'Add Lead'}
          </button>
        </div>
      </div>

      {showForm && (<LeadForm apiEndpoint="/api/developer/leads" onSuccess={() => {
                setShowForm(false);
                fetchLeads();
            }} onCancel={() => setShowForm(false)}/>)}

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-border pb-3">
          <div className="w-full sm:w-72">
            <input type="text" aria-label={t("Search leads by name, email, or company")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
          </div>
          <div className="text-xs text-fg-muted font-medium tabular-nums">
            {t("Showing")}{' '}{filtered.length} {t("of")}{' '}{leads.length} {t("records")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                <th className="pb-2 whitespace-nowrap">{t("ID")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Prospect Name")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Contact Info")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Company")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Source")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Status")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Captured Date")}</th>
                <th className="pb-2 text-right whitespace-nowrap">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-fg-muted">
              {loading ? (<tr>
                  <td colSpan={8} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading leads..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={8} className="py-12 text-center text-fg-subtle text-xs font-normal">{t("No sales leads found.")}</td>
                </tr>) : (filtered.map((l: any) => (<tr key={l.id} className="hover:bg-surface-hover transition-colors">
                    <td className="py-2.5 font-mono font-medium text-fg-subtle tabular-nums">#{l.id}</td>
                    <td className="py-2.5 font-medium text-fg">{l.name}</td>
                    <td className="py-2.5">
                      <div className="font-mono text-fg">{l.email}</div>
                      <div className="text-[11px] text-fg-subtle font-mono">{l.phone || '—'}</div>
                    </td>
                    <td className="py-2.5 font-normal text-fg">{l.company || '—'}</td>
                    <td className="py-2.5 text-fg-muted text-[11px]">{l.source || 'WEBSITE'}</td>
                    <td className="py-2.5">
                      <span className={`magic-pill text-[9px] ${l.status === 'QUALIFIED'
                ? 'magic-pill-secondary'
                : l.status === 'CONTACTED'
                    ? 'magic-pill-primary'
                    : l.status === 'NEW'
                        ? 'magic-pill-primary'
                        : ''}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-fg-subtle text-[11px] font-mono whitespace-nowrap tabular-nums">
                      {l.created_at ? new Date(l.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      {confirmInlineDeleteKey === ("handleDelete:" + String(l.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(l.id); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary px-2 py-0.5 text-[11px] cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="magic-btn-secondary px-2 py-0.5 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(l.id))} className="px-2 py-1 rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light text-xs font-medium transition-colors cursor-pointer">
                        {t("Delete")}</button>)}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
