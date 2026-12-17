'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BiStar, BiCheckCircle, BiLoaderAlt, BiMessageSquareDetail, BiUser, BiArrowBack, BiCheckShield, BiCube, BiChevronLeft, BiChevronRight, } from 'react-icons/bi';
import { SITE_NAME } from 'src/lib/database/secret';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function PublicReviewsPage() {
  const { t } = useTranslation('common');
  const [reviews, setReviews] = useState<any>([]);
  const [stats, setStats] = useState<any>({
    totalApproved: 0,
    averageRating: '5.0',
    ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [loading, setLoading] = useState<any>(true);
  const [starFilter, setStarFilter] = useState<any>('ALL');
  const [page, setPage] = useState<any>(1);
  const limit = 9;
  const [pagination, setPagination] = useState<any>({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (starFilter && starFilter !== 'ALL') {
      params.set('rating', starFilter);
    }
    fetch(`/api/marketing/reviews?${params.toString()}`)
      .then((res: any) => (res.ok ? res.json() : { success: false }))
      .then((data: any) => {
        if (!ignore && data.success) {
          setReviews(data.reviews || []);
          if (data.pagination)
            setPagination(data.pagination);
          if (data.stats)
            setStats(data.stats);
        }
      })
      .catch((err: any) => console.error('Failed to load reviews:', err))
      .finally(() => {
        if (!ignore)
          setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [page, limit, starFilter]);
  const handleFilterChange = (filter: any) => {
    setStarFilter(filter);
    setPage(1);
  };
  return (<div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 w-full space-y-12">
    <div className="text-center max-w-3xl mx-auto space-y-4">

      <h1 className="text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-white tracking-tight leading-tight">
        {t("Loved by Creators, Trusted Worldwide")}</h1>
      <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
        {t("Read authentic, verified experiences from creative professionals, designers, and developers who build their digital identity with")}{' '}{SITE_NAME}.
      </p>
    </div>

    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 items-center divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800">
      <div className="flex flex-col items-center justify-center text-center space-y-1">
        <div className="text-5xl font-semibold text-slate-900 dark:text-white leading-none">
          {stats.averageRating}
        </div>
        <div className="flex items-center text-primary text-lg">
          {[1, 2, 3, 4, 5].map((s: any) => (<BiStar key={s} className={s <= Math.round(Number(stats.averageRating)) ? 'fill-current' : 'opacity-30'} />))}
        </div>
        <p className="text-xs text-slate-500 font-medium">
          {t("Based on")}{' '}{stats.totalApproved} {t("verified subscriber reviews")}</p>
      </div>

      <div className="md:col-span-2 pt-4 md:pt-0 md:pl-6 space-y-2">
        {[5, 4, 3, 2, 1].map((rating: any) => {
          const count = stats.ratingBreakdown?.[rating] || 0;
          const pct = stats.totalApproved > 0 ? (count / stats.totalApproved) * 100 : 0;
          return (<div key={rating} onClick={() => handleFilterChange(String(rating))} className="flex items-center gap-3 text-xs cursor-pointer group hover:opacity-80">
            <span className="w-12 font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1 shrink-0">
              {rating} <BiStar className="text-primary" />
            </span>
            <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
            <span className="w-8 text-right font-mono text-slate-400 text-[11px] shrink-0">
              {count}
            </span>
          </div>);
        })}
      </div>
    </div>

    <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
        <button type="button" onClick={() => handleFilterChange('ALL')} className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${starFilter === 'ALL'
          ? 'bg-slate-900 text-white shadow-xs'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 hover:bg-slate-50'}`}>
          {t('All Reviews')} ({stats.totalApproved})
        </button>
        {[5, 4, 3, 2, 1].map((r: any) => (<button key={r} type="button" onClick={() => handleFilterChange(String(r))} className={`flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${starFilter === String(r)
          ? 'bg-slate-900 text-white shadow-xs'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 hover:bg-slate-50'}`}>
          <span>{r}</span>
          <BiStar className="text-primary" />
        </button>))}
      </div>

      <span className="text-xs text-slate-400 font-medium">
        {t('Showing {{shown}} of {{total}} reviews (Page {{page}} of {{totalPages}})', { shown: reviews.length, total: pagination.total || 0, page: pagination.page, totalPages: pagination.totalPages || 1 })}
      </span>
    </div>

    {loading ? (<LoadingScreen fullScreen={false} label="Loading verified reviews..." />) : reviews.length === 0 ? (<div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 max-w-md mx-auto space-y-3">
      <BiMessageSquareDetail className="text-4xl text-slate-300 mx-auto" />
      <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">{t("No reviews found")}</h3>
      <p className="text-xs text-slate-500">
        {starFilter !== 'ALL'
          ? t('There are no verified {{rating}}-star reviews yet.', { rating: starFilter })
          : t('No approved reviews are available yet.')}
      </p>
      {starFilter !== 'ALL' && (<button type="button" onClick={() => handleFilterChange('ALL')} className="text-xs font-bold text-slate-900 dark:text-white underline cursor-pointer">
        {t("Show all reviews")}</button>)}
    </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {reviews.map((rev: any) => (<div key={rev.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 py-12 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-5 group">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex text-primary text-base">
              {[1, 2, 3, 4, 5].map((s: any) => (<BiStar key={s} className={s <= Number(rev.rating) ? 'fill-current' : 'opacity-20'} />))}
            </div>
          </div>

          {rev.title && (<h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
            {rev.title}
          </h3>)}

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed italic">
            &ldquo;{rev.comment || rev.review_text}&rdquo;</p>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {rev.creator_avatar ? (<Image src={rev.creator_avatar} alt={rev.creator_name || rev.reviewer_name || 'Reviewer'} width={40} height={40} className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-800 shrink-0" />) : (<div className="w-10 h-10 rounded-full bg-secondary text-white font-bold flex items-center justify-center text-xs shrink-0">
              {(rev.creator_name || rev.reviewer_name || 'C').charAt(0).toUpperCase()}
            </div>)}

            <div className="min-w-0">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {rev.creator_name || rev.reviewer_name || t('Verified Client')}
              </h4>
            </div>
          </div>

        </div>
      </div>))}
    </div>)}

    {!loading && pagination.totalPages > 1 && (<div className="flex items-center justify-center gap-2 pt-6">
      <button type="button" disabled={page <= 1} onClick={() => {
        setPage((prev: any) => Math.max(1, prev - 1));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }} className="flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white text-slate-700 dark:text-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-xs">
        <BiChevronLeft className="text-base" />
        <span>{t("Previous")}</span>
      </button>

      <div className="flex items-center gap-1">
        {Array.from({ length: pagination.totalPages }, (_: any, i: any) => i + 1)
          .filter((p: any) => {
            if (p === 1 || p === pagination.totalPages)
              return true;
            return Math.abs(p - page) <= 2;
          })
          .map((p: any, idx: any, arr: any) => {
            const prev = arr[idx - 1];
            const showEllipsis = prev && p - prev > 1;
            return (<React.Fragment key={p}>
              {showEllipsis && (<span className="px-2 text-slate-400 text-xs select-none">...</span>)}
              <button type="button" onClick={() => {
                setPage(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }} className={`w-9 h-9 rounded-xl text-xs font-bold transition-all cursor-pointer ${page === p
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 hover:bg-slate-50'}`}>
                {p}
              </button>
            </React.Fragment>);
          })}
      </div>

      <button type="button" disabled={page >= pagination.totalPages} onClick={() => {
        setPage((prev: any) => Math.min(pagination.totalPages, prev + 1));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }} className="flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white text-slate-700 dark:text-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-xs">
        <span>{t("Next")}</span>
        <BiChevronRight className="text-base" />
      </button>
    </div>)}

    <div className="rounded-3xl bg-primary text-white p-8 sm:p-12 text-center w-full space-y-6 shadow-xl">
      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
        {t("Ready to Elevate Your Institution?")}</h2>
      <p className="text-xs sm:text-sm  max-w-xl mx-auto leading-relaxed">
        {t("Join thousands of satisfied creators who publish dynamic, high-converting websites in minutes with")}{' '}{SITE_NAME}.
      </p>
      <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
        <Link href="/packages" className="px-6 py-3 rounded-xl bg-white dark:bg-slate-900 text-slate-900 text-xs font-bold hover:bg-slate-100 transition-colors shadow-sm">
          {t("Explore Subscription Packages")}{" →"}</Link>
        <Link href="/creator/login" className="px-6 py-3 rounded-xl border border-slate-700 text-white text-xs font-bold bg-secondary-light hover:bg-secondary-dark transition-colors">
          {t("Creator Studio")}</Link>
      </div>
    </div>
  </div>);
}
