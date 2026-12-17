'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BiSearch, BiBell, BiRefresh, BiRightArrowAlt, BiCalendar, } from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
function stripHtml(html: any) {
  if (!html)
    return '';
  return html.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
}
export default function UpdatesPage() {
  const { t, lang } = useTranslation('common');
  const [updates, setUpdates] = useState<any>([]);
  const [loading, setLoading] = useState<any>(true);
  const [search, setSearch] = useState<any>('');
  const [error, setError] = useState<any>('');
  const fetchPublishedUpdates = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/marketing/updates');
      const data = res.ok ? await res.json() : { success: false };
      if (data?.success && Array.isArray(data?.updates)) {
        setUpdates(data.updates);
      }
      else {
        setError(data?.error ? t(data.error) : t('Failed to load platform updates.'));
      }
    }
    catch (err: any) {
      setError(err.message || t('Error fetching changelog updates.'));
    }
    finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    let isMounted = true;
    fetch('/api/marketing/updates')
      .then((res: any) => (res.ok ? res.json() : { success: false }))
      .then((data: any) => {
        if (!isMounted)
          return;
        if (data?.success && Array.isArray(data?.updates)) {
          setUpdates(data.updates);
        }
        else {
          setError(data?.error ? t(data.error) : t('Failed to load platform updates.'));
        }
      })
      .catch((err: any) => {
        if (!isMounted)
          return;
        setError(err.message || t('Error fetching changelog updates.'));
      })
      .finally(() => {
        if (isMounted)
          setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);
  const filteredUpdates = updates.filter((item: any) => {
    if (!search.trim())
      return true;
    const q = search.toLowerCase();
    return ((item.title || '').toLowerCase().includes(q) ||
      (item.version || '').toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q) ||
      (item.changelog || '').toLowerCase().includes(q));
  });
  return (<main className="min-h-screen bg-slate-50/60 dark:bg-slate-950 pb-24 transition-colors">
    <section className="relative overflow-hidden bg-primary text-white pt-20 pb-20 px-4 lg:px-8 border-b border-white/10">
      <div className="absolute inset-0 bg-linear-to-b from-primary/10 via-transparent to-transparent pointer-events-none" />
      <div className="max-w-4xl mx-auto text-center relative z-10 space-y-4">


        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight max-w-3xl mx-auto leading-tight">
          {t("Product Updates & Changelog")}</h1>

        <p className="text-sm sm:text-base max-w-2xl mx-auto leading-relaxed text-slate-200">
          {t("Follow our journey as we continuously enhance the platform. Explore our latest system releases, feature rollouts, and improvements.")}</p>

        <div className="pt-4 max-w-xl mx-auto">
          <div className="relative">
            <BiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400" />
            <input type="text" value={search} onChange={(e: any) => setSearch(e.target.value)} className="w-full bg-white/10 border border-white/15 rounded-2xl pl-11 pr-4 py-3 text-sm text-white placeholder-slate-300 focus:outline-none focus:border-white focus:bg-white/15 transition-all " />
            {search && (<button type="button" onClick={() => setSearch('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold hover:text-white px-2 py-1 rounded-md bg-white/10 cursor-pointer">
              {t("Clear")}</button>)}
          </div>
        </div>
      </div>
    </section>

    <section className="w-full px-4 sm:px-6 lg:px-8 pt-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <BiBell className="text-secondary text-2xl" /> {t("All Releases")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {filteredUpdates.length === 1
              ? t('Showing {{count}} product update', { count: 1 })
              : t('Showing {{count}} product updates', { count: filteredUpdates.length })}
          </p>
        </div>

        <button type="button" onClick={fetchPublishedUpdates} disabled={loading} className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-900 text-xs font-semibold transition-colors cursor-pointer">
          <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`} />
          <span>{t("Refresh")}</span>
        </button>
      </div>

      {error && (<div className="p-4 rounded-2xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-semibold flex items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={fetchPublishedUpdates} className="text-secondary hover:underline font-semibold cursor-pointer">
          {t("Retry")}</button>
      </div>)}

      {loading ? (<div className="pt-2">
        <LoadingScreen fullScreen={false} label="Loading product updates..." />
      </div>) : filteredUpdates.length === 0 ? (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center my-8 shadow-xs max-w-lg mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center text-3xl mx-auto mb-4">
          <BiBell />
        </div>
        <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
          {search ? t('No Matching Updates Found') : t('No Updates Published Yet')}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm mx-auto leading-relaxed">
          {search
            ? t('No updates matched "{{query}}". Try checking for typos or searching a different keyword.', { query: search })
            : t('Exciting features and system updates will be announced here soon.')}
        </p>
        {search && (<button type="button" onClick={() => setSearch('')} className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer">
          {t("Clear Search Filter")}</button>)}
      </div>) : (<div className="space-y-4 pt-2">
        {filteredUpdates.map((item: any) => {
          const releaseDateVal = item.release_date || item.created_at;
          const formattedDate = releaseDateVal
            ? new Date(releaseDateVal).toLocaleDateString(lang || 'en', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
            : null;
          const summaryText = stripHtml(item.description);
          const targetUrl = `/updates/${item.slug || item.id}`;
          return (<article key={item.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-secondary/50 rounded-2xl p-6 sm:p-7 shadow-xs hover:shadow-md transition-all space-y-3.5 group">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-secondary/10 text-secondary font-mono font-semibold text-xs border border-secondary/20">
                {item.version || t('Release')}
              </span>

              {formattedDate && (<div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold">
                <BiCalendar className="text-secondary text-sm" />
                <span>{formattedDate}</span>
              </div>)}
            </div>

            <h3 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white group-hover:text-secondary transition-colors tracking-tight">
              <Link href={targetUrl} className="hover:underline">
                {item.title}
              </Link>
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {summaryText || t('Click to view full release notes and feature improvements.')}
            </p>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80">
              <Link href={targetUrl} className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-secondary hover:text-secondary-dark transition-colors">
                <span>{t("Read Full Update")}</span>
                <BiRightArrowAlt className="text-base group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </article>);
        })}
      </div>)}
    </section>
  </main>);
}
