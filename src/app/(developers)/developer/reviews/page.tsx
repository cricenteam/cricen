'use client';
import { useState, useEffect, useContext, useCallback } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminReviewsPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canModerate = permissions.includes('reviews') || permissions.includes('review') || permissions.includes('*') || Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || user?.role === 'admin' || user?.role === 'manager';
    const [reviews, setReviews] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [actionLoadingId, setActionLoadingId] = useState<any>(null);
    const [actionNotice, setActionNotice] = useState<any>({ text: '', type: '' });
    const fetchReviews = useCallback(async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/marketing/developer/reviews');
            const data = await res.json();
            if (data.success && Array.isArray(data.reviews)) {
                setReviews(data.reviews);
            }
        }
        catch (err: any) {
            console.error('Error fetching reviews:', err);
        }
        finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        let ignore = false;
        fetch('/api/marketing/developer/reviews')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!ignore && data.success && Array.isArray(data.reviews)) {
                setReviews(data.reviews);
            }
        })
            .catch((err: any) => console.error(err))
            .finally(() => {
            if (!ignore)
                setLoading(false);
        });
        return () => {
            ignore = true;
        };
    }, []);
    const handleModerate = async (reviewId: any, newStatus: any) => {
        if (!canModerate || actionLoadingId)
            return;
        setActionLoadingId(reviewId);
        setActionNotice({ text: '', type: '' });
        try {
            const res = await fetch('/api/marketing/developer/reviews', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reviewId, status: newStatus }),
            });
            const data = await res.json();
            if (data.success) {
                setActionNotice({
                    text: `Review #${reviewId} has been successfully updated to ${newStatus.toLowerCase()}!`,
                    type: 'success',
                });
                await fetchReviews(false);
            }
            else {
                setActionNotice({
                    text: data.error || `Failed to update review to ${newStatus}.`,
                    type: 'error',
                });
            }
        }
        catch (err: any) {
            console.error('Error moderating review:', err);
            setActionNotice({ text: 'Network error while moderating review.', type: 'error' });
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const handleToggleFeatured = async (reviewId: any, newFeatured: any) => {
        if (!canModerate || actionLoadingId)
            return;
        setActionLoadingId(reviewId);
        setActionNotice({ text: '', type: '' });
        try {
            const res = await fetch('/api/marketing/developer/reviews', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reviewId, is_featured: newFeatured }),
            });
            const data = await res.json();
            if (data.success) {
                setActionNotice({
                    text: `Review #${reviewId} ${newFeatured ? 'marked as featured' : 'removed from featured'}.`,
                    type: 'success',
                });
                await fetchReviews(false);
            }
            else {
                setActionNotice({
                    text: data.error || 'Failed to update featured state.',
                    type: 'error',
                });
            }
        }
        catch (err: any) {
            console.error('Error toggling featured state:', err);
            setActionNotice({ text: 'Network error.', type: 'error' });
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const handleDelete = async (reviewId: any) => {
        if (!canModerate)
            return;
        
        setActionLoadingId(reviewId);
        setActionNotice({ text: '', type: '' });
        try {
            const res = await fetch(`/api/marketing/developer/reviews?id=${reviewId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setActionNotice({ text: 'Review permanently removed.', type: 'success' });
                await fetchReviews(false);
            }
            else {
                setActionNotice({ text: data.error || 'Failed to delete review.', type: 'error' });
            }
        }
        catch (err: any) {
            console.error('Error deleting review:', err);
            setActionNotice({ text: 'Network error deleting review.', type: 'error' });
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const filteredReviews = reviews.filter((r: any) => {
        const matchesStatus =
            statusFilter === 'ALL' ||
            (statusFilter === 'FEATURED' && Boolean(r.is_featured)) ||
            (statusFilter === 'APPROVED' && Boolean(r.is_approved)) ||
            (statusFilter === 'PENDING' && !r.is_approved) ||
            String(r.status).toUpperCase() === statusFilter;

        const term = searchTerm.trim().toLowerCase();
        const matchesSearch =
            !term ||
            String(r.id || '').includes(term) ||
            String(r.name || r.creator_name || '').toLowerCase().includes(term) ||
            String(r.email || r.creator_email || '').toLowerCase().includes(term) ||
            String(r.title || '').toLowerCase().includes(term) ||
            String(r.comment || r.message || '').toLowerCase().includes(term) ||
            String(r.rating || '').includes(term);

        return matchesStatus && matchesSearch;
    });
    const totalCount = reviews.length;
    const pendingCount = reviews.filter((r: any) => !r.is_approved).length;
    const approvedCount = reviews.filter((r: any) => Boolean(r.is_approved)).length;
    const featuredCount = reviews.filter((r: any) => Boolean(r.is_featured)).length;
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("Customer Reviews Moderation")}</h1>
            <span className="text-[9px] font-medium uppercase px-1.5 py-0.2 rounded border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
              {t("Testimonials")}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Moderate creator testimonials and ratings. Approved reviews are highlighted across the main platform.")}</p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <Link href="/reviews" target="_blank" className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors">
            {t("Public Page")}</Link>
          <button type="button" onClick={() => fetchReviews(true)} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer">
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {actionNotice.text && (<div className={`p-3 rounded flex items-center justify-between text-xs font-medium transition-all ${actionNotice.type === 'success'
                ? 'bg-primary/10 border border-primary/25 text-primary dark:bg-primary/90 dark:border-primary dark:text-primary/80'
                : 'bg-secondary/10 border border-secondary/25 text-secondary dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80'}`}>
          <span>{actionNotice.text}</span>
          <button onClick={() => setActionNotice({ text: '', type: '' })} className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div onClick={() => setStatusFilter('ALL')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'ALL'
            ? 'border-slate-900 dark:border-slate-100'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-slate-400 mb-1">{t("Total Reviews")}</div>
          <div className="text-xl font-semibold text-slate-900 dark:text-slate-100">{totalCount}</div>
        </div>

        <div onClick={() => setStatusFilter('PENDING')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'PENDING'
            ? 'border-secondary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary mb-1">{t("Pending Approval")}</div>
          <div className="text-xl font-semibold text-secondary dark:text-secondary">{pendingCount}</div>
        </div>

        <div onClick={() => setStatusFilter('APPROVED')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'APPROVED'
            ? 'border-primary'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-primary dark:text-primary mb-1">{t("Approved & Live")}</div>
          <div className="text-xl font-semibold text-primary dark:text-primary">{approvedCount}</div>
        </div>

        <div onClick={() => setStatusFilter('FEATURED')} className={`bg-white dark:bg-slate-900 border rounded p-3.5 cursor-pointer transition-all ${statusFilter === 'FEATURED'
            ? 'border-slate-900 dark:border-slate-100'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'}`}>
          <div className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400 mb-1">{t("Featured")}</div>
          <div className="text-xl font-semibold text-slate-900 dark:text-slate-100">{featuredCount}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { key: 'ALL', label: 'All Reviews' },
            { key: 'PENDING', label: `Pending (${pendingCount})` },
            { key: 'APPROVED', label: `Approved (${approvedCount})` },
            { key: 'FEATURED', label: `Featured (${featuredCount})` },
        ].map((tab: any) => (<button key={tab.key} type="button" onClick={() => setStatusFilter(tab.key)} className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer shrink-0 ${statusFilter === tab.key
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
              {tab.label}
            </button>))}
        </div>

        <div className="flex items-center gap-3">
          <div className="w-full sm:w-64">
            <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
              {t("Search Reviews")}</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e: any) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"
            />
          </div>
          <span className="text-xs text-slate-400 font-medium shrink-0 self-end pb-1">
            {t("Showing")}{' '}{filteredReviews.length} {t("of")}{' '}{totalCount} {t("reviews")}</span>
        </div>
      </div>

      <div className="space-y-3">
        {loading && reviews.length === 0 ? (<LoadingScreen fullScreen={false} label="Loading reviews for moderation..."/>) : filteredReviews.length === 0 ? (<div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded space-y-1">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t("No reviews found")}</h3>
            <p className="text-xs text-slate-400">
              {statusFilter !== 'ALL'
                ? `No reviews match status filter: ${statusFilter}.`
                : 'No reviews have been submitted yet.'}
            </p>
          </div>) : (filteredReviews.map((rev: any) => {
            const isApproved = Boolean(rev.is_approved);
            const isProcessing = actionLoadingId === rev.id;
            const ratingNum = Math.max(1, Math.min(5, Number(rev.rating) || 5));
            return (<div key={rev.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-secondary dark:text-secondary">
                      ★ {ratingNum}/5
                    </span>

                    <span className={`text-[9px] font-medium uppercase px-1.5 py-0.5 rounded border ${isApproved
                    ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'
                    : 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary'}`}>
                      {isApproved ? 'Approved & Live' : 'Pending Approval'}
                    </span>

                    {rev.is_featured && (<span className="text-[9px] font-medium uppercase px-1.5 py-0.5 rounded border bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary">
                        {t("Featured")}</span>)}

                    <span className="font-mono text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                      #{rev.id}
                    </span>

                    {(rev.institution_name || rev.package_name) && (<span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {rev.institution_name || rev.package_name}
                        {rev.website_name && (<span className="text-slate-400 font-mono ml-1">({rev.website_name})</span>)}
                      </span>)}
                  </div>

                  {rev.title && (<h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {rev.title}
                    </h3>)}

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed italic bg-slate-50 dark:bg-slate-800/40 p-3 rounded border border-slate-100 dark:border-slate-800">
                    {t("&ldquo")}{";"}{rev.review_text || rev.comment}{t("&rdquo")}{";"}</p>

                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1 flex-wrap">
                    <div>
                      <span>
                        {t("By")}{' '}<strong className="text-slate-800 dark:text-slate-200 font-medium">{rev.reviewer_name || rev.creator_name || 'Creator'}</strong>
                        {rev.creator_email && ` (${rev.creator_email})`}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span>{t("Submitted")}{":"}{' '}{new Date(rev.created_at).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })}</span>
                      {rev.creator_id && (<span className="font-mono text-[10px]">
                          {t("Creator ID: #")}{rev.creator_id}
                        </span>)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-start shrink-0 pt-2 md:pt-0 flex-wrap">
                  {canModerate ? (<>
                      {!isApproved ? (<button type="button" disabled={isProcessing} onClick={() => handleModerate(rev.id, 'APPROVED')} className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
                          {t("Approve")}</button>) : (<button type="button" disabled={isProcessing} onClick={() => handleModerate(rev.id, 'PENDING')} className="px-2.5 py-1 rounded border border-secondary/40 dark:border-secondary text-secondary dark:text-secondary bg-secondary/10 hover:bg-secondary/10 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
                          {t("Unapprove")}</button>)}

                      <button type="button" disabled={isProcessing} onClick={() => handleToggleFeatured(rev.id, !rev.is_featured)} className={`px-2.5 py-1 rounded border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${rev.is_featured
                        ? 'bg-primary/10 border-primary/25 text-primary dark:bg-primary/90 dark:border-primary dark:text-primary/80'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                        {rev.is_featured ? 'Featured' : 'Feature'}
                      </button>

                      {confirmInlineDeleteKey === ("handleDelete:" + String(rev.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(rev.id); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(rev.id))} className="px-2.5 py-1 rounded border border-secondary/25 dark:border-secondary text-secondary hover:bg-secondary/10 dark:hover:bg-secondary/90 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
                        {t("Delete")}</button>)}
                    </>) : (<span className="text-[11px] font-medium text-slate-400 italic">
                      {t("Reviews permission required")}</span>)}
                </div>
              </div>);
        }))}
      </div>
    </div>);
}
