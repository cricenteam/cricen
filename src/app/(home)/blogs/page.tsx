'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BiSearch, BiBookOpen, BiRefresh, BiRightArrowAlt } from 'react-icons/bi';
import HomeBlogCard from 'src/component/marketing/home/cards/BlogCard';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

export default function BlogsPage() {
  const { t } = useTranslation('common');
  const [blogs, setBlogs] = useState<any>([]);
  const [loading, setLoading] = useState<any>(true);
  const [search, setSearch] = useState<any>('');
  const [error, setError] = useState<any>('');

  const fetchBlogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/home/blogs');
      const data = await res.json();
      if (data?.success && Array.isArray(data?.blogs)) {
        setBlogs(data.blogs);
      } else {
        setError(data?.error ? t(data.error) : t('Failed to load blog articles.'));
      }
    } catch (err: any) {
      setError(err.message || t('Error fetching blog articles.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    fetch('/api/home/blogs')
      .then((res: any) => res.json())
      .then((data: any) => {
        if (!isMounted) return;
        if (data?.success && Array.isArray(data?.blogs)) {
          setBlogs(data.blogs);
        } else {
          setError(data?.error ? t(data.error) : t('Failed to load blog articles.'));
        }
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setError(err.message || t('Error fetching blog articles.'));
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => { isMounted = false; };
  }, []);

  const filteredBlogs = blogs.filter((blog: any) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return ((blog.title || '').toLowerCase().includes(q) ||
      (blog.summary || '').toLowerCase().includes(q) ||
      (blog.author_name || '').toLowerCase().includes(q) ||
      (blog.app_title || '').toLowerCase().includes(q) ||
      (blog.slug || '').toLowerCase().includes(q));
  });

  return (<main className="min-h-screen bg-bg pb-24">
    <section className="relative overflow-hidden bg-bg-subtle magic-grid-bg text-fg pt-16 pb-16 px-4 lg:px-8 border-b border-border">
      <div className="max-w-6xl mx-auto text-center relative z-10 space-y-4">
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight max-w-3xl mx-auto leading-tight">
          {t("The Creator & Builder")} {t("Knowledge Hub")}
        </h1>

        <p className="text-sm sm:text-base text-fg-muted max-w-2xl mx-auto leading-relaxed">
          {t("In-depth tutorials, product playbooks, design system trends, and ecosystem announcements curated for web professionals.")}
        </p>

        <div className="pt-4 max-w-xl mx-auto">
          <div className="relative">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle text-lg"/>
            <input type="text" value={search} onChange={(e: any) => setSearch(e.target.value)} className="input-style pl-10 pr-16"/>
            {search && (<button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-fg-muted hover:text-fg px-2 py-1 rounded bg-surface-muted cursor-pointer">
              {t("Clear")}
            </button>)}
          </div>
        </div>
      </div>
    </section>

    <section className="w-full max-w-7xl mx-auto px-4 lg:px-8 pt-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-border">
        <div>
          <h2 className="text-xl font-semibold text-fg flex items-center gap-2 tracking-tight">
            <BiBookOpen className="text-primary text-2xl"/> {t("Latest Articles")}
          </h2>
          <p className="text-xs text-fg-muted mt-0.5 tabular-nums">
            {filteredBlogs.length === 1
              ? t('Showing {{count}} published article', { count: 1 })
              : t('Showing {{count}} published articles', { count: filteredBlogs.length })}
          </p>
        </div>

        <button type="button" onClick={fetchBlogs} disabled={loading} className="magic-btn-secondary text-xs cursor-pointer self-start sm:self-auto">
          <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`}/>
          <span>{t("Refresh")}</span>
        </button>
      </div>

      {error && (<div className="mt-6 p-4 rounded-md bg-primary-soft border border-primary-border text-primary text-xs font-medium flex items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={fetchBlogs} className="hover:underline font-semibold cursor-pointer">
          {t("Retry")}
        </button>
      </div>)}

      {loading ? (<div className="pt-8">
        <LoadingScreen fullScreen={false} label="Loading articles..."/>
      </div>) : filteredBlogs.length === 0 ? (<div className="magic-card p-12 text-center my-8 max-w-lg mx-auto">
        <div className="w-14 h-14 rounded-md bg-primary-soft border border-primary-border text-primary flex items-center justify-center text-2xl mx-auto mb-4">
          <BiBookOpen />
        </div>
        <h3 className="text-base font-semibold text-fg">
          {search ? t('No Matching Articles') : t('No Published Articles Found')}
        </h3>
        <p className="text-xs text-fg-muted mt-1.5 max-w-sm mx-auto leading-relaxed">
          {search
            ? t('No articles matched "{{query}}". Try checking for typos or searching a different term.', { query: search })
            : t('Articles published in the developer portal will appear here.')}
        </p>
        {search && (<button type="button" onClick={() => setSearch('')} className="mt-4 magic-btn-secondary text-xs cursor-pointer">
          {t("Clear Search Filter")}
        </button>)}
      </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-8">
        {filteredBlogs.map((blog: any) => (<HomeBlogCard key={blog.id} blog={blog}/>))}
      </div>)}
    </section>

    <section className="w-full max-w-7xl mx-auto px-4 lg:px-8 mt-16">
      <div className="magic-card magic-dot-bg p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl text-center md:text-left">
          <h3 className="text-2xl font-semibold tracking-tight text-fg">
            {t("Ready to deploy your customized application?")}
          </h3>
          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            {t("Create your account in seconds, connect your custom domain, and launch a complete online presence.")}
          </p>
        </div>
        <Link href="/creator/login" className="magic-btn-primary text-xs sm:text-sm shrink-0">
          <span>{t("Get Started Now")}</span>
          <BiRightArrowAlt className="text-lg"/>
        </Link>
      </div>
    </section>
  </main>);
}
