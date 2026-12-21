'use client';
import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const ClubNewsDetailPage = () => {
  const { t } = useTranslation('common');
    const { slug }: any = useParams();
    const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const [clubNews, setClubNews] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchClubNews = async () => {
            setLoading(true);
            try {
                const res = await fetch(getApiEndpoint(`home/club-news/${slug}`));
                if (res.ok) {
                    const data = await res.json();
                    const item = data.payload?.clubNews || data.clubNews || null;
                    setClubNews(item);
                    if (item?.slug && typeof window !== 'undefined' && slug !== item.slug) {
                        window.history.replaceState(null, '', tenantUrl(`/club-news/${item.slug}`));
                    }
                }
            }
            catch (err: any) {
                console.error('Error fetching club news:', err);
            }
            finally {
                setLoading(false);
            }
        };
        if (slug)
            fetchClubNews();
    }, [slug, getApiEndpoint, tenantUrl]);
    if (loading) {
        return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-12 px-4 flex items-center justify-center">
        <div className="loader loader-md"/>
      </div>);
    }
    if (!clubNews) {
        return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-12 px-4">
        <div className="max-w-md mx-auto bg-surface/80 bg-surface backdrop-blur-sm p-6 rounded-2xl border border-border text-center space-y-3">
          <h2 className="text-base font-serif font-medium text-fg">{t("Article Not Found")}</h2>
          <p className="text-xs text-fg-subtle font-light">{t("The requested society article could not be located.")}</p>
          <Link href={tenantUrl('/club-news')} className="inline-block px-4 py-2 bg-primary text-light rounded-xl text-xs font-semibold hover:bg-primary-dark transition-all">
            {"← "}{t("Back to Club News")}</Link>
        </div>
      </div>);
    }
    const coverImage = clubNews.image_url || clubNews.image;
    const newsDate = clubNews.created_at ? new Date(clubNews.created_at) : null;
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8 transition-colors overflow-hidden">
      <div className="max-w-4xl mx-auto space-y-6">
        
        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }} className="flex items-center justify-between gap-4">
          <Link href={tenantUrl('/club-news')} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-surface/80 bg-surface backdrop-blur-sm text-xs font-semibold text-fg-muted hover:text-primary hover:border-primary/40 transition-colors">
            {"← "}{t("Back to All Club News")}</Link>

          {clubNews.club_slug && (<Link href={tenantUrl(`/clubs/${clubNews.club_slug}`)} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-surface/80 bg-surface backdrop-blur-sm text-xs font-semibold text-fg-muted hover:text-primary hover:border-primary/40 transition-colors">
              {t("Society")}{":"}{' '}{clubNews.club_name || 'View Club'} &rarr;
            </Link>)}
        </motion.div>

        <motion.article initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="bg-surface/80 bg-surface backdrop-blur-sm rounded-3xl border border-border overflow-hidden">
          {coverImage && (<div className="w-full h-64 sm:h-96 bg-surface-muted bg-surface-hover relative">
              <Image fill src={coverImage} alt={clubNews.title || 'Club news'} className="object-cover" sizes="(max-width: 1024px) 100vw, 896px"/>
            </div>)}

          <div className="p-6 sm:p-10 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {clubNews.club_name && (<span className="text-[10px] font-semibold text-primary-dark dark:text-primary-light bg-primary/10 border border-primary/20 px-3 py-1 rounded-full uppercase tracking-wider">
                    {clubNews.club_name}
                  </span>)}
                {newsDate && (<span className="text-xs text-fg-subtle">
                    {newsDate.toLocaleDateString(undefined, { dateStyle: 'long' })}
                  </span>)}
              </div>

              <h1 className="text-2xl sm:text-4xl font-serif font-normal text-fg tracking-tight leading-snug">
                {clubNews.title}
              </h1>
            </div>

            <div className="prose dark:prose-invert max-w-none text-xs sm:text-sm text-fg-muted leading-relaxed border-t border-border pt-5" dangerouslySetInnerHTML={{ __html: clubNews.content || '' }}/>
          </div>
        </motion.article>
      </div>
    </div>);
};
export default ClubNewsDetailPage;
