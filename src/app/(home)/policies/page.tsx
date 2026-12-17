'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { BiFile, BiSearch, BiTime, BiCheck, BiLoaderAlt, BiCheckShield, BiChevronDown, BiCopy, BiRefresh, } from 'react-icons/bi';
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
            const res = await fetch('/api/marketing/policies');
            const data = res.ok ? await res.json() : { success: false };
            if (data.success && Array.isArray(data.policies)) {
                setPolicies(data.policies);
            }
        }
        catch (err: any) {
            console.error('Failed to load policies:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let active = true;
        fetch('/api/marketing/policies')
            .then((res: any) => (res.ok ? res.json() : { success: false }))
            .then((data: any) => {
            if (!active)
                return;
            if (data.success && Array.isArray(data.policies)) {
                setPolicies(data.policies);
            }
            setLoading(false);
        })
            .catch((err: any) => {
            if (!active)
                return;
            console.error('Failed to load policies:', err);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);
    const toggleAccordion = (index: any) => {
        setOpenIndex(openIndex === index ? null : index);
    };
    const filteredPolicies = useMemo(() => {
        if (!searchTerm.trim())
            return policies;
        const q = searchTerm.toLowerCase();
        return policies.filter((p: any) => (p.title || '').toLowerCase().includes(q) ||
            (p.description || '').toLowerCase().includes(q));
    }, [policies, searchTerm]);
    const handleCopyText = (policy: any) => {
        if (typeof window !== 'undefined' && policy?.description) {
            navigator.clipboard.writeText(`${policy.title}\n\n${policy.description}`);
            setCopiedId(policy.id);
            setTimeout(() => setCopiedId(null), 2500);
        }
    };
    return (<div className="w-full min-h-screen bg-slate-50/60 dark:bg-slate-950 py-14 md:py-20 px-4 sm:px-6 lg:px-8 space-y-12">
      <div className="max-w-4xl mx-auto text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20 shadow-2xs">
          <BiCheckShield className="text-sm"/> {t("Compliance & Trust Center")}</div>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
          {t("Platform Policies & Legal Terms")}</h1>

        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
          {t("Transparency and security are foundational to our platform. Browse our official policies, terms of service, and compliance agreements below.")}</p>

        <div className="pt-2 max-w-xl mx-auto">
          <div className="relative">
            <BiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-base"/>
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full pl-11 pr-10 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:border-primary shadow-xs transition-all"/>
            {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 cursor-pointer">
                {t("Clear")}</button>)}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BiFile className="text-primary text-xl"/>
              <span>{t("Official Policies Directory")}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {filteredPolicies.length === 1
                ? t('Showing {{count}} published document. Click any policy to view its full details.', { count: 1 })
                : t('Showing {{count}} published documents. Click any policy to view its full details.', { count: filteredPolicies.length })}</p>
          </div>

          <button type="button" onClick={fetchPolicies} disabled={loading} className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-900 text-xs font-semibold transition-colors cursor-pointer">
            <BiRefresh className={`text-sm ${loading ? 'animate-spin' : ''}`}/>
            <span>{t("Refresh")}</span>
          </button>
        </div>

        {loading ? (<div className="pt-4">
            <LoadingScreen fullScreen={false} label="Loading platform policies..."/>
          </div>) : filteredPolicies.length === 0 ? (<div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-12 text-center my-8 shadow-xs max-w-lg mx-auto space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center text-primary text-2xl">
              <BiFile />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {searchTerm ? t('No Matching Policies Found') : t('No Policies Published Yet')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {searchTerm
                ? t('No policy matched "{{query}}". Try searching with different keywords.', { query: searchTerm })
                : t('Legal compliance documentation will appear here soon.')}
            </p>
            {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="mt-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer">
                {t("Clear Search Filter")}</button>)}
          </div>) : (<div className="space-y-4 pt-2">
            {filteredPolicies.map((policy: any, index: any) => {
                const isOpen = openIndex === index;
                const formattedDate = policy.updated_at || policy.created_at
                    ? new Date(policy.updated_at || policy.created_at).toLocaleDateString(lang || 'en', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                    })
                    : null;
                return (<div key={policy.id} className={`bg-white dark:bg-slate-900 border rounded-2xl transition-all duration-200 overflow-hidden shadow-xs ${isOpen
                        ? 'border-primary/40 ring-1 ring-primary/20 shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'}`}>
                  <button type="button" onClick={() => toggleAccordion(index)} className="w-full px-5 sm:px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer" aria-expanded={isOpen}>
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-lg shrink-0 transition-colors ${isOpen
                        ? 'bg-primary text-white shadow-xs'
                        : 'bg-primary/10 text-primary'}`}>
                        <BiFile />
                      </div>

                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug truncate">
                          {policy.title}
                        </h3>
                        {formattedDate && (<p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <BiTime className="text-xs"/>
                            <span>{t("Updated")}{' '}{formattedDate}</span>
                          </p>)}
                      </div>
                    </div>

                    <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 ${isOpen
                        ? 'bg-primary text-white rotate-180'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                      <BiChevronDown className="text-xl"/>
                    </span>
                  </button>

                  {isOpen && (<div className="px-5 sm:px-7 pb-6 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-5">
                      <div className="flex justify-end pt-2">
                        <button type="button" onClick={() => handleCopyText(policy)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer" title={t("Copy policy content")}>
                          {copiedId === policy.id ? (<>
                              <BiCheck className="text-primary text-base"/>
                              <span className="text-primary">{t("Copied!")}</span>
                            </>) : (<>
                              <BiCopy className="text-sm"/>
                              <span>{t("Copy Text")}</span>
                            </>)}
                        </button>
                      </div>

                      <div className="prose prose-slate dark:prose-invert max-w-none text-slate-700 dark:text-slate-300 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-sans">
                        {policy.description}
                      </div>

                      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
                        <p>
                          {t("By using our platform services, you acknowledge having read and agreed to these terms.")}</p>
                        <Link href="/contact" className="text-primary font-semibold hover:underline shrink-0">
                          {t("Contact Legal Team")}{" →"}</Link>
                      </div>
                    </div>)}
                </div>);
            })}
          </div>)}
      </div>

      <div className="max-w-4xl mx-auto pt-6">
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left shadow-xs">
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Need clarification on any compliance clause?")}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Our legal and compliance team is available to assist partner institutions with customized agreements.")}</p>
          </div>
          <Link href="/contact" className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold transition-colors shrink-0 shadow-xs">
            {t("Contact Support")}</Link>
        </div>
      </div>
    </div>);
}
