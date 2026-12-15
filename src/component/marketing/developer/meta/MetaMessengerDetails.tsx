'use client';
import { useState, useEffect, useContext, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function MetaMessengerDetails({ platform = 'facebook', title = 'Facebook Messenger', subtitle = 'Manage customer conversations and direct replies via Meta Graph API', }: any) {
  const { t } = useTranslation('common');
    const router = useRouter();
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || permissions.includes('*');
    const hasPlatformPerm = isOwner ||
        permissions.includes(`${platform}-messages`) ||
        permissions.includes(`${platform}_messages`) ||
        permissions.includes(platform) ||
        permissions.includes('meta') ||
        permissions.includes('chats');
    const canManage = Boolean(isOwner || hasPlatformPerm || permissions.includes('support'));
    const canDelete = Boolean(isOwner || hasPlatformPerm);
    const [conversations, setConversations] = useState<any>([]);
    const [config, setConfig] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [loading, setLoading] = useState<any>(true);
    const [creatingTestConv, setCreatingTestConv] = useState<any>(false);
    const [deletingId, setDeletingId] = useState<any>(null);
    const fetchConfig = useCallback(async () => {
        try {
            const res = await fetch('/api/marketing/developer/meta/config');
            const data = await res.json();
            if (data.success && data.config) {
                setConfig(data.config);
            }
        }
        catch (err: any) {
            console.error('Failed to fetch Meta config:', err);
        }
    }, []);
    const fetchConversations = useCallback(async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            const url = `/api/marketing/developer/meta/conversations?platform=${platform}&status=ALL`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success && Array.isArray(data.records)) {
                setConversations(data.records);
            }
        }
        catch (err: any) {
            console.error('Failed to fetch conversations:', err);
        }
        finally {
            if (showLoading)
                setLoading(false);
        }
    }, [platform]);
    useEffect(() => {
        fetchConfig();
        fetchConversations(true);
    }, [fetchConfig, fetchConversations]);
    const { connected: socketConnected } = useSocketRooms([`meta:${platform}`], {
        'meta:message': (payload: any) => {
            if (payload?.platform === platform)
                fetchConversations(false);
        },
        'meta:conversation_updated': (payload: any) => {
            if (payload?.platform === platform)
                fetchConversations(false);
        },
        'meta:conversation_deleted': (payload: any) => {
            if (payload?.platform === platform)
                fetchConversations(false);
        },
    });
    useEffect(() => {
        if (socketConnected)
            return;
        const interval = setInterval(() => {
            fetchConversations(false);
        }, 8000);
        return () => clearInterval(interval);
    }, [socketConnected, fetchConversations]);
    const handleCreateTestConversation = async () => {
        try {
            setCreatingTestConv(true);
            const randomId = Math.floor(1000 + Math.random() * 9000);
            const res = await fetch('/api/marketing/developer/meta/conversations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    platform,
                    recipientName: `${platform === 'whatsapp' ? 'WhatsApp Lead' : platform === 'instagram' ? 'Instagram Lead' : 'Facebook Customer'} #${randomId}`,
                    recipientPhone: platform === 'whatsapp' ? `+1-555-${randomId}` : null,
                    initialMessage: `Hello! I am reaching out with a question about our enrollment system on ${title}.`,
                }),
            });
            const data = await res.json();
            if (data.success) {
                await fetchConversations(false);
            }
        }
        catch (err: any) {
            console.error('Failed to create test conversation:', err);
        }
        finally {
            setCreatingTestConv(false);
        }
    };
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const handleDeleteConversation = async (id: any, e: any) => {
        if (e)
            e.stopPropagation();
        setDeletingId(id);
        try {
            const res = await fetch(`/api/marketing/developer/meta/conversations?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                setConversations((prev: any) => prev.filter((c: any) => c.id !== id));
            }
        }
        catch (err: any) {
            console.error('Delete error:', err);
        }
        finally {
            setDeletingId(null);
        }
    };
    const channelConfig = config?.[platform];
    const isConfigured = Boolean(typeof channelConfig === 'object' && channelConfig !== null
        ? channelConfig.configured
        : channelConfig);
    const filteredConvs = conversations.filter((c: any) => {
        let matchesStatus = true;
        const st = String(c.status || 'OPEN').toUpperCase();
        if (statusFilter === 'OPEN') {
            matchesStatus = st === 'OPEN';
        }
        else if (statusFilter === 'ACTIVE') {
            matchesStatus = st === 'ACTIVE' || st === 'OPEN';
        }
        else if (statusFilter === 'RESOLVED') {
            matchesStatus = st === 'RESOLVED';
        }
        else if (statusFilter === 'CLOSED') {
            matchesStatus = st === 'CLOSED';
        }
        if (!matchesStatus)
            return false;
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        const lastMsg = (c.last_message || c.last_message_text || '').toLowerCase();
        return (c.recipient_name?.toLowerCase().includes(q) ||
            c.recipient_phone?.toLowerCase().includes(q) ||
            lastMsg.includes(q) ||
            String(c.id).includes(q));
    });
    const totalCount = conversations.length;
    const openCount = conversations.filter((c: any) => String(c.status || 'OPEN').toUpperCase() === 'OPEN').length;
    const activeCount = conversations.filter((c: any) => ['OPEN', 'ACTIVE'].includes(String(c.status || '').toUpperCase())).length;
    const resolvedCount = conversations.filter((c: any) => ['RESOLVED', 'CLOSED'].includes(String(c.status || '').toUpperCase())).length;
    if (!canManage) {
        return (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-8 text-center max-w-md mx-auto my-12">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-2">{t("Access Restricted")}</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Your account role (<span className="font-medium capitalize">{user?.role || 'developer'}</span>) does not have permission to manage this workspace.
        </p>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div className="flex items-center gap-3">
          <Link href={`/developer/${platform}-messages`} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors">
            {t("Back")}</Link>
          <div>
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {title} {t("Workspace")}</h1>
              <span className="text-[9px] font-medium uppercase px-1.5 py-0.2 rounded border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                {t("Support Hub")}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-normal border transition-colors ${isConfigured
            ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'
            : 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary'}`}>
            <span className={`w-2 h-2 rounded ${isConfigured ? 'bg-primary' : 'bg-secondary'}`}/>
            <span>{isConfigured ? 'Meta API Connected' : 'Demo Mode'}</span>
          </div>

          <button type="button" onClick={handleCreateTestConversation} disabled={creatingTestConv} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer">
            {creatingTestConv ? 'Creating...' : 'Test Thread'}
          </button>

          <button type="button" onClick={() => fetchConversations(true)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer">
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
        <div onClick={() => setStatusFilter('RESOLVED')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'RESOLVED'
            ? 'border-secondary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary mb-1">{t("Closed / Resolved")}</div>
          <div className="text-xl font-semibold text-secondary dark:text-secondary">{resolvedCount}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="w-full sm:w-80">
          <input type="text" aria-label={t("Search visitor, developer, or message")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'OPEN', label: 'Open' },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'RESOLVED', label: 'Resolved' },
        ].map((tab: any) => (<button key={tab.id} type="button" onClick={() => setStatusFilter(tab.id)} className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer shrink-0 ${statusFilter === tab.id
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
              {tab.label}
            </button>))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
        {loading && conversations.length === 0 ? (<div className="p-12 flex items-center justify-center">
            <div className="loader loader-md"/>
          </div>) : filteredConvs.length === 0 ? (<div className="p-12 text-center text-slate-400 space-y-1">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">{t("No conversations found")}</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchTerm || statusFilter !== 'ALL'
                ? 'Try adjusting your search query or filter criteria.'
                : 'No customer messages have arrived on this channel yet.'}
            </p>
          </div>) : (<div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredConvs.map((c: any) => {
                const status = String(c.status || 'OPEN').toUpperCase();
                const name = c.recipient_name || (platform === 'whatsapp' ? c.recipient_phone : null) || 'Customer';
                const messagePreview = c.last_message || c.last_message_text;
                return (<div key={c.id} onClick={() => router.push(`/developer/${platform}-messages?convId=${c.id}`)} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center font-semibold text-sm shrink-0">
                      {name.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:underline">
                          {name}
                        </h3>
                        <span className="font-mono text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                          #{c.id}
                        </span>

                        <span className={`text-[9px] font-medium uppercase px-1.5 py-0.5 rounded border ${status === 'RESOLVED'
                        ? 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary'
                        : 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'}`}>
                          {status}
                        </span>

                        {c.unread_count > 0 && (<span className="text-[9px] font-medium uppercase text-secondary bg-secondary/10 border border-secondary/25 px-1.5 py-0.5 rounded">
                            {c.unread_count} {t("new msg")}</span>)}
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate mb-1">
                        {messagePreview ? (<>
                            <span className="font-medium text-slate-500">
                              {c.last_sender_type === 'page' || c.last_sender_type === 'STAFF' ? 'Staff: ' : 'Customer: '}
                            </span>
                            {messagePreview}
                          </>) : (<span className="text-slate-400 italic">{t("No messages yet")}</span>)}
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap">
                        <span>
                          {c.last_message_at
                        ? new Date(c.last_message_at).toLocaleString()
                        : c.created_at
                            ? new Date(c.created_at).toLocaleDateString()
                            : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    <Link href={`/developer/${platform}-messages?convId=${c.id}`} onClick={(e: any) => e.stopPropagation()} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors">
                      {t("Join Chat")}</Link>

                    {canDelete && (confirmDeleteId === c.id ? (<span className="inline-flex items-center gap-1" onClick={(e: any) => e.stopPropagation()}>
                        <button type="button" disabled={deletingId === c.id} onClick={(e: any) => handleDeleteConversation(c.id, e)} className="px-2 py-1 rounded bg-secondary text-white text-xs font-medium cursor-pointer disabled:opacity-50">
                          {deletingId === c.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmDeleteId(null); }} className="px-2 py-1 rounded border border-slate-300 text-slate-600 text-xs cursor-pointer">
                          {t("Cancel")}</button>
                      </span>) : (<button type="button" onClick={(e: any) => { e.stopPropagation(); setConfirmDeleteId(c.id); }} className="px-2 py-1 rounded border border-secondary/30 text-secondary hover:bg-secondary/10 text-xs font-medium transition-colors cursor-pointer">
                        {t("Delete")}</button>))}
                  </div>
                </div>);
            })}
          </div>)}
      </div>
    </div>);
}
