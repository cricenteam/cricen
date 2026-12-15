'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function CreatorSingleTicketPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const creatorId = params?.id;
    const ticketId = params?.ticketId;
    const [ticket, setTicket] = useState<any>(null);
    const [messages, setMessages] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>('');
    const [replyMessage, setReplyMessage] = useState<any>('');
    const [selectedImage, setSelectedImage] = useState<any>(null);
    const [imagePreview, setImagePreview] = useState<any>(null);
    const [previewModalImage, setPreviewModalImage] = useState<any>(null);
    const [sendingReply, setSendingReply] = useState<any>(false);
    const [refreshing, setRefreshing] = useState<any>(false);
    const messagesEndRef = useRef<any>(null);
    const fileInputRef = useRef<any>(null);
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };
    useEffect(() => {
        scrollToBottom();
    }, [messages, imagePreview]);
    const fetchTicketThread = useCallback(async (_silent?: any) => {
        if (!ticketId)
            return;
        try {
            const res = await fetch(`/api/marketing/creator/tickets/${ticketId}`);
            const data = await res.json();
            if (data.success && data.ticket) {
                setError('');
                setTicket(data.ticket);
                setMessages(data.messages || []);
            }
            else {
                setError(data.error || 'Support ticket not found.');
            }
        }
        catch {
            setError('Network error loading conversation.');
        }
        finally {
            setLoading(false);
        }
    }, [ticketId]);
    useEffect(() => {
        fetchTicketThread();
    }, [fetchTicketThread]);
    const [agentTyping, setAgentTyping] = useState<string | null>(null);
    const typingTimerRef = useRef<any>(null);
    const ticketRoom = ticket?.id ? `support:ticket:${ticket.id}` : ticketId ? `support:ticket:${ticketId}` : null;
    const { connected: socketConnected, emitTyping } = useSocketRooms(
        [ticketRoom],
        {
            'support:message': (payload: any) => {
                if (
                    payload?.message &&
                    (String(payload.ticketId) === String(ticket?.id || ticketId) ||
                        String(payload.ticketNumber) === String(ticketId))
                ) {
                    setMessages((prev: any[]) =>
                        prev.some((m: any) => String(m.id) === String(payload.message.id))
                            ? prev
                            : [...prev, payload.message]
                    );
                    setAgentTyping(null);
                }
                if (payload?.ticket) {
                    setTicket((prev: any) => (prev ? { ...prev, ...payload.ticket } : prev));
                }
            },
            'support:ticket_updated': (payload: any) => {
                if (payload?.ticket && String(payload.ticket.id) === String(ticket?.id || ticketId)) {
                    setTicket((prev: any) => (prev ? { ...prev, ...payload.ticket } : prev));
                }
            },
            typing: (payload: any) => {
                if (payload?.room === ticketRoom && payload?.senderType === 'developer') {
                    setAgentTyping(payload.isTyping ? payload.senderName || 'Support Agent' : null);
                    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                    if (payload.isTyping) {
                        typingTimerRef.current = setTimeout(() => setAgentTyping(null), 3000);
                    }
                }
            },
        }
    );
    useEffect(() => {
        if (!ticketId || socketConnected)
            return;
        const interval = setInterval(() => {
            fetchTicketThread();
        }, 8000);
        return () => clearInterval(interval);
    }, [ticketId, socketConnected, fetchTicketThread]);
    const handleManualRefresh = async () => {
        setRefreshing(true);
        await fetchTicketThread(false);
        setRefreshing(false);
    };
    const handleImageSelect = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/')) {
            console.warn('Please select a valid image file (PNG, JPG, WEBP, GIF).');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            console.warn('Image size exceeds 10MB limit.');
            return;
        }
        setSelectedImage(file);
        const reader = new FileReader();
        reader.onload = (event: any) => {
            setImagePreview(event.target?.result);
        };
        reader.readAsDataURL(file);
    };
    const handleRemoveSelectedImage = () => {
        setSelectedImage(null);
        setImagePreview(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };
    const handlePaste = (e: any) => {
        const items = e.clipboardData?.items;
        if (!items)
            return;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                const file = items[i].getAsFile();
                if (file) {
                    e.preventDefault();
                    setSelectedImage(file);
                    const reader = new FileReader();
                    reader.onload = (event: any) => {
                        setImagePreview(event.target?.result);
                    };
                    reader.readAsDataURL(file);
                    break;
                }
            }
        }
    };
    const handleSendReply = async (e: any) => {
        e.preventDefault();
        const hasText = Boolean(replyMessage.trim());
        const hasImage = Boolean(selectedImage);
        if ((!hasText && !hasImage) || sendingReply)
            return;
        setSendingReply(true);
        try {
            const formData = new FormData();
            formData.append('creatorId', Number(creatorId) as any);
            formData.append('message', replyMessage.trim() as any);
            if (selectedImage) {
                formData.append('image', selectedImage as any);
            }
            const res = await fetch(`/api/marketing/creator/tickets/${ticketId}`, {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();
            if (data.success) {
                setReplyMessage('');
                handleRemoveSelectedImage();
                await fetchTicketThread(false);
            }
            else {
                console.warn(data.error || 'Failed to send message.');
            }
        }
        catch {
            console.warn('Network error sending message.');
        }
        finally {
            setSendingReply(false);
        }
    };
    if (loading) {
        return (<LoadingScreen fullScreen={false} label="Loading ticket thread..."/>);
    }
    if (error || !ticket) {
        return (<div className="w-full py-8 text-center space-y-3 text-xs">
        <div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
          {error || 'Ticket not found.'}
        </div>
        <Link href={`/creator/${creatorId}/tickets`} className="text-slate-800 font-semibold underline">
          {"← "}{t("Back to Tickets")}</Link>
      </div>);
    }
    return (<div className="w-full space-y-4 text-xs text-slate-800">
      <div className="flex items-center justify-between">
        <Link href={`/creator/${creatorId}/tickets`} className="text-slate-600 hover:text-slate-900 font-medium">
          {"← "}{t("Back to Tickets")}</Link>
        <button type="button" onClick={handleManualRefresh} className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer">
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-slate-500 font-medium">{ticket.ticket_number}</span>
            <span className="font-medium px-1.5 py-0.2 rounded border bg-slate-100 text-slate-700 border-slate-200 text-[10px]">
              {ticket.priority}
            </span>
            <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border ${ticket.status === 'RESOLVED' || ticket.status === 'CLOSED' || ticket.status === 'resolved' || ticket.status === 'closed'
            ? 'bg-slate-100 text-slate-600 border-slate-200'
            : 'bg-primary/10 text-primary border-primary/20'}`}>
              {ticket.status}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono">
            {ticket.created_at ? new Date(ticket.created_at).toLocaleString() : ''}
          </span>
        </div>

        <h1 className="text-sm font-semibold text-slate-900">{ticket.subject}</h1>
        {ticket.description && (<p className="text-slate-600 text-xs bg-slate-50 p-2.5 rounded border border-slate-100 whitespace-pre-wrap">
            {ticket.description}
          </p>)}
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-xs font-semibold text-slate-900">
            Conversation ({messages.length})
          </h2>
        </div>

        <div className="space-y-3 min-h-[160px] max-h-[460px] overflow-y-auto pr-1">
          {messages.length === 0 ? (<p className="text-slate-400 italic text-center py-6">
              {t("No replies yet. An agent will respond shortly.")}</p>) : (messages.map((m: any) => {
            const sType = (m.sender_type || '').toLowerCase();
            const isCreator = sType === 'creator';
            const messageImages = Array.isArray(m.images) && m.images.length > 0
                ? m.images
                : m.image_url
                    ? [{ image_url: m.image_url }]
                    : [];
            return (<div key={m.id} className={`flex flex-col ${isCreator ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1.5 mb-0.5 text-[10px] text-slate-400">
                    <span className="font-medium text-slate-700">
                      {isCreator ? 'You' : m.developer_name || m.sender_name || 'Support Agent'}
                    </span>
                    <span>{t("&middot")}{";"}</span>
                    <span className="font-mono">
                      {m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>

                  <div className={`p-3 rounded-xl text-xs leading-normal space-y-2 ${messageImages.length > 0 ? 'w-full sm:w-[420px] max-w-[85%]' : 'max-w-sm sm:max-w-md'} ${isCreator
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-900 border border-slate-200'}`}>
                    {m.message && (<p className="whitespace-pre-wrap break-words">{m.message}</p>)}

                    {messageImages.length > 0 && (<div className="space-y-2 pt-1 w-full">
                        {messageImages.map((img: any, idx: any) => {
                        const src = typeof img === 'string' ? img : (img.image_url || img.url);
                        if (!src)
                            return null;
                        return (<div key={idx} onClick={() => setPreviewModalImage(src)} className="relative group w-full rounded-lg border border-black/15 bg-black/5 cursor-pointer">
                              <img src={src} alt={img.file_name || 'Attachment'} className="w-full h-auto block rounded-lg"/>
                              <div className="absolute inset-0 rounded-lg bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[11px] font-medium gap-1 pointer-events-none">
                                <span>{t("Click to enlarge")}</span>
                              </div>
                            </div>);
                    })}
                      </div>)}
                  </div>
                </div>);
        }))}
          <div ref={messagesEndRef}/>
        </div>

        {agentTyping && (<p className="text-[11px] text-slate-500">{agentTyping} {t("is typing...")}</p>)}

        {selectedImage && imagePreview && (<div className="p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <img src={imagePreview} alt="Selected" className="w-12 h-12 object-cover rounded border border-slate-300 flex-shrink-0"/>
              <div className="truncate text-left">
                <p className="text-[11px] font-semibold text-slate-800 truncate">{selectedImage.name}</p>
                <p className="text-[10px] text-slate-400 font-mono">{(selectedImage.size / 1024).toFixed(1)} {t("KB")}</p>
              </div>
            </div>
            <button type="button" onClick={handleRemoveSelectedImage} className="text-slate-400 hover:text-secondary p-1.5 rounded hover:bg-slate-200/60 cursor-pointer transition-colors" title={t("Remove image")}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>)}

        <form onSubmit={handleSendReply} className="pt-2 border-t border-slate-100 flex items-center gap-2">
          <input type="file" ref={fileInputRef} accept="image/*" onChange={handleImageSelect} className="hidden" id="creator-chat-image-input"/>
          <label htmlFor="creator-chat-image-input" className="p-2 rounded border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer transition-colors flex items-center justify-center flex-shrink-0" title={t("Attach image (or paste image with Ctrl+V)")}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/>
            </svg>
          </label>

          <input type="text" aria-label={t("Reply message")} value={replyMessage} onPaste={handlePaste} onChange={(e: any) => {
            setReplyMessage(e.target.value);
            if (ticketRoom) {
                emitTyping(ticketRoom, {
                    senderName: ticket?.creator_name || 'Creator',
                    senderType: 'creator',
                    isTyping: Boolean(e.target.value.trim()),
                });
            }
        }} className="flex-1 bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>

          <button type="submit" disabled={sendingReply || (!replyMessage.trim() && !selectedImage)} className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 min-w-[60px]">
            {sendingReply ? (<div className="loader loader-sm loader-white"/>) : ('Send')}
          </button>
        </form>
      </div>

      {previewModalImage && (<div className="bg-white border border-slate-200 rounded p-4 space-y-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-semibold text-slate-800">{t("Support Attachment Preview")}</span>
            <div className="flex items-center gap-3">
              <a href={previewModalImage} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline font-medium inline-flex items-center gap-1">
                <span>{t("Open Full Size")}</span>
                <span>↗</span>
              </a>
              <button type="button" onClick={() => setPreviewModalImage(null)} className="w-7 h-7 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold text-sm cursor-pointer">
                ✕
              </button>
            </div>
          </div>
          <div className="p-2 max-h-[75vh] overflow-y-auto">
            <img src={previewModalImage} alt="Enlarged attachment" className="w-full h-auto block rounded border border-slate-200"/>
          </div>
        </div>)}
    </div>);
}
