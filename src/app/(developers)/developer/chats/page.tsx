'use client';
import { useState, useEffect, useContext, useRef } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { FiMessageSquare, FiUserPlus, FiUsers, FiSearch, FiSend, FiImage, FiX, FiShield, FiArrowLeft, FiRefreshCw } from 'react-icons/fi';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperChatsPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Boolean(user?.is_owner) || Number(user?.id) === 1 || Number(user?.role_id) === 1 || permissions.includes('*');
    const isAuthorized = isOwner || permissions.includes('chats') || permissions.includes('chat');
    const [chats, setChats] = useState<any>([]);
    const [availableDevs, setAvailableDevs] = useState<any>([]);
    const [currentDevId, setCurrentDevId] = useState<any>(null);
    const [selectedChat, setSelectedChat] = useState<any>(null);
    const selectedChatIdRef = useRef<any>(null);
    useEffect(() => {
        selectedChatIdRef.current = selectedChat?.id ?? null;
    }, [selectedChat?.id]);
    const [messages, setMessages] = useState<any>([]);
    const [loadingChats, setLoadingChats] = useState<any>(true);
    const [loadingMessages, setLoadingMessages] = useState<any>(false);
    const [textInput, setTextInput] = useState<any>('');
    const [imageUrlInput, setImageUrlInput] = useState<any>('');
    const [showImageInput, setShowImageInput] = useState<any>(false);
    const [sending, setSending] = useState<any>(false);
    const [showDirectPanel, setShowDirectPanel] = useState<any>(false);
    const [showGroupPanel, setShowGroupPanel] = useState<any>(false);
    const [groupTitle, setGroupTitle] = useState<any>('');
    const [selectedGroupDevIds, setSelectedGroupDevIds] = useState<any>([]);
    const [filterSearch, setFilterSearch] = useState<any>('');
    const messagesEndRef = useRef<any>(null);
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };
    const fetchChats = async () => {
        try {
            setLoadingChats(true);
            const res = await fetch('/api/developer/chats');
            const data = await res.json();
            if (data.success) {
                setChats(data.chats || []);
                setAvailableDevs(data.availableDevelopers || []);
                setCurrentDevId(data.currentDeveloperId);
                if (Array.isArray(data.chats) && data.chats.length > 0) {
                    setSelectedChat((prev: any) => prev || data.chats[0]);
                }
            }
        }
        catch (err: any) {
            console.error(err);
        }
        finally {
            setLoadingChats(false);
        }
    };
    const fetchMessages = async (chatId: any) => {
        try {
            setLoadingMessages(true);
            const res = await fetch(`/api/developer/chats/${chatId}/messages`);
            const data = await res.json();
            if (data.success) {
                setMessages(data.messages || []);
                setTimeout(scrollToBottom, 100);
            }
        }
        catch (err: any) {
            console.error(err);
        }
        finally {
            setLoadingMessages(false);
        }
    };
    useEffect(() => {
        if (isAuthorized) {
            fetchChats();
        }
    }, [isAuthorized]);
    useEffect(() => {
        if (selectedChat) {
            fetchMessages(selectedChat.id);
        }
    }, [selectedChat]);
    useSocketRooms(
        ['internal_chats:list', selectedChat?.id ? `internal_chat:${selectedChat.id}` : null],
        {
            'internal_chat:message': (payload: any) => {
                if (payload?.message && String(payload.chatId) === String(selectedChatIdRef.current)) {
                    setMessages((prev: any[]) =>
                        prev.some((m: any) => String(m.id) === String(payload.message.id))
                            ? prev
                            : [...prev, payload.message]
                    );
                    setTimeout(scrollToBottom, 50);
                }
                if (isAuthorized) {
                    fetchChats();
                }
            },
            'internal_chat:updated': () => {
                if (isAuthorized) {
                    fetchChats();
                }
            },
        }
    );
    const handleSendMessage = async (e: any) => {
        e.preventDefault();
        if (!selectedChat)
            return;
        if (!textInput.trim() && !imageUrlInput.trim())
            return;
        try {
            setSending(true);
            const payload: any = {
                message: textInput.trim(),
                images: imageUrlInput.trim()
                    ? [{ url: imageUrlInput.trim(), fileName: 'attachment.jpg' }]
                    : [],
            };
            const res = await fetch(`/api/developer/chats/${selectedChat.id}/messages`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setMessages((prev: any) =>
                    prev.some((m: any) => String(m.id) === String(data.message.id))
                        ? prev
                        : [...prev, data.message]
                );
                setTextInput('');
                setImageUrlInput('');
                setShowImageInput(false);
                setTimeout(scrollToBottom, 100);
                fetchChats();
            }
        }
        catch (err: any) {
            console.error(err);
        }
        finally {
            setSending(false);
        }
    };
    const handleStartDirectChat = async (recipientId: any) => {
        try {
            const res = await fetch('/api/developer/chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: 'DIRECT', recipient_developer_id: recipientId }),
            });
            const data = await res.json();
            if (data.success) {
                setShowDirectPanel(false);
                await fetchChats();
                const found = chats.find((c: any) => c.id === data.chatId);
                if (found)
                    setSelectedChat(found);
            }
        }
        catch (err: any) {
            console.error(err);
        }
    };
    const handleCreateGroupChat = async (e: any) => {
        e.preventDefault();
        if (!groupTitle.trim())
            return;
        try {
            const res = await fetch('/api/developer/chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: 'GROUP',
                    title: groupTitle.trim(),
                    participant_developer_ids: selectedGroupDevIds,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setShowGroupPanel(false);
                setGroupTitle('');
                setSelectedGroupDevIds([]);
                await fetchChats();
            }
        }
        catch (err: any) {
            console.error(err);
        }
    };
    const getChatDisplayName = (chat: any) => {
        if (chat.type === 'GROUP') {
            return chat.title || 'Group Channel';
        }
        const other = (chat.participants || []).find((p: any) => p.id !== currentDevId);
        return other ? other.name : 'Direct Message';
    };
    const getChatSubtitle = (chat: any) => {
        if (chat.type === 'GROUP') {
            return `${(chat.participants || []).length} members`;
        }
        const other = (chat.participants || []).find((p: any) => p.id !== currentDevId);
        return other ? other.role_name || other.role || 'Developer' : '';
    };
    const filteredChats = chats.filter((c: any) => {
        if (!filterSearch.trim())
            return true;
        const name = getChatDisplayName(c).toLowerCase();
        return name.includes(filterSearch.toLowerCase().trim());
    });
    if (!isAuthorized && user) {
        return (<div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full magic-card border-primary-border p-6 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary-soft border border-primary-border text-primary flex items-center justify-center text-xl">
            <FiShield />
          </div>
          <h2 className="text-base font-semibold tracking-tight text-fg mb-1">{t("Access Restricted")}</h2>
          <p className="text-xs text-fg-muted mb-4">{t("You require internal chat permissions to access team channels.")}</p>
          <Link href="/developer/overview" className="magic-btn-primary px-3 py-1.5 text-xs">
            <FiArrowLeft /> {t("Return to Overview")}</Link>
        </div>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Engineering Internal Chat")}</h1>

          </div>
          <p className="text-xs text-fg-muted">
            {t("Real-time developer team channels, direct messaging, and incident discussions.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => {
            setShowGroupPanel(false);
            setShowDirectPanel(!showDirectPanel);
        }} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
            <FiUserPlus />
            <span>{showDirectPanel ? 'Close Direct' : 'Direct Message'}</span>
          </button>

          <button type="button" onClick={() => {
            setShowDirectPanel(false);
            setShowGroupPanel(!showGroupPanel);
        }} className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer">
            <FiUsers />
            <span>{showGroupPanel ? 'Close Group' : 'New Channel'}</span>
          </button>
        </div>
      </div>

      {showDirectPanel && (<div className="magic-card p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h3 className="font-semibold text-fg text-xs">{t("Start Direct Message")}</h3>
              <p className="text-[11px] text-fg-muted">{t("Select any developer on the platform team")}</p>
            </div>
            <button type="button" onClick={() => setShowDirectPanel(false)} className="text-fg-subtle hover:text-fg text-xs cursor-pointer">
              {t("Close")}</button>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-border rounded-lg border border-border">
            {availableDevs.length === 0 ? (<div className="p-4 text-center text-xs text-fg-subtle">{t("No other team developers found.")}</div>) : (availableDevs.map((dev: any) => (<div key={dev.id} className="p-2.5 flex items-center justify-between hover:bg-surface-hover transition-colors">
                  <div>
                    <div className="font-semibold text-fg text-xs">{dev.name}</div>
                    <div className="text-[11px] text-fg-subtle font-mono">{dev.email} {t("&bull")}{";"}{' '}{dev.role}</div>
                  </div>
                  <button type="button" onClick={() => handleStartDirectChat(dev.id)} className="magic-btn-primary px-2.5 py-1 text-xs cursor-pointer">
                    {t("Chat")}</button>
                </div>)))}
          </div>
        </div>)}

      {showGroupPanel && (<div className="magic-card p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h3 className="font-semibold text-fg text-xs">{t("Create Group Channel")}</h3>
              <p className="text-[11px] text-fg-muted">{t("Group discussions for squads, features, or triage")}</p>
            </div>
            <button type="button" onClick={() => setShowGroupPanel(false)} className="text-fg-subtle hover:text-fg text-xs cursor-pointer">
              {t("Close")}</button>
          </div>

          <form onSubmit={handleCreateGroupChat} className="space-y-3 text-xs">
            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                {t("Channel Title")}{" *"}</label>
              <input type="text" required value={groupTitle} onChange={(e: any) => setGroupTitle(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                Add Channel Members ({selectedGroupDevIds.length} {t("selected")}{")"}</label>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                {availableDevs.map((dev: any) => {
                const isSelected = selectedGroupDevIds.includes(dev.id);
                return (<label key={dev.id} className="p-2 flex items-center justify-between hover:bg-surface-hover cursor-pointer text-xs">
                      <div>
                        <div className="font-semibold text-fg">{dev.name}</div>
                        <div className="text-[10px] text-fg-subtle font-mono">{dev.role}</div>
                      </div>
                      <input type="checkbox" checked={isSelected} onChange={(e: any) => {
                        if (e.target.checked) {
                            setSelectedGroupDevIds([...selectedGroupDevIds, dev.id]);
                        }
                        else {
                            setSelectedGroupDevIds(selectedGroupDevIds.filter((id: any) => id !== dev.id));
                        }
                    }} className="w-4 h-4 rounded border-border text-primary focus:ring-0 cursor-pointer"/>
                    </label>);
            })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button type="button" onClick={() => setShowGroupPanel(false)} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={!groupTitle.trim()} className="magic-btn-primary px-4 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
                {t("Create Channel")}</button>
            </div>
          </form>
        </div>)}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[620px]">
        <div className="magic-card flex flex-col overflow-hidden">
          <div className="p-3 border-b border-border bg-bg-subtle">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-fg-subtle text-xs">
                <FiSearch />
              </span>
              <input type="text" aria-label={t("Filter channels")} value={filterSearch} onChange={(e: any) => setFilterSearch(e.target.value)} className="input-style pl-8 pr-3 py-1.5 text-xs"/>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {loadingChats ? (<div className="p-8 text-center">
                <LoadingScreen fullScreen={false} size="sm" label="Loading channels..."/>
              </div>) : filteredChats.length === 0 ? (<div className="p-8 text-center text-fg-subtle text-xs">{t("No conversations found.")}</div>) : (filteredChats.map((chat: any) => {
            const isSelected = selectedChat?.id === chat.id;
            const displayName = getChatDisplayName(chat);
            const sub = getChatSubtitle(chat);
            return (<div key={chat.id} onClick={() => setSelectedChat(chat)} className={`p-3 cursor-pointer transition-colors ${isSelected
                    ? 'bg-primary-soft border-l-4 border-l-primary'
                    : 'hover:bg-surface-hover'}`}>
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-semibold text-xs text-fg truncate">
                        {displayName}
                      </span>
                      {chat.last_message_at && (<span className="text-[10px] text-fg-subtle font-mono shrink-0 tabular-nums">
                          {new Date(chat.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>)}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-fg-muted truncate">
                        {chat.last_message || sub || 'No messages yet'}
                      </p>
                      {chat.type === 'GROUP' && (<span className="magic-pill text-[9px] shrink-0 uppercase">
                          {t("Group")}</span>)}
                    </div>
                  </div>);
        }))}
          </div>
        </div>

        <div className="md:col-span-2 magic-card flex flex-col overflow-hidden">
          {selectedChat ? (<>
              <div className="p-3 border-b border-border flex items-center justify-between bg-bg-subtle">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary-soft border border-primary-border text-primary flex items-center justify-center text-xs font-bold">
                    {selectedChat.type === 'GROUP' ? <FiUsers /> : <FiMessageSquare />}
                  </div>
                  <div>
                    <h2 className="font-semibold text-fg text-xs">
                      {getChatDisplayName(selectedChat)}
                    </h2>
                    <p className="text-[10px] text-fg-subtle font-mono">
                      {getChatSubtitle(selectedChat)}
                    </p>
                  </div>
                </div>

                <button type="button" onClick={() => fetchMessages(selectedChat.id)} className="p-1.5 rounded-md text-fg-muted hover:text-fg hover:bg-surface-hover text-xs cursor-pointer" title={t("Refresh conversation")}>
                  <FiRefreshCw />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-bg-subtle magic-dot-bg">
                {loadingMessages ? (<div className="py-16 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading messages..."/>
                  </div>) : messages.length === 0 ? (<div className="py-20 text-center text-fg-subtle text-xs">
                    {t("Start the conversation by sending a message below.")}</div>) : (messages.map((msg: any) => {
                if (msg.is_system) {
                    return (<div key={msg.id} className="text-center py-1">
                          <span className="text-[11px] text-fg-muted bg-surface-muted border border-border px-2.5 py-0.5 rounded-full font-mono">
                            {msg.message}
                          </span>
                        </div>);
                }
                const isMe = Number(msg.sender_id) === Number(currentDevId);
                return (<div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1.5 mb-0.5 text-[10px] text-fg-subtle font-mono tabular-nums">
                          <span className="font-medium text-fg-muted">
                            {isMe ? 'You' : msg.sender_name}
                          </span>
                          <span>{t("&bull")}{";"}</span>
                          <span>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        <div className={`${Array.isArray(msg.images) && msg.images.length > 0 ? 'w-full sm:w-[380px] max-w-[75%]' : 'max-w-[75%]'} rounded-xl p-2.5 text-xs ${isMe
                        ? 'bg-primary text-light'
                        : 'bg-surface border border-border text-fg'}`}>
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>

                          {Array.isArray(msg.images) && msg.images.length > 0 && (<div className="pt-2 space-y-2 w-full">
                              {msg.images.map((img: any, i: any) => {
                        const src = typeof img === 'string' ? img : (img.image_url || img.url);
                        if (!src)
                            return null;
                        return (<a key={i} href={src} target="_blank" rel="noopener noreferrer" className="block w-full rounded-lg border border-light/20 overflow-hidden">
                                  <img src={src} alt={img.file_name || 'Attachment'} className="w-full h-auto block rounded-lg"/>
                                </a>);
                    })}
                            </div>)}
                        </div>
                      </div>);
            }))}
                <div ref={messagesEndRef}/>
              </div>

              {showImageInput && (<div className="p-2 border-t border-border flex items-center gap-2 bg-bg-subtle">
                  <input type="text" aria-label={t("Image URL attachment")} value={imageUrlInput} onChange={(e: any) => setImageUrlInput(e.target.value)} className="input-style flex-1 px-2.5 py-1 text-xs"/>
                  <button type="button" onClick={() => {
                    setImageUrlInput('');
                    setShowImageInput(false);
                }} className="text-fg-subtle hover:text-fg text-xs p-1 cursor-pointer">
                    <FiX />
                  </button>
                </div>)}

              <div className="p-3 border-t border-border bg-surface">
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <button type="button" onClick={() => setShowImageInput(!showImageInput)} className="magic-btn-secondary p-2 text-xs cursor-pointer" title={t("Attach Image URL")}>
                    <FiImage />
                  </button>
                  <input type="text" aria-label={t("Type your message")} value={textInput} onChange={(e: any) => setTextInput(e.target.value)} className="input-style flex-1 px-3 py-1.5 text-xs"/>
                  <button type="submit" disabled={sending || (!textInput.trim() && !imageUrlInput.trim())} className="magic-btn-primary px-4 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
                    <FiSend className="text-xs"/>
                    <span>{t("Send")}</span>
                  </button>
                </form>
              </div>
            </>) : (<div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <h3 className="font-semibold text-fg text-sm">{t("Select a conversation")}</h3>
              <p className="text-xs text-fg-subtle max-w-sm">
                {t("Pick a channel from the left sidebar or start a new direct message with any developer on the team.")}</p>
            </div>)}
        </div>
      </div>
    </div>);
}
