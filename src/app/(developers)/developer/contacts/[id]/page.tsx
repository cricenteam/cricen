'use client';
import { useState, useEffect, useContext, useCallback, use } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function ContactDetailPage({ params }: any) {
  const { t } = useTranslation('common');
    const router = useRouter();
    const routeParams: any = useParams();
    const resolvedParams = params ? (typeof params.then === 'function' ? use(params) : params) : null;
    const contactId = routeParams?.id || resolvedParams?.id;
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canReply = permissions.includes('contacts') || permissions.includes('contact') || permissions.includes('*') || Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || user?.role === 'admin' || user?.role === 'manager' || user?.role === 'developer';
    const canDelete = permissions.includes('contacts') || permissions.includes('contact') || permissions.includes('*') || Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || user?.role === 'admin' || user?.role === 'manager';
    const [contact, setContact] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>('');
    const [replyText, setReplyText] = useState<any>('');
    const [adminNotes, setAdminNotes] = useState<any>('');
    const [statusVal, setStatusVal] = useState<any>('new');
    const [replySending, setReplySending] = useState<any>(false);
    const [notesSaving, setNotesSaving] = useState<any>(false);
    const [statusLoading, setStatusLoading] = useState<any>(false);
    const [deleting, setDeleting] = useState<any>(false);
    const [confirmDeleteEntity, setConfirmDeleteEntity] = useState<boolean>(false);
    const [actionNotice, setActionNotice] = useState<any>({ text: '', type: '' });
    const notify = (text: any, type: any = 'success') => {
        setActionNotice({ text, type });
        setTimeout(() => setActionNotice({ text: '', type: '' }), 5000);
    };
    const fetchContact = useCallback(async (showLoading: any = false) => {
        if (!contactId)
            return;
        try {
            if (showLoading)
                setLoading(true);
            setError('');
            const res = await fetch(`/api/marketing/developer/contacts/${contactId}`);
            const data = await res.json();
            if (data.success && data.contact) {
                setContact(data.contact);
                setReplyText(data.contact.reply || '');
                setAdminNotes(data.contact.admin_notes || '');
                setStatusVal(data.contact.status || 'new');
            }
            else {
                setError(data.error || 'Failed to load contact inquiry.');
            }
        }
        catch (err: any) {
            console.error('Error fetching contact:', err);
            setError('A network error occurred while loading inquiry details.');
        }
        finally {
            setLoading(false);
        }
    }, [contactId]);
    useEffect(() => {
        fetchContact(true);
    }, [fetchContact]);
    const handleSendReply = async (e: any) => {
        e.preventDefault();
        if (!canReply) {
            notify('Access denied: Permission contacts required to reply.', 'error');
            return;
        }
        if (!replyText.trim()) {
            notify('Please write a reply message before sending.', 'error');
            return;
        }
        setReplySending(true);
        try {
            const res = await fetch('/api/marketing/developer/contacts/reply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: contact.id,
                    reply: replyText.trim(),
                }),
            });
            const data = await res.json();
            if (data.success) {
                notify('Reply sent successfully via email and inquiry closed.');
                fetchContact(false);
            }
            else {
                notify(data.error || 'Failed to send reply email.', 'error');
            }
        }
        catch (err: any) {
            console.error('Error sending reply:', err);
            notify('Network error while dispatching email reply.', 'error');
        }
        finally {
            setReplySending(false);
        }
    };
    const handleStatusChange = async (newStatus: any) => {
        setStatusLoading(true);
        try {
            const res = await fetch('/api/marketing/developer/contacts', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: contact.id,
                    status: newStatus,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setStatusVal(newStatus);
                setContact((prev: any) => (prev ? { ...prev, status: newStatus } : prev));
                notify(`Status updated to ${newStatus}.`);
            }
            else {
                notify(data.error || 'Failed to update status.', 'error');
            }
        }
        catch (err: any) {
            notify('Error updating status.', 'error');
        }
        finally {
            setStatusLoading(false);
        }
    };
    const handleSaveNotes = async () => {
        setNotesSaving(true);
        try {
            const res = await fetch('/api/marketing/developer/contacts', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: contact.id,
                    admin_notes: adminNotes,
                }),
            });
            const data = await res.json();
            if (data.success) {
                notify('Internal notes saved successfully.');
            }
            else {
                notify(data.error || 'Failed to save notes.', 'error');
            }
        }
        catch (err: any) {
            notify('Error saving notes.', 'error');
        }
        finally {
            setNotesSaving(false);
        }
    };
    const handleDelete = async () => {
        if (!canDelete) {
            notify('Access denied: Permission contacts required to delete.', 'error');
            return;
        }
        
        setDeleting(true);
        try {
            const res = await fetch(`/api/marketing/developer/contacts/${contact.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                notify('Contact inquiry deleted successfully. Redirecting...');
                setTimeout(() => {
                    router.push('/developer/contacts');
                }, 1000);
            }
            else {
                notify(data.error || 'Failed to delete contact inquiry.', 'error');
                setDeleting(false);
            }
        }
        catch (err: any) {
            console.error('Error deleting contact:', err);
            notify('Network error when attempting deletion.', 'error');
            setDeleting(false);
        }
    };
    if (loading) {
        return <LoadingScreen fullScreen={false} label="Loading inquiry details..."/>;
    }
    if (error || !contact) {
        return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-12 text-center space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{error || 'Inquiry Not Found'}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {t("The requested contact message could not be loaded or may have been deleted.")}</p>
        <Link href="/developer/contacts" className="inline-block px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer">
          {t("Back to All Contacts")}</Link>
      </div>);
    }
    const isClosed = String(statusVal).toLowerCase() === 'closed';
    const isReplied = ['replied', 'resolved', 'closed'].includes(String(statusVal).toLowerCase());
    return (<div className="w-full space-y-4">
      {actionNotice.text && (<div className={`p-3 rounded flex items-center justify-between text-xs font-medium transition-all ${actionNotice.type === 'error'
                ? 'bg-secondary/10 border border-secondary/25 text-secondary dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80'
                : 'bg-primary/10 border border-primary/25 text-primary dark:bg-primary/90 dark:border-primary dark:text-primary/80'}`}>
          <span>{actionNotice.text}</span>
          <button onClick={() => setActionNotice({ text: '', type: '' })} className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Link href="/developer/contacts" className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors">
              {t("Contacts")}</Link>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t("Inquiry #")}{contact.id}</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">{contact.subject}</h1>
            <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded border uppercase ${isReplied
            ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'
            : 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'}`}>
              {statusVal}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t("Received from")}{' '}<strong className="text-slate-800 dark:text-slate-200 font-medium">{contact.name}</strong> {t("on")}{' '}
            {new Date(contact.created_at).toLocaleString()}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500">{t("Status")}{":"}</span>
            <select value={statusVal} disabled={statusLoading} onChange={(e: any) => handleStatusChange(e.target.value)} className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-800 dark:text-slate-100 font-medium focus:outline-none focus:border-slate-800 cursor-pointer">
              <option value="new">{t("New")}</option>
              <option value="read">{t("Read")}</option>
              <option value="in_progress">{t("In Progress")}</option>
              <option value="replied">{t("Replied")}</option>
              <option value="closed">{t("Closed")}</option>
            </select>
          </div>

          <button type="button" onClick={() => fetchContact(true)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer">
            {t("Refresh")}</button>

          {canDelete && (confirmDeleteEntity ? (<span className="inline-flex items-center gap-1.5"><button type="button" onClick={handleDelete} className="px-2.5 py-1 rounded bg-secondary text-white text-xs font-medium cursor-pointer">{t("Confirm Delete")}</button><button type="button" onClick={() => setConfirmDeleteEntity(false)} className="px-2.5 py-1 rounded border border-slate-300 text-slate-600 text-xs cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmDeleteEntity(true)} className="px-2.5 py-1 rounded border border-secondary/25 dark:border-secondary text-secondary bg-secondary/10 dark:bg-secondary/90 hover:bg-secondary/10 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
              {t("Delete")}</button>))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
          <h2 className="text-[10px] font-semibold text-slate-400 uppercase">
            {t("Sender Information")}</h2>

          <div className="space-y-2 text-xs">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100 block">{contact.name}</span>
              <span className="text-[11px] text-slate-400">{t("Inquiry Sender")}</span>
            </div>

            <div>
              <a href={`mailto:${contact.email}`} className="font-mono text-slate-800 dark:text-slate-200 hover:underline break-all block">
                {contact.email}
              </a>
            </div>

            {contact.phone && (<div>
                <span className="font-mono text-slate-700 dark:text-slate-300">{contact.phone}</span>
              </div>)}

            {contact.institution && (<div>
                <span className="text-slate-700 dark:text-slate-300 font-medium">{contact.institution}</span>
                <span className="text-[11px] text-slate-400 block">{t("Institution / Company")}</span>
              </div>)}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("Staff Internal Notes")}</label>
            <textarea rows={3} value={adminNotes} onChange={(e: any) => setAdminNotes(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800 resize-none"/>
            <button type="button" disabled={notesSaving} onClick={handleSaveNotes} className="w-full py-1.5 px-3 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer">
              {notesSaving ? 'Saving...' : 'Save Internal Note'}
            </button>
          </div>
        </div>

        <div className="md:col-span-2 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-semibold text-slate-800 dark:text-slate-200">{t("Inquiry Message")}</h2>
              <span className="text-xs text-slate-400">
                {new Date(contact.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 p-3 rounded text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
              {contact.message}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {isClosed ? 'Sent Reply (Closed)' : isReplied ? 'Previous Response / Send Follow-Up' : 'Compose Email Reply'}
              </h3>
              {contact.replied_by_name && (<span className="text-[11px] text-slate-400">
                  {t("Last reply by")}{":"}{' '}<span className="font-medium text-slate-700 dark:text-slate-300">{contact.replied_by_name}</span>
                </span>)}
            </div>

            {isClosed ? (<div className="space-y-3">
                <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {contact.reply || 'This contact inquiry has been closed.'}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t("This contact inquiry has been replied to and closed. Allowed developers can view this record in read-only mode.")}</p>
              </div>) : (<form onSubmit={handleSendReply} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Email Message to")}{' '}{contact.email}
                  </label>
                  <textarea rows={5} required value={replyText} onChange={(e: any) => setReplyText(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800 resize-none"/>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-400">
                    {t("Automatically sends as: Dear")}{' '}{contact.name || 'Name'}, your message, - Disibin
                  </span>

                  <button type="submit" disabled={replySending || !replyText.trim() || !canReply} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-medium transition-colors cursor-pointer">
                    {replySending ? 'Sending...' : 'Send Email Reply & Close'}
                  </button>
                </div>
              </form>)}
          </div>
        </div>
      </div>
    </div>);
}
