'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BiSearch, BiBookOpen, BiRefresh, BiRightArrowAlt, } from 'react-icons/bi';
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
            const res = await fetch('/api/marketing/blogs');
            const data = res.ok ? await res.json() : { success: false };
            if (data?.success && Array.isArray(data?.blogs)) {
                setBlogs(data.blogs);
            }
            else {
                setError(data?.error ? t(data.error) : t('Failed to load blog articles.'));
            }
        }
        catch (err: any) {
            setError(err.message || t('Error fetching blog articles.'));
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let isMounted = true;
        fetch('/api/marketing/blogs')
            .then((res: any) => (res.ok ? res.json() : { success: false }))
            .then((data: any) => {
            if (!isMounted)
                return;
            if (data?.success && Array.isArray(data?.blogs)) {
                setBlogs(data.blogs);
            }
            else {
                setError(data?.error ? t(data.error) : t('Failed to load blog articles.'));
            }
        })
            .catch((err: any) => {
            if (!isMounted)
                return;
            setError(err.message || t('Error fetching blog articles.'));
        })
            .finally(() => {
            if (isMounted)
                setLoading(false);
        });
        return () => {
            isMounted = false;
        };
    }, []);
    const filteredBlogs = blogs.filter((blog: any) => {
        if (!search.trim())
            return true;
        const q = search.toLowerCase();
        return ((blog.title || '').toLowerCase().includes(q) ||
            (blog.summary || '').toLowerCase().includes(q) ||
            (blog.author_name || '').toLowerCase().includes(q) ||
            (blog.app_title || '').toLowerCase().includes(q) ||
            (blog.slug || '').toLowerCase().includes(q));
    });
    return (<main className="min-h-screen bg-slate-50 dark:bg-slate-950/60 pb-24">
      <section className="relative overflow-hidden bg-primary text-white pt-20 pb-20 px-4 lg:px-8 border-b border-white/10">
        <div className="absolute inset-0 bg-linear-to-b from-primary/10 via-transparent to-transparent pointer-events-none"/>
        <div className="max-w-6xl mx-auto text-center relative z-10 space-y-4">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight max-w-3xl mx-auto leading-tight">
            {t("The Creator & Builder")}{' '}
            {t("Knowledge Hub")}</h1>

          <p className="text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            {t("In-depth tutorials, product playbooks, design system trends, and ecosystem announcements curated for web professionals.")}</p>

          <div className="pt-6 max-w-xl mx-auto">
            <div className="relative">
              <BiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-lg"/>
              <input type="text" value={search} onChange={(e: any) => setSearch(e.target.value)} className="w-full bg-white dark:bg-slate-900/10 border border-white/15 rounded-2xl pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-primary focus:bg-white/15 transition-all"/>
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
              <BiBookOpen className="text-primary text-2xl"/> {t("Latest Articles")}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {filteredBlogs.length === 1
                ? t('Showing {{count}} published article', { count: 1 })
                : t('Showing {{count}} published articles', { count: filteredBlogs.length })}
            </p>
          </div>

          <button type="button" onClick={fetchBlogs} disabled={loading} className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 hover:text-slate-900 hover:bg-white text-xs font-semibold transition-colors cursor-pointer">
            <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`}/>
            <span>{t("Refresh")}</span>
          </button>
        </div>

        {error && (<div className="mt-6 p-4 rounded-2xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-semibold flex items-center justify-between">
            <span>{error}</span>
            <button type="button" onClick={fetchBlogs} className="text-secondary hover:underline font-semibold cursor-pointer">
              {t("Retry")}</button>
          </div>)}

        {loading ? (<div className="pt-8">
            <LoadingScreen fullScreen={false} label="Loading articles..."/>
          </div>) : filteredBlogs.length === 0 ? (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center my-8 shadow-xs max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center text-3xl mx-auto mb-4">
              <BiBookOpen />
            </div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              {search ? t('No Matching Articles') : t('No Published Articles Found')}
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
              {search
                ? t('No articles matched "{{query}}". Try checking for typos or searching a different term.', { query: search })
                : t('Articles published in the developer portal will appear here.')}
            </p>
            {search && (<button type="button" onClick={() => setSearch('')} className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer">
                {t("Clear Search Filter")}</button>)}
          </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-8">
            {filteredBlogs.map((blog: any) => (<HomeBlogCard key={blog.id} blog={blog}/>))}
          </div>)}
      </section>

      <section className="w-full px-4 lg:px-8 mt-20">
        <div className="bg-linear-to-r from-slate-900 to-slate-950 rounded-xl p-8 sm:p-12 text-white border border-white/10 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl text-center md:text-left">
            <h3 className="text-2xl font-semibold tracking-tight">
              {t("Ready to deploy your customized application?")}</h3>
            <p className="text-xs sm:text-sm leading-relaxed">
              {t("Create your account in seconds, connect your custom domain, and launch a complete online presence.")}</p>
          </div>
          <Link href="/creator/login" className="px-6 py-3.5 rounded-2xl bg-secondary hover:bg-secondary-dark text-white font-semibold text-sm shadow-xl flex items-center gap-2 shrink-0 transition-all hover:scale-105 cursor-pointer">
            <span>{t("Get Started Now")}</span>
            <BiRightArrowAlt className="text-lg"/>
          </Link>
        </div>
      </section>
    </main>);
}
