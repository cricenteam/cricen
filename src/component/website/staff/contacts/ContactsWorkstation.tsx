'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { BiTrash } from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';
export default function ContactsWorkstation() {
  const { t } = useTranslation('common');
    const params = useParams();
    const domain = params?.domain || '';
    const baseApi = domain ? `/api/${domain}/staff/panel/contacts` : '/api/staff/panel/contacts';
    const replyApi = domain ? `/api/${domain}/staff/panel/contacts/reply` : '/api/staff/panel/contacts/reply';
    const [contacts, setContacts] = useState<any>([]);
    const [stats, setStats] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({
        canView: true,
        canReply: true,
        canEdit: true,
        canDelete: true,
    });
    const [selectedContact, setSelectedContact] = useState<any>(null);
    const [replyHistory, setReplyHistory] = useState<any>([]);
    const [historyLoading, setHistoryLoading] = useState<any>(false);
    const [replySubject, setReplySubject] = useState<any>('');
    const [replyBody, setReplyBody] = useState<any>('');
    const [sendingReply, setSendingReply] = useState<any>(false);
    const fetchContacts = useCallback(async () => {
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            if (statusFilter === 'starred') {
                queryParams.append('starred', 'true');
            }
            else if (statusFilter !== 'all') {
                queryParams.append('status', statusFilter);
            }
            if (searchTerm)
                queryParams.append('search', searchTerm);
            const res = await fetch(`${baseApi}?${queryParams.toString()}`);
            const data = await res.json();
            if (data.success) {
                setContacts(data.contacts || []);
                setStats(data.stats || {});
                if (data.permissions) {
                    setPermissions(data.permissions);
                }
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to fetch contact inquiries.' });
            }
        }
        catch (err: any) {
            console.error('Error loading contacts:', err);
            setFeedback({ type: 'error', message: 'Network error loading contacts list.' });
        }
        finally {
            setLoading(false);
        }
    }, [baseApi, statusFilter, searchTerm]);
    useEffect(() => {
        fetchContacts();
    }, [fetchContacts]);
    const openContactDetails = async (contact: any) => {
        setSelectedContact(contact);
        setReplySubject(contact.subject ? `Re: ${contact.subject}` : 'Re: Your Inquiry');
        setReplyBody('');
        setHistoryLoading(true);
        if (contact.status === 'new' && permissions.canEdit) {
            try {
                await fetch(baseApi, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: contact.id, status: 'read' }),
                });
                setContacts((prev: any) => prev.map((c: any) => (c.id === contact.id ? { ...c, status: 'read' } : c)));
                setSelectedContact((prev: any) => ({ ...prev, status: 'read' }));
            }
            catch (err: any) {
                console.error('Failed to auto-mark read:', err);
            }
        }
        try {
            const res = await fetch(`${replyApi}?contact_id=${contact.id}`);
            const data = await res.json();
            if (data.success) {
                setReplyHistory(data.replies || []);
                if (data.canReply !== undefined) {
                    setPermissions((prev: any) => ({ ...prev, canReply: Boolean(data.canReply) }));
                }
            }
        }
        catch (err: any) {
            console.error('Failed to fetch reply history:', err);
        }
        finally {
            setHistoryLoading(false);
        }
    };
    const handleToggleStar = async (contact: any, e: any) => {
        if (e)
            e.stopPropagation();
        if (!permissions.canEdit) {
            setFeedback({ type: 'error', message: 'You do not have permission to edit inquiries.' });
            return;
        }
        const newStarred = !contact.is_starred;
        setContacts((prev: any) => prev.map((c: any) => (c.id === contact.id ? { ...c, is_starred: newStarred } : c)));
        if (selectedContact?.id === contact.id) {
            setSelectedContact((prev: any) => ({ ...prev, is_starred: newStarred }));
        }
        try {
            await fetch(baseApi, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: contact.id, is_starred: newStarred }),
            });
        }
        catch (err: any) {
            console.error('Failed to toggle star:', err);
        }
    };
    const handleUpdateStatus = async (contactId: any, newStatus: any) => {
        if (!permissions.canEdit) {
            setFeedback({ type: 'error', message: 'You do not have permission to edit inquiry status.' });
            return;
        }
        try {
            const res = await fetch(baseApi, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: contactId, status: newStatus }),
            });
            const data = await res.json();
            if (data.success) {
                setContacts((prev: any) => prev.map((c: any) => (c.id === contactId ? { ...c, status: newStatus } : c)));
                if (selectedContact?.id === contactId) {
                    setSelectedContact((prev: any) => ({ ...prev, status: newStatus }));
                }
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to update status.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error updating status.' });
        }
    };
    const handleDeleteContact = async (contactId: any, name: any, e: any) => {
        if (e)
            e.stopPropagation();
        if (!permissions.canDelete) {
            setFeedback({ type: 'error', message: 'You do not have permission to delete inquiries.' });
            return;
        }
        try {
            const res = await fetch(`${baseApi}?id=${contactId}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Inquiry deleted successfully.' });
                setContacts((prev: any) => prev.filter((c: any) => c.id !== contactId));
                if (selectedContact?.id === contactId) {
                    setSelectedContact(null);
                }
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to delete.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error deleting inquiry.' });
        }
    };
    const handleSendReply = async (e: any) => {
        e.preventDefault();
        if (!selectedContact)
            return;
        if (!permissions.canReply) {
            setFeedback({
                type: 'error',
                message: 'Forbidden: Your staff account does not have permission to send replies.',
            });
            return;
        }
        if (!replyBody.trim()) {
            setFeedback({ type: 'error', message: 'Please write a reply message.' });
            return;
        }
        setSendingReply(true);
        setFeedback(null);
        try {
            const res = await fetch(replyApi, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contact_id: selectedContact.id,
                    subject: replySubject.trim(),
                    message: replyBody.trim(),
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message });
                setReplyBody('');
                if (data.reply) {
                    setReplyHistory((prev: any) => [...prev, data.reply]);
                }
                setContacts((prev: any) => prev.map((c: any) => c.id === selectedContact.id
                    ? { ...c, status: 'replied', replies_count: (c.replies_count || 0) + 1 }
                    : c));
                setSelectedContact((prev: any) => ({ ...prev, status: 'replied' }));
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to dispatch email reply.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error dispatching email reply.' });
        }
        finally {
            setSendingReply(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Website Contacts & Inquiries")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Incoming messages from portal visitors, send replies via official mailer, and maintain full communication logs.")}</p>
        </div>
        {selectedContact && (<button type="button" onClick={() => setSelectedContact(null)} className="self-start sm:self-auto px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
            {"← "}{t("View All Inquiries")}</button>)}
      </div>

      {feedback && (<div className={`p-3 text-xs rounded-md border transition-all ${feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-300'}`}>
          <div className="flex justify-between items-center">
            <span className="font-medium">{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 ml-2 leading-none">
              ×
            </button>
          </div>
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Total Inquiries")}</p>
          <p className="text-lg font-semibold font-mono text-slate-900 dark:text-white mt-1">{stats.total_count || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("New / Unread")}</p>
          <p className="text-lg font-semibold font-mono text-blue-600 dark:text-blue-400 mt-1">{stats.new_count || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Replied")}</p>
          <p className="text-lg font-semibold font-mono text-emerald-600 dark:text-emerald-400 mt-1">{stats.replied_count || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Starred Priority")}</p>
          <p className="text-lg font-semibold font-mono text-amber-600 dark:text-amber-400 mt-1">{stats.starred_count || 0}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full items-start">
        <div className={`space-y-3 ${selectedContact ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {['all', 'new', 'read', 'replied', 'closed', 'starred'].map((tab: any) => (<button key={tab} onClick={() => setStatusFilter(tab)} className={`px-2.5 py-1 text-xs rounded-md font-medium capitalize transition-colors cursor-pointer ${statusFilter === tab
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                  {tab === 'all' ? 'All' : tab}
                </button>))}
            </div>
            <div className="flex items-center gap-2">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full sm:w-44 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              <span className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
                {contacts.length}
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md overflow-x-auto shadow-2xs">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-semibold text-[11px]">
                  <th className="py-2.5 px-3 w-8 text-center">★</th>
                  <th className="py-2.5 px-3">{t("Sender")}</th>
                  {!selectedContact && <th className="py-2.5 px-3">{t("Subject & Inquiry")}</th>}
                  <th className="py-2.5 px-3 text-center">{t("Status")}</th>
                  {!selectedContact && <th className="py-2.5 px-3 text-center">{t("Replies")}</th>}
                  {!selectedContact && <th className="py-2.5 px-3 font-mono">{t("Date")}</th>}
                  <th className="py-2.5 px-3 text-right">{t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {loading ? (<tr>
                    <td colSpan={selectedContact ? 4 : 7} className="py-12 text-center">
                      <div className="flex justify-center items-center py-2">
                        <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin"/>
                      </div>
                    </td>
                  </tr>) : contacts.length === 0 ? (<tr>
                    <td colSpan={selectedContact ? 4 : 7} className="py-8 text-center text-slate-400">
                      {t("No contact inquiries found matching filters.")}</td>
                  </tr>) : (contacts.map((c: any) => {
            const isNew = c.status === 'new';
            const isSelected = selectedContact?.id === c.id;
            return (<tr key={c.id} onClick={() => openContactDetails(c)} className={`cursor-pointer transition-colors ${isSelected
                    ? 'bg-primary/10 border-l-2 border-primary'
                    : isNew
                        ? 'bg-blue-50/20 dark:bg-blue-950/10 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}>
                        <td className="py-2.5 px-3 text-center">
                          <button type="button" onClick={(e: any) => handleToggleStar(c, e)} className={`text-base leading-none transition-colors cursor-pointer ${c.is_starred ? 'text-amber-500 hover:text-amber-600' : 'text-slate-300 hover:text-slate-400'}`} title={c.is_starred ? 'Starred Priority' : 'Bookmark'}>
                            ★
                          </button>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                            <span className="truncate">{c.name}</span>
                            {isNew && (<span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" title={t("Unread")}/>)}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono truncate">
                            {c.email}
                          </div>
                        </td>
                        {!selectedContact && (<td className="py-2.5 px-3 max-w-xs sm:max-w-md">
                            <div className="font-medium text-slate-900 dark:text-white truncate">
                              {c.subject || 'General Inquiry'}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {c.message}
                            </div>
                          </td>)}
                        <td className="py-2.5 px-3 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium capitalize ${c.status === 'new'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300'
                    : c.status === 'replied'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400'}`}>
                            {c.status}
                          </span>
                        </td>
                        {!selectedContact && (<td className="py-2.5 px-3 text-center">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {c.replies_count || 0}
                            </span>
                          </td>)}
                        {!selectedContact && (<td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {String(c.created_at).slice(0, 10)}
                          </td>)}
                        <td className="py-2.5 px-3 text-right whitespace-nowrap" onClick={(e: any) => e.stopPropagation()}>
                          <button onClick={() => openContactDetails(c)} className="px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer">
                            {isSelected ? 'Viewing' : permissions.canReply ? 'Open' : 'View'}
                          </button>
                        </td>
                      </tr>);
        }))}
              </tbody>
            </table>
          </div>
        </div>

        {selectedContact && (<div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedContact.subject || 'General Inquiry'}
                  </h2>
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded capitalize ${selectedContact.status === 'replied'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                : selectedContact.status === 'new'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                    {selectedContact.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                  {t("Sender")}{":"}{' '}{selectedContact.name} {t("&lt")}{";"}{selectedContact.email}{t("&gt")}{";"}{' '}{selectedContact.phone ? `• Tel: ${selectedContact.phone}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                {permissions.canEdit && (<select value={selectedContact.status} onChange={(e: any) => handleUpdateStatus(selectedContact.id, e.target.value)} className="text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-slate-800 dark:text-slate-200">
                    <option value="new">{t("New")}</option>
                    <option value="read">{t("Read")}</option>
                    <option value="replied">{t("Replied")}</option>
                    <option value="closed">{t("Closed")}</option>
                    <option value="spam">{t("Spam")}</option>
                  </select>)}

                {permissions.canDelete && (<button type="button" onClick={(e: any) => handleDeleteContact(selectedContact.id, selectedContact.name, e)} className="p-1.5 rounded border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer" title={t("Delete Inquiry")}>
                    <BiTrash className="text-sm"/>
                  </button>)}

                <button type="button" onClick={() => setSelectedContact(null)} className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer" title={t("Close Detail")}>
                  {t("Close")}</button>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-md border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex justify-between items-center text-[11px] text-slate-500 font-mono">
                <span>{t("Received")}{":"}{' '}{new Date(selectedContact.created_at).toLocaleString()}</span>
                <button type="button" onClick={(e: any) => handleToggleStar(selectedContact, e)} className="hover:text-amber-500 transition-colors cursor-pointer">
                  {selectedContact.is_starred ? '★ Starred' : '☆ Bookmark'}
                </button>
              </div>
              <div className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {selectedContact.message}
              </div>
            </div>

            {historyLoading ? (<div className="py-4 text-center text-slate-400 text-xs">{t("Loading previous replies...")}</div>) : replyHistory.length > 0 ? (<div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Staff Communication Thread ({replyHistory.length})
                </p>
                <div className="space-y-2.5">
                  {replyHistory.map((rep: any) => (<div key={rep.id} className="p-3 bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 rounded-md space-y-1.5">
                      <div className="flex flex-wrap justify-between items-center gap-1 text-[10px] text-slate-500 font-mono">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {rep.staff_name || 'Staff Desk'}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium uppercase tracking-wider ${rep.delivery_status === 'SENT'
                        ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300'}`}>
                            {rep.delivery_status || 'SENT'}
                          </span>
                        </div>
                        <span>{new Date(rep.created_at).toLocaleString()}</span>
                      </div>
                      <div className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {rep.reply_body}
                      </div>
                    </div>))}
                </div>
              </div>) : null}

            {permissions.canReply ? (<form onSubmit={handleSendReply} className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {t("Send Email Reply")}</p>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Subject Line")}</label>
                  <input type="text" required value={replySubject} onChange={(e: any) => setReplySubject(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 text-slate-900 dark:text-white text-xs focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Response Message (Formatted email sent to {selectedContact.email}) *
                  </label>
                  <textarea rows={4} required value={replyBody} onChange={(e: any) => setReplyBody(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 text-slate-900 dark:text-white text-xs focus:outline-hidden focus:ring-1 focus:ring-primary"/>
                </div>

                <div className="flex justify-end items-center gap-2 pt-1">
                  <button type="button" onClick={() => setReplyBody('')} className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition cursor-pointer">
                    {t("Clear Draft")}</button>
                  <button type="submit" disabled={sendingReply || !replyBody.trim()} className="px-4 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 rounded-md transition-colors disabled:opacity-50 min-w-[130px] flex items-center justify-center cursor-pointer shadow-xs">
                    {sendingReply ? (<div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"/>) : ('Send Email Reply')}
                  </button>
                </div>
              </form>) : (<div className="p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                <p className="font-semibold">{t("View-Only Access")}</p>
                <p className="mt-0.5 text-[11px]">
                  {t("Your staff account does not have permission to reply to contact messages. Communications module access is required.")}</p>
              </div>)}
          </div>)}
      </div>
    </div>);
}
