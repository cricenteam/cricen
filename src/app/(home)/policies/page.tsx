'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { BiFile, BiSearch, BiTime, BiCheck, BiCheckShield, BiChevronDown, BiCopy, BiRefresh } from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

export default function PoliciesPage() {
  const { t, lang } = useTranslation('common');
  const [policies, setPolicies] = useState<any>([]);
  const [loading, setLoading] = useState<any>(true);
  const [openIndex, setOpenIndex] = useState<any>(0);
  const [searchTerm, setSearchTerm] = useState<any>('');
  const [copiedId, setCopiedId] = useState<any>(null);

  const fetchPolicies = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/home/policies');
      const data = await res.json();
      if (data?.success && Array.isArray(data.policies)) {
        setPolicies(data.policies);
      }
    } catch (err: any) {
      console.error('Failed to load policies:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/home/policies')
      .then((res: any) => res.json())
      .then((data: any) => {
        if (!active) return;
        if (data?.success && Array.isArray(data.policies)) setPolicies(data.policies);
        setLoading(false);
      })
      .catch((err: any) => {
        if (!active) return;
        console.error('Failed to load policies:', err);
        setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const toggleAccordion = (index: any) => setOpenIndex(openIndex === index ? null : index);

  const filteredPolicies = useMemo(() => {
    if (!searchTerm.trim()) return policies;
    const q = searchTerm.toLowerCase();
    return policies.filter((p: any) => (p.title || '').toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q));
  }, [policies, searchTerm]);

  const handleCopyText = (policy: any) => {
    if (typeof window !== 'undefined' && policy?.description) {
      navigator.clipboard.writeText(`${policy.title}\n\n${policy.description}`);
      setCopiedId(policy.id);
      setTimeout(() => setCopiedId(null), 2500);
    }
  };

  return (<div className="w-full min-h-screen bg-bg py-14 px-4 sm:px-6 lg:px-8 space-y-10">
    <div className="max-w-4xl mx-auto text-center space-y-4">
      <div className="magic-pill magic-pill-primary uppercase tracking-wider text-xs font-semibold">
        <BiCheckShield className="text-sm"/> {t("Compliance & Trust Center")}
      </div>

      <h1 className="text-3xl sm:text-5xl font-semibold text-fg tracking-tight leading-tight">
        {t("Platform Policies & Legal Terms")}
      </h1>

      <p className="text-sm sm:text-base text-fg-muted max-w-2xl mx-auto leading-relaxed">
        {t("Transparency and security are foundational to our platform. Browse our official policies, terms of service, and compliance agreements below.")}
      </p>

      <div className="pt-2 max-w-xl mx-auto">
        <div className="relative">
          <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle text-base"/>
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style pl-10 pr-16"/>
          {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-fg-muted hover:text-fg px-2 py-1 rounded bg-surface-muted cursor-pointer">
            {t("Clear")}
          </button>)}
        </div>
      </div>
    </div>

    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div>
          <h2 className="text-lg font-semibold text-fg flex items-center gap-2 tracking-tight">
            <BiFile className="text-primary text-xl"/>
            <span>{t("Official Policies Directory")}</span>
          </h2>
          <p className="text-xs text-fg-muted mt-0.5 tabular-nums">
            {filteredPolicies.length === 1
              ? t('Showing {{count}} published document. Click any policy to view its full details.', { count: 1 })
              : t('Showing {{count}} published documents. Click any policy to view its full details.', { count: filteredPolicies.length })}
          </p>
        </div>

        <button type="button" onClick={fetchPolicies} disabled={loading} className="magic-btn-secondary text-xs cursor-pointer self-start sm:self-auto">
          <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`}/>
          <span>{t("Refresh")}</span>
        </button>
      </div>

      {loading ? (<div className="pt-4">
        <LoadingScreen fullScreen={false} label="Loading platform policies..."/>
      </div>) : filteredPolicies.length === 0 ? (<div className="magic-card p-12 text-center my-8 max-w-lg mx-auto space-y-3">
        <div className="w-12 h-12 mx-auto rounded-md bg-primary-soft border border-primary-border flex items-center justify-center text-primary text-2xl">
          <BiFile />
        </div>
        <h3 className="text-base font-semibold text-fg">
          {searchTerm ? t('No Matching Policies Found') : t('No Policies Published Yet')}
        </h3>
        <p className="text-xs text-fg-muted leading-relaxed">
          {searchTerm
            ? t('No policy matched "{{query}}". Try searching with different keywords.', { query: searchTerm })
            : t('Legal compliance documentation will appear here soon.')}
        </p>
        {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="magic-btn-secondary text-xs cursor-pointer">
          {t("Clear Search Filter")}
        </button>)}
      </div>) : (<div className="space-y-3 pt-2">
        {filteredPolicies.map((policy: any, index: any) => {
          const isOpen = openIndex === index;
          const formattedDate = (policy.updated_at || policy.created_at)
            ? new Date(policy.updated_at || policy.created_at).toLocaleDateString(lang || 'en', { year: 'numeric', month: 'long', day: 'numeric' })
            : null;
          return (<div key={policy.id} className={`bg-surface border rounded-xl transition-colors overflow-hidden ${isOpen
            ? 'border-primary'
            : 'border-border hover:border-border-hover'}`}>
            <button type="button" onClick={() => toggleAccordion(index)} className="w-full px-5 sm:px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer" aria-expanded={isOpen}>
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-9 h-9 rounded-md flex items-center justify-center text-lg shrink-0 border transition-colors ${isOpen
                  ? 'bg-primary border-primary text-light'
                  : 'bg-primary-soft border-primary-border text-primary'}`}>
                  <BiFile />
                </div>

                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-semibold text-fg leading-snug truncate">
                    {policy.title}
                  </h3>
                  {formattedDate && (<p className="text-[11px] text-fg-subtle flex items-center gap-1 mt-0.5">
                    <BiTime className="text-xs"/>
                    <span>{t("Updated")} {formattedDate}</span>
                  </p>)}
                </div>
              </div>

              <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 border ${isOpen
                ? 'bg-primary border-primary text-light rotate-180'
                : 'bg-surface-muted border-border text-fg-muted'}`}>
                <BiChevronDown className="text-lg"/>
              </span>
            </button>

            {isOpen && (<div className="px-5 sm:px-7 pb-6 pt-3 border-t border-border space-y-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => handleCopyText(policy)} className="magic-btn-secondary text-xs py-1 px-3 cursor-pointer" title={t("Copy policy content")}>
                  {copiedId === policy.id ? (<>
                    <BiCheck className="text-primary text-base"/>
                    <span className="text-primary">{t("Copied!")}</span>
                  </>) : (<>
                    <BiCopy className="text-sm"/>
                    <span>{t("Copy Text")}</span>
                  </>)}
                </button>
              </div>

              <div className="max-w-none text-fg-muted text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-sans">
                {policy.description}
              </div>

              <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-fg-subtle">
                <p>{t("By using our platform services, you acknowledge having read and agreed to these terms.")}</p>
                <Link href="/contact" className="text-primary font-medium hover:underline shrink-0">
                  {t("Contact Legal Team")} →
                </Link>
              </div>
            </div>)}
          </div>);
        })}
      </div>)}
    </div>

    <div className="max-w-4xl mx-auto pt-4">
      <div className="magic-card p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-fg">{t("Need clarification on any compliance clause?")}</h4>
          <p className="text-xs text-fg-muted">
            {t("Our legal and compliance team is available to assist partner institutions with customized agreements.")}
          </p>
        </div>
        <Link href="/contact" className="magic-btn-primary text-xs shrink-0">
          {t("Contact Support")}
        </Link>
      </div>
    </div>
  </div>);
}
