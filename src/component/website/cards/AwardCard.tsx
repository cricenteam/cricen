'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { FiAward, FiCalendar, FiArrowRight } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { useThemeCardStyle } from 'src/component/themes/TenantThemeContext';
import { useStoredThemeCard } from 'src/component/themes/cardBridge';
import useTranslation from 'next-translate/useTranslation';
const AwardCard = ({ award, recognition, item, href, className = '' }: any) => {
  const { t } = useTranslation('common');
    const { tenantUrl } = useTenantWebsite();
    const themeCard = useThemeCardStyle();
    const data = award || recognition || item;
    const storedCard = useStoredThemeCard('award', data, href || (data ? `/awards/${data.slug || data.id}` : undefined), className);
    if (!data)
        return null;
    if (storedCard)
        return <>{storedCard}</>;
    const { name, title, awarded_by, given_by, issuer, year, date, image, image_url, slug, id } = data;
    const cardTitle = title || name || 'Award';
    const coverImage = image_url || image;
    const awardedBy = issuer || awarded_by || given_by || data.awardedBy || data.givenBy;
    const targetSlug = slug || id;
    const targetHref = tenantUrl(href || `/awards/${targetSlug}`);
    const formattedDate = date
        ? new Date(date).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        })
        : null;
    return (<motion.div whileHover={{ y: -6, transition: { duration: 0.22, ease: 'easeOut' } }} className="h-full">
      <Link href={targetHref} style={themeCard.cardStyle} className={`group bg-surface rounded-2xl border border-border hover:shadow-primary/10 hover:border-primary/50 transition-all duration-300 flex flex-col justify-between overflow-hidden h-full ${themeCard.cardClassName}${className}`}>
        <div className="flex-1 flex flex-col">
          <div className="w-full aspect-[4/3] bg-gradient-to-br from-primary to-primary relative overflow-hidden flex items-center justify-center p-3 border-b border-border">
            {coverImage ? (<Image src={coverImage} alt={cardTitle} width={480} height={360} className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500 ease-out" unoptimized={coverImage.startsWith('http')}/>) : (<div className="flex flex-col items-center justify-center text-fg-subtle gap-2">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shadow-inner">
                  <FiAward className="text-2xl"/>
                </div>
                <span className="text-[11px] font-medium tracking-wide">{t("Honors & Distinction")}</span>
              </div>)}

            {year && (<div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-surface backdrop-blur-md text-fg border border-border flex items-center gap-1">
                <FiCalendar className="text-[10px] text-primary"/>
                <span>{year}</span>
              </div>)}
          </div>

          <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">

                {formattedDate && !year && (<span className="text-[10px] text-fg-subtle font-mono">
                    {formattedDate}
                  </span>)}
              </div>

              <h3 className="font-semibold text-fg text-sm sm:text-base group-hover:text-primary transition-colors line-clamp-2 pt-0.5 leading-snug">
                {cardTitle}
              </h3>
            </div>

            {awardedBy && (<p className="text-[11px] text-fg-subtle font-medium truncate pt-1 border-t border-border">
                <span className="text-fg-subtle font-normal">{t("Conferred by")}{":"}</span>{' '}
                <span className="text-fg-muted font-semibold">{awardedBy}</span>
              </p>)}
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-border bg-bg-subtle bg-surface flex items-center justify-between text-xs font-semibold text-primary group-hover:bg-primary/5 transition-colors">
          <span>{t("View Award Citation")}</span>
          <FiArrowRight className="text-xs group-hover:translate-x-1 transition-transform duration-200"/>
        </div>
      </Link>
    </motion.div>);
};
export default AwardCard;
