'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BiStar, BiMessageSquareDetail, BiChevronLeft, BiChevronRight } from 'react-icons/bi';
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
    fetch(`/api/home/reviews?${params.toString()}`)
      .then((res: any) => res.json())
      .then((data: any) => {
        if (!ignore && data?.success) {
          setReviews(data.reviews || []);
          if (data.pagination) setPagination(data.pagination);
          if (data.stats) setStats(data.stats);
        }
      })
      .catch((err: any) => console.error('Failed to load reviews:', err))
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [page, limit, starFilter]);

  const handleFilterChange = (filter: any) => {
    setStarFilter(filter);
    setPage(1);
  };

  return (<div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 w-full max-w-7xl mx-auto space-y-10">
    <div className="text-center max-w-3xl mx-auto space-y-3">
      <h1 className="text-3xl sm:text-5xl font-semibold text-fg tracking-tight leading-tight">
        {t("Loved by Creators, Trusted Worldwide")}
      </h1>
      <p className="text-sm sm:text-base text-fg-muted leading-relaxed">
        {t("Read authentic, verified experiences from creative professionals, designers, and developers who build their digital identity with")} {SITE_NAME}.
      </p>
    </div>

    <div className="magic-card p-6 sm:p-8 max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 items-center divide-y md:divide-y-0 md:divide-x divide-border">
      <div className="flex flex-col items-center justify-center text-center space-y-1.5">
        <div className="text-5xl font-semibold text-fg leading-none font-mono tabular-nums">
          {stats.averageRating}
        </div>
        <div className="flex items-center text-primary text-lg">
          {[1, 2, 3, 4, 5].map((s: any) => (<BiStar key={s} className={s <= Math.round(Number(stats.averageRating)) ? 'fill-current' : 'opacity-30'} />))}
        </div>
        <p className="text-xs text-fg-muted font-medium tabular-nums">
          {t("Based on")} {stats.totalApproved} {t("verified subscriber reviews")}
        </p>
      </div>

      <div className="md:col-span-2 pt-4 md:pt-0 md:pl-6 space-y-2">
        {[5, 4, 3, 2, 1].map((rating: any) => {
          const count = stats.ratingBreakdown?.[rating] || 0;
          const pct = stats.totalApproved > 0 ? (count / stats.totalApproved) * 100 : 0;
          return (<div key={rating} onClick={() => handleFilterChange(String(rating))} className="flex items-center gap-3 text-xs cursor-pointer group hover:opacity-80">
            <span className="w-12 font-semibold text-fg flex items-center gap-1 shrink-0 tabular-nums">
              {rating} <BiStar className="text-primary" />
            </span>
            <div className="flex-1 h-2 bg-surface-muted border border-border rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
            <span className="w-8 text-right font-mono text-fg-muted text-[11px] shrink-0 tabular-nums">
              {count}
            </span>
          </div>);
        })}
      </div>
    </div>

    <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border pb-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
        <button type="button" onClick={() => handleFilterChange('ALL')} className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${starFilter === 'ALL'
          ? 'bg-primary text-light border border-primary'
          : 'bg-surface border border-border text-fg-muted hover:text-fg hover:bg-surface-hover'}`}>
          {t('All Reviews')} ({stats.totalApproved})
        </button>
        {[5, 4, 3, 2, 1].map((r: any) => (<button key={r} type="button" onClick={() => handleFilterChange(String(r))} className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${starFilter === String(r)
          ? 'bg-primary text-light border border-primary'
          : 'bg-surface border border-border text-fg-muted hover:text-fg hover:bg-surface-hover'}`}>
          <span className="tabular-nums">{r}</span>
          <BiStar className={starFilter === String(r) ? 'text-light' : 'text-primary'} />
        </button>))}
      </div>

      <span className="text-xs text-fg-muted font-medium tabular-nums">
        {t('Showing {{shown}} of {{total}} reviews (Page {{page}} of {{totalPages}})', { shown: reviews.length, total: pagination.total || 0, page: pagination.page, totalPages: pagination.totalPages || 1 })}
      </span>
    </div>

    {loading ? (<LoadingScreen fullScreen={false} label="Loading verified reviews..." />) : reviews.length === 0 ? (<div className="magic-card py-14 text-center p-8 max-w-md mx-auto space-y-3">
      <BiMessageSquareDetail className="text-4xl text-fg-subtle mx-auto" />
      <h3 className="text-base font-semibold text-fg">{t("No reviews found")}</h3>
      <p className="text-xs text-fg-muted">
        {starFilter !== 'ALL'
          ? t('There are no verified {{rating}}-star reviews yet.', { rating: starFilter })
          : t('No approved reviews are available yet.')}
      </p>
      {starFilter !== 'ALL' && (<button type="button" onClick={() => handleFilterChange('ALL')} className="text-xs font-medium text-primary underline cursor-pointer">
        {t("Show all reviews")}
      </button>)}
    </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {reviews.map((rev: any) => (<div key={rev.id} className="magic-card p-6 flex flex-col justify-between space-y-5">
        <div className="space-y-3">
          <div className="flex text-primary text-base">
            {[1, 2, 3, 4, 5].map((s: any) => (<BiStar key={s} className={s <= Number(rev.rating) ? 'fill-current' : 'opacity-20'} />))}
          </div>

          {rev.title && (<h3 className="text-sm font-semibold text-fg leading-snug tracking-tight">
            {rev.title}
          </h3>)}

          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            &ldquo;{rev.comment || rev.review_text}&rdquo;
          </p>
        </div>

        <div className="pt-4 border-t border-border flex items-center gap-3">
          {rev.creator_avatar ? (<Image src={rev.creator_avatar} alt={rev.creator_name || rev.reviewer_name || 'Reviewer'} width={36} height={36} className="w-9 h-9 rounded-full object-cover border border-border shrink-0" />) : (<div className="w-9 h-9 rounded-full bg-secondary-soft border border-secondary-border text-secondary font-semibold flex items-center justify-center text-xs shrink-0">
            {(rev.creator_name || rev.reviewer_name || 'C').charAt(0).toUpperCase()}
          </div>)}

          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-fg truncate">
              {rev.creator_name || rev.reviewer_name || t('Verified Client')}
            </h4>
          </div>
        </div>
      </div>))}
    </div>)}

    {!loading && pagination.totalPages > 1 && (<div className="flex items-center justify-center gap-2 pt-4">
      <button type="button" disabled={page <= 1} onClick={() => {
        setPage((prev: any) => Math.max(1, prev - 1));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }} className="magic-btn-secondary text-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
        <BiChevronLeft className="text-base" />
        <span>{t("Previous")}</span>
      </button>

      <div className="flex items-center gap-1">
        {Array.from({ length: pagination.totalPages }, (_: any, i: any) => i + 1)
          .filter((p: any) => p === 1 || p === pagination.totalPages || Math.abs(p - page) <= 2)
          .map((p: any, idx: any, arr: any) => {
            const prev = arr[idx - 1];
            const showEllipsis = prev && p - prev > 1;
            return (<React.Fragment key={p}>
              {showEllipsis && (<span className="px-2 text-fg-subtle text-xs select-none">...</span>)}
              <button type="button" onClick={() => {
                setPage(p);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }} className={`w-8 h-8 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${page === p
                ? 'bg-primary text-light border border-primary'
                : 'bg-surface border border-border text-fg-muted hover:text-fg hover:bg-surface-hover'}`}>
                {p}
              </button>
            </React.Fragment>);
          })}
      </div>

      <button type="button" disabled={page >= pagination.totalPages} onClick={() => {
        setPage((prev: any) => Math.min(pagination.totalPages, prev + 1));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }} className="magic-btn-secondary text-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
        <span>{t("Next")}</span>
        <BiChevronRight className="text-base" />
      </button>
    </div>)}

    <div className="magic-card magic-dot-bg p-8 sm:p-10 text-center w-full space-y-5">
      <h2 className="text-2xl sm:text-3xl font-semibold text-fg tracking-tight">
        {t("Ready to Elevate Your Institution?")}
      </h2>
      <p className="text-xs sm:text-sm text-fg-muted max-w-xl mx-auto leading-relaxed">
        {t("Join thousands of satisfied creators who publish dynamic, high-converting websites in minutes with")} {SITE_NAME}.
      </p>
      <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
        <Link href="/packages" className="magic-btn-primary text-xs">
          {t("Explore Subscription Packages")} →
        </Link>
        <Link href="/creator/login" className="magic-btn-secondary text-xs">
          {t("Creator Studio")}
        </Link>
      </div>
    </div>
  </div>);
}
