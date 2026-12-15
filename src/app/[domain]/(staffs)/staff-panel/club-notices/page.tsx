'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (<div className="w-full h-36 bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-200 dark:border-slate-700 animate-pulse flex items-center justify-center text-xs text-slate-400">
      Loading Editor...
    </div>),
});
export default function ClubNoticesPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [notices, setNotices] = useState<any>([]);
    const [clubs, setClubs] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedClub, setSelectedClub] = useState<any>('all');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [editingNotice, setEditingNotice] = useState<any>(null);
    const [formClubId, setFormClubId] = useState<any>('');
    const [formTitle, setFormTitle] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formAttachmentUrl, setFormAttachmentUrl] = useState<any>('');
    const [formPublishedDate, setFormPublishedDate] = useState<any>('');
    const [formIsActive, setFormIsActive] = useState<any>(true);
    const [submitting, setSubmitting] = useState<any>(false);
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [toastMessage, setToastMessage] = useState<any>(null);
    const [toastError, setToastError] = useState<any>(null);
    const showToast = (msg: any, isError: any = false) => {
        if (isError) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        }
        else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 4000);
        }
    };
    const fetchNotices = async () => {
        setLoading(true);
        try {
            let url = `/api/${domain}/staff/panel/clubs/notices?`;
            if (selectedClub !== 'all')
                url += `club_id=${selectedClub}&`;
            if (selectedStatus !== 'all')
                url += `status=${selectedStatus}&`;
            if (searchTerm.trim())
                url += `search=${encodeURIComponent(searchTerm.trim())}&`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setNotices(data.notices || []);
                if (data.clubs)
                    setClubs(data.clubs);
            }
            else {
                showToast(data.error || 'Failed to load notices', true);
            }
        }
        catch (err: any) {
            console.error('Fetch notices error:', err);
            showToast('Network error while loading club notices.', true);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchNotices();
    }, [domain, selectedClub, selectedStatus]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchNotices();
    };
    const openCreateForm = () => {
        setEditingNotice(null);
        setFormClubId(selectedClub !== 'all' ? selectedClub : clubs[0]?.id ? String(clubs[0].id) : '');
        setFormTitle('');
        setFormDescription('');
        setFormAttachmentUrl('');
        setFormPublishedDate(new Date().toISOString().split('T')[0]);
        setFormIsActive(true);
        setIsFormOpen(true);
    };
    const openEditForm = (notice: any) => {
        setEditingNotice(notice);
        setFormClubId(String(notice.club_id));
        setFormTitle(notice.title || '');
        setFormDescription(notice.description || '');
        setFormAttachmentUrl(notice.attachment_url || '');
        setFormPublishedDate(notice.published_date ? notice.published_date.split('T')[0] : '');
        setFormIsActive(notice.is_active);
        setIsFormOpen(true);
    };
    const closeForm = () => {
        setIsFormOpen(false);
        setEditingNotice(null);
        setFormTitle('');
        setFormDescription('');
        setFormAttachmentUrl('');
    };
    const handleSaveNotice = async (e: any) => {
        e.preventDefault();
        if (!formClubId || !formTitle.trim()) {
            showToast('Please select a club and enter notice title.', true);
            return;
        }
        setSubmitting(true);
        try {
            const payload: any = {
                club_id: parseInt(formClubId, 10),
                title: formTitle.trim(),
                description: formDescription.trim(),
                attachment_url: formAttachmentUrl.trim(),
                published_date: formPublishedDate || new Date().toISOString().split('T')[0],
                is_active: formIsActive,
            };
            if (editingNotice) {
                payload.id = editingNotice.id;
            }
            const method = editingNotice ? 'PUT' : 'POST';
            const res = await fetch(`/api/${domain}/staff/panel/clubs/notices`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                showToast(editingNotice ? 'Notice updated successfully.' : 'Notice published successfully.');
                closeForm();
                fetchNotices();
            }
            else {
                showToast(data.error || 'Operation failed', true);
            }
        }
        catch (err: any) {
            console.error('Save notice error:', err);
            showToast('Network error while saving notice.', true);
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDeleteNotice = async (id: any) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs/notices?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast('Notice deleted successfully.');
                setConfirmDeleteId(null);
                fetchNotices();
            }
            else {
                showToast(data.error || 'Failed to delete notice', true);
            }
        }
        catch (err: any) {
            console.error('Delete notice error:', err);
            showToast('Network error while deleting notice.', true);
        }
        finally {
            setDeletingId(null);
        }
    };
    const totalNotices = notices.length;
    const activeNotices = notices.filter((n: any) => n.is_active).length;
    const distinctClubs = new Set(notices.map((n: any) => n.club_id)).size;
    return (<div className="w-full space-y-4">
      {toastMessage && (<div className="p-3 rounded text-xs bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between shadow-2xs">
          <span>{toastMessage}</span>
          <span className="text-[10px] font-mono uppercase">{t("OK")}</span>
        </div>)}
      {toastError && (<div className="p-3 rounded text-xs bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 text-primary-dark dark:text-primary-light flex items-center justify-between shadow-2xs">
          <span>{toastError}</span>
          <span className="text-[10px] font-mono uppercase">{t("ERROR")}</span>
        </div>)}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Notices")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{totalNotices}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Circulars")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active Circulars")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">{activeNotices}</span>
            <span className="text-[10px] font-medium text-secondary">{t("Published")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Participating Clubs")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{distinctClubs}</span>
            <span className="text-[10px] font-medium text-primary">{t("Clubs with notices")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("System Cycle")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">2026-T1</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Current Session")}</span>
          </div>
        </div>
      </div>

      {isFormOpen && (<div className="bg-white dark:bg-slate-900 border border-primary/30 rounded p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              {editingNotice ? `Edit Notice: ${editingNotice.title}` : 'Publish New Club Notice'}
            </h3>
            <button onClick={closeForm} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
              {t("Cancel")}</button>
          </div>

          <form onSubmit={handleSaveNotice} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Target Club")}{" *"}</label>
                <select required value={formClubId} onChange={(e: any) => setFormClubId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                  <option value="">{t("Select Club...")}</option>
                  {clubs.map((c: any) => (<option key={c.id} value={c.id}>
                      {c.name} ({c.category || 'General'})
                    </option>))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Notice Title")}{" *"}</label>
                <input type="text" required value={formTitle} onChange={(e: any) => setFormTitle(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Publish Date")}</label>
                <input type="date" value={formPublishedDate} onChange={(e: any) => setFormPublishedDate(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                Attachment Link (Google Drive, Cloud PDF)
              </label>
              <input type="url" value={formAttachmentUrl} onChange={(e: any) => setFormAttachmentUrl(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  {t("Notice Details / Agenda & Guidelines")}</label>
                <span className="text-[10px] text-slate-400">{t("Tiptap Rich Editor")}</span>
              </div>
              <TiptapEditor value={formDescription} onChange={(val: any) => setFormDescription(val)} minHeight="180px"/>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <input type="checkbox" id="noticeIsActive" checked={formIsActive} onChange={(e: any) => setFormIsActive(e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"/>
                <label htmlFor="noticeIsActive" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  {t("Notice is Active and visible to members")}</label>
              </div>

              <div className="flex items-center gap-2">
                <button type="button" onClick={closeForm} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition disabled:opacity-50">
                  {submitting ? 'Saving...' : editingNotice ? 'Update Notice' : 'Publish Notice'}
                </button>
              </div>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" placeholder={t("Search club notice title or details...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
            <button type="submit" className="px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">
              {t("Filter")}</button>
          </form>

          <div className="flex items-center gap-2 flex-wrap">
            <select value={selectedClub} onChange={(e: any) => setSelectedClub(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Clubs")}</option>
              {clubs.map((c: any) => (<option key={c.id} value={c.id}>
                  {c.name}
                </option>))}
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active Only")}</option>
              <option value="inactive">{t("Inactive Only")}</option>
            </select>

            <button onClick={openCreateForm} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white cursor-pointer transition whitespace-nowrap">
              {"+ "}{t("Publish Notice")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{t("Notice Title")}</th>
                <th className="px-3 py-2">{t("Club Name")}</th>
                <th className="px-3 py-2">{t("Date Published")}</th>
                <th className="px-3 py-2">{t("Attachment Link")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                    {t("Loading club notices...")}</td>
                </tr>) : notices.length === 0 ? (<tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                    {t("No club notices published yet. Click \"+ Publish Notice\" to issue a new notice.")}</td>
                </tr>) : (notices.map((n: any) => (<tr key={n.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white leading-tight">
                      {n.title}
                    </td>

                    <td className="px-3 py-2">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{n.club_name}</span>
                      <p className="text-[10px] text-slate-400">{n.club_category}</p>
                    </td>

                    <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                      {n.published_date ? new Date(n.published_date).toLocaleDateString() : '—'}
                    </td>

                    <td className="px-3 py-2">
                      {n.attachment_url ? (<a href={n.attachment_url} target="_blank" rel="noreferrer" className="text-primary hover:underline text-[11px] truncate max-w-xs block">
                          {t("View Document Link")}</a>) : (<span className="text-slate-400 text-[11px]">{t("No Attachment")}</span>)}
                    </td>

                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${n.is_active
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                        {n.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                      {confirmDeleteId === n.id ? (<div className="inline-flex items-center gap-1.5 bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 p-1 rounded">
                          <span className="text-[10px] text-primary-dark dark:text-primary-light">{t("Delete?")}</span>
                          <button onClick={() => handleDeleteNotice(n.id)} disabled={deletingId === n.id} className="px-1.5 py-0.5 bg-primary text-white text-[10px] rounded cursor-pointer">
                            {t("Yes")}</button>
                          <button onClick={() => setConfirmDeleteId(null)} className="px-1.5 py-0.5 border border-slate-300 text-slate-600 text-[10px] rounded cursor-pointer">
                            {t("No")}</button>
                        </div>) : (<>
                          <button onClick={() => openEditForm(n)} className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center" title={t("Edit Notice")}>
                            <FiEdit2 className="text-xs"/>
                          </button>
                          <button onClick={() => setConfirmDeleteId(n.id)} className="p-1 rounded text-primary hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer inline-flex items-center" title={t("Delete Notice")}>
                            <FiTrash2 className="text-xs"/>
                          </button>
                        </>)}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
