'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiBell, FiPlus, FiEdit, FiTrash2, FiX } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherClubNoticePage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState<boolean>(true);
  const [clubs, setClubs] = useState<any[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string>('');
  const [notices, setNotices] = useState<any[]>([]);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingNotice, setEditingNotice] = useState<any>(null);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [attachmentUrl, setAttachmentUrl] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const loadNotices = useCallback(
    async (cid?: string) => {
      setLoading(true);
      try {
        const clubIdParam = cid || selectedClubId;
        const res = await fetch(getApiEndpoint(`teacher/clubs${clubIdParam ? `?club_id=${clubIdParam}` : ''}`));
        const data = await res.json();
        if (data.success && data.isClubAdmin) {
          setClubs(data.clubs || []);
          setSelectedClubId(String(data.selectedClub?.id || clubIdParam || ''));
          setNotices(data.notices || []);
        }
      } catch (err) {
        console.error('Error loading club notices:', err);
      } finally {
        setLoading(false);
      }
    },
    [getApiEndpoint, selectedClubId]
  );

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const openModal = (item?: any) => {
    setEditingNotice(item || null);
    setTitle(item?.title || '');
    setDescription(item?.description || '');
    setAttachmentUrl(item?.attachment_url || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Notice title is required.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_notice',
          club_id: selectedClubId,
          notice_id: editingNotice?.id,
          title: title.trim(),
          description: description.trim(),
          attachment_url: attachmentUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to save notice.');
      toast.success(data.message || 'Saved.');
      setModalOpen(false);
      await loadNotices(selectedClubId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: any) => {
    if (!confirm('Delete this club notice?')) return;
    try {
      const res = await fetch(getApiEndpoint('teacher/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_notice', club_id: selectedClubId, notice_id: id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to delete notice.');
      toast.success('Deleted.');
      await loadNotices(selectedClubId);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs') : '/teacher/clubs'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary mb-1"
          >
            <FiArrowLeft /> {t("Back to Club Workspace")}</Link>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiBell className="text-primary" /> {t("Club Notices & Meetings")}</h1>
        </div>

        <div className="flex items-center gap-2">
          {clubs.length > 1 && (
            <select
              value={selectedClubId}
              onChange={(e) => loadNotices(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              {clubs.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
          >
            <FiPlus /> {t("New Notice")}</button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
          <div className="loader loader-md" />
        </div>
      ) : notices.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
          {t("No notices published for this club yet.")}</div>
      ) : (
        <div className="space-y-3">
          {notices.map((n: any) => (
            <div
              key={n.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <span className="text-[11px] text-slate-400">
                  {n.published_date ? new Date(n.published_date).toLocaleDateString() : ''}
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</h3>
                {n.description && (
                  <div
                    className="text-xs text-slate-600 dark:text-slate-300 prose dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{ __html: n.description }}
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => openModal(n)} className="p-1.5 text-slate-500 hover:text-primary cursor-pointer">
                  <FiEdit />
                </button>
                <button type="button" onClick={() => handleDelete(n.id)} className="p-1.5 text-slate-500 hover:text-primary-dark cursor-pointer">
                  <FiTrash2 />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingNotice ? 'Edit Club Notice' : 'Publish Club Notice'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Notice Title")}{" *"}</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Attachment / Drive URL (Optional)</label>
                <input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder={t("https://...")}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Description")}</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs text-slate-500 cursor-pointer">
                  {t("Cancel")}</button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
