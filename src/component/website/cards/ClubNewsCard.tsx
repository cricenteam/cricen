'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import useTranslation from 'next-translate/useTranslation';
const ClubNewsCard = ({ clubNews, href, className = '' }: any) => {
  const { t } = useTranslation('common');
    const { tenantUrl } = useTenantWebsite();
    const themeCard = useThemeCardStyle();
    const storedCard = useStoredThemeCard('club_news', clubNews, href || (clubNews ? `/club-news/${clubNews.slug || clubNews.id}` : undefined), className);
    if (!clubNews)
        return null;
    if (storedCard)
        return <>{storedCard}</>;
    const { title, content, summary, image_url, image, club_name, created_at, slug, id } = clubNews;
    const displayImage = image_url || image;
    const newsDate = created_at ? new Date(created_at) : null;
    const targetHref = tenantUrl(href || `/club-news/${slug || id}`);
    const excerpt = summary || (content ? content.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() : '');
    return (<motion.div whileHover={{ y: -5, transition: { duration: 0.2 } }} className="h-full">
      <Link href={targetHref} style={themeCard.cardStyle} className={`bg-surface rounded-2xl border border-border hover:shadow-primary/5 hover:border-primary/40 transition-colors duration-200 flex flex-col justify-between overflow-hidden group h-full ${themeCard.cardClassName}${className}`}>
      <div>
        {displayImage && (<div className="w-full aspect-[16/9] bg-surface-muted bg-surface-hover relative overflow-hidden">
            <Image src={displayImage} alt={title || 'Club Bulletin'} width={500} height={300} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" unoptimized={displayImage.startsWith('http')}/>
          </div>)}

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center gap-2">
            {club_name && (<span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border bg-surface-muted text-fg-muted border-border bg-surface-hover uppercase tracking-wider">
                {club_name}
              </span>)}
            {newsDate && (<span className="text-[10px] text-fg-subtle font-mono">
                {newsDate.toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </span>)}
          </div>

          <h3 className="font-semibold text-fg text-xs sm:text-sm group-hover:text-primary transition-colors line-clamp-2">
            {title}
          </h3>

          {excerpt && (<p className="text-xs text-fg-muted text-fg-subtle font-normal line-clamp-3 leading-relaxed">
              {excerpt}
            </p>)}
        </div>
      </div>

      <div className="px-4 pb-4 pt-2 border-t border-border flex items-center justify-between text-xs font-semibold text-primary">
        <span>{t("Read Bulletin")}</span>
        <span className="font-mono text-xs group-hover:translate-x-1 transition-transform duration-200">&rarr;</span>
      </div>
      </Link>
    </motion.div>);
};
export default ClubNewsCard;
