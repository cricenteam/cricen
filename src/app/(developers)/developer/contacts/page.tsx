'use client';
import { useState, useEffect, useContext, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminContactsPage() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canDelete = permissions.includes('contacts') || permissions.includes('contact') || permissions.includes('*') || Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || user?.role === 'admin' || user?.role === 'manager';
    const [contacts, setContacts] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [deletingId, setDeletingId] = useState<any>(null);
    const [actionNotice, setActionNotice] = useState<any>({ text: '', type: '' });
    const notify = (text: any, type: any = 'success') => {
        setActionNotice({ text, type });
        setTimeout(() => setActionNotice({ text: '', type: '' }), 5000);
    };
    const fetchContacts = useCallback(async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/developer/contacts');
            const data = await res.json();
            if (data.success) {
                setContacts(data.records || []);
            }
        }
        catch (e: any) {
            console.error('Error loading contacts:', e);
        }
        finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        fetchContacts(true);
    }, [fetchContacts]);
    const handleDelete = async (id: any, e: any) => {
        if (e)
            e.stopPropagation();
        if (!canDelete) {
            notify('Permission denied: contacts permission required to delete inquiries.', 'error');
            return;
        }
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/developer/contacts/${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                notify('Contact inquiry deleted successfully.');
                fetchContacts();
            }
            else {
                notify(data.error || 'Failed to delete contact.', 'error');
            }
        }
        catch (e: any) {
            console.error(e);
            notify('Network error deleting contact.', 'error');
        }
        finally {
            setDeletingId(null);
        }
    };
    const totalCount = contacts.length;
    const newCount = contacts.filter((c: any) => String(c.status || '').toLowerCase() === 'new').length;
    const inProgressCount = contacts.filter((c: any) => String(c.status || '').toLowerCase() === 'in_progress').length;
    const repliedCount = contacts.filter((c: any) => ['replied', 'resolved', 'closed'].includes(String(c.status || '').toLowerCase())).length;
    const filtered = contacts.filter((c: any) => {
        const s = String(c.status || '').toUpperCase();
        if (statusFilter !== 'ALL' && s !== statusFilter)
            return false;
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        return (c.name?.toLowerCase().includes(q) ||
            c.email?.toLowerCase().includes(q) ||
            c.subject?.toLowerCase().includes(q) ||
            c.message?.toLowerCase().includes(q) ||
            c.institution?.toLowerCase().includes(q) ||
            c.reply?.toLowerCase().includes(q));
    });
    const getStatusBadge = (status: any) => {
        const s = String(status || 'new').toLowerCase();
        if (s === 'replied' || s === 'resolved') {
            return 'magic-pill-secondary';
        }
        if (s === 'in_progress') {
            return 'magic-pill-primary';
        }
        if (s === 'read') {
            return 'magic-pill-secondary';
        }
        if (s === 'closed') {
            return '';
        }
        return 'magic-pill-primary';
    };
    return (<div className="w-full space-y-4">
      {actionNotice.text && (<div className={`p-3 rounded-xl flex items-center justify-between text-xs font-medium transition-all ${actionNotice.type === 'error'
                ? 'bg-primary-soft border border-primary-border text-primary'
                : 'bg-secondary-soft border border-secondary-border text-secondary'}`}>
          <span>{actionNotice.text}</span>
          <button onClick={() => setActionNotice({ text: '', type: '' })} className="text-xs text-fg-muted hover:text-fg cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Contact Inquiries")}</h1>
            <span className="magic-pill text-[9px] uppercase">
              {t("Inquiries")}</span>
          </div>
          <p className="text-xs text-fg-muted">
            {t("View public inquiries, compose mailer email replies, and track lead conversations.")}</p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button type="button" onClick={() => fetchContacts(true)} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="magic-card p-3.5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Total Inquiries")}</span>
          <div className="text-xl font-semibold text-fg tabular-nums">{totalCount}</div>
        </div>

        <div className="magic-card p-3.5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-primary">{t("New / Unread")}</span>
          <div className="text-xl font-semibold text-primary tabular-nums">{newCount}</div>
        </div>

        <div className="magic-card p-3.5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-primary">{t("In Progress")}</span>
          <div className="text-xl font-semibold text-primary tabular-nums">{inProgressCount}</div>
        </div>

        <div className="magic-card p-3.5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-secondary">{t("Replied / Closed")}</span>
          <div className="text-xl font-semibold text-secondary tabular-nums">{repliedCount}</div>
        </div>
      </div>

      <div className="magic-card overflow-hidden">
        <div className="p-3 border-b border-border flex flex-col md:flex-row items-center justify-between gap-3 bg-bg-subtle">
          <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
            {[
            { id: 'ALL', label: 'All' },
            { id: 'NEW', label: 'New' },
            { id: 'READ', label: 'Read' },
            { id: 'IN_PROGRESS', label: 'In Progress' },
            { id: 'REPLIED', label: 'Replied' },
            { id: 'CLOSED', label: 'Closed' },
        ].map((tab: any) => (<button key={tab.id} onClick={() => setStatusFilter(tab.id)} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${statusFilter === tab.id
                ? 'bg-primary text-light'
                : 'text-fg-muted hover:bg-surface-hover hover:text-fg'}`}>
                {tab.label}
              </button>))}
          </div>

          <div className="flex items-end gap-3 w-full md:w-auto">
            <div className="w-full md:w-72">
              <label className="block text-[10px] font-semibold text-fg-muted mb-1">
                {t("Search Inquiries")}</label>
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
            </div>
            <div className="text-xs text-fg-muted font-medium shrink-0 pb-1 tabular-nums">
              <span className="font-semibold text-fg">{filtered.length}</span> {t("of")}{' '}{contacts.length}
            </div>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-fg-subtle uppercase font-semibold text-[10px]">
                <th className="px-4 py-2.5 whitespace-nowrap">{t("ID")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Sender")}</th>
                <th className="px-4 py-2.5">{t("Subject & Message")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Status")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Received")}</th>
                <th className="px-4 py-2.5 whitespace-nowrap">{t("Reply Status")}</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-fg-muted font-normal">
              {loading ? (<tr>
                  <td colSpan={7}>
                    <LoadingScreen fullScreen={false} size="sm" label="Loading contact inquiries..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={7} className="py-12 text-center text-fg-subtle">
                    {t("No contact records match the filter criteria.")}</td>
                </tr>) : (filtered.map((c: any) => {
            const s = String(c.status || 'new').toLowerCase();
            const isReplied = s === 'replied' || s === 'resolved' || s === 'closed';
            return (<tr key={c.id} onClick={() => router.push(`/developer/contacts/${c.id}`)} className="hover:bg-surface-hover transition-colors cursor-pointer">
                      <td className="px-4 py-2.5 font-mono font-medium text-fg-subtle tabular-nums">#{c.id}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-fg">
                          {c.name}
                        </div>
                        <div className="font-mono text-[11px] text-fg-muted">{c.email}</div>
                        {c.institution && (<div className="text-[10px] text-fg-subtle truncate max-w-[150px]">{c.institution}</div>)}
                      </td>
                      <td className="px-4 py-2.5 max-w-sm">
                        <div className="font-medium text-fg truncate">{c.subject}</div>
                        <div className="text-fg-muted text-[11px] truncate">{c.message}</div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className={`magic-pill text-[9px] uppercase ${getStatusBadge(c.status)}`}>
                          {c.status || 'new'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-fg-muted text-[11px] tabular-nums">
                        {c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-2.5 max-w-xs text-[11px]">
                        {isReplied ? (<div className="text-secondary truncate font-medium">
                            {t("Replied by")}{":"}{' '}{c.replied_by_name || 'Staff'}
                          </div>) : (<span className="text-fg-subtle italic">{t("Awaiting response")}</span>)}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap" onClick={(e: any) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={`/developer/contacts/${c.id}`} className="text-primary hover:underline font-medium text-xs px-2 py-1">
                            {isReplied ? 'View' : 'Reply'}
                          </Link>

                          {canDelete && (confirmInlineDeleteKey === (c.id) ? (<span className="inline-flex items-center gap-1" onClick={(e: any) => e.stopPropagation()}><button type="button" onClick={(e: any) => { handleDelete(c.id, e); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary px-2 py-0.5 text-[11px] cursor-pointer">{t("Confirm")}</button><button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(null); }} className="magic-btn-secondary px-2 py-0.5 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(c.id); }} className="text-primary hover:underline px-2 py-1 text-xs font-medium transition-colors cursor-pointer">
                              {t("Delete")}</button>))}
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        <div className="block md:hidden divide-y divide-border">
          {loading ? (<LoadingScreen fullScreen={false} size="sm" label="Loading contact inquiries..."/>) : filtered.length === 0 ? (<div className="py-12 text-center text-fg-subtle text-xs">{t("No records found.")}</div>) : (filtered.map((c: any) => {
            const s = String(c.status || 'new').toLowerCase();
            const isReplied = s === 'replied' || s === 'resolved' || s === 'closed';
            return (<div key={c.id} onClick={() => router.push(`/developer/contacts/${c.id}`)} className="p-4 space-y-2 active:bg-surface-hover cursor-pointer">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-fg-subtle tabular-nums">#{c.id}</span>
                    <span className={`magic-pill text-[9px] uppercase ${getStatusBadge(c.status)}`}>
                      {c.status || 'new'}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-fg">{c.subject}</h4>
                    <p className="text-[11px] text-fg-muted line-clamp-2 mt-0.5">{c.message}</p>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-fg-subtle pt-1">
                    <div>
                      <span className="font-medium text-fg">{c.name}</span> •{' '}
                      {c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}
                    </div>
                    <div className="flex items-center gap-2" onClick={(e: any) => e.stopPropagation()}>
                      <Link href={`/developer/contacts/${c.id}`} className="text-xs font-medium text-primary hover:underline">
                        {isReplied ? 'View' : 'Reply'}
                      </Link>
                      {canDelete && (confirmInlineDeleteKey === (c.id) ? (<span className="inline-flex items-center gap-1" onClick={(e: any) => e.stopPropagation()}><button type="button" onClick={(e: any) => { handleDelete(c.id, e); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary px-2 py-0.5 text-[11px] cursor-pointer">{t("Confirm")}</button><button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(null); }} className="magic-btn-secondary px-2 py-0.5 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(c.id); }} className="text-xs font-medium text-primary hover:underline cursor-pointer">
                          {t("Delete")}</button>))}
                    </div>
                  </div>
                </div>);
        }))}
        </div>
      </div>
    </div>);
}
