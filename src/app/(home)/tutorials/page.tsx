'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { BiSearch, BiVideo, BiRefresh, BiRightArrowAlt, BiPlayCircle, BiCalendar, BiLinkExternal, } from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
function extractYoutubeId(url: any) {
    if (!url)
        return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
}
export default function TutorialsPage() {
  const { t, lang } = useTranslation('common');
    const [tutorials, setTutorials] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [search, setSearch] = useState<any>('');
    const [error, setError] = useState<any>('');
    const fetchPublishedTutorials = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/marketing/tutorials');
            const data = res.ok ? await res.json() : { success: false };
            if (data?.success && Array.isArray(data?.tutorials)) {
                setTutorials(data.tutorials);
            }
            else {
                setError(data?.error ? t(data.error) : t('Failed to load video tutorials.'));
            }
        }
        catch (err: any) {
            setError(err.message || t('Error fetching tutorials.'));
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let isMounted = true;
        fetch('/api/marketing/tutorials')
            .then((res: any) => (res.ok ? res.json() : { success: false }))
            .then((data: any) => {
            if (!isMounted)
                return;
            if (data?.success && Array.isArray(data?.tutorials)) {
                setTutorials(data.tutorials);
            }
            else {
                setError(data?.error ? t(data.error) : t('Failed to load video tutorials.'));
            }
        })
            .catch((err: any) => {
            if (!isMounted)
                return;
            setError(err.message || t('Error fetching tutorials.'));
        })
            .finally(() => {
            if (isMounted)
                setLoading(false);
        });
        return () => {
            isMounted = false;
        };
    }, []);
    const filteredTutorials = tutorials.filter((tut: any) => {
        if (!search.trim())
            return true;
        const q = search.toLowerCase();
        return ((tut.title || '').toLowerCase().includes(q) ||
            (tut.description || '').toLowerCase().includes(q));
    });
    return (<main className="min-h-screen bg-slate-50 dark:bg-slate-950/60 pb-24">
      <section className="relative overflow-hidden bg-primary text-white pt-20 pb-20 px-4 lg:px-8 border-b border-white/10">
        <div className="absolute inset-0 bg-linear-to-b from-primary/10 via-transparent to-transparent pointer-events-none"/>
        <div className="max-w-6xl mx-auto text-center relative z-10 space-y-4">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight max-w-3xl mx-auto leading-tight">
            {t("Learn How to Build, Customize & Scale")}</h1>

          <p className="text-sm sm:text-base max-w-2xl mx-auto leading-relaxed text-slate-200">
            {t("Step-by-step masterclasses covering visual portfolio building, custom domain routing, e-commerce storefronts, and team workflows.")}</p>

          <div className="pt-6 max-w-xl mx-auto">
            <div className="relative">
              <BiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400"/>
              <input type="text" value={search} onChange={(e: any) => setSearch(e.target.value)} className="w-full bg-white dark:bg-slate-900/10 border border-white/15 rounded-2xl pl-11 pr-4 py-3 text-sm text-white placeholder-slate-300 focus:outline-none focus:border-white focus:bg-white/15 transition-all "/>
              {search && (<button type="button" onClick={() => setSearch('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold hover:text-white px-2 py-1 rounded-md bg-white dark:bg-slate-900/10 cursor-pointer">
                  {t("Clear")}</button>)}
            </div>
          </div>
        </div>
      </section>

      <section className="w-full px-4 lg:px-8 pt-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <BiVideo className="text-secondary text-2xl"/> {t("Video Masterclasses")}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {filteredTutorials.length === 1
                ? t('Showing {{count}} video tutorial', { count: 1 })
                : t('Showing {{count}} video tutorials', { count: filteredTutorials.length })}
            </p>
          </div>

          <button type="button" onClick={fetchPublishedTutorials} disabled={loading} className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 hover:text-slate-900 hover:bg-white text-xs font-semibold transition-colors cursor-pointer">
            <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`}/>
            <span>{t("Refresh")}</span>
          </button>
        </div>

        {error && (<div className="mt-6 p-4 rounded-2xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-semibold flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={fetchPublishedTutorials} className="text-secondary hover:underline font-semibold cursor-pointer">
              {t("Retry")}</button>
          </div>)}

        {loading ? (<div className="pt-8">
            <LoadingScreen fullScreen={false} label="Loading tutorials..."/>
          </div>) : filteredTutorials.length === 0 ? (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center my-8 shadow-xs max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center text-3xl mx-auto mb-4">
              <BiVideo />
            </div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              {search ? t('No Matching Tutorials') : t('No Video Guides Found')}
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
              {search
                ? t('No video tutorials matched "{{query}}". Try checking for typos or searching a different keyword.', { query: search })
                : t('New step-by-step masterclasses are being recorded and will appear here shortly.')}
            </p>
            {search && (<button type="button" onClick={() => setSearch('')} className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer">
                {t("Clear Search Filter")}</button>)}
          </div>) : (<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 pt-8">
            {filteredTutorials.map((tut: any) => {
                const videoLink = tut.youtube_link || '#';
                const videoId = extractYoutubeId(videoLink);
                const thumbUrl = videoId
                    ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
                    : null;
                const formattedDate = tut.created_at
                    ? new Date(tut.created_at).toLocaleDateString(lang || 'en', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                    })
                    : null;
                return (<a key={tut.id} href={videoLink} target="_blank" rel="noopener noreferrer" className="group rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 hover:border-secondary/40 transition-all duration-300 shadow-xs hover:shadow-xl hover:-translate-y-1 flex flex-col justify-between overflow-hidden cursor-pointer" title={t('Watch "{{title}}" on YouTube', { title: tut.title })}>
                  <div>
                    <div className="relative aspect-16/10 overflow-hidden bg-slate-900 flex items-center justify-center">
                      {thumbUrl ? (<Image src={thumbUrl} alt={tut.title || t('Tutorial video cover')} fill sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" className="object-cover group-hover:scale-105 transition-transform duration-500"/>) : (<div className="w-full h-full bg-linear-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                          <BiVideo className="text-4xl text-slate-500 mb-2"/>
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            {t("YouTube Guide")}</span>
                        </div>)}

                      <div className="absolute inset-0 bg-slate-950/20 group-hover:bg-slate-950/40 transition-colors flex items-center justify-center">
                        <div className="w-12 h-12 rounded-full bg-white dark:bg-slate-900/95 group-hover:bg-white text-secondary flex items-center justify-center text-2xl shadow-xl group-hover:scale-110 transition-transform">
                          <BiPlayCircle />
                        </div>
                      </div>
                    </div>

                    <div className="p-6 space-y-3">
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white group-hover:text-secondary transition-colors tracking-tight line-clamp-2">
                        {tut.title}
                      </h3>

                      {tut.description && (<p className="text-xs text-slate-500 leading-relaxed line-clamp-3">
                          {tut.description}
                        </p>)}
                    </div>
                  </div>

                  <div className="px-6 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-secondary group-hover:text-secondary-dark transition-colors">
                      <span>{t("Watch on YouTube")}</span>
                      <BiLinkExternal className="text-sm group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"/>
                    </span>
                    {formattedDate && (<span className="flex items-center gap-1 text-slate-400 shrink-0">
                        <BiCalendar /> {formattedDate}
                      </span>)}
                  </div>
                </a>);
            })}
          </div>)}
      </section>

      <section className="w-full px-4 lg:px-8 mt-20 ">
        <div className="bg-linear-to-r from-slate-900 to-slate-950 rounded-xl p-8 sm:p-12 text-white border border-white/10 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl text-center md:text-left">
            <h3 className="text-2xl font-semibold tracking-tight">
              {t("Ready to master your creator presence?")}</h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t("Create your account in seconds, connect your custom domain, and launch a complete online presence with step-by-step guidance.")}</p>
          </div>
          <Link href="/creator/login" className="px-6 py-3.5 rounded-2xl bg-secondary hover:bg-secondary-dark text-white font-semibold text-sm shadow-xl flex items-center gap-2 shrink-0 transition-all hover:scale-105 cursor-pointer">
            <span>{t("Get Started Now")}</span>
            <BiRightArrowAlt className="text-lg"/>
          </Link>
        </div>
      </section>
    </main>);
}
