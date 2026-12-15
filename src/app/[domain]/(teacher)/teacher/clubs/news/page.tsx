'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiFileText, FiPlus, FiEdit, FiTrash2, FiX } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherClubNewsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState<boolean>(true);
  const [clubs, setClubs] = useState<any[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string>('');
  const [newsList, setNewsList] = useState<any[]>([]);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [title, setTitle] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [imageFile, setImageFile] = useState<any>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const loadNews = useCallback(
    async (cid?: string) => {
      setLoading(true);
      try {
        const clubIdParam = cid || selectedClubId;
        const res = await fetch(getApiEndpoint(`teacher/clubs${clubIdParam ? `?club_id=${clubIdParam}` : ''}`));
        const data = await res.json();
        if (data.success && data.isClubAdmin) {
          setClubs(data.clubs || []);
          setSelectedClubId(String(data.selectedClub?.id || clubIdParam || ''));
          setNewsList(data.news || []);
        }
      } catch (err) {
        console.error('Error loading club news:', err);
      } finally {
        setLoading(false);
      }
    },
    [getApiEndpoint, selectedClubId]
  );

  useEffect(() => {
    loadNews();
  }, [loadNews]);

  const openModal = (item?: any) => {
    setEditingItem(item || null);
    setTitle(item?.title || '');
    setSummary(item?.summary || '');
    setContent(item?.content || '');
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      toast.error('Title and content are required.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('action', 'save_news');
      fd.append('club_id', selectedClubId);
      if (editingItem) fd.append('news_id', String(editingItem.id));
      fd.append('title', title.trim());
      fd.append('summary', summary.trim());
      fd.append('content', content.trim());
      if (imageFile) fd.append('imageFile', imageFile);

      const res = await fetch(getApiEndpoint('teacher/clubs'), { method: 'POST', body: fd });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to save news.');
      toast.success(data.message || 'Saved.');
      setModalOpen(false);
      await loadNews(selectedClubId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: any) => {
    if (!confirm('Delete this club news article?')) return;
    try {
      const res = await fetch(getApiEndpoint('teacher/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_news', club_id: selectedClubId, news_id: id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to delete.');
      toast.success('Deleted.');
      await loadNews(selectedClubId);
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
            <FiFileText className="text-primary" /> {t("Club News & Dispatches")}</h1>
        </div>

        <div className="flex items-center gap-2">
          {clubs.length > 1 && (
            <select
              value={selectedClubId}
              onChange={(e) => loadNews(e.target.value)}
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
            <FiPlus /> {t("Publish News")}</button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
          <div className="loader loader-md" />
        </div>
      ) : newsList.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
          {t("No club news articles published yet.")}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {newsList.map((item: any) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{item.published_date ? new Date(item.published_date).toLocaleDateString() : ''}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal(item)}
                      className="p-1.5 rounded text-slate-500 hover:text-primary cursor-pointer"
                    >
                      <FiEdit />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded text-slate-500 hover:text-primary-dark cursor-pointer"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                {item.summary && <p className="text-xs text-slate-500 dark:text-slate-400">{item.summary}</p>}
                <div
                  className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 prose dark:prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: item.content || '' }}
                />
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
                {editingItem ? 'Edit Club News' : 'Publish Club News'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Headline")}{" *"}</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Summary")}</label>
                <input
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Cover Image")}</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Article Content")}{" *"}</label>
                <textarea
                  rows={5}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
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
                  {saving ? 'Saving...' : 'Save News'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
