'use client';
import React, { useState, useEffect, useContext, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { FiFileText, FiCalendar, FiUsers, FiAward, FiArrowRight, FiCheckCircle, FiPlus, FiChevronDown, FiChevronUp, FiClock, FiMapPin, FiSearch, FiFilter, FiAlertCircle, FiBookOpen } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function AdmissionPortalPage() {
  const { t } = useTranslation('common');
    const { tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [circulars, setCirculars] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchQuery, setSearchQuery] = useState<any>('');
    const [methodFilter, setMethodFilter] = useState<any>('all');
    const [expandedDescriptions, setExpandedDescriptions] = useState<any>({});
    useEffect(() => {
        const fetchActiveCirculars = async () => {
            try {
                const endpoint = getApiEndpoint ? getApiEndpoint('home/admissions/apply') : '/api/home/admissions/apply';
                const res = await fetch(endpoint);
                if (!res.ok) {
                    throw new Error(`Server returned ${res.status}`);
                }
                const data = await res.json();
                if (data.success && data.circulars) {
                    setCirculars(data.circulars);
                }
            }
            catch (err: any) {
                console.error('Failed to load active circulars:', err);
            }
            finally {
                setLoading(false);
            }
        };
        fetchActiveCirculars();
    }, [getApiEndpoint]);
    const toggleDescription = (id: any) => {
        setExpandedDescriptions((prev: any) => ({
            ...prev,
            [id]: !prev[id]
        }));
    };
    const filteredCirculars = useMemo(() => {
        return circulars.filter((circ: any) => {
            if (methodFilter !== 'all' && circ.selection_method !== methodFilter) {
                return false;
            }
            if (searchQuery.trim()) {
                const query = searchQuery.toLowerCase();
                const titleMatch = circ.title?.toLowerCase().includes(query);
                const classMatch = circ.class_name?.toLowerCase().includes(query);
                const deptMatch = circ.department_name?.toLowerCase().includes(query);
                const sessionMatch = circ.session_name?.toLowerCase().includes(query);
                if (!titleMatch && !classMatch && !deptMatch && !sessionMatch) {
                    return false;
                }
            }
            return true;
        });
    }, [circulars, methodFilter, searchQuery]);
    return (<div className="w-full min-h-screen bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8 space-y-8 transition-colors max-w-6xl mx-auto overflow-hidden">
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="w-full border-b border-border pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>

          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-fg tracking-tight mt-2">
            {t("Intake Circulars & Direct Applications")}</h1>
          <p className="text-xs sm:text-sm text-fg-muted text-fg-subtle mt-2 max-w-2xl leading-relaxed">
            {t("Explore official enrollment circulars, review guidelines & exam requirements, pay fees online, and check published merit rankings.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
            <Link href={tenantUrl('/applicant')} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-secondary/30 bg-secondary/10 text-secondary hover:bg-secondary/15 text-xs font-semibold transition-all">
              {t("Applicant Portal")}</Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
            <Link href={tenantUrl('/admission/admit-card')} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-surface text-fg hover:border-primary/50 hover:text-primary text-xs font-semibold transition-all">
              <FiFileText className="w-3.5 h-3.5 text-primary"/> {t("Download Admit Card")}</Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
            <Link href={tenantUrl('/admission/results')} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-surface text-fg hover:border-primary/50 hover:text-primary text-xs font-semibold transition-all">
              <FiAward className="w-3.5 h-3.5 text-primary"/> {t("Check Merit Results")}</Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
            <Link href={tenantUrl('/admission/apply')} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition-all hover:shadow-primary/20">
              <FiPlus className="w-3.5 h-3.5"/> {t("Apply for Admission")}</Link>
          </motion.div>
        </div>
      </motion.div>

      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-1 items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1">
            <FiSearch className="w-4 h-4 text-fg-subtle absolute left-3.5 top-1/2 -translate-y-1/2"/>
            <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="input-style w-full text-xs pl-10 pr-3 py-2"/>
          </div>

          <div className="flex items-center gap-2">
            <FiFilter className="w-4 h-4 text-fg-subtle hidden sm:block"/>
            <select value={methodFilter} onChange={(e: any) => setMethodFilter(e.target.value)} className="input-style text-xs px-3 py-2 cursor-pointer">
              <option value="all">{t("All Methods")}</option>
              <option value="exam">{t("Exam Based")}</option>
              <option value="merit">{t("Merit Based")}</option>
              <option value="manual">{t("Direct Review")}</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end text-xs text-fg-subtle">
          <span>{t("Showing")}{' '}<strong>{filteredCirculars.length}</strong> {t("circulars")}</span>
          {(searchQuery || methodFilter !== 'all') && (<button onClick={() => {
                setSearchQuery('');
                setMethodFilter('all');
            }} className="text-xs text-primary hover:underline font-medium cursor-pointer">
              {t("Reset filters")}</button>)}
        </div>
      </div>

      <div className="space-y-6">
        {loading ? (<div className="space-y-4">
            {[1, 2, 3].map((i: any) => (<div key={i} className="bg-surface border border-border rounded-2xl p-6 animate-pulse space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-24 h-5 bg-surface-muted bg-surface-hover rounded-full"/>
                  <div className="w-32 h-5 bg-surface-muted bg-surface-hover rounded-full"/>
                </div>
                <div className="w-3/4 h-6 bg-surface-muted bg-surface-hover rounded-lg"/>
                <div className="w-full h-12 bg-surface-muted bg-surface-hover rounded-xl"/>
              </div>))}
          </div>) : filteredCirculars.length > 0 ? (<div className="space-y-6">
            {filteredCirculars.map((circ: any) => {
                const isExam = circ.selection_method === 'exam';
                const isMerit = circ.selection_method === 'merit';
                const isExpanded = Boolean(expandedDescriptions[circ.id]);
                return (<div key={circ.id} className="bg-surface border border-border rounded-2xl p-6 hover:border-primary/40 hover:shadow-primary/5 hover:-translate-y-0.5 transition-all duration-300 flex flex-col space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 uppercase tracking-wider">
                        {isExam ? 'Exam Based Admission' : isMerit ? 'Merit Based (GPA)' : 'Direct Review'}
                      </span>

                      <span className="text-xs font-semibold text-fg bg-surface-muted bg-surface-hover px-3 py-1 rounded-full">
                        {circ.class_name || 'All Classes'}
                      </span>

                      <span className="text-xs text-fg-subtle font-mono">
                        {t("Session")}{":"}{' '}<strong>{circ.session_name || '2026-2027'}</strong>
                      </span>

                      {circ.department_name && (<span className="text-xs text-fg-muted text-fg-subtle bg-bg-subtle bg-surface-hover px-2.5 py-0.5 rounded-full border border-border">
                          {circ.department_name}
                        </span>)}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${circ.status === 'open'
                        ? 'bg-primary/15 text-primary border border-primary/30'
                        : circ.status === 'upcoming'
                            ? 'bg-surface-muted bg-surface-hover text-fg-muted border border-border'
                            : 'bg-surface-muted text-fg-muted bg-surface-hover text-fg-subtle border border-border'}`}>
                        {circ.status === 'open' ? 'Open for Admission' : circ.status || 'Active'}
                      </span>
                      <span className="text-[11px] text-fg-subtle font-mono">#{circ.id}</span>
                    </div>
                  </div>

                  <div>
                    <h2 className="font-serif text-lg sm:text-xl font-semibold text-fg leading-tight">
                      {circ.title}
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3.5 px-4 bg-bg-subtle dark:bg-surface-muted/60 rounded-xl border border-border text-xs">
                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-fg-subtle flex items-center gap-1">
                        <FiCalendar className="w-3 h-3 text-primary"/> {t("Application Deadline")}</span>
                      <span className="font-semibold text-fg block">
                        {circ.end_date ? new Date(circ.end_date).toLocaleDateString() : 'Rolling'}
                      </span>
                      <span className="text-[10px] text-fg-subtle">
                        {t("From")}{":"}{' '}{circ.start_date ? new Date(circ.start_date).toLocaleDateString() : 'Open'}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-fg-subtle flex items-center gap-1">
                        <FiUsers className="w-3 h-3 text-primary"/> {t("Seats & Age")}</span>
                      <span className="font-semibold text-fg block font-mono">
                        {circ.capacity || circ.class_max_seats || 'Open'} {t("Seats")}</span>
                      <span className="text-[10px] text-fg-subtle">
                        {t("Age")}{":"}{' '}{circ.min_age !== null && circ.max_age !== null ? `${circ.min_age} - ${circ.max_age} yrs` : 'All ages'}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-fg-subtle flex items-center gap-1">
                        <FiClock className="w-3 h-3 text-primary"/> {isExam ? 'Exam Date' : 'Results Published'}
                      </span>
                      <span className="font-semibold text-fg block">
                        {isExam && circ.admission_exam_date
                        ? new Date(circ.admission_exam_date).toLocaleDateString()
                        : circ.result_date
                            ? new Date(circ.result_date).toLocaleDateString()
                            : 'To be announced'}
                      </span>
                      {isExam && circ.admission_admit_publish_date && (<span className="text-[10px] text-primary font-medium">
                          {t("Admit Card")}{":"}{' '}{new Date(circ.admission_admit_publish_date).toLocaleDateString()}
                        </span>)}
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-fg-subtle flex items-center gap-1">
                        <FiAward className="w-3 h-3 text-primary"/> {t("Prerequisite")}</span>
                      <span className="font-semibold text-fg block truncate">
                        {circ.last_class && circ.last_class !== 'N/A' ? circ.last_class : 'None specified'}
                      </span>
                      {circ.last_class_grade ? (<span className="text-[10px] text-primary font-mono font-medium">
                          {t("Min GPA")}{":"}{' '}{circ.last_class_grade}
                        </span>) : (<span className="text-[10px] text-fg-subtle">{t("Open to all backgrounds")}</span>)}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs text-fg-subtle font-medium">{t("Application Fee")}{":"}</span>
                      <span className="text-lg font-bold font-mono text-fg">
                        ৳{parseFloat(circ.fee_amount || 0).toFixed(2)}
                      </span>
                      <span className="text-xs font-semibold text-primary">
                        {circ.fee_currency || 'BDT'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => toggleDescription(circ.id)} className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${isExpanded
                        ? 'bg-primary/10 border-primary/30 text-primary'
                        : 'bg-surface bg-surface-hover border-border hover:border-primary/50 text-fg-muted text-fg'}`}>
                        {isExpanded ? (<>
                            <FiChevronUp className="w-3.5 h-3.5"/>
                            <span>{t("Hide Description")}</span>
                          </>) : (<>
                            <FiChevronDown className="w-3.5 h-3.5"/>
                            <span>{t("Show Description")}</span>
                          </>)}
                      </button>

                      <Link href={tenantUrl(`/admission/apply?admission_id=${circ.id}`)} className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold hover:shadow-primary/20 transition-all hover:-translate-y-0.5">
                        <span>{t("Apply Now")}</span>
                        <FiArrowRight className="w-3.5 h-3.5"/>
                      </Link>
                    </div>
                  </div>

                  {isExpanded && (<div className="pt-4 border-t border-border space-y-4 transition-all">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-fg flex items-center gap-1.5">
                          <FiFileText className="w-4 h-4 text-primary"/>
                          {t("Official Circular Description & Admission Guidelines")}</span>
                        <span className="text-[10px] text-fg-subtle font-mono">{t("Tiptap Formatted")}</span>
                      </div>

                      {circ.description ? (<div className="prose prose-sm dark:prose-invert max-w-none text-fg text-xs sm:text-sm leading-relaxed [&_p]:mb-2.5 [&_h1]:text-base [&_h1]:font-bold [&_h1]:mb-2 [&_h2]:text-sm [&_h2]:font-bold [&_h2]:mb-2 [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-2.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-2.5 [&_li]:mb-1 [&_strong]:font-bold [&_strong]:text-fg dark:[&_strong]:text-light [&_a]:text-primary [&_a]:underline bg-bg-subtle bg-surface p-5 rounded-2xl border border-border shadow-inner" dangerouslySetInnerHTML={{ __html: circ.description }}/>) : (<div className="text-xs italic text-fg-subtle bg-bg-subtle bg-surface p-4 rounded-xl border border-border flex items-center gap-2">
                          <FiAlertCircle className="w-4 h-4 text-fg-subtle"/>
                          <span>{t("No extended written description or syllabus guidelines were attached to this circular.")}</span>
                        </div>)}

                      {isExam && (<div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-primary uppercase tracking-wider flex items-center gap-1.5">
                              <FiClock className="w-3.5 h-3.5"/>
                              {t("Admission Exam Details & Subject Marks Breakdown")}</span>
                            {circ.exam_venue && (<span className="text-xs text-fg-muted text-fg-subtle font-medium flex items-center gap-1">
                                <FiMapPin className="w-3.5 h-3.5 text-primary"/>
                                {circ.exam_venue}
                              </span>)}
                          </div>

                          {Array.isArray(circ.exam_subjects) && circ.exam_subjects.length > 0 ? (<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                              {circ.exam_subjects.map((sub: any, sIdx: any) => (<div key={sIdx} className="bg-surface border border-border rounded-xl p-3 flex items-center justify-between text-xs">
                                  <span className="font-semibold text-fg">{sub.title}</span>
                                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-primary">
                                    <span className="font-bold">{sub.mark} {t("marks")}</span>
                                    <span>{t("&bull")}{";"}</span>
                                    <span>{sub.time}</span>
                                  </div>
                                </div>))}
                            </div>) : (<p className="text-xs text-fg-subtle italic">
                              {t("Subject marks distribution will be published along with the admit cards.")}</p>)}

                          {circ.exam_instructions && (<p className="text-xs text-fg-muted text-fg-subtle mt-2 pt-2 border-t border-primary/10">
                              <strong className="text-fg">{t("Exam Hall Instructions")}{":"}</strong> {circ.exam_instructions}
                            </p>)}
                        </div>)}
                    </div>)}
                </div>);
            })}
          </div>) : (<div className="bg-surface border border-border rounded-2xl p-12 text-center space-y-3">
            <h3 className="font-serif text-base font-semibold text-fg">
              {t("No matching admission circulars found")}</h3>
            <p className="text-fg-subtle text-xs sm:text-sm max-w-sm mx-auto">
              {searchQuery || methodFilter !== 'all'
                ? 'Try adjusting your search query or selection method filter.'
                : 'Institutional circulars will be published here once announced by academic administration.'}
            </p>
          </div>)}
      </div>
    </div>);
}
