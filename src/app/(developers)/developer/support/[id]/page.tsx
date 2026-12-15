'use client';
import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import ChatUsersSwipeBar from 'src/component/marketing/developer/ChatUsersSwipeBar';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { useSocketRooms } from 'src/lib/realtime/useSocket';
import useTranslation from 'next-translate/useTranslation';
export default function SingleSupportTicketPage() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const ticketId = params?.id;
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canDelete = permissions.includes('support') || permissions.includes('supports') || permissions.includes('*') || Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || user?.role === 'admin' || user?.role === 'manager';
    const canReply = permissions.includes('support') || permissions.includes('supports') || permissions.includes('*') || Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || user?.role === 'admin' || user?.role === 'developer' || user?.role === 'manager';
    const [ticket, setTicket] = useState<any>(null);
    const [messages, setMessages] = useState<any>([]);
    const [staffMembers, setStaffMembers] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>('');
    const [replyMessage, setReplyMessage] = useState<any>('');
    const [sendingReply, setSendingReply] = useState<any>(false);
    const [statusLoading, setStatusLoading] = useState<any>(false);
    const [deleting, setDeleting] = useState<any>(false);
    const [confirmDeleteEntity, setConfirmDeleteEntity] = useState<boolean>(false);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [targetStatus, setTargetStatus] = useState<any>('in_progress');
    const [selectedImage, setSelectedImage] = useState<any>(null);
    const [imagePreview, setImagePreview] = useState<any>(null);
    const [previewModalImage, setPreviewModalImage] = useState<any>(null);
    const [allTickets, setAllTickets] = useState<any>([]);
    const [actionNotice, setActionNotice] = useState<any>({ text: '', type: '' });
    const fileInputRef = useRef<any>(null);
    const notify = (text: any, type: any = 'success') => {
        setActionNotice({ text, type });
        setTimeout(() => setActionNotice({ text: '', type: '' }), 5000);
    };
    useEffect(() => {
        fetch('/api/marketing/developer/support')
            .then((r: any) => r.json())
            .then((data: any) => {
            if (data.success && Array.isArray(data.records)) {
                setAllTickets(data.records);
            }
        })
            .catch(() => { });
    }, []);
    const messagesEndRef = useRef<any>(null);
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };
    useEffect(() => {
        scrollToBottom();
    }, [messages, imagePreview]);
    const fetchTicketDetails = useCallback(async (_silent?: any) => {
        if (!ticketId)
            return;
        try {
            const res = await fetch(`/api/marketing/developer/support/${ticketId}`);
            const data = await res.json();
            if (data.success && data.ticket) {
                setError('');
                setTicket(data.ticket);
                setMessages(data.messages || []);
                if (data.staffMembers)
                    setStaffMembers(data.staffMembers);
                setTargetStatus(data.ticket.status === 'resolved' ? 'resolved' : 'in_progress');
            }
            else {
                setError(data.error || 'Support ticket not found.');
            }
        }
        catch (err: any) {
            console.error('Error fetching support ticket details:', err);
            setError('Network error while loading ticket.');
        }
        finally {
            setLoading(false);
        }
    }, [ticketId]);
    useEffect(() => {
        fetchTicketDetails();
    }, [fetchTicketDetails]);
    const { connected: socketConnected } = useSocketRooms(
        [ticket?.id ? `support:ticket:${ticket.id}` : ticketId ? `support:ticket:${ticketId}` : null, 'support:list'],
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
                }
                if (payload?.ticket && String(payload.ticket.id) === String(ticket?.id || ticketId)) {
                    setTicket((prev: any) => (prev ? { ...prev, ...payload.ticket } : prev));
                }
            },
            'support:ticket_updated': (payload: any) => {
                if (payload?.ticket && String(payload.ticket.id) === String(ticket?.id || ticketId)) {
                    setTicket((prev: any) => (prev ? { ...prev, ...payload.ticket } : prev));
                }
            },
        }
    );
    useEffect(() => {
        if (!ticketId || socketConnected)
            return;
        const interval = setInterval(() => {
            fetchTicketDetails();
        }, 8000);
        return () => clearInterval(interval);
    }, [ticketId, socketConnected, fetchTicketDetails]);
    const handleManualRefresh = async () => {
        if (!ticketId || refreshing)
            return;
        setRefreshing(true);
        await fetchTicketDetails(false);
        setRefreshing(false);
    };
    const handleStatusChange = async (newStatus: any) => {
        if (!ticketId || statusLoading)
            return;
        setStatusLoading(true);
        try {
            const res = await fetch(`/api/marketing/developer/support/${ticketId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus }),
            });
            const data = await res.json();
            if (data.success && data.ticket) {
                setTicket((prev: any) => ({ ...prev, ...data.ticket }));
                notify(`Ticket status updated to ${newStatus}.`);
            }
            else {
                notify(data.error || 'Failed to update status.', 'error');
            }
        }
        catch (err: any) {
            console.error('Error changing status:', err);
            notify('Network error updating status.', 'error');
        }
        finally {
            setStatusLoading(false);
        }
    };
    const handleAssignDeveloper = async (devId: any) => {
        if (!ticketId)
            return;
        try {
            const res = await fetch(`/api/marketing/developer/support/${ticketId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ assigned_developer_id: devId }),
            });
            const data = await res.json();
            if (data.success && data.ticket) {
                setTicket((prev: any) => ({ ...prev, ...data.ticket }));
                notify('Ticket assignee updated.');
                fetchTicketDetails(false);
            }
            else {
                notify(data.error || 'Failed to update assignee.', 'error');
            }
        }
        catch (err: any) {
            console.error('Error assigning developer:', err);
            notify('Network error assigning staff.', 'error');
        }
    };
    const handleImageSelect = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/')) {
            notify('Please select a valid image file (PNG, JPG, WEBP, GIF).', 'error');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            notify('Image size exceeds 10MB limit.', 'error');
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
    const handleSendReply = async (e?: any) => {
        if (e)
            e.preventDefault();
        const hasText = Boolean(replyMessage.trim());
        const hasImage = Boolean(selectedImage);
        if ((!hasText && !hasImage) || !ticketId || sendingReply || !canReply)
            return;
        setSendingReply(true);
        try {
            const formData = new FormData();
            formData.append('message', replyMessage.trim() as any);
            formData.append('status', targetStatus as any);
            if (selectedImage) {
                formData.append('image', selectedImage as any);
            }
            const res = await fetch(`/api/marketing/developer/support/${ticketId}/messages`, {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();
            if (data.success) {
                setReplyMessage('');
                handleRemoveSelectedImage();
                fetchTicketDetails(false);
                notify('Reply sent to creator and email notification dispatched.');
            }
            else {
                notify(data.error || 'Failed to send reply.', 'error');
            }
        }
        catch (err: any) {
            console.error('Error sending staff reply:', err);
            notify('Network error sending reply.', 'error');
        }
        finally {
            setSendingReply(false);
        }
    };
    const handleKeyDown = (e: any) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendReply();
        }
    };
    const handleDeleteTicket = async () => {
        if (!canDelete) {
            notify('Permission denied: support permission required to delete tickets.', 'error');
            return;
        }
        
        setDeleting(true);
        try {
            const res = await fetch(`/api/marketing/developer/support?id=${ticketId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                notify('Ticket deleted. Redirecting...');
                setTimeout(() => {
                    router.push('/developer/support');
                }, 1000);
            }
            else {
                notify(data.error || 'Failed to delete ticket.', 'error');
                setDeleting(false);
            }
        }
        catch (err: any) {
            console.error('Error deleting ticket:', err);
            notify('Network error deleting ticket.', 'error');
            setDeleting(false);
        }
    };
    if (loading) {
        return <LoadingScreen fullScreen={false} label="Loading support thread..."/>;
    }
    if (error || !ticket) {
        return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-12 text-center space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{error || 'Ticket Not Found'}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {__t("The requested support ticket could not be found or has been removed.")}</p>
        <Link href="/developer/support" className="inline-block px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer">
          {__t("Back to All Tickets")}</Link>
      </div>);
    }
    const statusColors: any = {
        open: 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary',
        in_progress: 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary',
        waiting_for_user: 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary',
        resolved: 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary',
        closed: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    };
    const priorityColors: any = {
        urgent: 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary',
        high: 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary',
        medium: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        low: 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-800',
    };
    const currentStatus = (ticket.status || 'open').toLowerCase();
    const currentPriority = (ticket.priority || 'medium').toLowerCase();
    return (<div className="w-full space-y-4">
      {actionNotice.text && (<div className={`p-3 rounded flex items-center justify-between text-xs font-medium transition-all ${actionNotice.type === 'error'
                ? 'bg-secondary/10 border border-secondary/25 text-secondary dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80'
                : 'bg-primary/10 border border-primary/25 text-primary dark:bg-primary/90 dark:border-primary dark:text-primary/80'}`}>
          <span>{actionNotice.text}</span>
          <button onClick={() => setActionNotice({ text: '', type: '' })} className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer">
            {__t("Dismiss")}</button>
        </div>)}

      <ChatUsersSwipeBar users={allTickets.map((t: any) => ({
            id: t.id,
            name: t.requester_name || t.creator_name || 'Creator',
            avatar: t.creator_avatar,
            lastMessageAt: t.last_message_at || t.updated_at || t.created_at,
            active: String(t.id) === String(ticketId),
            href: `/developer/support/${t.id}`,
        }))} activeId={ticketId}/>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Link href="/developer/support" className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              {__t("Support Dashboard")}</Link>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100">{ticket.ticket_number}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">{ticket.subject}</h1>
            <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded border uppercase ${statusColors[currentStatus] || statusColors.open}`}>
              {currentStatus}
            </span>
            <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded border uppercase ${priorityColors[currentPriority] || priorityColors.medium}`}>
              {currentPriority}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {__t("Requester")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200 font-medium">{ticket.creator_name || ticket.requester_name}</strong>
            </span>
            <span>•</span>
            <span className="font-mono text-slate-600 dark:text-slate-400">{ticket.requester_email}</span>
            {ticket.creator_id && (<>
                <span>•</span>
                <Link href={`/developer/creators/${ticket.creator_id}`} className="text-slate-800 dark:text-slate-200 hover:underline font-medium">
                  {__t("Creator Profile")}</Link>
              </>)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500">{__t("Status")}{":"}</span>
            <select value={currentStatus} disabled={statusLoading} onChange={(e: any) => handleStatusChange(e.target.value)} className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-100 font-medium focus:outline-none focus:border-slate-800 cursor-pointer">
              <option value="open">{__t("Open")}</option>
              <option value="in_progress">{__t("In Progress")}</option>
              <option value="waiting_for_user">{__t("Waiting for User")}</option>
              <option value="resolved">{__t("Resolved")}</option>
              <option value="closed">{__t("Closed")}</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500">{__t("Assigned")}{":"}</span>
            <select value={ticket.assigned_developer_id || ''} onChange={(e: any) => handleAssignDeveloper(e.target.value || null)} className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-100 font-medium focus:outline-none focus:border-slate-800 cursor-pointer">
              <option value="">{__t("Unassigned")}</option>
              {staffMembers.map((m: any) => (<option key={m.id} value={m.id}>
                  {m.name} ({m.role_name || m.role})
                </option>))}
            </select>
          </div>

          <button type="button" disabled={refreshing} onClick={handleManualRefresh} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer">
            {refreshing ? 'Syncing...' : 'Refresh'}
          </button>

          {canDelete && (confirmDeleteEntity ? (<span className="inline-flex items-center gap-1.5"><button type="button" onClick={handleDeleteTicket} className="px-2.5 py-1 rounded bg-secondary text-white text-xs font-medium cursor-pointer">{__t("Confirm Delete")}</button><button type="button" onClick={() => setConfirmDeleteEntity(false)} className="px-2.5 py-1 rounded border border-slate-300 text-slate-600 text-xs cursor-pointer">{__t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmDeleteEntity(true)} className="px-2.5 py-1 rounded border border-secondary/25 dark:border-secondary bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary hover:bg-secondary/10 text-xs font-medium transition-colors cursor-pointer">
              {deleting ? 'Deleting...' : 'Delete'}
            </button>))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden flex flex-col h-[600px]">
        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
          {messages.length === 0 ? (<div className="py-24 text-center text-slate-400 space-y-1">
              <p className="text-xs">{__t("No messages in this ticket thread yet.")}</p>
            </div>) : (messages.map((m: any) => {
            const sType = (m.sender_type || '').toLowerCase();
            const isStaff = sType === 'developer' || sType === 'staff' || sType === 'admin';
            const messageImages = Array.isArray(m.images) && m.images.length > 0
                ? m.images
                : m.image_url
                    ? [{ image_url: m.image_url }]
                    : [];
            return (<div key={m.id} className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}>
                      <div className="flex items-center gap-1.5 mb-1 text-[11px] px-1">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {m.sender_name || (isStaff ? 'Support Staff' : ticket.requester_name || 'Creator')}
                        </span>
                        <span className="text-[9px] font-medium px-1 py-0.2 rounded border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 uppercase">
                          {isStaff ? m.developer_role || 'Staff' : 'Creator'}
                        </span>
                        <span className="text-slate-400 text-[10px]">
                          {m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>

                      <div className={`${messageImages.length > 0 ? 'w-full sm:w-[440px] max-w-[85%]' : 'max-w-[85%] sm:max-w-xl'} rounded-xl p-3 text-xs leading-relaxed space-y-2 ${isStaff
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'}`}>
                        {m.message && (<p className="whitespace-pre-wrap break-words">{m.message}</p>)}

                        {messageImages.length > 0 && (<div className="space-y-2 pt-1 w-full">
                            {messageImages.map((img: any, idx: any) => {
                        const src = typeof img === 'string' ? img : (img.image_url || img.url);
                        if (!src)
                            return null;
                        return (<div key={idx} onClick={() => setPreviewModalImage(src)} className="relative group w-full rounded-lg border border-black/15 bg-black/5 dark:bg-white/5 cursor-pointer">
                                  <img src={src} alt={img.file_name || 'Attachment'} className="w-full h-auto block rounded-lg"/>
                                  <div className="absolute inset-0 rounded-lg bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[11px] font-medium gap-1 pointer-events-none">
                                    <span>{__t("Click to enlarge")}</span>
                                  </div>
                                </div>);
                    })}
                          </div>)}
                      </div>
                    </div>);
        }))}
          <div ref={messagesEndRef}/>
        </div>

        <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 space-y-2">
          {selectedImage && imagePreview && (<div className="p-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between gap-3 animate-in fade-in duration-150">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <img src={imagePreview} alt="Selected" className="w-12 h-12 object-cover rounded border border-slate-300 dark:border-slate-600 flex-shrink-0"/>
                <div className="truncate text-left">
                  <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">{selectedImage.name}</p>
                  <p className="text-[10px] text-slate-400 font-mono">{(selectedImage.size / 1024).toFixed(1)} {__t("KB")}</p>
                </div>
              </div>
              <button type="button" onClick={handleRemoveSelectedImage} className="text-slate-400 hover:text-secondary p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 cursor-pointer transition-colors" title={__t("Remove image")}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>)}

          <form onSubmit={handleSendReply} className="space-y-2">
            <textarea rows={3} disabled={sendingReply || !canReply} onKeyDown={handleKeyDown} onPaste={handlePaste} value={replyMessage} onChange={(e: any) => setReplyMessage(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800 resize-none"/>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <input type="file" ref={fileInputRef} accept="image/*" onChange={handleImageSelect} className="hidden" id="developer-chat-image-input"/>
                <label htmlFor="developer-chat-image-input" className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors inline-flex items-center gap-1.5 text-xs font-medium" title={__t("Attach image (or paste image with Ctrl+V)")}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                  </svg>
                  <span>{__t("Attach Image")}</span>
                </label>

                <span className="text-slate-500">{__t("Status")}{":"}</span>
                <select value={targetStatus} onChange={(e: any) => setTargetStatus(e.target.value)} className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-800 dark:text-slate-200 font-medium focus:outline-none">
                  <option value="in_progress">{__t("Keep In Progress")}</option>
                  <option value="waiting_for_user">{__t("Waiting for User")}</option>
                  <option value="resolved">{__t("Mark as Resolved")}</option>
                  <option value="closed">{__t("Mark as Closed")}</option>
                </select>
              </div>

              <button type="submit" disabled={sendingReply || (!replyMessage.trim() && !selectedImage) || !canReply} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
                {sendingReply ? (<div className="loader loader-sm loader-white"/>) : ('Send Reply')}
              </button>
            </div>
          </form>
        </div>
      </div>

      {previewModalImage && (<div className="bg-white dark:bg-slate-900 rounded-lg p-3 space-y-2 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between pb-2 px-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{__t("Attachment Preview")}</span>
            <div className="flex items-center gap-3">
              <a href={previewModalImage} target="_blank" rel="noopener noreferrer" className="text-xs text-primary dark:text-primary hover:underline font-medium inline-flex items-center gap-1">
                <span>{__t("Open in New Tab")}</span>
                <span>↗</span>
              </a>
              <button type="button" onClick={() => setPreviewModalImage(null)} className="w-7 h-7 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center font-bold text-sm cursor-pointer">
                ✕
              </button>
            </div>
          </div>
          <div className="p-2 max-h-[75vh] overflow-y-auto bg-slate-50 dark:bg-slate-950/50 rounded">
            <img src={previewModalImage} alt="Enlarged attachment" className="w-full h-auto block rounded"/>
          </div>
        </div>)}
    </div>);
}
