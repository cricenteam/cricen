'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function CreatorReviewsPage() {
  const { t } = useTranslation('common');
    const [review, setReview] = useState<any>(null);
    const [websites, setWebsites] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [submitting, setSubmitting] = useState<any>(false);
    const [errorMsg, setErrorMsg] = useState<any>('');
    const [successMsg, setSuccessMsg] = useState<any>('');
    const [formOpen, setFormOpen] = useState<any>(false);
    const [rating, setRating] = useState<any>(5);
    const [title, setTitle] = useState<any>('');
    const [reviewText, setReviewText] = useState<any>('');
    const [reviewerName, setReviewerName] = useState<any>('');
    const [institutionName, setInstitutionName] = useState<any>('');
    const [selectedWebsiteId, setSelectedWebsiteId] = useState<any>('');
    const fetchReviewsData = useCallback(async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            setErrorMsg('');
            const res = await fetch('/api/marketing/creator/reviews');
            const data = await res.json();
            if (data.success) {
                setReview(data.review || null);
                setWebsites(data.websites || []);
                if (data.review) {
                    setTitle(data.review.title || '');
                    setReviewText(data.review.content || data.review.review_text || '');
                    setRating(data.review.rating || 5);
                    setReviewerName(data.review.reviewer_name || '');
                    setInstitutionName(data.review.institution_name || '');
                    setSelectedWebsiteId(data.review.website_id || '');
                }
            }
            else {
                setErrorMsg(data.error || 'Failed to load review.');
            }
        }
        catch {
            setErrorMsg('Network error while loading review.');
        }
        finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        fetchReviewsData(true);
    }, [fetchReviewsData]);
    const handleSubmitReview = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setErrorMsg('');
        setSuccessMsg('');
        try {
            const res = await fetch('/api/marketing/creator/reviews', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: review ? 'update' : 'create',
                    title: title.trim(),
                    content: reviewText.trim(),
                    rating: Number(rating),
                    reviewer_name: reviewerName.trim() || undefined,
                    institution_name: institutionName.trim() || undefined,
                    website_id: selectedWebsiteId ? Number(selectedWebsiteId) : undefined,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg('Review saved successfully.');
                await fetchReviewsData(false);
                setFormOpen(false);
                setTimeout(() => {
                    setSuccessMsg('');
                }, 3000);
            }
            else {
                setErrorMsg(data.error || 'Failed to submit review.');
            }
        }
        catch {
            setErrorMsg('Network error submitting review.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDeleteReview = async () => {
        setSubmitting(true);
        setErrorMsg('');
        setSuccessMsg('');
        try {
            const res = await fetch('/api/marketing/creator/reviews', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete' }),
            });
            const data = await res.json();
            if (data.success) {
                setReview(null);
                setTitle('');
                setReviewText('');
                setFormOpen(false);
                setConfirmDeleteReview(false);
                setSuccessMsg('Review deleted.');
            }
            else {
                setErrorMsg(data.error || 'Failed to delete review.');
            }
        }
        catch {
            setErrorMsg('Network error deleting review.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const [confirmDeleteReview, setConfirmDeleteReview] = useState<boolean>(false);
    return (<div className="w-full space-y-4 text-xs text-slate-800">
      <div className="bg-white border border-slate-200 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-slate-900">
            {t("Platform Feedback & Reviews")}</h1>
          <p className="text-slate-500 text-xs">
            {t("Share your experience with our SaaS platform and have your testimonial featured.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => {
            setFormOpen(!formOpen);
            setErrorMsg('');
            setSuccessMsg('');
        }} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer">
            {formOpen ? 'Cancel' : review ? 'Edit Review' : 'Submit Review'}
          </button>
        </div>
      </div>

      {successMsg && (<div className="p-3 rounded bg-primary/10 border border-primary/20 text-primary font-medium">
          {successMsg}
        </div>)}
      {errorMsg && (<div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
          {errorMsg}
        </div>)}

      {formOpen && (<div className="bg-white border border-slate-200 rounded p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {review ? 'Edit Your Review' : 'Submit Platform Review'}
            </h3>
            <button type="button" onClick={() => setFormOpen(false)} className="text-slate-400 hover:text-slate-700 font-medium">
              {t("Close")}</button>
          </div>

          <form onSubmit={handleSubmitReview} className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">{t("Headline")}{" *"}</label>
              <input type="text" required value={title} onChange={(e: any) => setTitle(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">{t("Rating")}</label>
                <select value={rating} onChange={(e: any) => setRating(Number(e.target.value))} className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800">
                  <option value={5}>5 Stars (Exceptional)</option>
                  <option value={4}>4 Stars (Very Good)</option>
                  <option value={3}>3 Stars (Average)</option>
                  <option value={2}>2 Stars (Below Average)</option>
                  <option value={1}>1 Star (Poor)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">{t("Attach to Website")}</label>
                <select value={selectedWebsiteId} onChange={(e: any) => setSelectedWebsiteId(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800">
                  <option value="">{t("General Platform")}</option>
                  {websites.map((w: any) => (<option key={w.id} value={w.id}>
                      {w.name}
                    </option>))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">{t("Your Review")}{" *"}</label>
              <textarea required rows={4} value={reviewText} onChange={(e: any) => setReviewText(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">{t("Your Name")}</label>
                <input type="text" value={reviewerName} onChange={(e: any) => setReviewerName(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">{t("Institution")}</label>
                <input type="text" value={institutionName} onChange={(e: any) => setInstitutionName(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setFormOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
                {submitting ? 'Saving...' : 'Save Review'}
              </button>
            </div>
          </form>
        </div>)}

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">{t("Your Testimonial")}</h2>
          {review && (<span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border ${review.is_published
                ? 'bg-primary/10 text-primary border-primary/20'
                : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
              {review.is_published ? 'Featured on Website' : 'Pending Approval'}
            </span>)}
        </div>

        {loading ? (<LoadingScreen fullScreen={false} size="sm" label="Loading review..."/>) : !review ? (<div className="py-8 text-center text-slate-400 space-y-2">
            <p>{t("You have not submitted a testimonial yet.")}</p>
            <button type="button" onClick={() => setFormOpen(true)} className="px-3 py-1.5 rounded bg-slate-900 text-white font-medium cursor-pointer">
              {t("Write a Review")}</button>
          </div>) : (<div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-slate-900 font-semibold text-xs">{review.title}</span>
                <span className="block text-[11px] text-slate-500">
                  {t("Rating")}{":"}{' '}{review.rating} {"/ "}{t("5 stars")}</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {review.created_at ? new Date(review.created_at).toLocaleDateString() : ''}
              </span>
            </div>

            <p className="text-slate-700 text-xs leading-normal bg-slate-50 p-3 rounded border border-slate-100">
              {t("&ldquo")}{";"}{review.content || review.review_text}{t("&rdquo")}{";"}</p>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
              <div>
                {t("Reviewer")}{":"}{' '}<span className="font-medium text-slate-800">{review.reviewer_name || 'Creator'}</span>
                {review.institution_name && <span> {t("&middot")}{";"}{' '}{review.institution_name}</span>}
              </div>

              <div className="space-x-2">
                <button type="button" onClick={() => setFormOpen(true)} className="text-slate-800 hover:underline font-medium cursor-pointer">
                  {t("Edit")}</button>
                {confirmDeleteReview ? (<span className="inline-flex items-center gap-1.5">
                    <button type="button" onClick={handleDeleteReview} disabled={submitting} className="px-2 py-0.5 rounded bg-secondary hover:bg-secondary/90 text-white text-[10px] font-medium cursor-pointer disabled:opacity-50">
                      {submitting ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                    <button type="button" onClick={() => setConfirmDeleteReview(false)} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 text-[10px] cursor-pointer">
                      {t("Cancel")}</button>
                  </span>) : (<button type="button" onClick={() => setConfirmDeleteReview(true)} disabled={submitting} className="text-secondary hover:underline font-medium cursor-pointer">
                    {t("Delete")}</button>)}
              </div>
            </div>
          </div>)}
      </div>
    </div>);
}
