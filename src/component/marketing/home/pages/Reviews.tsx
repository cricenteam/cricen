'use client';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Review from '../cards/Review';
import { BiChevronLeft, BiChevronRight } from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';

export default function Reviews() {
  const { t } = useTranslation('common');
  const [reviews, setReviews] = useState<any>([]);
  const [loading, setLoading] = useState<any>(true);
  const [isDragging, setIsDragging] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({ active: false, startX: 0, startScrollLeft: 0, moved: false });

  useEffect(() => {
    let active = true;
    fetch('/api/home/reviews/home?limit=12')
      .then((res: any) => res.json())
      .then((data: any) => {
        if (active && data?.success && Array.isArray(data.reviews)) {
          setReviews(data.reviews);
        }
      })
      .catch((err: any) => console.error('Failed to load home reviews:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalReviews = reviews?.length || 0;
  const scroll = (direction: any) => {
    if (scrollRef.current) {
      const scrollAmount = direction === 'left' ? -380 : 380;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrollRef.current) return;
    dragStateRef.current = {
      active: true,
      startX: e.pageX,
      startScrollLeft: scrollRef.current.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !scrollRef.current) return;
    const dx = e.pageX - dragStateRef.current.startX;
    if (Math.abs(dx) > 4) {
      dragStateRef.current.moved = true;
      e.preventDefault();
    }
    scrollRef.current.scrollLeft = dragStateRef.current.startScrollLeft - dx;
  };

  const stopDragging = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsDragging(false);
  };

  return (<section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-bg-subtle border-b border-border transition-colors">
    <div className="w-full max-w-7xl mx-auto space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 w-full">
        <div className="space-y-3 w-full max-w-3xl">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-fg tracking-tight leading-snug">
            {t("Trusted by authorities and students worldwide")}
          </h2>
          <p className="text-sm sm:text-base text-fg-muted leading-relaxed font-normal">
            {t("Discover how creative professionals and modern businesses use our platform to build their online authority, sell products, and streamline operations.")}
          </p>
        </div>

        {totalReviews > 0 && !loading && (<div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => scroll('left')} aria-label={t("Previous reviews")} className="magic-btn-secondary p-2 rounded-full cursor-pointer">
            <BiChevronLeft className="text-xl" />
          </button>
          <button type="button" onClick={() => scroll('right')} aria-label={t("Next reviews")} className="magic-btn-secondary p-2 rounded-full cursor-pointer">
            <BiChevronRight className="text-xl" />
          </button>
        </div>)}
      </div>

      {loading ? (<div className="w-full overflow-x-auto pb-2 flex flex-row gap-4 justify-start [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        {[1, 2, 3, 4].map((n: any) => (<div key={n} className="w-[320px] sm:w-[380px] h-[210px] bg-surface-muted border border-border rounded-xl animate-pulse shrink-0" />))}
      </div>) : totalReviews > 0 ? (<div
        ref={scrollRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        onClickCapture={(e) => {
          if (dragStateRef.current.moved) {
            e.preventDefault();
            e.stopPropagation();
            dragStateRef.current.moved = false;
          }
        }}
        className={`w-full overflow-x-auto pb-2 flex flex-row gap-4 justify-start overscroll-x-contain touch-pan-x select-none scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${isDragging ? 'cursor-grabbing scroll-auto' : 'cursor-grab scroll-smooth'}`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {reviews.map((r: any) => (<Review key={r.id} review={r} />))}
      </div>) : (<div className="py-8 text-center w-full">
        <p className="text-xs font-medium text-fg-muted">
          {t("No approved reviews published yet. Real client and creator reviews will appear here as they are verified.")}
        </p>
      </div>)}

      <div className="text-center pt-2">
        <Link href="/reviews" className="magic-btn-secondary text-xs sm:text-sm">
          <span>{t("View All Reviews")}</span>
          <BiChevronRight className="text-base" />
        </Link>
      </div>
    </div>
  </section>);
}
