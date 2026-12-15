'use client';
import { useState, useEffect, useContext, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function SupportDetailsPage() {
  const { t: __t } = useTranslation('common');
    const router = useRouter();
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canDelete = permissions.includes('support') || permissions.includes('supports') || permissions.includes('*') || Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || user?.role === 'admin' || user?.role === 'manager';
    const [tickets, setTickets] = useState<any>([]);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [deletingId, setDeletingId] = useState<any>(null);
    const fetchTickets = useCallback(async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/marketing/developer/support');
            const data = await res.json();
            if (data.success && Array.isArray(data.records)) {
                setTickets(data.records);
                if (data.currentUser)
                    setCurrentUser(data.currentUser);
            }
        }
        catch (e: any) {
            console.error('Failed to fetch support tickets details:', e);
        }
        finally {
            if (showLoading)
                setLoading(false);
        }
    }, []);
    useEffect(() => {
        fetchTickets(true);
    }, [fetchTickets]);
    const { connected: socketConnected } = useSocketRooms(['support:list'], {
        'support:message': () => fetchTickets(false),
        'support:ticket_updated': () => fetchTickets(false),
        'support:ticket_created': () => fetchTickets(false),
        'support:ticket_deleted': () => fetchTickets(false),
    });
    useEffect(() => {
        if (socketConnected)
            return;
        const interval = setInterval(() => {
            fetchTickets(false);
        }, 8000);
        return () => clearInterval(interval);
    }, [socketConnected, fetchTickets]);
    const handleDelete = async (id: any, e: any) => {
        if (e)
            e.stopPropagation();
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/marketing/developer/support/${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setTickets((prev: any) => prev.filter((t: any) => t.id !== id));
            }
            else {
                console.warn(data.error || 'Failed to delete ticket.');
            }
        }
        catch (err: any) {
            console.error('Delete ticket error:', err);
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredTickets = tickets.filter((t: any) => {
        let matchesStatus = true;
        const st = String(t.status || 'open').toLowerCase();
        if (statusFilter === 'MY_TICKETS') {
            matchesStatus = currentUser && Number(t.assigned_developer_id) === Number(currentUser.id);
        }
        else if (statusFilter === 'OPEN') {
            matchesStatus = st === 'open';
        }
        else if (statusFilter === 'IN_PROGRESS') {
            matchesStatus = st === 'in_progress';
        }
        else if (statusFilter === 'RESOLVED') {
            matchesStatus = st === 'resolved';
        }
        else if (statusFilter === 'CLOSED') {
            matchesStatus = st === 'closed';
        }
        if (!matchesStatus)
            return false;
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        return (t.subject?.toLowerCase().includes(q) ||
            t.creator_name?.toLowerCase().includes(q) ||
            t.requester_name?.toLowerCase().includes(q) ||
            t.creator_email?.toLowerCase().includes(q) ||
            t.category?.toLowerCase().includes(q) ||
            String(t.id).includes(q));
    });
    const totalCount = tickets.length;
    const openCount = tickets.filter((t: any) => String(t.status).toLowerCase() === 'open').length;
    const inProgressCount = tickets.filter((t: any) => String(t.status).toLowerCase() === 'in_progress').length;
    const resolvedCount = tickets.filter((t: any) => ['resolved', 'closed'].includes(String(t.status).toLowerCase())).length;
    const myTicketsCount = currentUser ? tickets.filter((t: any) => Number(t.assigned_developer_id) === Number(currentUser.id)).length : 0;
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div className="flex items-center gap-3">
          <Link href="/developer/support" className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors">
            {__t("Back")}</Link>
          <div>
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {__t("Support Hub Workspace")}</h1>
              <span className="text-[9px] font-medium uppercase px-1.5 py-0.2 rounded border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                {__t("Support Hub")}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {__t("Troubleshooting inquiries, platform issues, and live creator support threads.")}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {currentUser && (<div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
              <span>{currentUser.name} ({currentUser.roleName || 'Developer'})</span>
            </div>)}
          <button type="button" onClick={() => fetchTickets(true)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer">
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div onClick={() => setStatusFilter('ALL')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'ALL'
            ? 'border-slate-900 dark:border-slate-100'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-slate-400 mb-1">{__t("All Sessions")}</div>
          <div className="text-xl font-semibold text-slate-900 dark:text-slate-100">{totalCount}</div>
        </div>
        <div onClick={() => setStatusFilter('OPEN')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'OPEN'
            ? 'border-primary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-primary dark:text-primary mb-1">{__t("Awaiting Reply")}</div>
          <div className="text-xl font-semibold text-primary dark:text-primary">{openCount}</div>
        </div>
        <div onClick={() => setStatusFilter('IN_PROGRESS')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'IN_PROGRESS'
            ? 'border-primary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-primary dark:text-primary mb-1">{__t("Active Chats")}</div>
          <div className="text-xl font-semibold text-primary dark:text-primary">{inProgressCount}</div>
        </div>
        <div onClick={() => setStatusFilter('MY_TICKETS')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'MY_TICKETS'
            ? 'border-slate-900 dark:border-slate-100'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400 mb-1">{__t("My Assigned")}</div>
          <div className="text-xl font-semibold text-slate-900 dark:text-slate-100">{myTicketsCount}</div>
        </div>
        <div onClick={() => setStatusFilter('RESOLVED')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all col-span-2 sm:col-span-1 ${statusFilter === 'RESOLVED'
            ? 'border-secondary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary mb-1">{__t("Closed / Resolved")}</div>
          <div className="text-xl font-semibold text-secondary dark:text-secondary">{resolvedCount}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 flex flex-col sm:flex-row items-end sm:items-center justify-between gap-3">
        <div className="w-full sm:w-80">
          <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
            {__t("Search Directory")}</label>
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'MY_TICKETS', label: 'My Chats' },
            { id: 'OPEN', label: 'Open' },
            { id: 'IN_PROGRESS', label: 'Active' },
            { id: 'RESOLVED', label: 'Resolved' },
            { id: 'CLOSED', label: 'Closed' },
        ].map((tab: any) => (<button key={tab.id} type="button" onClick={() => setStatusFilter(tab.id)} className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer shrink-0 ${statusFilter === tab.id
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
              {tab.label}
            </button>))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
        {loading && tickets.length === 0 ? (<LoadingScreen fullScreen={false} label="Loading support tickets..."/>) : filteredTickets.length === 0 ? (<div className="p-12 text-center text-slate-400 space-y-1">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">{__t("No support tickets found")}</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchTerm || statusFilter !== 'ALL'
                ? 'Try adjusting your search query or filter criteria.'
                : 'No creators have opened a support ticket yet.'}
            </p>
          </div>) : (<div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTickets.map((ticket: any) => {
                const status = String(ticket.status || 'open').toUpperCase();
                return (<div key={ticket.id} onClick={() => router.push(`/developer/support/${ticket.id}`)} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center font-semibold text-sm shrink-0">
                      {ticket.requester_name?.charAt(0)?.toUpperCase() || ticket.creator_name?.charAt(0)?.toUpperCase() || 'S'}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:underline">
                          {ticket.subject || 'Support Ticket'}
                        </h3>
                        <span className="font-mono text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                          #{ticket.id}
                        </span>

                        <span className={`text-[9px] font-medium uppercase px-1.5 py-0.5 rounded border ${status === 'RESOLVED'
                        ? 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary'
                        : status === 'IN_PROGRESS'
                            ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'
                            : 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'}`}>
                          {status}
                        </span>

                        {ticket.category && (<span className="text-[10px] text-slate-500 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {ticket.category}
                          </span>)}
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate mb-1">
                        <span className="font-medium text-slate-500">{__t("From")}{":"}</span>
                        {ticket.requester_name || ticket.creator_name || 'Creator'} ({ticket.creator_email || 'No email'})
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap">
                        <span>{ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : ''}</span>
                        {ticket.reply_count !== undefined && (<span>• {ticket.reply_count} {Number(ticket.reply_count) === 1 ? 'reply' : 'replies'}</span>)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    <Link href={`/developer/support/${ticket.id}`} onClick={(e: any) => e.stopPropagation()} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors">
                      {__t("Join Chat")}</Link>

                    {canDelete && (confirmInlineDeleteKey === (ticket.id) ? (<span className="inline-flex items-center gap-1" onClick={(e: any) => e.stopPropagation()}><button type="button" onClick={(e: any) => { handleDelete(ticket.id, e); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{__t("Confirm")}</button><button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">{__t("Cancel")}</button></span>) : (<button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(ticket.id); }} className="px-2 py-1 rounded border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary hover:bg-secondary/10 dark:hover:bg-secondary/90 text-xs font-medium transition-colors cursor-pointer">
                        {__t("Delete")}</button>))}
                  </div>
                </div>);
            })}
          </div>)}
      </div>
    </div>);
}
