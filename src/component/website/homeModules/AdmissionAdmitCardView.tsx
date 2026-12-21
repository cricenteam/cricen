'use client';
import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'react-hot-toast';
import { FiFileText, FiSearch, FiPrinter, FiAlertCircle, FiCheckCircle, FiCalendar, FiMapPin, FiClock, FiArrowRight, FiInfo } from 'react-icons/fi';
import { motion } from 'framer-motion';
import useTranslation from 'next-translate/useTranslation';
function AdmitCardContent() {
  const { t } = useTranslation('common');
    const searchParams = useSearchParams();
    const params: any = useParams();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const initialQuery = searchParams.get('query') || searchParams.get('application_no') || searchParams.get('roll_no') || '';
    const [searchQuery, setSearchQuery] = useState<any>(initialQuery);
    const [loading, setLoading] = useState<any>(() => Boolean(initialQuery));
    const [admitCard, setAdmitCard] = useState<any>(null);
    const [compiledHtml, setCompiledHtml] = useState<any>(null);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [viewMode, setViewMode] = useState<any>('template');
    const [errorMsg, setErrorMsg] = useState<any>('');
    const [hasSearched, setHasSearched] = useState<any>(false);
    const fetchAdmitCard = async (queryVal: any) => {
        if (!queryVal?.trim()) {
            toast.error('Please enter your Application Tracking No, Exam Roll, or Registered Email.');
            return;
        }
        setLoading(true);
        setErrorMsg('');
        setAdmitCard(null);
        setCompiledHtml(null);
        setActiveTemplate(null);
        setHasSearched(true);
        try {
            const res = await fetch(`${apiBase}/home/admissions/admit-card?query=${encodeURIComponent(queryVal.trim())}`);
            const data = await res.json();
            if (res.ok && data.success && data.admit_card) {
                setAdmitCard(data.admit_card);
                setCompiledHtml(data.compiled_html || null);
                setActiveTemplate(data.active_template || null);
                toast.success('Admit card retrieved successfully!');
            }
            else {
                setErrorMsg(data.error || 'Admit card not found or not yet issued.');
                if (data.error) {
                    toast.error(data.error);
                }
            }
        }
        catch {
            setErrorMsg('Network error connecting to institutional portal. Please try again.');
            toast.error('Network error loading admit card.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        if (!initialQuery)
            return;
        let isMounted = true;
        (async () => {
            try {
                const res = await fetch(`${apiBase}/home/admissions/admit-card?query=${encodeURIComponent(initialQuery.trim())}`);
                const data = await res.json();
                if (isMounted) {
                    if (res.ok && data.success && data.admit_card) {
                        setAdmitCard(data.admit_card);
                        setCompiledHtml(data.compiled_html || null);
                        setActiveTemplate(data.active_template || null);
                    }
                    else {
                        setErrorMsg(data.error || 'Admit card not found or not yet issued.');
                    }
                    setHasSearched(true);
                }
            }
            catch {
                if (isMounted) {
                    setErrorMsg('Network error connecting to institutional portal. Please try again.');
                }
            }
            finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        })();
        return () => {
            isMounted = false;
        };
    }, [initialQuery, apiBase]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchAdmitCard(searchQuery);
    };
    const handlePrint = () => {
        window.print();
    };
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="print:hidden text-center space-y-2.5 py-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/10 text-primary border border-primary/25 rounded-full text-xs font-semibold uppercase tracking-wider">
            <FiFileText className="w-3.5 h-3.5"/> {t("Official Admission Examination")}</div>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-fg tracking-tight">
            {t("Download Admission Test Admit Card")}</h1>
          <p className="text-xs sm:text-sm text-fg-subtle max-w-lg mx-auto leading-relaxed">
            {t("Enter your Application Number, Exam Roll Number, or Registered Email to view and print your verified examination admit card.")}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="print:hidden bg-surface border border-border rounded-2xl p-5 space-y-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle w-4 h-4"/>
              <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-border bg-surface bg-surface-hover text-fg font-mono focus:outline-none focus:ring-2 focus:ring-primary/20"/>
            </div>

            <button type="submit" disabled={loading} className="w-full sm:w-auto px-6 py-2.5 bg-primary hover:bg-primary-dark text-light font-semibold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50">
              {loading ? (<>
                  <div className="w-3.5 h-3.5 border-2 border-light border-t-transparent rounded-full animate-spin"/>
                  <span>{t("Searching...")}</span>
                </>) : (<>
                  <FiSearch className="w-3.5 h-3.5"/>
                  <span>{t("Get Admit Card")}</span>
                </>)}
            </button>
          </form>
        </motion.div>

        {hasSearched && errorMsg && !admitCard && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="print:hidden bg-secondary/10 border border-secondary/25 rounded-2xl p-6 text-center space-y-3">
            <FiAlertCircle className="w-8 h-8 text-secondary mx-auto"/>
            <h4 className="font-semibold text-sm text-fg">
              {t("Admit Card Notice")}</h4>
            <p className="text-xs text-fg-muted max-w-md mx-auto leading-relaxed">
              {errorMsg}
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Link href="/applicant/admit-cards" className="px-4 py-2 bg-primary hover:bg-primary-dark text-light text-xs font-semibold rounded-xl transition inline-flex items-center gap-1.5">
                <span>{t("Open Applicant Portal")}</span>
                <FiArrowRight className="w-3.5 h-3.5"/>
              </Link>
            </div>
          </motion.div>)}

        {admitCard && (<motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-primary/10 border border-primary/25 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-fg">
                <FiCheckCircle className="text-primary w-4 h-4"/>
                <span>{t("Admit Card Verified & Ready for Examination")}</span>
                {activeTemplate?.name && (<span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/15 text-primary">
                    {t("Layout")}{":"}{' '}{activeTemplate.name}
                  </span>)}
              </div>

              <div className="flex items-center gap-2">
                {compiledHtml && (<div className="flex items-center gap-1 bg-surface p-0.5 rounded-lg border border-primary/30 text-xs">
                    <button type="button" onClick={() => setViewMode('template')} className={`px-2.5 py-1 rounded text-[11px] font-medium transition cursor-pointer ${viewMode === 'template'
                    ? 'bg-primary text-light font-semibold'
                    : 'text-fg-muted text-fg hover:text-primary'}`}>
                      {t("Template Design")}</button>
                    <button type="button" onClick={() => setViewMode('classic')} className={`px-2.5 py-1 rounded text-[11px] font-medium transition cursor-pointer ${viewMode === 'classic'
                    ? 'bg-primary text-light font-semibold'
                    : 'text-fg-muted text-fg hover:text-primary'}`}>
                      {t("Classic Grid")}</button>
                  </div>)}
                <button onClick={handlePrint} className="px-4 py-2 bg-primary hover:bg-primary-dark text-light text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer">
                  <FiPrinter className="w-3.5 h-3.5"/>
                  <span>{t("Print / Save PDF")}</span>
                </button>
              </div>
            </div>

            {viewMode === 'template' && compiledHtml ? (<div id="admit-card-printable" className="bg-surface text-fg border border-border rounded-xl p-4 print:border-none print:shadow-none print:p-0 print:m-0 flex justify-center">
                <div className="w-full max-w-[800px] overflow-hidden" dangerouslySetInnerHTML={{ __html: compiledHtml }}/>
              </div>) : (<div id="admit-card-printable" className="bg-surface text-fg border-2 border-border rounded-xl p-8 space-y-6 print:border-none print:shadow-none print:p-0 print:m-0">
              <div className="flex items-center justify-between border-b-2 border-border pb-4">
                <div className="flex items-center gap-4">
                  {admitCard.institution?.logo_url ? (<Image src={admitCard.institution.logo_url} alt="Logo" width={64} height={64} className="w-16 h-16 object-contain rounded-lg border border-border p-1"/>) : (<div className="w-16 h-16 bg-primary text-light rounded-lg flex items-center justify-center font-serif font-bold text-2xl">
                      {admitCard.institution?.name ? admitCard.institution.name.charAt(0) : 'I'}
                    </div>)}
                  <div>
                    <h2 className="text-xl font-bold uppercase tracking-tight text-fg">
                      {admitCard.institution?.name || 'Educational Institution'}
                    </h2>
                    <p className="text-xs text-fg-muted max-w-md">
                      {admitCard.institution?.address || 'Main Campus'}
                    </p>
                    <p className="text-[10px] text-fg-subtle font-mono mt-0.5">
                      {t("Phone")}{":"}{' '}{admitCard.institution?.phone || 'N/A'} {t("&bull; Email")}{":"}{' '}{admitCard.institution?.email || 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <div className="inline-block px-3 py-1 bg-primary text-light text-[11px] font-bold uppercase tracking-wider rounded">
                    {t("ADMIT CARD")}</div>
                  <p className="text-[10px] text-fg-subtle font-mono mt-1">
                    {t("Admission Intake")}</p>
                </div>
              </div>

              <div className="bg-surface-muted p-2.5 rounded text-center border border-border">
                <span className="text-xs font-bold uppercase tracking-wide text-fg">
                  {admitCard.admission?.title} {t("&bull; Class")}{":"}{' '}{admitCard.admission?.class_name || 'General'}
                  {admitCard.admission?.session_name ? ` (${admitCard.admission?.session_name})` : ''}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-4 items-start">
                <div className="col-span-9 space-y-3">
                  <table className="w-full text-xs text-left">
                    <tbody className="divide-y divide-border">
                      <tr>
                        <td className="py-1.5 font-bold text-fg-subtle w-36">{t("Exam Roll No")}{":"}</td>
                        <td className="py-1.5 font-mono font-bold text-base text-primary">
                          {admitCard.applicant?.exam_roll || admitCard.applicant?.roll_no || 'TBA'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-bold text-fg-subtle">{t("Application Tracking")}{":"}</td>
                        <td className="py-1.5 font-mono font-semibold text-fg">
                          {admitCard.applicant?.application_no}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-bold text-fg-subtle">{t("Candidate Name")}{":"}</td>
                        <td className="py-1.5 font-bold text-fg uppercase">
                          {admitCard.applicant?.applicant_name}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-bold text-fg-subtle">{t("Father's Name")}{":"}</td>
                        <td className="py-1.5 text-fg">
                          {admitCard.applicant?.father_name || 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-bold text-fg-subtle">{t("Mother's Name")}{":"}</td>
                        <td className="py-1.5 text-fg">
                          {admitCard.applicant?.mother_name || 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-bold text-fg-subtle">{t("Date of Birth & Gender")}{":"}</td>
                        <td className="py-1.5 text-fg font-mono">
                          {admitCard.applicant?.date_of_birth ? new Date(admitCard.applicant.date_of_birth).toLocaleDateString() : 'N/A'} {t("&bull")}{";"}{' '}{admitCard.applicant?.gender || 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-bold text-fg-subtle">{t("Candidate Contact")}{":"}</td>
                        <td className="py-1.5 font-mono text-fg">
                          {admitCard.applicant?.phone} {t("&bull")}{";"}{' '}{admitCard.applicant?.email}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="col-span-3 flex flex-col items-center gap-2">
                  <div className="w-28 h-28 border-2 border-border rounded bg-surface-muted overflow-hidden flex items-center justify-center">
                    {admitCard.applicant?.photo_url ? (<Image src={admitCard.applicant.photo_url} alt="Candidate Photo" width={112} height={112} className="w-full h-full object-cover"/>) : (<span className="text-[10px] text-fg-subtle text-center px-1">
                        {t("Candidate Photo")}</span>)}
                  </div>

                  <div className="w-28 h-10 border border-border rounded bg-bg-subtle overflow-hidden flex items-center justify-center">
                    {admitCard.applicant?.signature_url ? (<Image src={admitCard.applicant.signature_url} alt="Signature" width={112} height={40} className="w-full h-full object-contain"/>) : (<span className="text-[9px] text-fg-subtle">
                        {t("Candidate Signature")}</span>)}
                  </div>
                  <span className="text-[9px] text-fg-subtle">{t("Candidate Signature")}</span>
                </div>
              </div>

              <div className="bg-bg-subtle border border-border rounded p-4 space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="flex items-start gap-2">
                    <FiCalendar className="w-4 h-4 text-primary mt-0.5 shrink-0"/>
                    <div>
                      <span className="font-bold text-fg-muted block">{t("Exam Date & Time")}{":"}</span>
                      <span className="font-mono text-fg font-semibold">
                        {admitCard.exam?.exam_date ? new Date(admitCard.exam.exam_date).toLocaleString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                }) : 'Will be notified via SMS/Portal'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <FiMapPin className="w-4 h-4 text-primary mt-0.5 shrink-0"/>
                    <div>
                      <span className="font-bold text-fg-muted block">{t("Examination Venue")}{":"}</span>
                      <span className="text-fg font-medium">
                        {admitCard.exam?.venue || 'Main Institutional Campus'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {Array.isArray(admitCard.exam?.subjects) && admitCard.exam.subjects.length > 0 && (<div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                    {t("Subject Marks Breakdown & Duration")}</span>
                  <table className="w-full text-xs text-left border border-border">
                    <thead className="bg-surface-muted text-fg-muted uppercase text-[10px] font-bold">
                      <tr>
                        <th className="py-2 px-3 border-r border-border">#</th>
                        <th className="py-2 px-3 border-r border-border">{t("Subject Title")}</th>
                        <th className="py-2 px-3 border-r border-border text-center">{t("Full Marks")}</th>
                        <th className="py-2 px-3 text-center">{t("Duration")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {admitCard.exam.subjects.map((sub: any, idx: any) => (<tr key={sub.id || idx}>
                          <td className="py-1.5 px-3 border-r border-border font-mono">{idx + 1}</td>
                          <td className="py-1.5 px-3 border-r border-border font-semibold">{sub.title}</td>
                          <td className="py-1.5 px-3 border-r border-border text-center font-mono font-bold">{sub.mark}</td>
                          <td className="py-1.5 px-3 text-center font-mono">{sub.time || '1 hour'}</td>
                        </tr>))}
                    </tbody>
                  </table>
                </div>)}

              <div className="border-t border-border pt-3 text-[10px] text-fg-muted space-y-1">
                <span className="font-bold text-fg uppercase block">{t("Important Instructions")}{":"}</span>
                <p className="leading-relaxed">
                  {admitCard.exam?.instructions ||
                    '1. Candidate must bring a printed copy of this admit card to the examination venue. 2. Please arrive at least 30 minutes prior to exam commencement. 3. Cellular devices, programmable calculators, and notes are strictly prohibited inside the hall. 4. Preserve this admit card for intake and enrollment procedures.'}
                </p>
              </div>

              <div className="pt-8 flex justify-between items-end text-xs">
                <div className="text-center">
                  <div className="w-40 border-t border-border pt-1 text-[10px] font-medium text-fg-muted">
                    {t("Candidate Signature")}</div>
                </div>

                <div className="text-center">
                  <div className="w-40 border-t border-border pt-1 text-[10px] font-bold text-fg uppercase">
                    {t("Authorized Controller of Exams")}</div>
                </div>
              </div>
            </div>)}
          </motion.div>)}
      </div>
    </div>);
}
export default function AdmissionAdmitCardPage() {
    return (<Suspense fallback={<div className="w-full min-h-screen flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"/>
        </div>}>
      <AdmitCardContent />
    </Suspense>);
}
