'use client';
import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { SITE_NAME } from 'src/lib/database/secret';
import { BiArrowBack, BiCalendar, BiBell, BiCheckCircle, BiTag, BiListCheck } from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

export default function SingleUpdatePage({ params }: any) {
  const { t, lang } = useTranslation('common');
  const unwrappedParams: any = use(params);
  const slug = unwrappedParams?.slug;
  const [update, setUpdate] = useState<any>(null);
  const [recentUpdates, setRecentUpdates] = useState<any>([]);
  const [loading, setLoading] = useState<any>(true);
  const [error, setError] = useState<any>('');

  useEffect(() => {
    if (!slug) return;
    const fetchUpdate = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/home/updates/${encodeURIComponent(slug)}`);
        const data = await res.json();
        if (data?.success && data.update) {
          setUpdate(data.update);
          setRecentUpdates(data.recentUpdates || []);
        } else {
          setError(data?.error ? t(data.error) : t('Update not found.'));
        }
      } catch (err: any) {
        setError(err.message || t('Failed to load update.'));
      } finally {
        setLoading(false);
      }
    };
    fetchUpdate();
  }, [slug]);

  if (loading) return <LoadingScreen fullScreen={true} label="Loading product update..." />;

  if (error || !update) {
    return (<div className="w-full min-h-[60vh] flex flex-col items-center justify-center gap-4 text-center px-4">
      <div className="w-12 h-12 rounded-md bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-center text-2xl">
        <BiBell />
      </div>
      <h2 className="text-xl font-semibold text-fg">{t("Update Not Found")}</h2>
      <p className="text-xs text-fg-muted max-w-sm">
        {error || t('The requested product announcement could not be found.')}
      </p>
      <Link href="/updates" className="magic-btn-secondary text-xs">
        <BiArrowBack />
        <span>{t("Back to All Updates")}</span>
      </Link>
    </div>);
  }

  const releaseDateVal = update.release_date || update.created_at;
  const formattedDate = new Date(releaseDateVal).toLocaleDateString(lang || 'en', { year: 'numeric', month: 'long', day: 'numeric' });

  return (<div className="w-full min-h-screen bg-bg py-12 px-4 sm:px-6 lg:px-8 transition-colors">
    <div className="w-full max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between text-xs text-fg-muted">
        <Link href="/updates" className="inline-flex items-center gap-1.5 font-medium text-fg hover:text-primary transition-colors">
          <BiArrowBack className="text-base" />
          <span>{t("Back to all updates")}</span>
        </Link>

        <div className="flex items-center gap-1.5 font-mono text-[11px] text-fg-subtle">
          <span>{t("Updates")}</span>
          <span>/</span>
          <span className="text-secondary font-semibold">{update.version || t('Release')}</span>
        </div>
      </div>

      <article className="magic-card p-6 sm:p-10 space-y-8">
        <div className="space-y-4 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="magic-pill magic-pill-secondary font-mono font-semibold text-xs">
              <BiTag className="text-sm" /> {update.version || 'v1.0.0'}
            </span>
            <span className="text-xs text-fg-subtle">•</span>
            <span className="inline-flex items-center gap-1 text-xs text-fg-muted font-medium">
              <BiCalendar className="text-sm text-fg-subtle" />
              {formattedDate}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-semibold text-fg tracking-tight leading-tight">
            {update.title}
          </h1>
        </div>

        {update.description && (<div className="max-w-none text-fg text-sm sm:text-base leading-relaxed whitespace-pre-wrap font-sans">
          {update.description}
        </div>)}

        {update.changelog && (<div className="space-y-3 pt-2">
          <h3 className="text-base font-semibold text-fg flex items-center gap-2">
            <BiListCheck className="text-secondary text-xl" />
            <span>{t("Changelog & Detailed Notes")}</span>
          </h3>
          <div className="p-4 rounded-md bg-bg-subtle border border-border text-xs sm:text-sm font-mono text-fg whitespace-pre-line leading-relaxed">
            {update.changelog}
          </div>
        </div>)}

        <div className="pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-fg-muted">
          <div className="flex items-center gap-2">
            <BiCheckCircle className="text-secondary text-base" />
            <span>{t('Published by {{site}} Platform Architecture Team', { site: SITE_NAME })}</span>
          </div>

          <Link href="/updates" className="magic-btn-secondary text-xs">
            {t("View All Releases")}
          </Link>
        </div>
      </article>

      {recentUpdates.length > 0 && (<div className="space-y-4 pt-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
          {t("Recent Announcements")}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {recentUpdates.map((rec: any) => (<Link key={rec.id} href={`/updates/${rec.slug || rec.id}`} className="magic-card p-4 block group">
            <div className="flex items-center justify-between text-[11px] text-fg-subtle mb-1">
              <span className="font-mono text-secondary font-semibold">{rec.version || t('Release')}</span>
              <span>
                {new Date(rec.release_date || rec.created_at).toLocaleDateString(lang || 'en', { month: 'short', day: 'numeric' })}
              </span>
            </div>
            <h4 className="text-xs font-semibold text-fg group-hover:text-secondary transition-colors line-clamp-2">
              {rec.title}
            </h4>
          </Link>))}
        </div>
      </div>)}
    </div>
  </div>);
}
