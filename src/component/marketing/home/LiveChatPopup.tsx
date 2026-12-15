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
    const [position, setPosition] = useState<any>(null);
    const [isDragging, setIsDragging] = useState<any>(false);
    const messagesEndRef = useRef<any>(null);
    const lastMessageCountRef = useRef<any>(0);
    const launcherRef = useRef<any>(null);
    const dragRef = useRef<any>({
        startX: 0,
        startY: 0,
        initialX: 0,
        initialY: 0,
        hasMoved: false,
        isDragging: false,
    });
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
        try {
            const saved = localStorage.getItem('cricen_live_chat_icon_pos');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
                    const btnSize = 56;
                    const margin = 12;
                    const maxX = window.innerWidth - btnSize - margin;
                    const maxY = window.innerHeight - btnSize - margin;
                    setPosition({
                        x: Math.min(Math.max(parsed.x, margin), maxX),
                        y: Math.min(Math.max(parsed.y, margin), maxY),
                    });
                }
            }
        }
        catch (_: any) { }
    }, []);

    useEffect(() => {
        const handleResize = () => {
            setPosition((prev: any) => {
                if (!prev)
                    return null;
                const btnSize = 56;
                const margin = 16;
                const maxX = window.innerWidth - btnSize - margin;
                const maxY = window.innerHeight - btnSize - margin;
                const clamped = {
                    x: Math.min(Math.max(prev.x, margin), Math.max(margin, maxX)),
                    y: Math.min(Math.max(prev.y, margin), Math.max(margin, maxY)),
                };
                try {
                    localStorage.setItem('cricen_live_chat_icon_pos', JSON.stringify(clamped));
                }
                catch (_: any) { }
                return clamped;
            });
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);
    const handlePointerDown = (clientX: any, clientY: any) => {
        if (!launcherRef.current)
            return;
        const rect = launcherRef.current.getBoundingClientRect();
        dragRef.current = {
            startX: clientX,
            startY: clientY,
            initialX: rect.left,
            initialY: rect.top,
            hasMoved: false,
            isDragging: true,
            currentPos: null,
        };
        setIsDragging(true);
    };
    const handlePointerMove = useCallback((clientX: any, clientY: any) => {
        if (!dragRef.current.isDragging)
            return;
        const deltaX = clientX - dragRef.current.startX;
        const deltaY = clientY - dragRef.current.startY;
        if (!dragRef.current.hasMoved && Math.hypot(deltaX, deltaY) > 5) {
            dragRef.current.hasMoved = true;
        }
        if (dragRef.current.hasMoved) {
            const btnSize = 56;
            const margin = 12;
            const newX = dragRef.current.initialX + deltaX;
            const newY = dragRef.current.initialY + deltaY;
            const maxX = window.innerWidth - btnSize - margin;
            const maxY = window.innerHeight - btnSize - margin;
            const clampedPos = {
                x: Math.min(Math.max(newX, margin), maxX),
                y: Math.min(Math.max(newY, margin), maxY),
            };
            dragRef.current.currentPos = clampedPos;
            setPosition(clampedPos);
        }
    }, []);
    const handlePointerUp = useCallback(() => {
        if (!dragRef.current.isDragging)
            return;
        const moved = dragRef.current.hasMoved;
        const finalPos = dragRef.current.currentPos;
        dragRef.current.isDragging = false;
        setIsDragging(false);
        if (moved && finalPos) {
            try {
                localStorage.setItem('cricen_live_chat_icon_pos', JSON.stringify(finalPos));
            }
            catch (_: any) { }
        }
        if (!moved) {
            setIsOpen((prev: any) => !prev);
        }
    }, []);
    useEffect(() => {
        if (!isDragging)
            return;
        const onMouseMove = (e: any) => {
            handlePointerMove(e.clientX, e.clientY);
        };
        const onMouseUp = () => {
            handlePointerUp();
        };
        const onTouchMove = (e: any) => {
            if (e.touches && e.touches[0]) {
                handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
            }
        };
        const onTouchEnd = () => {
            handlePointerUp();
        };
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
        window.addEventListener('touchmove', onTouchMove, { passive: true });
        window.addEventListener('touchend', onTouchEnd);
        return () => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
            window.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('touchend', onTouchEnd);
        };
    }, [isDragging, handlePointerMove, handlePointerUp]);
    useEffect(() => {
        let isMounted = true;
        getLiveCookie();
        fetch('/api/marketing/live_chats')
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
                const res = await fetch('/api/marketing/live_chats');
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
            const res = await fetch('/api/marketing/live_chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'start_chat',
                    visitor_name: visitorName.trim(),
                    visitor_email: visitorEmail.trim() || null,
                    device,
                }),
            });
            const data = await res.json().catch(() => ({ success: false, error: 'Failed to start chat session.' }));
            if (res.ok && data.success && data.chat) {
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
                setChatError(data.error || 'Failed to start live chat session.');
            }
        }
        catch (err: any) {
            setChatError(err?.message || 'Unable to connect to live chat.');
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
            const res = await fetch('/api/marketing/live_chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'send_message',
                    chat_id: chatSession.id,
                    sender_name: chatSession.visitor_name,
                    message: text,
                }),
            });
            const data = await res.json().catch(() => ({ success: false, error: 'Failed to send message.' }));
            if (res.ok && data.success && data.message) {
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
                setChatError(data.error || 'Failed to send message. Please try again.');
            }
        }
        catch (err: any) {
            setMessages((prev: any[]) => {
                const next = prev.filter((m: any) => m.id !== tempMsg.id);
                lastMessageCountRef.current = next.length;
                return next;
            });
            setInputMessage(text);
            setChatError(err?.message || 'Connection error while sending message.');
        }
        finally {
            setSending(false);
        }
    };
    const handleEndChat = async () => {
        setChatError('');
        try {
            await fetch('/api/marketing/live_chats', {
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
    const getPopupStyle = (): React.CSSProperties => {
        if (typeof window === 'undefined')
            return {};
        if (!position) {
            return {
                position: 'fixed' as const,
                left: '32px',
                bottom: '96px',
                width: 'min(420px, calc(100vw - 32px))',
                height: 'min(540px, 82vh)',
                zIndex: 60,
            };
        }
        const popupWidth = Math.min(420, window.innerWidth - 32);
        const popupHeight = Math.min(540, window.innerHeight * 0.82);
        const btnSize = 56;
        const margin = 16;
        let left = position.x;
        if (left + popupWidth > window.innerWidth - margin) {
            left = window.innerWidth - popupWidth - margin;
        }
        if (left < margin)
            left = margin;
        let top = position.y - popupHeight - 12;
        if (top < margin) {
            top = position.y + btnSize + 12;
        }
        if (top + popupHeight > window.innerHeight - margin) {
            top = window.innerHeight - popupHeight - margin;
        }
        if (top < margin)
            top = margin;
        return {
            position: 'fixed' as const,
            left: `${left}px`,
            top: `${top}px`,
            width: `${popupWidth}px`,
            height: `${popupHeight}px`,
            zIndex: 60,
        };
    };
    return (<>
        {isOpen && (<div style={getPopupStyle()} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-xl flex flex-col overflow-hidden transition-all duration-200 animate-in fade-in slide-in-from-bottom-3 font-sans">
            <div className="bg-primary px-4 py-3.5 text-white flex items-center justify-between border-b border-primary-dark shrink-0">
                <div className="flex items-center gap-2.5 ">
                    <div className="relative">
                        <div className="w-8 h-8 rounded-full bg-white text-secondary flex items-center justify-center font-bold text-sm shadow-sm">
                            <BiSupport className="text-lg" />
                        </div>
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-secondary-light border-2 border-primary-dark rounded-full" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold leading-tight">{t("Live Chat")}</h3>

                    </div>
                </div>

                <div className="flex items-center gap-1">
                    {chatSession && (<button type="button" onClick={handleEndChat} className="p-1.5 text-white/75 hover:text-white rounded-lg transition-colors cursor-pointer" title={t("End chat session (clears 24h cookie)")} aria-label={t("End chat session")}>
                        <BiPowerOff className="text-base" />
                    </button>)}
                    <button type="button" onClick={() => setIsOpen(false)} className="p-1.5 text-white/75 hover:text-white rounded-lg transition-colors cursor-pointer" title={t("Minimize chat")} aria-label={t("Minimize chat")}>
                        <BiMinus className="text-lg" />
                    </button>
                    <button type="button" onClick={() => setIsOpen(false)} className="p-1.5 text-white/75 hover:text-white rounded-lg transition-colors cursor-pointer" title={t("Close chat")} aria-label={t("Close chat")}>
                        <BiX className="text-xl" />
                    </button>
                </div>
            </div>

            {!chatSession ? (<div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto bg-slate-50 dark:bg-slate-950">
                <div className="space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center text-2xl mx-auto mb-2 border border-secondary/20">
                        <BiMessageRoundedDots />
                    </div>
                    <div className="text-center space-y-1">
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">{t("How can we help you?")}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {t("Connect directly with a dedicated developer or support specialist. A 24-hour cookie keeps your session saved across visits.")}</p>
                    </div>

                    {chatError && (
                        <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/25 text-primary text-xs font-medium">
                            {chatError}
                        </div>
                    )}

                    <form onSubmit={handleStartChat} className="space-y-3 pt-2">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                {t("Your Full Name")}{' '}<span className="text-primary">*</span>
                            </label>
                            <input type="text" required value={visitorName} onChange={(e: any) => setVisitorName(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-secondary transition-colors shadow-2xs" />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Email Address (Optional)
                            </label>
                            <input type="email" value={visitorEmail} onChange={(e: any) => setVisitorEmail(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-secondary transition-colors shadow-2xs" />
                        </div>

                        <button type="submit" disabled={loading || !visitorName.trim()} className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 mt-4">
                            {loading ? (<div className="loader loader-sm loader-white" />) : (<span>{t("Start Live Chat")}{" →"}</span>)}
                        </button>
                    </form>
                </div>

            </div>) : (<div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 dark:bg-slate-950">
                <div className="px-4 py-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between shrink-0">
                    <span className="truncate">
                        {t("Chatting as")}{' '}<strong className="text-slate-800 dark:text-white">{chatSession.visitor_name}</strong>
                    </span>
                </div>

                {chatError && (
                    <div className="mx-3 mt-2 p-2 rounded-lg bg-primary/10 border border-primary/25 text-primary text-xs font-medium">
                        {chatError}
                    </div>
                )}

                <div className="flex-1 p-4 overflow-y-auto space-y-3.5">
                    {messages.map((msg: any, idx: any) => {
                        const isVisitor = String(msg.sender_type || '').toUpperCase() === 'VISITOR';
                        return (<div key={msg.id != null && msg.id !== '' ? String(msg.id) : `idx-${idx}`} className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}>
                            <div className="flex items-center gap-1 mb-1 px-1">
                                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                    {isVisitor ? 'You' : 'Cricen'}
                                </span>
                            </div>
                            <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${isVisitor
                                ? 'bg-primary text-white rounded-br-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-bl-xs'}`}>
                                {msg.message}
                            </div>
                            <span className="text-[9px] text-slate-400 mt-0.5 px-1">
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

                <form onSubmit={handleSendMessage} className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0">
                    <input type="text" value={inputMessage} onChange={(e: any) => setInputMessage(e.target.value)} className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-secondary focus:bg-white dark:focus:bg-slate-900 transition-all shadow-2xs" />
                    <button type="submit" disabled={!inputMessage.trim() || sending} className="p-2.5 rounded-xl bg-primary hover:bg-primary-dark disabled:opacity-40 text-white transition-all cursor-pointer shadow-xs" title={t("Send message")} aria-label={t("Send message")}>
                        {sending ? (<div className="loader loader-sm loader-white" />) : (<BiSend className="text-base" />)}
                    </button>
                </form>
            </div>)}
        </div>)}

        <div ref={launcherRef} style={position
            ? {
                position: 'fixed',
                left: `${position.x}px`,
                top: `${position.y}px`,
                zIndex: 70,
                touchAction: 'none',
            }
            : {
                position: 'fixed',
                left: '32px',
                bottom: '24px',
                zIndex: 70,
                touchAction: 'none',
            }} className={`font-sans select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}>
            <button type="button" onMouseDown={(e: any) => {
                if (e.button !== 0)
                    return;
                e.preventDefault();
                handlePointerDown(e.clientX, e.clientY);
            }} onTouchStart={(e: any) => {
                if (e.touches && e.touches[0]) {
                    handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
                }
            }} className={`relative flex items-center justify-center w-14 h-14 rounded-full bg-primary hover:bg-primary-dark text-white shadow-2xl hover:scale-105 active:scale-95 transition-transform duration-150 select-none ${isDragging ? 'cursor-grabbing scale-105 shadow-primary/30' : 'cursor-grab'}`} aria-label={t("Live chat support (click to chat or drag anywhere)")} title={isDragging ? 'Dragging...' : 'Click to chat, or drag anywhere on screen'}>
                {isOpen ? (<BiX className="text-2xl pointer-events-none" />) : (<>
                    <BiMessageRoundedDots className="text-2xl pointer-events-none" />

                    <span className="absolute -top-1 -right-1 flex h-4 w-4 pointer-events-none">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-light opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-secondary border-2 border-white"></span>
                    </span>

                    {unreadCount > 0 && (<span className="absolute -top-2 -left-2 bg-secondary text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-white shadow-md animate-bounce pointer-events-none">
                        {unreadCount}
                    </span>)}
                </>)}
            </button>
        </div>
    </>);
}
