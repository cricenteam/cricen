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
            const res = await fetch('/api/marketing/developer/chats');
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
            const res = await fetch(`/api/marketing/developer/chats/${chatId}/messages`);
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
            const res = await fetch(`/api/marketing/developer/chats/${selectedChat.id}/messages`, {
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
            const res = await fetch('/api/marketing/developer/chats', {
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
            const res = await fetch('/api/marketing/developer/chats', {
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
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-secondary/25 dark:border-secondary rounded p-6 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-secondary/10 dark:bg-secondary/90 text-secondary flex items-center justify-center text-xl">
            <FiShield />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{t("Access Restricted")}</h2>
          <p className="text-xs text-slate-500 mb-4">{t("You require internal chat permissions to access team channels.")}</p>
          <Link href="/developer/overview" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium">
            <FiArrowLeft /> {t("Return to Overview")}</Link>
        </div>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("Engineering Internal Chat")}</h1>

          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Real-time developer team channels, direct messaging, and incident discussions.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => {
            setShowGroupPanel(false);
            setShowDirectPanel(!showDirectPanel);
        }} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5">
            <FiUserPlus />
            <span>{showDirectPanel ? 'Close Direct' : 'Direct Message'}</span>
          </button>

          <button type="button" onClick={() => {
            setShowDirectPanel(false);
            setShowGroupPanel(!showGroupPanel);
        }} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5">
            <FiUsers />
            <span>{showGroupPanel ? 'Close Group' : 'New Channel'}</span>
          </button>
        </div>
      </div>

      {showDirectPanel && (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-xs">{t("Start Direct Message")}</h3>
              <p className="text-[11px] text-slate-500">{t("Select any developer on the platform team")}</p>
            </div>
            <button type="button" onClick={() => setShowDirectPanel(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer">
              {t("Close")}</button>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded border border-slate-200 dark:border-slate-800">
            {availableDevs.length === 0 ? (<div className="p-4 text-center text-xs text-slate-400">{t("No other team developers found.")}</div>) : (availableDevs.map((dev: any) => (<div key={dev.id} className="p-2.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white text-xs">{dev.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{dev.email} {t("&bull")}{";"}{' '}{dev.role}</div>
                  </div>
                  <button type="button" onClick={() => handleStartDirectChat(dev.id)} className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold cursor-pointer">
                    {t("Chat")}</button>
                </div>)))}
          </div>
        </div>)}

      {showGroupPanel && (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-xs">{t("Create Group Channel")}</h3>
              <p className="text-[11px] text-slate-500">{t("Group discussions for squads, features, or triage")}</p>
            </div>
            <button type="button" onClick={() => setShowGroupPanel(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer">
              {t("Close")}</button>
          </div>

          <form onSubmit={handleCreateGroupChat} className="space-y-3 text-xs">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Channel Title")}{" *"}</label>
              <input type="text" required value={groupTitle} onChange={(e: any) => setGroupTitle(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Add Channel Members ({selectedGroupDevIds.length} {t("selected")}{")"}</label>
              <div className="max-h-48 overflow-y-auto rounded border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {availableDevs.map((dev: any) => {
                const isSelected = selectedGroupDevIds.includes(dev.id);
                return (<label key={dev.id} className="p-2 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-xs">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{dev.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{dev.role}</div>
                      </div>
                      <input type="checkbox" checked={isSelected} onChange={(e: any) => {
                        if (e.target.checked) {
                            setSelectedGroupDevIds([...selectedGroupDevIds, dev.id]);
                        }
                        else {
                            setSelectedGroupDevIds(selectedGroupDevIds.filter((id: any) => id !== dev.id));
                        }
                    }} className="w-4 h-4 rounded text-slate-900 focus:ring-0 cursor-pointer"/>
                    </label>);
            })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setShowGroupPanel(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={!groupTitle.trim()} className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {t("Create Channel")}</button>
            </div>
          </form>
        </div>)}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[620px]">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-slate-400 text-xs">
                <FiSearch />
              </span>
              <input type="text" aria-label={t("Filter channels")} value={filterSearch} onChange={(e: any) => setFilterSearch(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"/>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loadingChats ? (<div className="p-8 text-center">
                <LoadingScreen fullScreen={false} size="sm" label="Loading channels..."/>
              </div>) : filteredChats.length === 0 ? (<div className="p-8 text-center text-slate-400 text-xs">{t("No conversations found.")}</div>) : (filteredChats.map((chat: any) => {
            const isSelected = selectedChat?.id === chat.id;
            const displayName = getChatDisplayName(chat);
            const sub = getChatSubtitle(chat);
            return (<div key={chat.id} onClick={() => setSelectedChat(chat)} className={`p-3 cursor-pointer transition-colors ${isSelected
                    ? 'bg-slate-100 dark:bg-slate-800 border-l-4 border-l-slate-900 dark:border-l-white'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}>
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                        {displayName}
                      </span>
                      {chat.last_message_at && (<span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {new Date(chat.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>)}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {chat.last_message || sub || 'No messages yet'}
                      </p>
                      {chat.type === 'GROUP' && (<span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 shrink-0 uppercase">
                          {t("Group")}</span>)}
                    </div>
                  </div>);
        }))}
          </div>
        </div>

        <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded flex flex-col overflow-hidden">
          {selectedChat ? (<>
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center text-xs font-bold">
                    {selectedChat.type === 'GROUP' ? <FiUsers /> : <FiMessageSquare />}
                  </div>
                  <div>
                    <h2 className="font-semibold text-slate-900 dark:text-white text-xs">
                      {getChatDisplayName(selectedChat)}
                    </h2>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {getChatSubtitle(selectedChat)}
                    </p>
                  </div>
                </div>

                <button type="button" onClick={() => fetchMessages(selectedChat.id)} className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white text-xs cursor-pointer" title={t("Refresh conversation")}>
                  <FiRefreshCw />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {loadingMessages ? (<div className="py-16 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading messages..."/>
                  </div>) : messages.length === 0 ? (<div className="py-20 text-center text-slate-400 text-xs">
                    {t("Start the conversation by sending a message below.")}</div>) : (messages.map((msg: any) => {
                if (msg.is_system) {
                    return (<div key={msg.id} className="text-center py-1">
                          <span className="text-[11px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded font-mono">
                            {msg.message}
                          </span>
                        </div>);
                }
                const isMe = Number(msg.sender_id) === Number(currentDevId);
                return (<div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1.5 mb-0.5 text-[10px] text-slate-400 font-mono">
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            {isMe ? 'You' : msg.sender_name}
                          </span>
                          <span>{t("&bull")}{";"}</span>
                          <span>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        <div className={`${Array.isArray(msg.images) && msg.images.length > 0 ? 'w-full sm:w-[380px] max-w-[75%]' : 'max-w-[75%]'} rounded p-2.5 text-xs ${isMe
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'}`}>
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>

                          {Array.isArray(msg.images) && msg.images.length > 0 && (<div className="pt-2 space-y-2 w-full">
                              {msg.images.map((img: any, i: any) => {
                        const src = typeof img === 'string' ? img : (img.image_url || img.url);
                        if (!src)
                            return null;
                        return (<a key={i} href={src} target="_blank" rel="noopener noreferrer" className="block w-full rounded border border-white/20">
                                  <img src={src} alt={img.file_name || 'Attachment'} className="w-full h-auto block rounded"/>
                                </a>);
                    })}
                            </div>)}
                        </div>
                      </div>);
            }))}
                <div ref={messagesEndRef}/>
              </div>

              {showImageInput && (<div className="p-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-slate-50 dark:bg-slate-800/40">
                  <input type="text" aria-label={t("Image URL attachment")} value={imageUrlInput} onChange={(e: any) => setImageUrlInput(e.target.value)} className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none"/>
                  <button type="button" onClick={() => {
                    setImageUrlInput('');
                    setShowImageInput(false);
                }} className="text-slate-400 hover:text-slate-600 text-xs p-1 cursor-pointer">
                    <FiX />
                  </button>
                </div>)}

              <div className="p-3 border-t border-slate-100 dark:border-slate-800">
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <button type="button" onClick={() => setShowImageInput(!showImageInput)} className="p-2 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs cursor-pointer" title={t("Attach Image URL")}>
                    <FiImage />
                  </button>
                  <input type="text" aria-label={t("Type your message")} value={textInput} onChange={(e: any) => setTextInput(e.target.value)} className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
                  <button type="submit" disabled={sending || (!textInput.trim() && !imageUrlInput.trim())} className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold disabled:opacity-50 cursor-pointer inline-flex items-center gap-1">
                    <FiSend className="text-xs"/>
                    <span>{t("Send")}</span>
                  </button>
                </form>
              </div>
            </>) : (<div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-sm">{t("Select a conversation")}</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                {t("Pick a channel from the left sidebar or start a new direct message with any developer on the team.")}</p>
            </div>)}
        </div>
      </div>
    </div>);
}
