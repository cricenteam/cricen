'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FiSearch, FiSend, FiRefreshCw, FiCheck, FiCheckCircle, FiAlertCircle, FiTrash2, FiExternalLink, FiUser, FiPhone } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function MessageWhatsappPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [loading, setLoading] = useState<any>(true);
    const [conversations, setConversations] = useState<any>([]);
    const [stats, setStats] = useState<any>({ totalThreads: 0, openThreads: 0, totalUnread: 0 });
    const [metaConfig, setMetaConfig] = useState<any>(null);
    const [websiteId, setWebsiteId] = useState<any>(null);
    const [selectedConv, setSelectedConv] = useState<any>(null);
    const [messages, setMessages] = useState<any>([]);
    const [messagesLoading, setMessagesLoading] = useState<any>(false);
    const [searchQuery, setSearchQuery] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [replyText, setReplyText] = useState<any>('');
    const [sending, setSending] = useState<any>(false);
    const [actionError, setActionError] = useState<any>(null);
    const messagesEndRef = useRef<any>(null);
    useEffect(() => {
        fetchConversations();
    }, [domain]);
    useEffect(() => {
        if (selectedConv) {
            fetchMessages(selectedConv.id);
        }
    }, [selectedConv]);
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);
    useSocketRooms(
        [
            websiteId ? `meta:website:${websiteId}:whatsapp` : null,
            selectedConv?.id ? `meta:website_conv:${selectedConv.id}` : null,
        ],
        {
            'website_meta:message': (payload: any) => {
                if (payload?.platform !== 'whatsapp')
                    return;
                if (payload?.record && String(payload.conversationId) === String(selectedConv?.id)) {
                    setMessages((prev: any[]) => {
                        if (prev.some((m: any) => String(m.id) === String(payload.record.id))) {
                            return prev;
                        }
                        const filtered = prev.filter(
                            (m: any) =>
                                !(
                                    String(m.id).startsWith('temp_') &&
                                    m.delivery_status === 'SENDING' &&
                                    m.message_text === payload.record.message_text
                                )
                        );
                        return [...filtered, payload.record];
                    });
                }
                fetchConversations();
            },
            'website_meta:conversation_updated': (payload: any) => {
                if (payload?.platform !== 'whatsapp')
                    return;
                if (payload?.record && String(payload.conversationId) === String(selectedConv?.id)) {
                    setSelectedConv((prev: any) => (prev ? { ...prev, ...payload.record } : prev));
                }
                fetchConversations();
            },
        }
    );
    const fetchConversations = async () => {
        setLoading(true);
        setActionError(null);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/messages?platform=whatsapp`);
            const data = await res.json();
            if (data.success) {
                setConversations(data.conversations || []);
                setStats(data.stats || { totalThreads: 0, openThreads: 0, totalUnread: 0 });
                setMetaConfig(data.metaConfig || null);
                if (data.websiteId)
                    setWebsiteId(data.websiteId);
                if (!selectedConv && data.conversations?.length > 0) {
                    setSelectedConv(data.conversations[0]);
                }
            }
        }
        catch (err: any) {
            console.error('Failed to load WhatsApp messages:', err);
            setActionError('Failed to load conversations.');
        }
        finally {
            setLoading(false);
        }
    };
    const fetchMessages = async (convId: any) => {
        setMessagesLoading(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/messages?platform=whatsapp&conversationId=${convId}`);
            const data = await res.json();
            if (data.success) {
                setMessages(data.messages || []);
                setConversations((prev: any) => prev.map((c: any) => (c.id === convId ? { ...c, unread_count: 0 } : c)));
            }
        }
        catch (err: any) {
            console.error('Failed to fetch messages for conversation:', err);
        }
        finally {
            setMessagesLoading(false);
        }
    };
    const handleSendMessage = async (e?: any) => {
        e?.preventDefault();
        if (!replyText.trim() || !selectedConv || sending)
            return;
        const textToSend = replyText.trim();
        setSending(true);
        setActionError(null);
        const tempMessage: any = {
            id: `temp_${Date.now()}`,
            conversation_id: selectedConv.id,
            platform: 'whatsapp',
            sender_type: 'STAFF',
            sender_name: 'You',
            message_text: textToSend,
            delivery_status: 'SENDING',
            created_at: new Date().toISOString()
        };
        setMessages((prev: any) => [...prev, tempMessage]);
        setReplyText('');
        try {
            const res = await fetch(`/api/${domain}/staff/panel/messages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    conversationId: selectedConv.id,
                    messageText: textToSend,
                    platform: 'whatsapp'
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to dispatch message to WhatsApp Cloud API.');
            }
            setMessages((prev: any) =>
                prev.some((m: any) => String(m.id) === String(data.message?.id))
                    ? prev.filter((m: any) => m.id !== tempMessage.id)
                    : prev.map((m: any) => (m.id === tempMessage.id ? data.message : m))
            );
            setConversations((prev: any) => prev.map((c: any) => c.id === selectedConv.id
                ? { ...c, last_message: textToSend, last_message_at: new Date().toISOString() }
                : c));
            if (data.dispatchError) {
                setActionError(`Saved locally, but WhatsApp dispatch reported: ${data.dispatchError}`);
            }
        }
        catch (err: any) {
            setActionError(err.message);
            setMessages((prev: any) => prev.map((m: any) => m.id === tempMessage.id ? { ...m, delivery_status: 'FAILED', error_message: err.message } : m));
        }
        finally {
            setSending(false);
        }
    };
    const handleUpdateStatus = async (convId: any, newStatus: any) => {
        try {
            const res = await fetch(`/api/${domain}/staff/panel/messages`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    conversationId: convId,
                    status: newStatus
                })
            });
            const data = await res.json();
            if (data.success) {
                setConversations((prev: any) => prev.map((c: any) => (c.id === convId ? { ...c, status: newStatus } : c)));
                if (selectedConv?.id === convId) {
                    setSelectedConv((prev: any) => ({ ...prev, status: newStatus }));
                }
            }
        }
        catch (err: any) {
            console.error('Failed to update status:', err);
        }
    };
    const handleDeleteConversation = async (convId: any) => {
        if (!true)
            return;
        try {
            const res = await fetch(`/api/${domain}/staff/panel/messages?conversationId=${convId}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                setConversations((prev: any) => prev.filter((c: any) => c.id !== convId));
                if (selectedConv?.id === convId) {
                    setSelectedConv(null);
                    setMessages([]);
                }
            }
        }
        catch (err: any) {
            console.error('Failed to delete conversation:', err);
        }
    };
    const filteredConversations = conversations.filter((c: any) => {
        const matchesSearch = (c.recipient_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.recipient_phone || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.last_message || '').toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
        return matchesSearch && matchesStatus;
    });
    const hasWhatsappConfig = Boolean(metaConfig?.whatsapp?.configured);
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FaWhatsapp className="text-emerald-600" size={18}/> {t("WhatsApp Cloud API")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Direct institutional WhatsApp messages, admission queries, and automated student notifications.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            <span>{stats.totalThreads} {t("Chats")}</span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="text-emerald-600 dark:text-emerald-400">{stats.openThreads} {t("Open")}</span>
            {stats.totalUnread > 0 && (<>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span className="text-emerald-600 font-semibold">{stats.totalUnread} {t("Unread")}</span>
              </>)}
          </div>

          <button onClick={fetchConversations} disabled={loading} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50" title={t("Refresh Conversations")}>
            <FiRefreshCw className={loading ? 'animate-spin' : ''} size={14}/>
          </button>
        </div>
      </div>

      {!hasWhatsappConfig && (<div className="p-3 rounded text-xs bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FiAlertCircle className="text-emerald-600 shrink-0" size={16}/>
            <span>
              <strong>{t("Notice")}{":"}</strong> <code className="font-mono bg-emerald-100 dark:bg-emerald-900/60 px-1 rounded">WHATSAPP_PHONE_NUMBER_ID</code> {t("or")}{' '}<code className="font-mono bg-emerald-100 dark:bg-emerald-900/60 px-1 rounded">META_PAGE_ACCESS_TOKEN</code> is missing for this website.
            </span>
          </div>
          <Link href="/staff-panel/configure-meta" className="px-2.5 py-1 rounded text-[11px] font-medium bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 flex items-center gap-1 transition">
            {t("Configure in Meta Settings")}{' '}<FiExternalLink />
          </Link>
        </div>)}

      {actionError && (<div className="p-2.5 rounded text-xs bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} className="text-xs text-rose-500 hover:underline">
            {t("Dismiss")}</button>
        </div>)}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[560px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="lg:col-span-4 border-r border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800 space-y-2">
            <div className="relative">
              <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-emerald-600"/>
              <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13}/>
            </div>

            <div className="flex items-center gap-1 text-[11px]">
              {['ALL', 'OPEN', 'RESOLVED'].map((filter: any) => (<button key={filter} onClick={() => setStatusFilter(filter)} className={`px-2.5 py-0.5 rounded transition cursor-pointer ${statusFilter === filter
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-medium'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                  {filter}
                </button>))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 max-h-[500px]">
            {filteredConversations.length === 0 ? (<div className="p-8 text-center text-xs text-slate-400 dark:text-slate-500">
                <FaWhatsapp className="mx-auto mb-2 text-slate-300 dark:text-slate-700" size={24}/>
                <p>{t("No WhatsApp conversations.")}</p>
                <p className="text-[11px] text-slate-400 mt-1">{t("Inbound messages from parents and students will appear here.")}</p>
              </div>) : (filteredConversations.map((conv: any) => {
            const isSelected = selectedConv?.id === conv.id;
            return (<div key={conv.id} onClick={() => setSelectedConv(conv)} className={`p-3 cursor-pointer transition ${isSelected
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-l-2 border-emerald-600'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 truncate">
                        <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center font-semibold text-xs shrink-0">
                          {conv.recipient_name ? conv.recipient_name.charAt(0).toUpperCase() : <FiUser />}
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {conv.recipient_name || conv.recipient_phone || 'WhatsApp User'}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {conv.last_message || 'No messages'}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[10px] text-slate-400">
                          {conv.last_message_at
                    ? new Date(conv.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : ''}
                        </p>
                        {conv.unread_count > 0 && (<span className="inline-block mt-1 px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-emerald-600 text-white">
                            {conv.unread_count}
                          </span>)}
                      </div>
                    </div>
                  </div>);
        }))}
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col justify-between">
          {selectedConv ? (<>
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-semibold text-xs">
                    {selectedConv.recipient_name ? selectedConv.recipient_name.charAt(0).toUpperCase() : 'W'}
                  </div>
                  <div>
                    <h2 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {selectedConv.recipient_name || 'WhatsApp Contact'}
                      {selectedConv.recipient_phone && (<span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                          <FiPhone size={10}/> +{selectedConv.recipient_phone}
                        </span>)}
                    </h2>
                    <p className="text-[10px] text-slate-400">
                      {t("Channel: WhatsApp Cloud API • Status")}{":"}{' '}{selectedConv.status || 'OPEN'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select value={selectedConv.status || 'OPEN'} onChange={(e: any) => handleUpdateStatus(selectedConv.id, e.target.value)} className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-hidden cursor-pointer">
                    <option value="OPEN">{t("Open")}</option>
                    <option value="RESOLVED">{t("Resolved")}</option>
                    <option value="SPAM">{t("Spam")}</option>
                  </select>

                  <button onClick={() => handleDeleteConversation(selectedConv.id)} className="p-1.5 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer" title={t("Delete Conversation")}>
                    <FiTrash2 size={14}/>
                  </button>
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-3 max-h-[420px] bg-slate-50/20 dark:bg-slate-950/10">
                {messagesLoading ? (<div className="py-12 flex justify-center items-center">
                    <div className="loader loader-sm"/>
                  </div>) : messages.length === 0 ? (<div className="py-12 text-center text-xs text-slate-400">
                    {t("No messages in this chat.")}</div>) : (messages.map((msg: any) => {
                const isStaff = msg.sender_type === 'STAFF';
                return (<div key={msg.id} className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}>
                        <div className={`max-w-[75%] rounded-lg px-3 py-2 text-xs leading-relaxed ${isStaff
                        ? 'bg-emerald-700 text-white rounded-br-xs'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-bl-xs shadow-2xs'}`}>
                          <p className="whitespace-pre-wrap break-words">{msg.message_text}</p>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400 px-1">
                          <span>
                            {msg.created_at
                        ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : ''}
                          </span>
                          {isStaff && (<span>
                              {msg.delivery_status === 'SENT' ? (<FiCheckCircle className="text-emerald-500 inline" size={10}/>) : msg.delivery_status === 'SENDING' ? (<span className="text-amber-500 text-[9px]">{t("sending...")}</span>) : msg.delivery_status === 'FAILED' ? (<span className="text-rose-500 text-[9px]" title={msg.error_message}>{t("failed")}</span>) : (<FiCheck className="inline" size={10}/>)}
                            </span>)}
                        </div>
                      </div>);
            }))}
                <div ref={messagesEndRef}/>
              </div>

              <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                <form onSubmit={handleSendMessage} className="flex items-end gap-2">
                  <textarea rows={2} value={replyText} onChange={(e: any) => setReplyText(e.target.value)} onKeyDown={(e: any) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                }
            }} className="flex-1 text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-emerald-600 resize-none transition"/>
                  <button type="submit" disabled={sending || !replyText.trim()} className="px-4 py-2 rounded text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 h-[42px]">
                    <FiSend /> {sending ? 'Sending...' : 'Send'}
                  </button>
                </form>
              </div>
            </>) : (<div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <FaWhatsapp size={36} className="text-slate-200 dark:text-slate-800 mb-2"/>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">{t("Select a WhatsApp Conversation")}</p>
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                {t("Choose a parent or student inquiry from the left to read messages and send direct responses.")}</p>
            </div>)}
        </div>
      </div>
    </div>);
}
