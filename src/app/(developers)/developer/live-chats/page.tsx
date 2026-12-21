'use client';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import ChatUsersSwipeBar from 'src/component/marketing/developer/ChatUsersSwipeBar';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';

export default function AdminLiveChatsPage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryChatId = searchParams.get('chatId');

  const [chats, setChats] = useState<any[]>([]);
  const [activeChatId, setActiveChatId] = useState<any>(null);
  const [activeChat, setActiveChat] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [replyMessage, setReplyMessage] = useState<string>('');
  const [sendingReply, setSendingReply] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<{ text: string; type: string }>({ text: '', type: '' });

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const messagesEndRef = useRef<any>(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const notify = (text: string, type: string = 'success') => {
    setActionNotice({ text, type });
    setTimeout(() => setActionNotice({ text: '', type: '' }), 4000);
  };

  const fetchChats = useCallback(
    async (showLoading: boolean = false) => {
      try {
        if (showLoading) setLoading(true);
        const res = await fetch('/api/developer/live_chats');
        const data = await res.json();
        if (data.success && Array.isArray(data.records)) {
          setChats(data.records);
          if (data.currentUser) setCurrentUser(data.currentUser);
          if (data.records.length > 0) {
            const sorted = [...data.records].sort((a: any, b: any) => {
              const timeA = a.last_message_at || a.updated_at || a.created_at;
              const timeB = b.last_message_at || b.updated_at || b.created_at;
              return new Date(timeB).getTime() - new Date(timeA).getTime();
            });
            setActiveChatId((prev: any) => {
              if (prev && data.records.some((c: any) => String(c.id) === String(prev))) {
                return prev;
              }
              return queryChatId || sorted[0].id;
            });
          } else {
            setActiveChatId(null);
            setActiveChat(null);
            setMessages([]);
          }
        }
      } catch (e: any) {
        console.error('Failed to fetch live chats:', e);
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [queryChatId]
  );

  useEffect(() => {
    fetchChats(true);
  }, [fetchChats]);

  const fetchActiveChatDetails = useCallback(async (chatId: any, showLoading: boolean = false) => {
    if (!chatId) return;
    try {
      if (showLoading) setLoadingMessages(true);
      const res = await fetch(`/api/developer/live_chats?chatId=${chatId}`);
      const data = await res.json();
      if (data.success && data.chat) {
        setActiveChat(data.chat);
        setMessages(data.messages || []);
        if (data.currentUser) setCurrentUser(data.currentUser);
      }
    } catch (err: any) {
      console.error('Error fetching chat messages:', err);
    } finally {
      if (showLoading) setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (activeChatId) {
      fetchActiveChatDetails(activeChatId, true);
    }
  }, [activeChatId, fetchActiveChatDetails]);

  const { connected: socketConnected } = useSocketRooms(
    ['live_chats:list', activeChatId ? `live_chat:${activeChatId}` : null],
    {
      'live_chat:message': (payload: any) => {
        if (payload?.message && String(payload.chatId) === String(activeChatId)) {
          setMessages((prev: any[]) =>
            prev.some((m: any) => String(m.id) === String(payload.message.id))
              ? prev
              : [...prev, payload.message]
          );
        }
        if (payload?.chat && String(payload.chatId) === String(activeChatId)) {
          setActiveChat((prev: any) => (prev ? { ...prev, ...payload.chat } : prev));
        }
        fetchChats(false);
      },
      'live_chat:updated': (payload: any) => {
        if (payload?.chat && String(payload.chatId) === String(activeChatId)) {
          if (payload.chat.deleted) {
            setActiveChatId(null);
            setActiveChat(null);
            setMessages([]);
          } else {
            setActiveChat((prev: any) => (prev ? { ...prev, ...payload.chat } : prev));
          }
        }
        fetchChats(false);
      },
      'live_chat:started': () => {
        fetchChats(false);
      },
    }
  );

  useEffect(() => {
    if (socketConnected) return;
    const interval = setInterval(() => {
      fetchChats(false);
      if (activeChatId) {
        fetchActiveChatDetails(activeChatId, false);
      }
    }, 8000);
    return () => clearInterval(interval);
  }, [socketConnected, activeChatId, fetchChats, fetchActiveChatDetails]);

  const handleSendReply = async (e: any) => {
    if (e) e.preventDefault();
    const text = replyMessage.trim();
    if (!text || !activeChatId || sendingReply) return;
    setSendingReply(true);
    try {
      const res = await fetch('/api/developer/live_chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: activeChatId,
          message: text,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setReplyMessage('');
        if (data.messageRecord) {
          setMessages((prev: any) =>
            prev.some((m: any) => String(m.id) === String(data.messageRecord.id))
              ? prev
              : [...prev, data.messageRecord]
          );
        }
        await fetchChats(false);
      } else {
        notify(data.error || 'Failed to send reply', 'error');
      }
    } catch (err: any) {
      console.error('Error sending reply:', err);
      notify('Network error sending message', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleToggleStatus = async (newStatus: string) => {
    if (!activeChatId) return;
    try {
      const res = await fetch('/api/developer/live_chats', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: activeChatId,
          status: newStatus,
        }),
      });
      const data = await res.json();
      if (data.success) {
        notify(`Chat status updated to ${newStatus}`);
        await fetchChats(false);
        await fetchActiveChatDetails(activeChatId, false);
      }
    } catch (err: any) {
      console.error('Error updating status:', err);
    }
  };

  const filteredChats = useMemo(() => {
    return chats.filter((c: any) => {
      const term = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !term ||
        String(c.id || '').includes(term) ||
        String(c.visitor_name || '').toLowerCase().includes(term) ||
        String(c.visitor_email || '').toLowerCase().includes(term) ||
        String(c.last_message || '').toLowerCase().includes(term);

      const status = String(c.status || 'OPEN').toUpperCase();
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'OPEN' && status === 'OPEN') ||
        (statusFilter === 'ACTIVE' && status === 'ACTIVE') ||
        (statusFilter === 'RESOLVED' && (status === 'RESOLVED' || status === 'CLOSED'));

      return matchesSearch && matchesStatus;
    });
  }, [chats, searchTerm, statusFilter]);

  useEffect(() => {
    if (filteredChats.length > 0) {
      const exists = filteredChats.some((c: any) => String(c.id) === String(activeChatId));
      if (!exists) {
        setActiveChatId(filteredChats[0].id);
      }
    }
  }, [filteredChats, activeChatId]);

  return (
    <div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Visitor Live Chats")}</h1>
            <span className="magic-pill text-[9px] font-medium">
              {t("Support & Comms")}</span>
          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Real-time chat messaging with website visitors, prospects, and prospective institutional clients.")}</p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="w-full sm:w-56">
            <label className="block text-[10px] font-semibold text-fg-muted mb-0.5">
              {t("Search Live Chats")}</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e: any) => setSearchTerm(e.target.value)}
              className="input-style px-2.5 py-1 text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-fg-muted mb-0.5">
              {t("Status Filter")}</label>
            <select
              value={statusFilter}
              onChange={(e: any) => setStatusFilter(e.target.value)}
              className="input-style px-2.5 py-1 text-xs cursor-pointer"
            >
              <option value="ALL">{t("All Statuses")}</option>
              <option value="OPEN">{t("Open Only")}</option>
              <option value="ACTIVE">{t("Active Only")}</option>
              <option value="RESOLVED">{t("Resolved Only")}</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 pt-2 sm:pt-0">
            <button
              type="button"
              onClick={() => fetchChats(true)}
              className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer"
            >
              {t("Refresh")}</button>
            <Link
              href="/developer/live-chats/details"
              className="magic-btn-primary px-2.5 py-1 text-xs cursor-pointer"
            >
              {t("Table View")}</Link>
          </div>
        </div>
      </div>

      {actionNotice.text && (
        <div
          className={`p-3 rounded-lg text-xs font-medium border ${
            actionNotice.type === 'error'
              ? 'bg-primary-soft border-primary-border text-primary'
              : 'bg-secondary-soft border-secondary-border text-secondary'
          }`}
        >
          {actionNotice.text}
        </div>
      )}

      <ChatUsersSwipeBar
        users={filteredChats.map((c: any) => ({
          id: c.id,
          name: c.visitor_name || 'Visitor',
          avatar: null,
          lastMessageAt: c.last_message_at || c.updated_at || c.created_at,
          unreadCount: c.unread_count || 0,
          active: String(c.id) === String(activeChatId),
          onClick: () => setActiveChatId(c.id),
        }))}
        activeId={activeChatId}
      />

      {loading && chats.length === 0 ? (
        <LoadingScreen fullScreen={false} label="Loading live chats..." />
      ) : filteredChats.length === 0 ? (
        <div className="magic-card p-12 text-center">
          <h3 className="text-base font-semibold text-fg mb-1">
            {t("No live chats found")}</h3>
          <p className="text-xs text-fg-muted mb-4">
            {searchTerm || statusFilter !== 'ALL'
              ? 'No chat sessions match your search keyword or status filter criteria.'
              : 'There are currently no active visitor chat sessions.'}
          </p>
          {(searchTerm || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
              }}
              className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer"
            >
              {t("Clear Filters")}</button>
          )}
        </div>
      ) : activeChat ? (
        <div className="magic-card overflow-hidden flex flex-col h-[650px]">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3 bg-bg-subtle">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-surface-muted text-fg border border-border flex items-center justify-center font-semibold text-xs shrink-0">
                {activeChat.visitor_name?.charAt(0)?.toUpperCase() || 'V'}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-fg truncate">
                    {activeChat.visitor_name}
                  </h2>
                  <span
                    className={`magic-pill text-[9px] font-medium uppercase ${
                      String(activeChat.status).toUpperCase() === 'ACTIVE'
                        ? 'magic-pill-secondary'
                        : String(activeChat.status).toUpperCase() === 'OPEN'
                        ? 'magic-pill-primary'
                        : ''
                    }`}
                  >
                    {activeChat.status || 'OPEN'}
                  </span>
                </div>
                <p className="text-xs text-fg-muted truncate">
                  {activeChat.visitor_email || 'Guest visitor'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {String(activeChat.status).toUpperCase() !== 'RESOLVED' ? (
                <button
                  type="button"
                  onClick={() => handleToggleStatus('RESOLVED')}
                  className="px-2.5 py-1 text-xs font-medium rounded-md border border-secondary-border text-secondary bg-secondary-soft hover:opacity-90 transition-colors cursor-pointer"
                >
                  {t("Resolve")}</button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleToggleStatus('ACTIVE')}
                  className="px-2.5 py-1 text-xs font-medium rounded-md border border-primary-border text-primary bg-primary-soft hover:opacity-90 transition-colors cursor-pointer"
                >
                  {t("Re-open")}</button>
              )}

              <Link
                href="/developer/live-chats/details"
                className="magic-btn-secondary px-2.5 py-1 text-xs"
              >
                {t("Details")}</Link>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-bg-subtle">
            {loadingMessages && messages.length === 0 ? (
              <div className="h-40 flex items-center justify-center">
                <LoadingScreen fullScreen={false} size="sm" label="Loading conversation thread..." />
              </div>
            ) : (
              messages.map((m: any) => {
                const isStaff =
                  m.sender_type === 'DEVELOPER' ||
                  m.sender_type === 'STAFF' ||
                  m.sender_type === 'ADMIN';
                return (
                  <div
                    key={m.id}
                    className={`flex items-end gap-2 ${isStaff ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isStaff && (
                      <div className="w-7 h-7 rounded-md bg-surface-muted border border-border text-fg flex items-center justify-center font-semibold text-[10px] shrink-0 mb-1">
                        {(m.sender_name || 'V').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div
                      className={`max-w-[75%] sm:max-w-md rounded-lg p-3 text-xs leading-relaxed ${
                        isStaff
                          ? 'bg-primary text-light'
                          : 'bg-surface border border-border text-fg'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 text-[10px] opacity-75">
                        <span className="font-semibold">
                          {m.sender_name || (isStaff ? 'Support Staff' : 'Visitor')}
                        </span>
                        <span>•</span>
                        <span className="tabular-nums">
                          {m.created_at
                            ? new Date(m.created_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words">{m.message}</p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSendReply}
            className="p-3 border-t border-border bg-surface flex items-center gap-2"
          >
            <input
              type="text"
              value={replyMessage}
              onChange={(e: any) => setReplyMessage(e.target.value)}
              disabled={sendingReply}
              className="input-style flex-1 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={!replyMessage.trim() || sendingReply}
              className="magic-btn-primary px-3 py-1.5 disabled:opacity-50 text-xs cursor-pointer shrink-0"
            >
              {t("Send")}</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
