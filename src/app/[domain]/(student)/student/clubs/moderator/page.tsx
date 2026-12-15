'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiShield, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function StudentClubModeratorPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState<boolean>(true);
  const [clubs, setClubs] = useState<any[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string>('');
  const [mode, setMode] = useState<'news' | 'notice'>('news');
  const [title, setTitle] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const loadModeratorData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('student/clubs/moderator'));
      const data = await res.json();
      if (data.success) {
        const list = data.clubs || [];
        setClubs(list);
        if (list.length > 0 && !selectedClubId) {
          setSelectedClubId(String(list[0].id));
        }
      }
    } catch (err) {
      console.error('Error loading moderator clubs:', err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedClubId]);

  useEffect(() => {
    loadModeratorData();
  }, [loadModeratorData]);

  const activeClub = clubs.find((c) => String(c.id) === String(selectedClubId)) || clubs[0] || null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClub || !title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('student/clubs/moderator'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: mode === 'news' ? 'manage_news' : 'manage_notice',
          club_id: activeClub.id,
          title: title.trim(),
          content: content.trim(),
          image_url: imageUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to save.');
      toast.success(data.message || 'Published!');
      setModalOpen(false);
      setTitle('');
      setContent('');
      setImageUrl('');
      await loadModeratorData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (type: 'news' | 'notice', id: any) => {
    if (!activeClub || !confirm('Delete this item?')) return;
    try {
      const res = await fetch(getApiEndpoint('student/clubs/moderator'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: type === 'news' ? 'delete_news' : 'delete_notice',
          club_id: activeClub.id,
          news_id: type === 'news' ? id : undefined,
          notice_id: type === 'notice' ? id : undefined,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to delete.');
      toast.success('Deleted.');
      await loadModeratorData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  if (!activeClub) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
        <FiShield className="mx-auto text-3xl text-primary" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">{t("Student Moderator Desk Restricted")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Only club executives (President, General Secretary, Treasurer, Executive, Moderator) can publish club news and notices.")}</p>
        <Link
          href={tenantUrl ? tenantUrl('/student/clubs') : '/student/clubs'}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold"
        >
          <FiArrowLeft /> {t("Back to Clubs")}</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            href={tenantUrl ? tenantUrl('/student/clubs') : '/student/clubs'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary mb-1"
          >
            <FiArrowLeft /> {t("Back to Clubs")}</Link>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiShield className="text-primary" /> {activeClub.name} {"— "}{t("Student Moderator Desk")}</h1>
        </div>

        <div className="flex items-center gap-2">
          {clubs.length > 1 && (
            <select
              value={selectedClubId}
              onChange={(e) => setSelectedClubId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => {
              setMode('news');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
          >
            <FiPlus /> {t("Post News")}</button>
          <button
            type="button"
            onClick={() => {
              setMode('notice');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer"
          >
            <FiPlus /> {t("Post Notice")}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Club News ({activeClub.news?.length || 0})</h2>
          {(activeClub.news || []).length === 0 ? (
            <p className="text-xs text-slate-400">{t("No news articles yet.")}</p>
          ) : (
            (activeClub.news || []).map((item: any) => (
              <div key={item.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</h4>
                  <div
                    className="text-xs text-slate-600 dark:text-slate-300 prose dark:prose-invert max-w-none line-clamp-2 mt-1"
                    dangerouslySetInnerHTML={{ __html: item.content || '' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete('news', item.id)}
                  className="p-1.5 text-slate-400 hover:text-primary-dark cursor-pointer"
                >
                  <FiTrash2 />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Club Notices ({activeClub.notices?.length || 0})</h2>
          {(activeClub.notices || []).length === 0 ? (
            <p className="text-xs text-slate-400">{t("No notices yet.")}</p>
          ) : (
            (activeClub.notices || []).map((n: any) => (
              <div key={n.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</h4>
                  <div
                    className="text-xs text-slate-600 dark:text-slate-300 prose dark:prose-invert max-w-none line-clamp-2 mt-1"
                    dangerouslySetInnerHTML={{ __html: n.description || '' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete('notice', n.id)}
                  className="p-1.5 text-slate-400 hover:text-primary-dark cursor-pointer"
                >
                  <FiTrash2 />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {mode === 'news' ? 'Publish Club News' : 'Publish Club Notice'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Title")}{" *"}</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>
              {mode === 'news' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Image URL (Optional)</label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder={t("https://...")}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold mb-1">{t("Details")}{" *"}</label>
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
                  {saving ? 'Publishing...' : 'Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
