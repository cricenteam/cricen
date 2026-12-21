'use client';
import React from 'react';
import Image from 'next/image';
import { BiStar } from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';

export default function Review({ review }: any) {
  const { t } = useTranslation('common');
  if (!review) return null;
  const name = review.creator_name || review.reviewer_name || review.name || t('Verified Client');
  const avatar = review.creator_avatar || null;
  const rating = Number(review.rating || 5);

  return (<div className="magic-card w-[320px] sm:w-[380px] p-6 flex flex-col justify-between gap-4 shrink-0">
    <div className="space-y-3">
      <div className="flex text-primary text-sm">
        {[1, 2, 3, 4, 5].map((s: any) => (<BiStar key={s} className={s <= rating ? 'fill-current' : 'opacity-25'} />))}
      </div>

      {review.title && (<h4 className="text-sm font-semibold text-fg line-clamp-1 tracking-tight">
        {review.title}
      </h4>)}

      <p className="text-xs sm:text-sm text-fg-muted leading-relaxed line-clamp-4 min-h-[4.5rem]">
        &ldquo;{review.comment || review.review_text}&rdquo;
      </p>
    </div>

    <div className="pt-3 border-t border-border flex items-center gap-3">
      {avatar ? (
        <Image src={avatar} alt={name} width={36} height={36} draggable={false} className="w-9 h-9 rounded-full object-cover border border-border shrink-0 pointer-events-none" />
      ) : (
        <div className="w-9 h-9 rounded-full bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-center font-semibold text-xs shrink-0">
          {name.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="flex flex-col min-w-0">
        <p className="text-xs font-semibold text-fg truncate">{name}</p>
      </div>
    </div>
  </div>);
}
