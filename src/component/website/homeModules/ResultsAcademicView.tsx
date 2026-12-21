'use client';
import React, { useState, useEffect, useContext, Suspense } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { printSingleMarkSheet } from 'src/lib/receipts/singleMarkSheet';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { FiBookOpen, FiPrinter, FiUser, FiAward, FiSearch, FiCheckCircle } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
function AcademicResultsContent() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useContext<any>(TenantWebsiteContext) || {};
    const [regNo, setRegNo] = useState<any>('');
    const [selectedExamId, setSelectedExamId] = useState<any>('');
    const [publishedExams, setPublishedExams] = useState<any>([]);
    const [loading, setLoading] = useState<any>(false);
    const [data, setData] = useState<any>(null);
    const [hasSearched, setHasSearched] = useState<any>(false);
    useEffect(() => {
        const loadExams = async () => {
            try {
                const endpoint = getApiEndpoint ? getApiEndpoint('home/public/results') : '/api/home/public/results';
                const res = await fetch(endpoint);
                const resData = await res.json();
                const exams = resData?.paylod?.publishedExams || resData?.payload?.publishedExams || [];
                if (res.ok && resData.success && exams.length > 0) {
                    setPublishedExams(exams);
                    setSelectedExamId(exams[0].id.toString());
                }
            }
            catch (err: any) {
                console.error('Error loading published exams:', err);
            }
        };
        loadExams();
    }, [getApiEndpoint]);
    const fetchResults = async (targetRegNo: any, targetExamId: any = '') => {
        if (!targetRegNo.trim()) {
            toast.error('Please enter a student registration number.');
            return;
        }
        setLoading(true);
        setHasSearched(true);
        try {
            const examToUse = targetExamId || selectedExamId;
            const endpoint = getApiEndpoint ? getApiEndpoint('home/public/results') : '/api/home/public/results';
            let url = `${endpoint}?reg_no=${encodeURIComponent(targetRegNo.trim())}`;
            if (examToUse) {
                url += `&exam_id=${examToUse}`;
            }
            const res = await fetch(url);
            const resData = await res.json();
            const payload = resData?.paylod || resData?.payload;
            if (res.ok && resData.success && payload?.student) {
                setData(payload);
                if (payload?.publishedExams) {
                    setPublishedExams(payload.publishedExams);
                }
                if (payload?.selectedResult?.exam?.id) {
                    setSelectedExamId(payload.selectedResult.exam.id.toString());
                }
            }
            else {
                setData(null);
                toast.error(resData.error || resData.message || 'Result not found for this registration number.');
            }
        }
        catch {
            setData(null);
            toast.error('An error occurred while fetching examination results.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchResults(regNo, selectedExamId);
    };
    const handleExamChange = (e: any) => {
        const newExamId = e.target.value;
        setSelectedExamId(newExamId);
        if (regNo.trim()) {
            fetchResults(regNo, newExamId);
        }
    };
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors overflow-hidden">
      <div className="w-full max-w-5xl mx-auto space-y-8 sm:space-y-10">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
          <div className="flex items-center gap-2">
            <Link href="/results" className="text-xs font-semibold text-fg-subtle hover:text-primary transition">
              {t("Results Hub")}</Link>
            <span className="text-fg-muted">/</span>
            <span className="text-xs font-semibold text-primary">{t("Academic Results")}</span>
          </div>

          <div className="inline-flex rounded-xl bg-surface-muted bg-surface-hover p-1 text-xs">
            <Link href="/results/admission" className="px-3.5 py-1.5 rounded-lg text-fg-muted text-fg-subtle hover:text-fg transition font-medium">
              {t("Admission Results")}</Link>
            <span className="px-3.5 py-1.5 rounded-lg bg-surface font-semibold text-primary">
              {t("Academic Results")}</span>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="flex flex-col items-start gap-2 border-b border-border pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-widest uppercase bg-primary/10 text-primary border border-primary/20">
            <FiBookOpen className="w-3.5 h-3.5"/> {t("Examination Registry")}</div>
          <h1 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-fg tracking-tight">
            {t("Academic Examination Results")}</h1>
          <p className="text-sm sm:text-base text-fg-muted text-fg-subtle max-w-2xl font-light">
            {t("Search individual student academic transcripts, subject performance breakdowns, and print official marksheet documentation.")}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1 }} className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-6 sm:p-8 rounded-3xl">
          <form onSubmit={handleSearchSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-1.5">
                  {t("Student Registration Number")}{" *"}</label>
                <input type="text" required value={regNo} onChange={(e: any) => setRegNo(e.target.value)} className="input-style w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-mono"/>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-1.5">
                  {t("Examination Term")}{" *"}</label>
                <select value={selectedExamId} onChange={handleExamChange} className="input-style w-full px-4 py-2.5 text-sm rounded-xl border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer">
                  {publishedExams.length === 0 ? (<option value="">{t("No Published Exams Available")}</option>) : (publishedExams.map((ex: any) => (<option key={ex.id} value={ex.id}>
                        {ex.name} {ex.class_name ? `(${ex.class_name})` : ex.term ? `(${ex.term})` : ''}
                      </option>)))}
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={loading} className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-light rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-60 flex items-center gap-2">
                <FiSearch className="w-4 h-4"/>
                <span>{loading ? 'Searching Records...' : 'Query Student Record'}</span>
              </motion.button>
            </div>
          </form>
        </motion.div>

        {loading ? (<div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-12 rounded-3xl text-center">
            <span className="text-sm font-medium text-fg-subtle animate-pulse">
              {t("Compiling individual student evaluation record...")}</span>
          </div>) : data?.student ? (<div className="space-y-6 sm:space-y-8">
            
            <div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">
                  {t("Verified Student Dossier")}</span>
                <h2 className="font-serif text-2xl sm:text-3xl font-normal text-fg">
                  {data.student.name}
                </h2>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs sm:text-sm text-fg-muted text-fg-subtle mt-2">
                  <span>{t("Reg")}{":"}{' '}<strong className="text-fg font-mono font-medium">{data.student.registration_number || data.student.registration_no}</strong></span>
                  <span>{t("Class")}{":"}{' '}<strong className="text-fg font-medium">{data.student.class_name}</strong> {data.student.section_name ? `(${data.student.section_name})` : ''}</span>
                  <span>{t("Roll")}{":"}{' '}<strong className="text-fg font-mono font-medium">{data.student.roll || data.student.roll_no || 'N/A'}</strong></span>
                  {data.student.session_name && <span>{t("Session")}{":"}{' '}<strong className="text-fg font-medium">{data.student.session_name}</strong></span>}
                </div>
              </div>

              {data.selectedResult && (<button onClick={() => printSingleMarkSheet({
                    student: data.student,
                    exam: data.selectedResult.exam,
                    result: data.selectedResult.result,
                    marks: data.selectedResult.marks || []
                })} className="px-5 py-2.5 bg-primary hover:bg-primary-dark hover:bg-surface text-light text-fg rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer shrink-0 flex items-center gap-2">
                  <FiPrinter className="w-4 h-4"/>
                  <span>{t("Print Official Marksheet")}</span>
                </button>)}
            </div>

            {data.selectedResult?.result && (<div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-4 sm:p-5 rounded-2xl">
                  <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">
                    {t("Total Marks")}</span>
                  <span className="font-serif text-2xl font-normal text-fg mt-1 block">
                    {data.selectedResult.result.total_marks || data.selectedResult.result.obtained_marks || 0}
                  </span>
                </div>

                <div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-4 sm:p-5 rounded-2xl">
                  <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">
                    {t("GPA Score")}</span>
                  <span className="font-serif text-2xl font-normal text-primary mt-1 block">
                    {Number(data.selectedResult.result.gpa || 0).toFixed(2)}
                  </span>
                </div>

                <div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-4 sm:p-5 rounded-2xl">
                  <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">
                    {t("Letter Grade")}</span>
                  <span className="font-serif text-2xl font-normal text-fg mt-1 block">
                    {data.selectedResult.result.grade || data.selectedResult.result.grade_name || 'F'}
                  </span>
                </div>

                <div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-4 sm:p-5 rounded-2xl">
                  <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">
                    {t("Merit Position")}</span>
                  <span className="font-serif text-2xl font-normal text-fg mt-1 block">
                    {data.selectedResult.result.merit_rank ? `#${data.selectedResult.result.merit_rank}` : '—'}
                  </span>
                </div>

                <div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-4 sm:p-5 rounded-2xl col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">
                    {t("Result Status")}</span>
                  <span className="mt-1.5 block">
                    {data.selectedResult.result.status === 'Pass' || data.selectedResult.result.result_status === 'passed' || Number(data.selectedResult.result.gpa) >= 2 ? (<span className="inline-flex items-center text-xs font-semibold text-secondary bg-secondary border border-secondary-border px-2.5 py-0.5 rounded-full">
                        {t("PASSED")}</span>) : (<span className="inline-flex items-center text-xs font-semibold text-primary border border-primary-border bg-primary px-2.5 py-0.5 rounded-full">
                        {t("FAILED")}</span>)}
                  </span>
                </div>
              </div>)}

            <div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border rounded-3xl overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-border flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg font-normal text-fg">
                    {t("Individual Subject Performance")}</h3>
                  <p className="text-xs text-fg-subtle mt-0.5">
                    {t("Official score breakdown for")}{' '}{data.selectedResult?.exam?.name || 'Selected Term Exam'}
                  </p>
                </div>
                {data.selectedResult?.marks && (<span className="text-xs font-mono text-fg-subtle">
                    {data.selectedResult.marks.length} {t("Subjects Evaluated")}</span>)}
              </div>

              {!data.selectedResult?.marks || data.selectedResult.marks.length === 0 ? (<div className="p-8 text-center text-xs sm:text-sm text-fg-subtle">
                  {t("No individual subject scores recorded for this evaluation.")}</div>) : (<div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-border bg-bg-subtle bg-surface-hover text-fg-subtle">
                        <th className="px-5 py-3 font-semibold uppercase tracking-wider text-[11px]">{t("Subject")}</th>
                        <th className="px-5 py-3 font-semibold uppercase tracking-wider text-[11px] text-center">{t("Code")}</th>
                        <th className="px-5 py-3 font-semibold uppercase tracking-wider text-[11px] text-right">{t("Full Marks")}</th>
                        <th className="px-5 py-3 font-semibold uppercase tracking-wider text-[11px] text-right">{t("Marks Obtained")}</th>
                        <th className="px-5 py-3 font-semibold uppercase tracking-wider text-[11px] text-center">{t("Grade")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-fg">
                      {data.selectedResult.marks.map((m: any) => (<tr key={m.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                          <td className="px-5 py-3.5 font-medium text-fg">{m.subject_name}</td>
                          <td className="px-5 py-3.5 text-center text-fg-subtle font-mono">{m.subject_code || '—'}</td>
                          <td className="px-5 py-3.5 text-right font-mono">{parseFloat(m.total_marks || m.full_marks || 100).toFixed(0)}</td>
                          <td className="px-5 py-3.5 text-right font-mono font-bold text-fg">{parseFloat(m.marks_obtained || 0).toFixed(2)}</td>
                          <td className="px-5 py-3.5 text-center">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${(m.letter_grade || m.grade_name) === 'F'
                        ? 'bg-primary text-primary border border-primary-border'
                        : 'bg-primary/10 text-primary border border-primary/20'}`}>
                              {m.letter_grade || m.grade_name || 'F'}
                            </span>
                          </td>
                        </tr>))}
                    </tbody>
                  </table>
                </div>)}
            </div>

          </div>) : hasSearched ? (<div className="bg-surface/80 bg-surface backdrop-blur-xs border border-border p-12 rounded-3xl text-center space-y-2">
            <h3 className="font-serif text-lg text-fg">{t("No Published Examination Records")}</h3>
            <p className="text-xs sm:text-sm text-fg-subtle mt-1 max-w-md mx-auto font-light">
              {t("No examination marks have been published for registration number")}{" \""}{regNo}&quot;.
            </p>
          </div>) : null}

      </div>
    </div>);
}
export default function AcademicResultsPage() {
    return (<Suspense fallback={<div className="p-16 text-center text-xs text-fg-subtle">Loading Academic Results...</div>}>
      <AcademicResultsContent />
    </Suspense>);
}
