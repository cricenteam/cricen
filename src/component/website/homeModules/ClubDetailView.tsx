'use client';
import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const ClubDetailsPage = () => {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const { slug } = params;
    const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const [selectedClub, setSelectedClub] = useState<any>(null);
    const [clubNews, setClubNews] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchData = async () => {
            try {
                const [clubRes, newsRes] = await Promise.all([
                    fetch(getApiEndpoint(`home/clubs/${slug}`)),
                    fetch(getApiEndpoint('home/club-news'))
                ]);
                let foundClub = null;
                if (clubRes.ok) {
                    const clubData = await clubRes.json();
                    foundClub = clubData.payload?.club || clubData.club || null;
                    setSelectedClub(foundClub);
                    if (Array.isArray(foundClub?.news) && foundClub.news.length > 0) {
                        setClubNews(foundClub.news);
                    }
                }
                if (newsRes.ok && foundClub) {
                    const newsData = await newsRes.json();
                    const allNews = newsData.payload?.clubNews || newsData.clubNews || [];
                    const filtered = allNews.filter((n: any) => String(n.club_id) === String(foundClub.id));
                    if (filtered.length > 0) setClubNews(filtered);
                }
            }
            catch (err: any) {
                console.error('Error fetching club details:', err);
            }
            finally {
                setLoading(false);
            }
        };
        if (slug) {
            fetchData();
        }
    }, [slug, getApiEndpoint]);
    if (loading) {
        return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-12 px-4 flex items-center justify-center">
        <div className="loader loader-md"/>
      </div>);
    }
    if (!selectedClub) {
        return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-12 px-4">
        <div className="max-w-md mx-auto text-center bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-serif font-medium text-fg">{t("Club Not Found")}</h2>
          <p className="text-xs text-fg-subtle font-light">{t("The requested club could not be loaded or does not exist.")}</p>
          <button onClick={() => router.push(tenantUrl('/clubs'))} className="px-4 py-2 bg-primary text-light rounded-xl text-xs font-semibold hover:bg-primary-dark transition-all cursor-pointer">
            {"← "}{t("Back to Clubs")}</button>
        </div>
      </div>);
    }
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8 transition-colors overflow-hidden">
      <div className="max-w-5xl mx-auto space-y-6">

        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
          <button onClick={() => router.push(tenantUrl('/clubs'))} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-surface/80 bg-surface backdrop-blur-sm text-xs font-semibold text-fg-muted hover:text-primary hover:border-primary/40 transition-colors cursor-pointer">
            {"← "}{t("Back to Student Clubs")}</button>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="bg-surface/80 bg-surface backdrop-blur-sm rounded-3xl border border-border p-6 sm:p-10 space-y-6">
          {(selectedClub.image || selectedClub.logo_url) && (<div className="w-full h-56 sm:h-80 rounded-2xl overflow-hidden bg-surface-muted bg-surface-hover relative">
              <Image src={selectedClub.image || selectedClub.logo_url} alt={selectedClub.name} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 896px"/>
            </div>)}

          <div className="space-y-1.5">

            <h1 className="text-3xl sm:text-4xl font-serif font-normal text-fg tracking-tight">
              {selectedClub.name}
            </h1>
            {selectedClub.motto && (<p className="text-sm text-primary dark:text-primary-light font-medium italic mt-1">
                {t("&ldquo")}{";"}{selectedClub.motto}{t("&rdquo")}{";"}</p>)}
          </div>

          <div className="border-t border-border pt-5 space-y-2">
            <h2 className="text-xs font-semibold uppercase text-fg-subtle tracking-wider">
              {t("About This Society")}</h2>
            {selectedClub.description ? (<div className="text-xs sm:text-sm text-fg-muted text-fg-subtle leading-relaxed prose dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: selectedClub.description }}/>) : (<p className="text-xs text-fg-subtle">{t("No profile description provided for this club.")}</p>)}
          </div>

          {Array.isArray(selectedClub.notices) && selectedClub.notices.length > 0 && (<div className="p-5 rounded-2xl bg-secondary/5 dark:bg-secondary/10 border border-secondary/20 space-y-3">
              <span className="text-[10px] font-semibold text-secondary-dark dark:text-secondary-light uppercase tracking-wider block">
                Official Club Notices ({selectedClub.notices.length})
              </span>
              <div className="space-y-2.5">
                {selectedClub.notices.map((nt: any) => (<div key={nt.id} className="p-3 rounded-xl bg-surface/80 bg-surface border border-secondary/15 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-fg">{nt.title}</h4>
                      {nt.published_date && <span className="text-[10px] text-fg-subtle">{new Date(nt.published_date).toLocaleDateString()}</span>}
                    </div>
                    {nt.description && <div className="text-xs text-fg-muted prose dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: nt.description }}/>}
                  </div>))}
              </div>
            </div>)}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.4 }} className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-10 space-y-5">
          <h2 className="font-serif text-lg font-medium text-fg border-b border-border pb-3">
            {t("Society Announcements & Dispatches")}</h2>

          {clubNews.length > 0 ? (<div className="space-y-4">
              {clubNews.map((news: any) => (<Link key={news.id} href={tenantUrl(`/club-news/${news.slug || news.id}`)} className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl flex flex-col sm:flex-row gap-4 items-start hover:border-primary/40 transition-all duration-300 hover:-translate-y-0.5 block group">
                  {news.image_url && (<div className="w-full sm:w-32 h-24 rounded-xl overflow-hidden relative shrink-0">
                      <Image fill src={news.image_url} alt={news.title} className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="128px"/>
                    </div>)}
                  <div className="space-y-1.5 flex-1">
                    <span className="text-[10px] text-fg-subtle block">
                      {new Date(news.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                    </span>
                    <h3 className="text-xs sm:text-sm font-semibold text-fg group-hover:text-primary transition-colors">
                      {news.title}
                    </h3>
                    <div className="text-[11px] text-fg-muted text-fg-subtle leading-relaxed line-clamp-2" dangerouslySetInnerHTML={{ __html: news.content }}/>
                  </div>
                </Link>))}
            </div>) : (<p className="text-xs text-fg-subtle py-4 text-center">
              {t("No recent dispatches published for this club.")}</p>)}
        </motion.div>

      </div>
    </div>);
};
export default ClubDetailsPage;
