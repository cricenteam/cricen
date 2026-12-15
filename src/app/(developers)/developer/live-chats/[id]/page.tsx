'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import ChatUsersSwipeBar from 'src/component/marketing/developer/ChatUsersSwipeBar';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function SingleLiveChatPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const chatId = params?.id;
    const [chat, setChat] = useState<any>(null);
    const [messages, setMessages] = useState<any>([]);
    const [developers, setDevelopers] = useState<any>([]);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [allChats, setAllChats] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>('');
    const [replyMessage, setReplyMessage] = useState<any>('');
    const [sendingReply, setSendingReply] = useState<any>(false);
    const [statusLoading, setStatusLoading] = useState<any>(false);
    const [assignLoading, setAssignLoading] = useState<any>(false);
    const [deleting, setDeleting] = useState<any>(false);
    const [confirmDeleteEntity, setConfirmDeleteEntity] = useState<boolean>(false);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [actionNotice, setActionNotice] = useState<any>({ text: '', type: '' });
    const notify = (text: any, type: any = 'success') => {
        setActionNotice({ text, type });
        setTimeout(() => setActionNotice({ text: '', type: '' }), 5000);
    };
    const messagesEndRef = useRef<any>(null);
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };
    useEffect(() => {
        scrollToBottom();
    }, [messages]);
    const fetchChatDetails = useCallback(async (showLoading: any = false) => {
        if (!chatId)
            return;
        try {
            if (showLoading)
                setLoading(true);
            setError('');
            const res = await fetch(`/api/marketing/developer/live_chats?chatId=${chatId}`);
            const data = await res.json();
            if (data.success && data.chat) {
                setChat(data.chat);
                setMessages(data.messages || []);
                if (data.developers)
                    setDevelopers(data.developers);
                if (data.currentUser)
                    setCurrentUser(data.currentUser);
            }
            else {
                setError(data.error || 'Live chat session not found.');
            }
        }
        catch (err: any) {
            console.error('Error fetching live chat details:', err);
            setError('Network error while loading live chat.');
        }
        finally {
            if (showLoading)
                setLoading(false);
        }
    }, [chatId]);
    const fetchAllChats = useCallback(async () => {
        try {
            const res = await fetch('/api/marketing/developer/live_chats');
            const data = await res.json();
            if (data.success && Array.isArray(data.records)) {
                setAllChats(data.records);
            }
        }
        catch (e: any) {
            console.error('Failed to fetch live chats for bar:', e);
        }
    }, []);
    useEffect(() => {
        fetchChatDetails(true);
        fetchAllChats();
    }, [fetchChatDetails, fetchAllChats]);
    const { connected: socketConnected } = useSocketRooms(
        ['live_chats:list', chatId ? `live_chat:${chatId}` : null],
        {
            'live_chat:message': (payload: any) => {
                if (payload?.message && String(payload.chatId) === String(chatId)) {
                    setMessages((prev: any[]) =>
                        prev.some((m: any) => String(m.id) === String(payload.message.id))
                            ? prev
                            : [...prev, payload.message]
                    );
                }
                if (payload?.chat && String(payload.chatId) === String(chatId)) {
                    setChat((prev: any) => (prev ? { ...prev, ...payload.chat } : prev));
                }
                fetchAllChats();
            },
            'live_chat:updated': (payload: any) => {
                if (payload?.chat && String(payload.chatId) === String(chatId)) {
                    setChat((prev: any) => (prev ? { ...prev, ...payload.chat } : prev));
                }
                fetchAllChats();
            },
            'live_chat:started': () => {
                fetchAllChats();
            },
        }
    );
    useEffect(() => {
        if (!chatId || socketConnected)
            return;
        const interval = setInterval(() => {
            fetchChatDetails(false);
            fetchAllChats();
        }, 8000);
        return () => clearInterval(interval);
    }, [chatId, socketConnected, fetchChatDetails, fetchAllChats]);
    const handleManualRefresh = async () => {
        if (!chatId || refreshing)
            return;
        setRefreshing(true);
        await fetchChatDetails(false);
        setRefreshing(false);
    };
    const handleSendReply = async (e: any) => {
        if (e)
            e.preventDefault();
        if (!replyMessage.trim() || !chatId || sendingReply)
            return;
        const text = replyMessage.trim();
        setReplyMessage('');
        setSendingReply(true);
        try {
            const res = await fetch('/api/marketing/developer/live_chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chatId: Number(chatId),
                    message: text,
                }),
            });
            const data = await res.json();
            if (data.success && data.record) {
                setMessages((prev: any) =>
                    prev.some((m: any) => String(m.id) === String(data.record.id))
                        ? prev
                        : [...prev, data.record]
                );
                if (chat) {
                    setChat((prev: any) => prev
                        ? {
                            ...prev,
                            status: 'ACTIVE',
                            assigned_developer_id: prev.assigned_developer_id || currentUser?.id,
                            assigned_developer_name: prev.assigned_developer_name || currentUser?.name,
                        }
                        : prev);
                }
            }
            else {
                notify(data.error || 'Failed to dispatch reply.', 'error');
            }
        }
        catch (err: any) {
            console.error('Failed to send reply:', err);
            notify('Error sending message. Please try again.', 'error');
        }
        finally {
            setSendingReply(false);
        }
    };
    const handleStatusChange = async (newStatus: any) => {
        if (!chatId || statusLoading)
            return;
        setStatusLoading(true);
        try {
            const res = await fetch('/api/marketing/developer/live_chats', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: Number(chatId),
                    status: newStatus,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setChat((prev: any) => (prev ? { ...prev, status: newStatus } : prev));
                notify(`Chat status updated to ${newStatus}.`);
            }
            else {
                notify(data.error || 'Failed to update status.', 'error');
            }
        }
        catch (err: any) {
            console.error('Error changing status:', err);
            notify('Error changing status.', 'error');
        }
        finally {
            setStatusLoading(false);
        }
    };
    const handleAssignDeveloper = async (developerId: any) => {
        if (!chatId || assignLoading)
            return;
        setAssignLoading(true);
        try {
            const devId = developerId ? Number(developerId) : null;
            const res = await fetch('/api/marketing/developer/live_chats', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: Number(chatId),
                    assigned_developer_id: devId,
                }),
            });
            const data = await res.json();
            if (data.success) {
                const assignedDev = developers.find((d: any) => Number(d.id) === devId);
                setChat((prev: any) => prev
                    ? {
                        ...prev,
                        assigned_developer_id: devId,
                        assigned_developer_name: assignedDev ? assignedDev.name : null,
                    }
                    : prev);
                notify(assignedDev ? `Assigned to ${assignedDev.name}.` : 'Chat session unassigned.');
            }
            else {
                notify(data.error || 'Failed to assign developer.', 'error');
            }
        }
        catch (err: any) {
            console.error('Error assigning developer:', err);
            notify('Error assigning developer.', 'error');
        }
        finally {
            setAssignLoading(false);
        }
    };
    const handleDeleteChat = async () => {
        
        setDeleting(true);
        try {
            const res = await fetch(`/api/marketing/developer/live_chats?id=${chatId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                router.push('/developer/live-chats');
            }
            else {
                notify(data.error || 'Failed to delete chat.', 'error');
                setDeleting(false);
            }
        }
        catch (err: any) {
            console.error('Error deleting chat:', err);
            notify('Error deleting chat session.', 'error');
            setDeleting(false);
        }
    };
    if (loading) {
        return <LoadingScreen fullScreen={false} label={`Connecting to live chat stream #${chatId}...`}/>;
    }
    if (error || !chat) {
        return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-12 text-center space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t("Chat Session Not Found")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {error || `The chat session with ID #${chatId} does not exist or has been deleted.`}
        </p>
        <Link href="/developer/live-chats" className="inline-block px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer">
          {t("Back to Live Chat Workspace")}</Link>
      </div>);
    }
    const status = String(chat.status || 'OPEN').toUpperCase();
    const isAssignedToMe = currentUser && Number(chat.assigned_developer_id) === Number(currentUser.id);
    return (<div className="w-full space-y-4">
      <ChatUsersSwipeBar users={allChats.map((c: any) => ({
            id: c.id,
            name: c.visitor_name || 'Visitor',
            avatar: null,
            lastMessageAt: c.last_message_at || c.updated_at || c.created_at,
            unreadCount: c.unread_count || 0,
            href: `/developer/live-chats/${c.id}`,
        }))} activeId={chatId}/>

      {actionNotice.text && (<div className={`p-3 rounded flex items-center justify-between text-xs font-medium transition-all ${actionNotice.type === 'error'
                ? 'bg-secondary/10 border border-secondary/25 text-secondary dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80'
                : 'bg-primary/10 border border-primary/25 text-primary dark:bg-primary/90 dark:border-primary dark:text-primary/80'}`}>
          <span>{actionNotice.text}</span>
          <button onClick={() => setActionNotice({ text: '', type: '' })} className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div className="flex items-center gap-3">
          <Link href="/developer/live-chats" className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors">
            {t("Back")}</Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {chat.visitor_name}
              </h1>
              <span className="font-mono text-xs text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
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
                </span>) : (<span className="text-[10px] font-normal text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  {t("Unassigned")}</span>)}
            </div>

            <p className="text-xs text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
              <span>{chat.visitor_email || 'No email provided'}</span>
              {chat.ip_address && <span>{"• "}{t("IP")}{":"}{' '}{chat.ip_address}</span>}
              <span>
                {"• "}{t("Started")}{' '}
                {new Date(chat.created_at).toLocaleDateString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {currentUser && !isAssignedToMe && (<button type="button" disabled={assignLoading} onClick={() => handleAssignDeveloper(currentUser.id)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors cursor-pointer">
              {t("Assign to Me")}</button>)}

          <select value={chat.assigned_developer_id || ''} disabled={assignLoading} onChange={(e: any) => handleAssignDeveloper(e.target.value)} className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 font-normal focus:outline-none focus:border-slate-800 cursor-pointer disabled:opacity-50">
            <option value="">{t("Assign Developer...")}</option>
            {developers.map((dev: any) => (<option key={dev.id} value={dev.id}>
                {dev.name} ({dev.role_name || 'Staff'})
              </option>))}
          </select>

          <select value={status} disabled={statusLoading} onChange={(e: any) => handleStatusChange(e.target.value)} className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none focus:border-slate-800 cursor-pointer disabled:opacity-50">
            <option value="OPEN">{t("Status: OPEN")}</option>
            <option value="ACTIVE">{t("Status: ACTIVE")}</option>
            <option value="RESOLVED">{t("Status: RESOLVED")}</option>
            <option value="CLOSED">{t("Status: CLOSED")}</option>
          </select>

          <button type="button" disabled={refreshing} onClick={handleManualRefresh} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
            {refreshing ? 'Syncing...' : 'Refresh'}
          </button>

          {confirmDeleteEntity ? (<span className="inline-flex items-center gap-1.5"><button type="button" onClick={handleDeleteChat} className="px-2.5 py-1 rounded bg-secondary text-white text-xs font-medium cursor-pointer">{t("Confirm Delete")}</button><button type="button" onClick={() => setConfirmDeleteEntity(false)} className="px-2.5 py-1 rounded border border-slate-300 text-slate-600 text-xs cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmDeleteEntity(true)} className="px-2.5 py-1 rounded border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary hover:bg-secondary/10 dark:hover:bg-secondary/90 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
            {deleting ? 'Deleting...' : 'Delete'}
          </button>)}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden flex flex-col h-[600px]">
        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
          {messages.length === 0 ? (<div className="flex flex-col items-center justify-center h-full text-center text-slate-400">
              <p className="text-xs font-normal">{t("No messages in this chat session yet.")}</p>
            </div>) : (messages.map((msg: any, idx: any) => {
            const isStaff = ['ADMIN', 'STAFF', 'DEVELOPER'].includes(String(msg.sender_type || '').toUpperCase());
            return (<div key={msg.id || idx} className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {isStaff
                    ? msg.sender_name || 'Support Specialist'
                    : `${msg.sender_name || chat.visitor_name} (Visitor)`}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {msg.created_at
                    ? new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                    })
                    : ''}
                    </span>
                  </div>

                  <div className={`max-w-[85%] sm:max-w-[70%] p-3 rounded text-xs leading-relaxed whitespace-pre-wrap ${isStaff
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'}`}>
                    {msg.message}
                  </div>
                </div>);
        }))}
          <div ref={messagesEndRef}/>
        </div>

        <form onSubmit={handleSendReply} className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <input type="text" required value={replyMessage} onChange={(e: any) => setReplyMessage(e.target.value)} className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>

          <button type="submit" disabled={!replyMessage.trim() || sendingReply} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-medium transition-colors cursor-pointer shrink-0">
            {sendingReply ? 'Sending...' : 'Send Reply'}
          </button>
        </form>
      </div>
    </div>);
}
