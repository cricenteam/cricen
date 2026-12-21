'use client';
import React, { useState, useEffect, useCallback, Suspense, useContext } from 'react';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { FiAward, FiSearch, FiCheckCircle, FiUser, FiCalendar, FiLayers, FiArrowRight, FiInfo } from 'react-icons/fi';
import { motion } from 'framer-motion';
import useTranslation from 'next-translate/useTranslation';
function PublicResultsContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const { getApiEndpoint } = useContext<any>(TenantWebsiteContext) || {};
    const apiBase = domain ? `/api/${domain}` : '/api';
    const [query, setQuery] = useState<any>('');
    const [selectedCircularId, setSelectedCircularId] = useState<any>('');
    const [circulars, setCirculars] = useState<any>([]);
    const [results, setResults] = useState<any>([]);
    const [searchedCandidate, setSearchedCandidate] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [hasSearched, setHasSearched] = useState<any>(false);
    const fetchResults = useCallback(async (searchParam: any = '', showLoader: any = false) => {
        if (showLoader)
            setLoading(true);
        try {
            let url = getApiEndpoint ? getApiEndpoint('home/admissions/results') : `${apiBase}/home/admissions/results`;
            const queryParams = new URLSearchParams();
            if (searchParam.trim())
                queryParams.append('query', searchParam.trim() as any);
            if (selectedCircularId)
                queryParams.append('circular_id', selectedCircularId as any);
            const qs = queryParams.toString();
            if (qs)
                url += `?${qs}`;
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`Server returned ${res.status}`);
            }
            const data = await res.json();
            if (data.success) {
                setResults(data.results || []);
                if (searchParam.trim() && data.results?.length > 0) {
                    setSearchedCandidate(data.results[0]);
                }
                else if (searchParam.trim()) {
                    setSearchedCandidate(null);
                }
            }
            else {
                toast.error(data.error || 'Failed to fetch published results.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading results.');
        }
        finally {
            setLoading(false);
        }
    }, [getApiEndpoint, apiBase, selectedCircularId]);
    useEffect(() => {
        let isMounted = true;
        const applyUrl = getApiEndpoint ? getApiEndpoint('home/admissions/apply') : `${apiBase}/home/admissions/apply`;
        fetch(applyUrl)
            .then(async (res: any) => {
            if (!res.ok)
                return { success: false };
            return res.json();
        })
            .then((data: any) => {
            if (isMounted && data?.success && data?.circulars) {
                setCirculars(data.circulars);
            }
        })
            .catch((err: any) => console.error(err));
        (async () => {
            try {
                let url = getApiEndpoint ? getApiEndpoint('home/admissions/results') : `${apiBase}/home/admissions/results`;
                const res = await fetch(url);
                if (!res.ok)
                    return;
                const data = await res.json();
                if (isMounted && data.success) {
                    setResults(data.results || []);
                }
            }
            catch (err: any) {
                console.error(err);
            }
            finally {
                if (isMounted)
                    setLoading(false);
            }
        })();
        return () => {
            isMounted = false;
        };
    }, [apiBase, getApiEndpoint]);
    const handleSearch = (e: any) => {
        e.preventDefault();
        setHasSearched(true);
        fetchResults(query);
    };
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="w-full max-w-4xl mx-auto space-y-8">
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="text-center space-y-2.5 py-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-xs font-semibold uppercase tracking-wider">
            <FiAward className="w-3.5 h-3.5"/> {t("Official Merit Publication")}</div>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-fg tracking-tight">
            {t("Admission Intake Merit Results")}</h1>
          <p className="text-xs sm:text-sm text-fg-subtle max-w-lg mx-auto leading-relaxed">
            {t("Search candidate merit ranking by Application Tracking Number or Examination Roll Number. Strictly displays verified selected candidates.")}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="bg-surface border border-border rounded-2xl p-5 space-y-3">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle w-4 h-4"/>
              <input type="text" value={query} onChange={(e: any) => setQuery(e.target.value)} className="input-style w-full text-xs pl-10 pr-3 py-2.5 font-mono"/>
            </div>

            <select value={selectedCircularId} onChange={(e: any) => setSelectedCircularId(e.target.value)} className="input-style w-full sm:w-auto text-xs px-3 py-2.5 font-medium cursor-pointer">
              <option value="">{t("All Intake Circulars")}</option>
              {circulars.map((c: any) => (<option key={c.id} value={c.id}>
                  {c.title}
                </option>))}
            </select>

            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" className="w-full sm:w-auto px-6 py-2.5 bg-primary hover:bg-primary-dark text-light font-medium text-xs rounded-xl hover:shadow-primary/20 transition-all cursor-pointer">
              {t("Check Result")}</motion.button>
          </form>
        </motion.div>

        {hasSearched && (<div className="transition-all">
            {searchedCandidate ? (<div className="bg-surface border border-primary/30 rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 bg-primary/10 border border-primary/20 text-primary rounded-full flex items-center justify-center font-bold text-lg">
                      ✓
                    </div>
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-fg">
                        {t("Congratulations! Candidate Selected")}</h3>
                      <span className="text-xs text-primary font-medium">
                        {t("Merit Rank #")}{searchedCandidate.merit_rank || 1} • {searchedCandidate.merit_score || 0} {t("Points")}</span>
                    </div>
                  </div>

                  <span className="px-3.5 py-1 bg-primary text-light text-[10px] font-semibold uppercase rounded-full self-start sm:self-center tracking-wider">
                    {t("OFFICIALLY QUALIFIED")}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-fg-subtle font-semibold block">{t("Candidate")}</span>
                    <span className="font-semibold text-fg text-sm">{searchedCandidate.applicant_name}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-fg-subtle font-semibold block">{t("Application Tracking")}</span>
                    <span className="font-mono font-semibold text-fg">{searchedCandidate.application_no}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-fg-subtle font-semibold block">{t("Roll Number")}</span>
                    <span className="font-mono font-bold text-primary">{searchedCandidate.roll_no || 'Assigned'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-fg-subtle font-semibold block">{t("Intake Session")}</span>
                    <span className="font-semibold text-fg">{searchedCandidate.session_name || 'Academic'}</span>
                  </div>
                </div>

                <div className="p-4 bg-primary/10 rounded-xl border border-primary/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-fg leading-relaxed">
                  <div>
                    <strong>{t("Selected on Official Merit List")}</strong>
                    <p className="text-[11px] text-fg-muted text-fg-subtle mt-0.5">
                      {t("Sign in to the Applicant Portal to view your admission status, any assigned admission fee, and Student Portal activation instructions.")}</p>
                  </div>
                  <Link href="/applicant" className="shrink-0 px-4 py-2 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold transition flex items-center gap-1.5 self-start sm:self-center">
                    <span>{t("Open Applicant Portal")}</span>
                    <FiArrowRight className="w-3.5 h-3.5"/>
                  </Link>
                </div>
              </div>) : (<div className="bg-surface border border-border rounded-2xl p-8 text-center space-y-3">
                <FiInfo className="w-8 h-8 text-primary mx-auto"/>
                <h4 className="font-serif text-base font-semibold text-fg">
                  {t("No Published Merit Result Found")}</h4>
                <p className="text-xs sm:text-sm text-fg-muted text-fg-subtle max-w-md mx-auto leading-relaxed">
                  {t("No selected publication record was found matching")}{" \""}{query}{"\". "}{t("Results strictly display candidates who have been officially approved and published by academic administration")}{"."}</p>
              </div>)}
          </div>)}

        <div className="bg-surface border border-border rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-border flex items-center justify-between">
            <h3 className="font-serif text-base font-semibold text-fg flex items-center gap-2">
              <FiAward className="text-primary w-4 h-4"/> {t("Published Merit Ranking List")}</h3>
            <span className="text-xs text-fg-subtle font-mono">
              {results.length} {t("Selected Candidates")}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-muted bg-surface-hover border-b border-border text-fg-subtle uppercase text-[10px] font-semibold tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">{t("Merit Rank")}</th>
                  <th className="py-3.5 px-4">{t("Candidate Name")}</th>
                  <th className="py-3.5 px-4">{t("Roll / Application No")}</th>
                  <th className="py-3.5 px-4">{t("Target Class & Session")}</th>
                  <th className="py-3.5 px-4">{t("Merit Score")}</th>
                  <th className="py-3.5 px-4 text-right">{t("Selection Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-fg-muted">
                {loading ? (<tr>
                    <td colSpan={6} className="text-center py-12">
                      <div className="flex justify-center items-center py-2">
                        <div className="loader loader-sm"/>
                      </div>
                    </td>
                  </tr>) : results.length === 0 ? (<tr>
                    <td colSpan={6} className="text-center py-10 text-fg-subtle">
                      {t("No results have been published for this intake yet. Please check back later.")}</td>
                  </tr>) : (results.map((res: any, idx: any) => (<tr key={res.id || idx} className="hover:bg-bg-subtle hover:bg-surface-hover transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-primary text-sm">
                        #{res.merit_rank || idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-fg">
                        {res.applicant_name}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-semibold text-fg">{res.roll_no || 'N/A'}</div>
                        <div className="text-[10px] text-fg-subtle">{res.application_no}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div>{res.class_name || 'Academic Class'}</div>
                        <div className="text-[10px] text-fg-subtle">{res.session_name || '2026-2027'}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-primary">
                        {res.merit_score !== null ? `${res.merit_score} pts` : 'Qualified'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="inline-block px-3 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-primary/10 text-primary border border-primary/20">
                          {t("SELECTED")}</span>
                      </td>
                    </tr>)))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>);
}
export default function PublicAdmissionResultsPage() {
    return (<Suspense fallback={<div className="p-16 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <PublicResultsContent />
    </Suspense>);
}
