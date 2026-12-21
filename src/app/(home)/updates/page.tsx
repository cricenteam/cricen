'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BiSearch, BiBell, BiRefresh, BiRightArrowAlt, BiCalendar } from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

function stripHtml(html: any) {
  if (!html) return '';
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
      const res = await fetch('/api/home/updates');
      const data = await res.json();
      if (data?.success && Array.isArray(data?.updates)) setUpdates(data.updates);
      else setError(data?.error ? t(data.error) : t('Failed to load platform updates.'));
    } catch (err: any) {
      setError(err.message || t('Error fetching changelog updates.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    fetch('/api/home/updates')
      .then((res: any) => res.json())
      .then((data: any) => {
        if (!isMounted) return;
        if (data?.success && Array.isArray(data?.updates)) setUpdates(data.updates);
        else setError(data?.error ? t(data.error) : t('Failed to load platform updates.'));
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setError(err.message || t('Error fetching changelog updates.'));
      })
      .finally(() => { if (isMounted) setLoading(false); });
    return () => { isMounted = false; };
  }, []);

  const filteredUpdates = updates.filter((item: any) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (item.title || '').toLowerCase().includes(q) ||
      (item.version || '').toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q) ||
      (item.changelog || '').toLowerCase().includes(q);
  });

  return (<main className="min-h-screen bg-bg pb-24 transition-colors">
    <section className="relative overflow-hidden bg-bg-subtle magic-grid-bg text-fg pt-16 pb-16 px-4 lg:px-8 border-b border-border">
      <div className="max-w-4xl mx-auto text-center relative z-10 space-y-4">
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight max-w-3xl mx-auto leading-tight">
          {t("Product Updates & Changelog")}
        </h1>

        <p className="text-sm sm:text-base max-w-2xl mx-auto leading-relaxed text-fg-muted">
          {t("Follow our journey as we continuously enhance the platform. Explore our latest system releases, feature rollouts, and improvements.")}
        </p>

        <div className="pt-4 max-w-xl mx-auto">
          <div className="relative">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-fg-subtle" />
            <input type="text" value={search} onChange={(e: any) => setSearch(e.target.value)} className="input-style pl-10 pr-16" />
            {search && (<button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-fg-muted hover:text-fg px-2 py-1 rounded bg-surface-muted cursor-pointer">
              {t("Clear")}
            </button>)}
          </div>
        </div>
      </div>
    </section>

    <section className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h2 className="text-xl font-semibold text-fg flex items-center gap-2 tracking-tight">
            <BiBell className="text-secondary text-2xl" /> {t("All Releases")}
          </h2>
          <p className="text-xs text-fg-muted mt-0.5 tabular-nums">
            {filteredUpdates.length === 1
              ? t('Showing {{count}} product update', { count: 1 })
              : t('Showing {{count}} product updates', { count: filteredUpdates.length })}
          </p>
        </div>

        <button type="button" onClick={fetchPublishedUpdates} disabled={loading} className="magic-btn-secondary text-xs cursor-pointer self-start sm:self-auto">
          <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`} />
          <span>{t("Refresh")}</span>
        </button>
      </div>

      {error && (<div className="p-4 rounded-md bg-primary-soft border border-primary-border text-primary text-xs font-medium flex items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={fetchPublishedUpdates} className="hover:underline font-semibold cursor-pointer">
          {t("Retry")}
        </button>
      </div>)}

      {loading ? (<div className="pt-2">
        <LoadingScreen fullScreen={false} label="Loading product updates..." />
      </div>) : filteredUpdates.length === 0 ? (<div className="magic-card p-12 text-center my-8 max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-md bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-center text-2xl mx-auto mb-4">
          <BiBell />
        </div>
        <h3 className="text-base font-semibold text-fg">
          {search ? t('No Matching Updates Found') : t('No Updates Published Yet')}
        </h3>
        <p className="text-xs text-fg-muted mt-1.5 max-w-sm mx-auto leading-relaxed">
          {search
            ? t('No updates matched "{{query}}". Try checking for typos or searching a different keyword.', { query: search })
            : t('Exciting features and system updates will be announced here soon.')}
        </p>
        {search && (<button type="button" onClick={() => setSearch('')} className="mt-4 magic-btn-secondary text-xs cursor-pointer">
          {t("Clear Search Filter")}
        </button>)}
      </div>) : (<div className="space-y-4 pt-2">
        {filteredUpdates.map((item: any) => {
          const releaseDateVal = item.release_date || item.created_at;
          const formattedDate = releaseDateVal
            ? new Date(releaseDateVal).toLocaleDateString(lang || 'en', { month: 'short', day: 'numeric', year: 'numeric' })
            : null;
          const summaryText = stripHtml(item.description);
          const targetUrl = `/updates/${item.slug || item.id}`;
          return (<article key={item.id} className="magic-card p-6 sm:p-7 space-y-3.5 group">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="magic-pill magic-pill-secondary font-mono font-semibold text-xs">
                {item.version || t('Release')}
              </span>

              {formattedDate && (<div className="flex items-center gap-1.5 text-xs text-fg-subtle font-medium">
                <BiCalendar className="text-secondary text-sm" />
                <span>{formattedDate}</span>
              </div>)}
            </div>

            <h3 className="text-lg sm:text-xl font-semibold text-fg group-hover:text-secondary transition-colors tracking-tight">
              <Link href={targetUrl} className="hover:underline">
                {item.title}
              </Link>
            </h3>

            <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
              {summaryText || t('Click to view full release notes and feature improvements.')}
            </p>

            <div className="pt-3 flex items-center justify-between border-t border-border">
              <Link href={targetUrl} className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-secondary hover:underline transition-colors">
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
