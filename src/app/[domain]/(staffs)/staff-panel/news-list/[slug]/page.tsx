'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { FiTrash2 } from 'react-icons/fi';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
  ssr: false,
  loading: () => (<div className="w-full h-44 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-md flex items-center justify-center text-xs text-slate-400">
    Loading rich text editor...
  </div>),
});
const DEFAULT_CATEGORIES = [
  'General',
  'Academic',
  'Sports',
  'Cultural',
  'Events',
  'Achievements',
  'Campus Life'
];
export default function UpdateNewsPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const router = useRouter();
  const domain = params?.domain || '';
  const slug = params?.slug || '';
  const [loading, setLoading] = useState<any>(true);
  const [saving, setSaving] = useState<any>(false);
  const [newsId, setNewsId] = useState<any>(null);
  const [title, setTitle] = useState<any>('');
  const [category, setCategory] = useState<any>('General');
  const [publishedDate, setPublishedDate] = useState<any>('');
  const [isPublished, setIsPublished] = useState<any>(true);
  const [summary, setSummary] = useState<any>('');
  const [content, setContent] = useState<any>('');
  const [images, setImages] = useState<any>([]);
  const [uploading, setUploading] = useState<any>(false);
  const [toastMessage, setToastMessage] = useState<any>(null);
  const [toastError, setToastError] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<any>(false);
  const showToast = useCallback((msg: any, isErr: any = false) => {
    if (isErr) {
      setToastError(msg);
      setTimeout(() => setToastError(null), 4000);
    }
    else {
      setToastMessage(msg);
      setTimeout(() => setToastMessage(null), 4000);
    }
  }, []);
  const fetchNewsData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/news?slug=${encodeURIComponent(slug)}`);
      const data = await res.json();
      if (data.success && data.news) {
        const n = data.news;
        setNewsId(n.id);
        setTitle(n.title || '');
        setCategory(n.category || 'General');
        setPublishedDate(n.published_date
          ? new Date(n.published_date).toISOString().split('T')[0]
          : '');
        setIsPublished(Boolean(n.is_published));
        setSummary(n.summary || '');
        setContent(n.content || '');
        setImages(Array.isArray(n.images) ? n.images : []);
      }
      else {
        showToast(data.error || 'Failed to load news article', true);
      }
    }
    catch (err: any) {
      console.error('Fetch news error:', err);
      showToast('Network error while loading news article', true);
    }
    finally {
      setLoading(false);
    }
  }, [domain, slug, showToast]);
  useEffect(() => {
    document.title = 'Update';
    if (slug) {
      fetchNewsData();
    }
  }, [domain, slug, fetchNewsData]);
  const handleUploadPhotos = async (e: any) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0)
      return;
    if (!newsId) {
      showToast('News article record not loaded yet.', true);
      return;
    }
    setUploading(true);
    let successCount = 0;
    try {
      for (const file of files as any[]) {
        if (!file.type.startsWith('image/'))
          continue;
        const formData = new FormData();
        formData.append('file', file as any);
        formData.append('news_id', String(newsId) as any);
        formData.append('caption', '' as any);
        formData.append('is_cover', (images.length === 0 && successCount === 0) ? 'true' : 'false' as any);
        formData.append('display_order', String(images.length + successCount) as any);
        const res = await fetch(`/api/${domain}/staff/panel/news/images`, {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (data.success && data.image) {
          setImages((prev: any) => [...prev, data.image]);
          successCount++;
        }
        else {
          showToast(data.error || 'Failed to upload photo', true);
        }
      }
      if (successCount > 0) {
        showToast(`Uploaded ${successCount} photo(s) to article gallery.`);
      }
    }
    catch (err: any) {
      console.error('Upload photos error:', err);
      showToast('Network error uploading photos', true);
    }
    finally {
      setUploading(false);
      e.target.value = '';
    }
  };
  const handleSetCover = async (imgId: any) => {
    try {
      const res = await fetch(`/api/${domain}/staff/panel/news/images`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: imgId,
          is_cover: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setImages((prev: any) => prev.map((img: any) => ({
          ...img,
          is_cover: img.id === imgId,
        })));
        showToast('Designated as article cover photo');
      } else {
        showToast(data.error || 'Failed to set cover photo', true);
      }
    }
    catch (err: any) {
      console.error('Set cover error:', err);
      showToast('Network error updating cover photo', true);
    }
  };
  const handleUpdateCaption = async (imgId: any, newCaption: any) => {
    try {
      const res = await fetch(`/api/${domain}/staff/panel/news/images`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: imgId,
          caption: newCaption,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setImages((prev: any) => prev.map((img: any) => (img.id === imgId ? { ...img, caption: newCaption } : img)));
      } else {
        showToast(data.error || 'Failed to update caption', true);
      }
    }
    catch (err: any) {
      console.error('Update caption error:', err);
      showToast('Network error updating caption', true);
    }
  };
  const handleRemovePhoto = async (imgId: any) => {
    try {
      const res = await fetch(`/api/${domain}/staff/panel/news/images?id=${imgId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setImages((prev: any) => prev.filter((img: any) => img.id !== imgId));
        showToast('Photo removed from article gallery');
      } else {
        showToast(data.error || 'Failed to remove photo', true);
      }
    }
    catch (err: any) {
      console.error('Delete photo error:', err);
      showToast('Network error removing photo', true);
    }
  };
  const handleSave = async (e: any) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Article headline title is required', true);
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        id: newsId,
        current_slug: slug,
        title: title.trim(),
        category: category.trim(),
        published_date: publishedDate || null,
        is_published: isPublished,
        summary: summary,
        content: content,
      };
      const res = await fetch(`/api/${domain}/staff/panel/news`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        showToast('News article updated successfully!');
        if (data.news?.slug && data.news.slug !== slug) {
          router.replace(`/${domain}/staff-panel/news-list/${data.news.slug}`);
        }
        else {
          fetchNewsData();
        }
      }
      else {
        showToast(data.error || 'Failed to update news article', true);
      }
    }
    catch (err: any) {
      console.error('Update news error:', err);
      showToast('Network error while saving changes', true);
    }
    finally {
      setSaving(false);
    }
  };
  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/news?id=${newsId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        showToast('News article deleted successfully');
        setTimeout(() => {
          router.push(`/${domain}/staff-panel/news-list`);
        }, 800);
      }
      else {
        showToast(data.error || 'Failed to delete news article', true);
      }
    }
    catch (err: any) {
      console.error('Delete error:', err);
      showToast('Network error deleting article', true);
    }
    finally {
      setDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };
  if (loading) {
    return (<div className="w-full py-24 flex justify-center items-center">
      <Loader size="md" />
    </div>);
  }
  return (<div className="w-full space-y-4">
    {toastMessage && (<div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-md shadow-lg text-xs font-medium animate-fade-in">
      <span>{toastMessage}</span>
    </div>)}
    {toastError && (<div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-secondary text-white px-4 py-2 rounded-md shadow-lg text-xs font-medium animate-fade-in">
      <span>{toastError}</span>
    </div>)}

    <div className="flex items-center justify-between">
      <Link href={`/${domain}/staff-panel/news-list`} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors">
        <span>{"← "}{t("Back to News Articles")}</span>
      </Link>

      <button type="button" onClick={() => setDeleteConfirmOpen(true)} className="px-3 py-1.5 rounded-md text-xs font-medium text-secondary hover:bg-secondary/10 border border-secondary/30 transition cursor-pointer flex items-center gap-1.5">
        <FiTrash2 className="text-xs" />
        <span>{t("Delete Article")}</span>
      </button>
    </div>

    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-xs overflow-hidden">
      <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
        <h1 className="text-sm font-semibold text-slate-900 dark:text-white">
          {t("Update News Article")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t("Modify campus bulletin headline, category, multi-photo gallery, and rich story content.")}</p>
      </div>

      <form onSubmit={handleSave} className="p-4 space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {t("Headline Title")}{' '}<span className="text-secondary">*</span>
          </label>
          <input type="text" required value={title} onChange={(e: any) => setTitle(e.target.value)} placeholder={t("Enter news article headline...")} className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("Article Category")}</label>
            <select value={category} onChange={(e: any) => setCategory(e.target.value)} className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
              {DEFAULT_CATEGORIES.map((cat: any) => (<option key={cat} value={cat}>
                {cat}
              </option>))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("Publication Date")}</label>
            <input type="date" value={publishedDate} onChange={(e: any) => setPublishedDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer" />
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <span>{t("Article Photo Gallery & Cover Picture")}</span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  {images.length} {t("photo")}{images.length !== 1 ? 's' : ''}
                </span>
              </label>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Select which photo should serve as the article cover image by clicking &quot;Set as Cover&quot;.
              </p>
            </div>

            <label className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition">
              <span>{uploading ? 'Uploading...' : 'Add Photos'}</span>
              <input type="file" multiple accept="image/*" onChange={handleUploadPhotos} disabled={uploading} className="hidden" />
            </label>
          </div>

          {images.length > 0 ? (<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-2">
            {images.map((img: any) => (<div key={img.id} className={`relative rounded-md border p-1.5 flex flex-col justify-between transition-all ${img.is_cover
              ? 'border-secondary bg-secondary/5 dark:bg-secondary/10 shadow-xs ring-1 ring-secondary'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'}`}>
              <div className="relative h-28 rounded overflow-hidden bg-slate-900/10">
                <img src={img.image_url} alt={img.caption || 'Photo'} className="w-full h-full object-cover" />
                <button type="button" onClick={() => handleRemovePhoto(img.id)} className="absolute top-1.5 right-1.5 p-1 rounded bg-slate-900/70 hover:bg-secondary text-white text-xs transition cursor-pointer" title={t("Remove photo")}>
                  <FiTrash2 className="text-xs" />
                </button>

                <button type="button" onClick={() => handleSetCover(img.id)} className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${img.is_cover
                  ? 'bg-secondary text-white'
                  : 'bg-slate-900/70 text-slate-200 hover:bg-slate-900'}`}>
                  {img.is_cover ? 'Cover Photo' : 'Set as Cover'}
                </button>
              </div>

              <div className="mt-1.5">
                <input type="text" defaultValue={img.caption || ''} onBlur={(e: any) => handleUpdateCaption(img.id, e.target.value)} placeholder={t("Photo caption...")} className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:border-primary" />
              </div>
            </div>))}
          </div>) : (<div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-md p-6 text-center bg-slate-50/50 dark:bg-slate-800/20">
            <p className="text-xs text-slate-500">{t("No photos attached yet. Click \"Add Photos\" to upload album pictures.")}</p>
          </div>)}
        </div>

        <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("Executive Summary / Lead Paragraph")}</label>
            <span className="text-[11px] text-slate-400">{t("Rich Text")}</span>
          </div>
          <TiptapEditor value={summary} onChange={(html: any) => setSummary(html)} minHeight="140px" />
        </div>

        <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("Full Article Story & Body Content")}</label>
            <span className="text-[11px] text-slate-400">{t("Rich Text")}</span>
          </div>
          <TiptapEditor value={content} onChange={(html: any) => setContent(html)} minHeight="280px" />
        </div>

        <div className="flex items-center gap-2 pt-2">
          <input type="checkbox" id="isPublished" checked={isPublished} onChange={(e: any) => setIsPublished(e.target.checked)} className="w-4 h-4 rounded text-primary focus:ring-primary cursor-pointer accent-primary" />
          <label htmlFor="isPublished" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            Publish immediately on public campus news feed (Active)
          </label>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
          <Link href={`/${domain}/staff-panel/news-list`} className="px-3.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition">
            {t("Cancel")}</Link>
          <button type="submit" disabled={saving || uploading} className="px-4 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[110px]">
            {saving ? (<Loader size="sm" variant="white" />) : (<span>{t("Save Changes")}</span>)}
          </button>
        </div>
      </form>
    </div>

    {deleteConfirmOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-full max-w-md shadow-2xl p-5 space-y-4 animate-scale-up">
        <div className="flex items-center gap-2 text-secondary">
          <FiTrash2 className="text-lg" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Delete News Article")}</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {t("Are you sure you want to permanently delete this article? All associated gallery photos will also be removed.")}</p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={() => setDeleteConfirmOpen(false)} className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer">
            {t("Cancel")}</button>
          <button type="button" disabled={deleting} onClick={handleDelete} className="px-3 py-1.5 rounded-md text-xs font-medium bg-secondary hover:bg-secondary-dark text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[130px]">
            {deleting ? (<Loader size="sm" variant="white" />) : (<span>{t("Delete Permanently")}</span>)}
          </button>
        </div>
      </div>
    </div>)}
  </div>);
}
