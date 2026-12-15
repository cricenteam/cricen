'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function LiveChatDetailsPage() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const [chats, setChats] = useState<any>([]);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [deletingId, setDeletingId] = useState<any>(null);
    const fetchChats = useCallback(async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/marketing/developer/live_chats');
            const data = await res.json();
            if (data.success && Array.isArray(data.records)) {
                setChats(data.records);
                if (data.currentUser)
                    setCurrentUser(data.currentUser);
            }
        }
        catch (e: any) {
            console.error('Failed to fetch live chats details:', e);
        }
        finally {
            if (showLoading)
                setLoading(false);
        }
    }, []);
    useEffect(() => {
        let ignore = false;
        fetch('/api/marketing/developer/live_chats')
            .then((r: any) => r.json())
            .then((data: any) => {
            if (!ignore && data.success && Array.isArray(data.records)) {
                setChats(data.records);
                if (data.currentUser)
                    setCurrentUser(data.currentUser);
            }
        })
            .catch((e: any) => console.error('Failed to fetch live chats:', e))
            .finally(() => {
            if (!ignore)
                setLoading(false);
        });
        return () => {
            ignore = true;
        };
    }, []);
    const { connected: socketConnected } = useSocketRooms(['live_chats:list'], {
        'live_chat:message': () => fetchChats(false),
        'live_chat:updated': () => fetchChats(false),
        'live_chat:started': () => fetchChats(false),
    });
    useEffect(() => {
        if (socketConnected)
            return;
        const interval = setInterval(() => {
            fetchChats(false);
        }, 8000);
        return () => clearInterval(interval);
    }, [socketConnected, fetchChats]);
    const handleDelete = async (id: any, e: any) => {
        if (e)
            e.stopPropagation();
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/marketing/developer/live_chats?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setChats((prev: any) => prev.filter((c: any) => c.id !== id));
            }
            else {
                console.warn(data.error || 'Failed to delete chat.');
            }
        }
        catch (err: any) {
            console.error('Delete chat error:', err);
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredChats = chats.filter((chat: any) => {
        let matchesStatus = true;
        if (statusFilter === 'MY_CHATS') {
            matchesStatus = currentUser && Number(chat.assigned_developer_id) === Number(currentUser.id);
        }
        else if (statusFilter === 'UNASSIGNED') {
            matchesStatus = !chat.assigned_developer_id;
        }
        else if (statusFilter !== 'ALL') {
            matchesStatus = String(chat.status).toUpperCase() === statusFilter;
        }
        if (!matchesStatus)
            return false;
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        return (chat.visitor_name?.toLowerCase().includes(q) ||
            chat.visitor_email?.toLowerCase().includes(q) ||
            chat.last_message?.toLowerCase().includes(q) ||
            chat.assigned_developer_name?.toLowerCase().includes(q) ||
            String(chat.id).includes(q));
    });
    const totalCount = chats.length;
    const openCount = chats.filter((c: any) => String(c.status).toUpperCase() === 'OPEN').length;
    const activeCount = chats.filter((c: any) => String(c.status).toUpperCase() === 'ACTIVE').length;
    const resolvedCount = chats.filter((c: any) => ['RESOLVED', 'CLOSED'].includes(String(c.status).toUpperCase())).length;
    const myChatsCount = currentUser ? chats.filter((c: any) => Number(c.assigned_developer_id) === Number(currentUser.id)).length : 0;
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div className="flex items-center gap-3">
          <Link href="/developer/live-chats" className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors">
            {t("Back")}</Link>
          <div>
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t("Live Chat Workspace")}</h1>
              <span className="text-[9px] font-medium uppercase px-1.5 py-0.2 rounded border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                {t("Support Hub")}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Real-time visitor live chats, 24-hour persistent guest sessions, and developer support stream.")}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {currentUser && (<div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
              <span>{currentUser.name} ({currentUser.roleName || 'Developer'})</span>
            </div>)}
          <button type="button" onClick={() => fetchChats(true)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer">
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div onClick={() => setStatusFilter('ALL')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'ALL'
            ? 'border-slate-900 dark:border-slate-100'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-slate-400 mb-1">{t("All Sessions")}</div>
          <div className="text-xl font-semibold text-slate-900 dark:text-slate-100">{totalCount}</div>
        </div>
        <div onClick={() => setStatusFilter('OPEN')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'OPEN'
            ? 'border-primary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-primary dark:text-primary mb-1">{t("Awaiting Reply")}</div>
          <div className="text-xl font-semibold text-primary dark:text-primary">{openCount}</div>
        </div>
        <div onClick={() => setStatusFilter('ACTIVE')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'ACTIVE'
            ? 'border-primary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-primary dark:text-primary mb-1">{t("Active Chats")}</div>
          <div className="text-xl font-semibold text-primary dark:text-primary">{activeCount}</div>
        </div>
        <div onClick={() => setStatusFilter('MY_CHATS')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'MY_CHATS'
            ? 'border-slate-900 dark:border-slate-100'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400 mb-1">{t("My Assigned")}</div>
          <div className="text-xl font-semibold text-slate-900 dark:text-slate-100">{myChatsCount}</div>
        </div>
        <div onClick={() => setStatusFilter('RESOLVED')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all col-span-2 sm:col-span-1 ${statusFilter === 'RESOLVED'
            ? 'border-secondary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary mb-1">{t("Closed / Resolved")}</div>
          <div className="text-xl font-semibold text-secondary dark:text-secondary">{resolvedCount}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 flex flex-col sm:flex-row items-end sm:items-center justify-between gap-3">
        <div className="w-full sm:w-80">
          <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
            {t("Search Visitor Chats")}</label>
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'MY_CHATS', label: 'My Chats' },
            { id: 'OPEN', label: 'Open' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'UNASSIGNED', label: 'Unassigned' },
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
        {loading && chats.length === 0 ? (<LoadingScreen fullScreen={false} label="Loading live chat conversations..."/>) : filteredChats.length === 0 ? (<div className="p-12 text-center text-slate-400 space-y-1">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">{t("No conversations found")}</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchTerm || statusFilter !== 'ALL'
                ? 'Try adjusting your search query or filter criteria.'
                : 'No visitors have initiated a live chat session yet.'}
            </p>
            {(searchTerm || statusFilter !== 'ALL') && (<button type="button" onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('ALL');
                }} className="mt-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:underline cursor-pointer">
                {t("Clear filters")}</button>)}
          </div>) : (<div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredChats.map((chat: any) => {
                const status = String(chat.status || 'OPEN').toUpperCase();
                return (<div key={chat.id} onClick={() => router.push(`/developer/live-chats/${chat.id}`)} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center font-semibold text-sm shrink-0">
                      {chat.visitor_name?.charAt(0)?.toUpperCase() || 'V'}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:underline">
                          {chat.visitor_name}
                        </h3>
                        <span className="font-mono text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                          #{chat.id}
                        </span>

                        <span className={`text-[9px] font-medium uppercase px-1.5 py-0.5 rounded border ${status === 'ACTIVE'
                        ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'
                        : status === 'OPEN'
                            ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'
                            : status === 'RESOLVED'
                                ? 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary'
                                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>
                          {status}
                        </span>

                        {chat.assigned_developer_name ? (<span className="text-[10px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {t("Assigned")}{":"}{' '}{chat.assigned_developer_name}
                          </span>) : (<span className="text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                            {t("Unassigned")}</span>)}

                        {chat.unread_count > 0 && (<span className="text-[9px] font-medium uppercase text-secondary bg-secondary/10 border border-secondary/25 px-1.5 py-0.5 rounded">
                            {chat.unread_count} {t("new")}{' '}{chat.unread_count === 1 ? 'msg' : 'msgs'}
                          </span>)}

                        {chat.message_count > 0 && (<span className="text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                            {chat.message_count} {t("total")}</span>)}
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate mb-1">
                        {chat.last_message ? (<>
                            <span className="font-medium text-slate-500">
                              {chat.last_sender_type === 'ADMIN' ? 'Support: ' : 'Visitor: '}
                            </span>
                            {chat.last_message}
                          </>) : (<span className="text-slate-400 italic">{t("No messages yet")}</span>)}
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap">
                        <span>{chat.visitor_email || 'Guest visitor'}</span>
                        {chat.ip_address && (<span>{"• "}{t("IP")}{":"}{' '}{chat.ip_address}</span>)}
                        <span>
                          •{' '}
                          {chat.last_message_at
                        ? `Last msg: ${new Date(chat.last_message_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                        })}`
                        : `Created: ${new Date(chat.created_at).toLocaleDateString()}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    <Link href={`/developer/live-chats/${chat.id}`} onClick={(e: any) => e.stopPropagation()} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors">
                      {t("Join Chat")}</Link>

                    {confirmInlineDeleteKey === (chat.id) ? (<span className="inline-flex items-center gap-1" onClick={(e: any) => e.stopPropagation()}><button type="button" onClick={(e: any) => { handleDelete(chat.id, e); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{t("Confirm")}</button><button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmInlineDeleteKey(chat.id); }} className="px-2 py-1 rounded border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary hover:bg-secondary/10 dark:hover:bg-secondary/90 text-xs font-medium transition-colors cursor-pointer">
                      {t("Delete")}</button>)}
                  </div>
                </div>);
            })}
          </div>)}
      </div>
    </div>);
}
