'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { BiMessageRoundedDots, BiX, BiMinus, BiSend, BiSupport, BiPowerOff, BiTime } from 'react-icons/bi';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
const COOKIE_EXPIRY_MS = 24 * 60 * 60 * 1000;

/** Deduplicate chat messages by stringified ID while preserving chronological order. */
function dedupeMessages(list: any[]): any[] {
    if (!Array.isArray(list)) return [];
    const seen = new Map<string, number>();
    const result: any[] = [];
    for (const msg of list) {
        if (!msg) continue;
        const id = msg.id != null && msg.id !== '' ? String(msg.id) : null;
        if (id) {
            const existingIdx = seen.get(id);
            if (existingIdx !== undefined) {
                result[existingIdx] = msg;
                continue;
            }
            seen.set(id, result.length);
        }
        result.push(msg);
    }
    return result;
}
function getLiveCookie() {
    if (typeof window === 'undefined')
        return null;
    try {
        const stored = localStorage.getItem('cricen_live_chat_session');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed.createdAt && Date.now() - parsed.createdAt <= COOKIE_EXPIRY_MS) {
                return parsed;
            }
            localStorage.removeItem('cricen_live_chat_session');
        }
    }
    catch (_: any) { }
    return null;
}
function setLiveCookie(cookieData: any) {
    if (typeof window === 'undefined')
        return;
    try {
        localStorage.setItem('cricen_live_chat_session', JSON.stringify(cookieData));
    }
    catch (_: any) { }
}
function clearLiveCookie() {
    if (typeof window === 'undefined')
        return;
    try {
        localStorage.removeItem('cricen_live_chat_session');
    }
    catch (_: any) { }
}
export default function LiveChatPopup() {
  const { t } = useTranslation('common');
    const [isOpen, setIsOpen] = useState<any>(false);
    const [visitorName, setVisitorName] = useState<any>('');
    const [visitorEmail, setVisitorEmail] = useState<any>('');
    const [chatSession, setChatSession] = useState<any>(null);
    const [messages, setMessages] = useState<any>([]);
    const [inputMessage, setInputMessage] = useState<any>('');
    const [loading, setLoading] = useState<any>(false);
    const [sending, setSending] = useState<any>(false);
    const [chatError, setChatError] = useState<string>('');
    const [unreadCount, setUnreadCount] = useState<any>(0);
    const [sessionRemainingHours, setSessionRemainingHours] = useState<any>(24);
    const messagesEndRef = useRef<any>(null);
    const lastMessageCountRef = useRef<any>(0);
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };
    useEffect(() => {
        if (isOpen) {
            scrollToBottom();
            setUnreadCount(0);
        }
    }, [messages, isOpen]);
    useEffect(() => {
        let isMounted = true;
        getLiveCookie();
        fetch('/api/home/live_chats')
            .then((res: any) => (res.ok ? res.json() : { success: false }))
            .then((data: any) => {
                if (!isMounted)
                    return;
                if (data.success && data.chat && data.chat.status !== 'CLOSED') {
                    const deduped = dedupeMessages(data.messages || []);
                    setChatSession(data.chat);
                    setMessages(deduped);
                    lastMessageCountRef.current = deduped.length;
                    const createdTime = new Date(data.chat.created_at).getTime() || Date.now();
                    const elapsed = Date.now() - createdTime;
                    const remainingHrs = Math.max(1, Math.round((COOKIE_EXPIRY_MS - elapsed) / (1000 * 60 * 60)));
                    setSessionRemainingHours(remainingHrs);
                    setLiveCookie({
                        chatId: data.chat.id,
                        visitorName: data.chat.visitor_name,
                        visitorEmail: data.chat.visitor_email,
                        createdAt: createdTime,
                        expiresAt: createdTime + COOKIE_EXPIRY_MS,
                    });
                }
                else {
                    clearLiveCookie();
                    setChatSession(null);
                    setMessages([]);
                }
            })
            .catch((err: any) => {
                console.error('Live chat session verification error:', err);
            });
        return () => {
            isMounted = false;
        };
    }, []);
    const { connected: socketConnected } = useSocketRooms(
        [chatSession?.id ? `live_chat:${chatSession.id}` : null],
        {
            'live_chat:message': (payload: any) => {
                if (payload?.message && String(payload.chatId) === String(chatSession?.id)) {
                    const sanitizedMsg = {
                        ...payload.message,
                        sender_name: payload.message.sender_type === 'ADMIN' ? 'Support' : payload.message.sender_name,
                    };
                    setMessages((prev: any[]) => {
                        if (prev.some((m: any) => String(m.id) === String(sanitizedMsg.id))) {
                            return prev;
                        }
                        const tempIdx = String(sanitizedMsg.sender_type || '').toUpperCase() === 'VISITOR'
                            ? prev.findIndex((m: any) => String(m.id || '').startsWith('temp_') && String(m.message || '').trim() === String(sanitizedMsg.message || '').trim())
                            : -1;
                        if (tempIdx !== -1) {
                            const updated = dedupeMessages(prev.map((m: any, i: number) => (i === tempIdx ? sanitizedMsg : m)));
                            lastMessageCountRef.current = updated.length;
                            return updated;
                        }
                        const updated = dedupeMessages([...prev, sanitizedMsg]);
                        lastMessageCountRef.current = updated.length;
                        if (!isOpen) {
                            setUnreadCount((c: any) => c + 1);
                        }
                        return updated;
                    });
                }
                if (payload?.chat && String(payload.chatId) === String(chatSession?.id)) {
                    setChatSession(payload.chat);
                }
            },
            'live_chat:updated': (payload: any) => {
                if (payload?.chat && String(payload.chatId) === String(chatSession?.id)) {
                    if (payload.chat.status === 'CLOSED' || payload.chat.deleted) {
                        setChatSession(null);
                        clearLiveCookie();
                    } else {
                        setChatSession(payload.chat);
                    }
                }
            },
        }
    );
    useEffect(() => {
        if (!chatSession?.id || socketConnected)
            return;
        const intervalTime = isOpen ? 5000 : 10000;
        const interval = setInterval(async () => {
            try {
                const res = await fetch('/api/home/live_chats');
                if (!res.ok)
                    return;
                const data = await res.json();
                if (data.success && data.chat) {
                    if (data.chat.status === 'CLOSED') {
                        setChatSession(null);
                        clearLiveCookie();
                        return;
                    }
                    if (Array.isArray(data.messages)) {
                        const deduped = dedupeMessages(data.messages);
                        const newCount = deduped.length;
                        const prevCount = lastMessageCountRef.current;
                        if (newCount > prevCount && !isOpen) {
                            const diff = newCount - prevCount;
                            setUnreadCount((prev: any) => prev + diff);
                        }
                        lastMessageCountRef.current = newCount;
                        setMessages(deduped);
                        setChatSession(data.chat);
                    }
                }
            }
            catch (_: any) { }
        }, intervalTime);
        return () => clearInterval(interval);
    }, [chatSession, isOpen, socketConnected]);
    const handleStartChat = async (e: any) => {
        e.preventDefault();
        if (!visitorName.trim())
            return;
        setLoading(true);
        setChatError('');
        const device = {
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
            platform: typeof navigator !== 'undefined' ? navigator.platform : '',
            language: typeof navigator !== 'undefined' ? navigator.language : 'en',
            screen: typeof window !== 'undefined'
                ? `${window.screen.width}x${window.screen.height}`
                : 'Unknown',
            os: typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows')
                ? 'Windows'
                : typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac')
                    ? 'macOS'
                    : typeof navigator !== 'undefined' && navigator.userAgent.includes('Android')
                        ? 'Android'
                        : typeof navigator !== 'undefined' && navigator.userAgent.includes('iPhone')
                            ? 'iOS'
                            : 'Linux/Other',
            browser: typeof navigator !== 'undefined' && navigator.userAgent.includes('Chrome')
                ? 'Chrome'
                : typeof navigator !== 'undefined' && navigator.userAgent.includes('Firefox')
                    ? 'Firefox'
                    : typeof navigator !== 'undefined' && navigator.userAgent.includes('Safari')
                        ? 'Safari'
                        : 'Browser',
        };
        try {
            const res = await fetch('/api/home/live_chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'start_chat',
                    visitor_name: visitorName.trim(),
                    visitor_email: visitorEmail.trim() || null,
                    device,
                }),
            });
            const data = await res.json();
            if (data.success && data.chat) {
                const deduped = dedupeMessages(data.messages || []);
                setChatSession(data.chat);
                setMessages(deduped);
                lastMessageCountRef.current = deduped.length;
                setSessionRemainingHours(24);
                if (data.cookieData) {
                    setLiveCookie(data.cookieData);
                }
                else {
                    setLiveCookie({
                        chatId: data.chat.id,
                        visitorName: data.chat.visitor_name,
                        visitorEmail: data.chat.visitor_email,
                        createdAt: Date.now(),
                        expiresAt: Date.now() + COOKIE_EXPIRY_MS,
                    });
                }
            }
            else {
                setChatError(data.error ? t(data.error) : t('Failed to start live chat session.'));
            }
        }
        catch (err: any) {
            setChatError(err?.message || t('Unable to connect to live chat.'));
        }
        finally {
            setLoading(false);
        }
    };
    const handleSendMessage = async (e: any) => {
        e.preventDefault();
        if (!inputMessage.trim() || !chatSession || sending)
            return;
        const text = inputMessage.trim();
        setInputMessage('');
        setSending(true);
        setChatError('');
        const tempMsg = {
            id: 'temp_' + Date.now(),
            chat_id: chatSession.id,
            sender_type: 'VISITOR',
            sender_name: chatSession.visitor_name,
            message: text,
            created_at: new Date().toISOString(),
        };
        setMessages((prev: any) => [...prev, tempMsg]);
        lastMessageCountRef.current += 1;
        try {
            const res = await fetch('/api/home/live_chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'send_message',
                    chat_id: chatSession.id,
                    sender_name: chatSession.visitor_name,
                    message: text,
                }),
            });
            const data = await res.json();
            if (data.success && data.message) {
                setMessages((prev: any[]) => {
                    const alreadyHasReal = prev.some((m: any) => String(m.id) === String(data.message.id));
                    const next = alreadyHasReal
                        ? prev.filter((m: any) => m.id !== tempMsg.id)
                        : prev.map((m: any) => (m.id === tempMsg.id ? data.message : m));
                    const deduped = dedupeMessages(next);
                    lastMessageCountRef.current = deduped.length;
                    return deduped;
                });
            }
            else {
                setMessages((prev: any[]) => {
                    const next = prev.filter((m: any) => m.id !== tempMsg.id);
                    lastMessageCountRef.current = next.length;
                    return next;
                });
                setInputMessage(text);
                setChatError(data.error ? t(data.error) : t('Failed to send message. Please try again.'));
            }
        }
        catch (err: any) {
            setMessages((prev: any[]) => {
                const next = prev.filter((m: any) => m.id !== tempMsg.id);
                lastMessageCountRef.current = next.length;
                return next;
            });
            setInputMessage(text);
            setChatError(err?.message || t('Connection error while sending message.'));
        }
        finally {
            setSending(false);
        }
    };
    const handleEndChat = async () => {
        setChatError('');
        try {
            await fetch('/api/home/live_chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'end_chat',
                    chat_id: chatSession?.id,
                }),
            });
        }
        catch (_: any) { }
        clearLiveCookie();
        setChatSession(null);
        setMessages([]);
        setVisitorName('');
        setVisitorEmail('');
        setUnreadCount(0);
        lastMessageCountRef.current = 0;
    };
    return (<>
        {isOpen && (<div className="fixed right-4 sm:right-6 bottom-24 w-[min(420px,calc(100vw-2rem))] h-[min(540px,80vh)] z-60 bg-surface border border-border rounded-xl flex flex-col overflow-hidden transition-all duration-200 font-sans">
            <div className="bg-primary px-4 py-3.5 text-light flex items-center justify-between border-b border-primary-dark shrink-0">
                <div className="flex items-center gap-2.5">
                    <div className="relative">
                        <div className="w-8 h-8 rounded-full bg-light text-secondary flex items-center justify-center font-semibold text-sm">
                            <BiSupport className="text-lg" />
                        </div>
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-secondary border-2 border-primary-dark rounded-full" />
                    </div>
                    <div>
                        <h3 className="text-sm font-semibold leading-tight">{t("Live Chat")}</h3>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    {chatSession && (<button type="button" onClick={handleEndChat} className="p-1.5 text-light/80 hover:text-light rounded-md transition-colors cursor-pointer" title={t("End chat session (clears 24h cookie)")} aria-label={t("End chat session")}>
                        <BiPowerOff className="text-base" />
                    </button>)}
                    <button type="button" onClick={() => setIsOpen(false)} className="p-1.5 text-light/80 hover:text-light rounded-md transition-colors cursor-pointer" title={t("Minimize chat")} aria-label={t("Minimize chat")}>
                        <BiMinus className="text-lg" />
                    </button>
                    <button type="button" onClick={() => setIsOpen(false)} className="p-1.5 text-light/80 hover:text-light rounded-md transition-colors cursor-pointer" title={t("Close chat")} aria-label={t("Close chat")}>
                        <BiX className="text-xl" />
                    </button>
                </div>
            </div>

            {!chatSession ? (<div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto bg-bg-subtle">
                <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-secondary-soft text-secondary flex items-center justify-center text-2xl mx-auto mb-2 border border-secondary-border">
                        <BiMessageRoundedDots />
                    </div>
                    <div className="text-center space-y-1">
                        <h4 className="text-base font-semibold text-fg">{t("How can we help you?")}</h4>
                        <p className="text-xs text-fg-muted leading-relaxed">
                            {t("Connect directly with a dedicated developer or support specialist. A 24-hour cookie keeps your session saved across visits.")}</p>
                    </div>

                    {chatError && (
                        <div className="p-2.5 rounded-md bg-primary-soft border border-primary-border text-primary text-xs font-medium">
                            {chatError}
                        </div>
                    )}

                    <form onSubmit={handleStartChat} className="space-y-3 pt-2">
                        <div>
                            <label className="block text-xs font-medium text-fg mb-1">
                                {t("Your Full Name")}{' '}<span className="text-primary">*</span>
                            </label>
                            <input type="text" required value={visitorName} onChange={(e: any) => setVisitorName(e.target.value)} className="input-style text-xs" />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-fg mb-1">
                                {t("Email Address")} ({t("Optional")})
                            </label>
                            <input type="email" value={visitorEmail} onChange={(e: any) => setVisitorEmail(e.target.value)} className="input-style text-xs" />
                        </div>

                        <button type="submit" disabled={loading || !visitorName.trim()} className="w-full magic-btn-primary text-xs mt-4 disabled:opacity-50 cursor-pointer">
                            {loading ? (<div className="loader loader-sm loader-white" />) : (<span>{t("Start Live Chat")}{" →"}</span>)}
                        </button>
                    </form>
                </div>

            </div>) : (<div className="flex-1 flex flex-col h-full overflow-hidden bg-bg-subtle">
                <div className="px-4 py-2 bg-surface border-b border-border text-[11px] text-fg-muted flex items-center justify-between shrink-0">
                    <span className="truncate">
                        {t("Chatting as")}{' '}<strong className="text-fg">{chatSession.visitor_name}</strong>
                    </span>
                </div>

                {chatError && (
                    <div className="mx-3 mt-2 p-2 rounded-md bg-primary-soft border border-primary-border text-primary text-xs font-medium">
                        {chatError}
                    </div>
                )}

                <div className="flex-1 p-4 overflow-y-auto space-y-3">
                    {messages.map((msg: any, idx: any) => {
                        const isVisitor = String(msg.sender_type || '').toUpperCase() === 'VISITOR';
                        return (<div key={msg.id != null && msg.id !== '' ? String(msg.id) : `idx-${idx}`} className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}>
                            <div className="flex items-center gap-1 mb-1 px-1">
                                <span className="text-[10px] font-medium text-fg-subtle">
                                    {isVisitor ? t('You') : 'Cricen'}
                                </span>
                            </div>
                            <div className={`max-w-[85%] px-3.5 py-2.5 rounded-xl text-xs leading-relaxed ${isVisitor
                                ? 'bg-primary text-light rounded-br-xs'
                                : 'bg-surface text-fg border border-border rounded-bl-xs'}`}>
                                {msg.message}
                            </div>
                            <span className="text-[9px] text-fg-subtle mt-0.5 px-1">
                                {msg.created_at
                                    ? new Date(msg.created_at).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })
                                    : ''}
                            </span>
                        </div>);
                    })}
                    <div ref={messagesEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-3 bg-surface border-t border-border flex items-center gap-2 shrink-0">
                    <input type="text" value={inputMessage} onChange={(e: any) => setInputMessage(e.target.value)} className="input-style flex-1 text-xs py-2" />
                    <button type="submit" disabled={!inputMessage.trim() || sending} className="magic-btn-primary p-2.5 disabled:opacity-40 cursor-pointer" title={t("Send message")} aria-label={t("Send message")}>
                        {sending ? (<div className="loader loader-sm loader-white" />) : (<BiSend className="text-base" />)}
                    </button>
                </form>
            </div>)}
        </div>)}

        <div className="fixed right-4 bottom-4 sm:right-6 sm:bottom-6 z-70 font-sans select-none">
            <button type="button" onClick={() => setIsOpen((prev: any) => !prev)} className="relative flex items-center justify-center w-14 h-14 rounded-full bg-primary hover:bg-primary-dark text-light border border-primary-dark transition-transform duration-150 select-none cursor-pointer" aria-label={t("Live Chat")} title={t("Live Chat")}>
                {isOpen ? (<BiX className="text-2xl pointer-events-none" />) : (<>
                    <BiMessageRoundedDots className="text-2xl pointer-events-none" />

                    <span className="absolute -top-1 -right-1 flex h-4 w-4 pointer-events-none">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-light opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-secondary border-2 border-light"></span>
                    </span>

                    {unreadCount > 0 && (<span className="absolute -top-2 -left-2 bg-secondary text-light text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-light pointer-events-none tabular-nums">
                        {unreadCount}
                    </span>)}
                </>)}
            </button>
        </div>
    </>);
}
