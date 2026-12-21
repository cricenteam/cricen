'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BiSearch, BiHelpCircle, BiRefresh, BiChevronDown, BiRightArrowAlt, BiEnvelope } from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

export default function FaqsPage() {
  const { t } = useTranslation('common');
  const [faqs, setFaqs] = useState<any>([]);
  const [loading, setLoading] = useState<any>(true);
  const [search, setSearch] = useState<any>('');
  const [error, setError] = useState<any>('');
  const [openIndex, setOpenIndex] = useState<any>(0);

  const fetchPublishedFaqs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/home/faqs');
      const data = await res.json();
      if (data?.success && Array.isArray(data?.faqs)) {
        setFaqs(data.faqs);
      } else {
        setError(data?.error ? t(data.error) : t('Failed to load FAQs.'));
      }
    } catch (err: any) {
      setError(err.message || t('Error fetching frequently asked questions.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    fetch('/api/home/faqs')
      .then((res: any) => res.json())
      .then((data: any) => {
        if (!isMounted) return;
        if (data?.success && Array.isArray(data?.faqs)) setFaqs(data.faqs);
        else setError(data?.error ? t(data.error) : t('Failed to load FAQs.'));
      })
      .catch((err: any) => {
        if (!isMounted) return;
        setError(err.message || t('Error fetching frequently asked questions.'));
      })
      .finally(() => { if (isMounted) setLoading(false); });
    return () => { isMounted = false; };
  }, []);

  const toggleAccordion = (idx: any) => setOpenIndex(openIndex === idx ? null : idx);

  const filteredFaqs = faqs.filter((faq: any) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (faq.question || '').toLowerCase().includes(q) || (faq.answer || '').toLowerCase().includes(q);
  });

  return (<main className="min-h-screen bg-bg pb-24">
    <section className="relative overflow-hidden bg-bg-subtle magic-grid-bg text-fg pt-16 pb-16 px-4 lg:px-8 border-b border-border">
      <div className="max-w-4xl mx-auto text-center relative z-10 space-y-4">
        <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-tight">
          {t("Frequently Asked Questions")}
        </h1>

        <p className="text-sm sm:text-base text-fg-muted max-w-2xl mx-auto leading-relaxed">
          {t("Everything you need to know about building, launching, and managing your portfolio websites, custom domains, and creator tools.")}
        </p>

        <div className="pt-4 max-w-xl mx-auto">
          <div className="relative">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle text-lg" />
            <input type="text" value={search} onChange={(e: any) => setSearch(e.target.value)} className="input-style pl-10 pr-16" />
            {search && (<button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-fg-muted hover:text-fg px-2 py-1 rounded bg-surface-muted cursor-pointer">
              {t("Clear")}
            </button>)}
          </div>
        </div>
      </div>
    </section>

    <section className="w-full max-w-5xl mx-auto px-4 lg:px-8 pt-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-border">
        <div>
          <h2 className="text-xl font-semibold text-fg flex items-center gap-2 tracking-tight">
            <BiHelpCircle className="text-primary text-2xl" /> {t("Help & Support Answers")}
          </h2>
          <p className="text-xs text-fg-muted mt-0.5 tabular-nums">
            {filteredFaqs.length === 1
              ? t('Showing {{count}} frequently asked question', { count: 1 })
              : t('Showing {{count}} frequently asked questions', { count: filteredFaqs.length })}
          </p>
        </div>

        <button type="button" onClick={fetchPublishedFaqs} disabled={loading} className="magic-btn-secondary text-xs cursor-pointer self-start sm:self-auto">
          <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`} />
          <span>{t("Refresh")}</span>
        </button>
      </div>

      {error && (<div className="mt-6 p-4 rounded-md bg-primary-soft border border-primary-border text-primary text-xs font-medium flex items-center justify-between">
        <span>{error}</span>
        <button type="button" onClick={fetchPublishedFaqs} className="hover:underline font-semibold cursor-pointer">
          {t("Retry")}
        </button>
      </div>)}

      {loading ? (<div className="pt-8">
        <LoadingScreen fullScreen={false} label="Loading FAQs..." />
      </div>) : filteredFaqs.length === 0 ? (<div className="magic-card p-12 text-center my-8 max-w-lg mx-auto">
        <div className="w-14 h-14 rounded-md bg-primary-soft border border-primary-border text-primary flex items-center justify-center text-2xl mx-auto mb-4">
          <BiHelpCircle />
        </div>
        <h3 className="text-base font-semibold text-fg">
          {search ? t('No Matching Answers Found') : t('No FAQs Published Yet')}
        </h3>
        <p className="text-xs text-fg-muted mt-1.5 max-w-sm mx-auto leading-relaxed">
          {search
            ? t('No question or answer matched "{{query}}". Try searching with different keywords or reach out to our team.', { query: search })
            : t('Help center answers will appear here soon.')}
        </p>
        {search && (<button type="button" onClick={() => setSearch('')} className="mt-4 magic-btn-secondary text-xs cursor-pointer">
          {t("Clear Search Filter")}
        </button>)}
      </div>) : (<div className="w-full space-y-3 pt-6">
        {filteredFaqs.map((faq: any, index: any) => {
          const isOpen = openIndex === index;
          return (<div key={faq.id} className={`bg-surface border rounded-xl transition-colors overflow-hidden ${isOpen
            ? 'border-primary'
            : 'border-border hover:border-border-hover'}`}>
            <button type="button" onClick={() => toggleAccordion(index)} className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer" aria-expanded={isOpen}>
              <span className="text-sm sm:text-base font-semibold text-fg leading-snug">
                {faq.question}
              </span>
              <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 border ${isOpen
                ? 'bg-primary border-primary text-light rotate-180'
                : 'bg-surface-muted border-border text-fg-muted'}`}>
                <BiChevronDown className="text-lg" />
              </span>
            </button>

            {isOpen && (<div className="px-6 pb-5 pt-3 text-fg-muted text-xs sm:text-sm leading-relaxed border-t border-border whitespace-pre-line">
              {faq.answer}
            </div>)}
          </div>);
        })}
      </div>)}
    </section>

    <section className="w-full max-w-5xl mx-auto px-4 lg:px-8 mt-16">
      <div className="magic-card magic-dot-bg p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl text-center md:text-left">
          <h3 className="text-2xl font-semibold tracking-tight text-fg">
            {t("Still have questions or need custom onboarding?")}
          </h3>
          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            {t("Explore our comprehensive resources or reach out to our dedicated support specialists available 24/7.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link href="/contact" className="magic-btn-secondary text-xs sm:text-sm">
            <BiEnvelope className="text-base" />
            <span>{t("Contact Support")}</span>
          </Link>
          <Link href="/creator/login" className="magic-btn-primary text-xs sm:text-sm">
            <span>{t("Get Started Now")}</span>
            <BiRightArrowAlt className="text-lg" />
          </Link>
        </div>
      </div>
    </section>
  </main>);
}
