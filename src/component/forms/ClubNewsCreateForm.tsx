'use client';
import React, { useState, useEffect, useContext } from 'react';
import { toast } from 'react-hot-toast';
import { FiPlusCircle } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const ClubNewsCreateForm = ({ onSuccess, onCancel }: any) => {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext) || {};
  const [clubs, setClubs] = useState<any[]>([]);
  const [loadingClubs, setLoadingClubs] = useState<boolean>(true);
  const [clubId, setClubId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [imageFile, setImageFile] = useState<any>(null);
  const [content, setContent] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!getApiEndpoint) return;
    const fetchClubs = async () => {
      try {
        const res = await fetch(getApiEndpoint('clubs'));
        if (res.ok) {
          const data = await res.json();
          const activeClubs = data.payload?.clubs || data.clubs || [];
          setClubs(activeClubs);
          if (activeClubs.length > 0) setClubId(String(activeClubs[0].id));
        }
      } catch (err: any) {
        console.error('Failed to load clubs:', err);
      } finally {
        setLoadingClubs(false);
      }
    };
    fetchClubs();
  }, [getApiEndpoint]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubId || !title.trim() || !content.trim() || !getApiEndpoint) {
      toast.error('Club, title, and content are required.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('club_id', clubId);
      formData.append('title', title.trim());
      formData.append('content', content.trim());
      if (imageFile) formData.append('image', imageFile);

      const res = await fetch(getApiEndpoint('staff/panel/clubs/news'), {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to publish club news.');
      toast.success(data.message || 'Club news published successfully!');
      if (onSuccess) onSuccess();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingClubs) {
    return (
      <div className="py-8 flex justify-center items-center">
        <div className="loader loader-sm" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <h2 className="text-base font-bold text-slate-800 dark:text-white mb-2 flex items-center gap-2">
          <FiPlusCircle className="text-primary" /> {t("Write Club News")}</h2>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Campus Club")}{" *"}</label>
        <select
          required
          value={clubId}
          onChange={(e) => setClubId(e.target.value)}
          className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white outline-hidden focus:border-primary cursor-pointer"
        >
          {clubs.map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Club News Title")}{" *"}</label>
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("Headline...")}
          className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white outline-hidden focus:border-primary"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Cover Image File")}</label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setImageFile(e.target.files?.[0] || null)}
          className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200 outline-hidden cursor-pointer file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Content / Details")}{" *"}</label>
        <textarea
          required
          rows={8}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t("Write club news article...")}
          className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white outline-hidden focus:border-primary"
        />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-all cursor-pointer"
          >
            {t("Cancel")}</button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-60"
        >
          {submitting ? 'Publishing...' : 'Publish Club News'}
        </button>
      </div>
    </form>
  );
};

export default ClubNewsCreateForm;
