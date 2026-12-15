'use client';
import React, { useState, useEffect, useMemo, Suspense, useCallback } from 'react';
import { useSearchParams, useParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const DEFAULT_ACADEMIC_CONFIG = {
    use_department: false,
    use_session: true,
    use_class: true,
    use_section: true,
    labels: {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
        section: 'Section',
    },
};
function ApplicantsContent() {
  const { t } = useTranslation('common');
    const searchParams = useSearchParams();
    const params: any = useParams();
    const { tenantUrl } = useTenantWebsite();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const initialCircularId = searchParams.get('circular_id') || '';
    const [applicants, setApplicants] = useState<any>([]);
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [loading, setLoading] = useState<any>(true);
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [selectedCircularId, setSelectedCircularId] = useState<any>(initialCircularId);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [appliedSearch, setAppliedSearch] = useState<any>('');
    const [statusCounts, setStatusCounts] = useState<any>({
        all: 0,
        incomplete: 0,
        unpaid: 0,
        paid: 0,
        completed: 0,
        selected: 0,
        rejected: 0,
        enrolled: 0
    });
    const [actionLoadingId, setActionLoadingId] = useState<any>(null);
    const [issuingAdmitCards, setIssuingAdmitCards] = useState<any>(false);
    const [publishing, setPublishing] = useState<any>(false);
    const [editingScoreId, setEditingScoreId] = useState<any>(null);
    const [scoreInput, setScoreInput] = useState<any>('');
    const [rankInput, setRankInput] = useState<any>('');
    const [sortBy, setSortBy] = useState<any>('created_at');
    useEffect(() => {
        fetch(`${apiBase}/staff/panel/admissions`)
            .then(async (res: any) => {
            if (!res.ok)
                return { success: false };
            return res.json();
        })
            .then((data: any) => {
            if (data?.success) {
                setCirculars(data.circulars || []);
                if (data.academic_config) {
                    setAcademicConfig({
                        ...DEFAULT_ACADEMIC_CONFIG,
                        ...data.academic_config,
                        labels: { ...DEFAULT_ACADEMIC_CONFIG.labels, ...(data.academic_config.labels || {}) },
                    });
                }
                if (data.permissions) {
                    setPermissions(data.permissions);
                }
            }
        })
            .catch((err: any) => console.error('Error fetching circulars:', err));
    }, [apiBase]);
    const selectedCircular = useMemo(() => {
        return circulars.find((c: any) => String(c.id) === String(selectedCircularId)) || null;
    }, [circulars, selectedCircularId]);
    const fetchApplicants = useCallback(async (showLoader: any = false, searchOverride?: string) => {
        if (showLoader)
            setLoading(true);
        try {
            const activeSearch = searchOverride !== undefined ? searchOverride : appliedSearch;
            let url = `${apiBase}/staff/panel/admissions/applicants?status=${statusFilter}&sort_by=${sortBy}`;
            if (selectedCircularId) {
                url += `&admission_id=${selectedCircularId}`;
            }
            if (activeSearch.trim()) {
                url += `&search=${encodeURIComponent(activeSearch.trim())}`;
            }
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`Server error (${res.status})`);
            }
            const data = await res.json();
            if (data.success) {
                setApplicants(data.applicants || []);
                if (data.academic_config) {
                    setAcademicConfig({
                        ...DEFAULT_ACADEMIC_CONFIG,
                        ...data.academic_config,
                        labels: { ...DEFAULT_ACADEMIC_CONFIG.labels, ...(data.academic_config.labels || {}) },
                    });
                }
                if (data.permissions) {
                    setPermissions(data.permissions);
                }
                if (data.status_counts) {
                    setStatusCounts({
                        all: data.status_counts.all || 0,
                        incomplete: data.status_counts.incomplete || 0,
                        unpaid: data.status_counts.unpaid || 0,
                        paid: data.status_counts.paid || 0,
                        completed: data.status_counts.completed || 0,
                        selected: data.status_counts.selected || 0,
                        rejected: data.status_counts.rejected || 0,
                        enrolled: data.status_counts.enrolled || 0
                    });
                }
            }
            else {
                toast.error(data.error || 'Failed to fetch applicants.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading applicants.');
        }
        finally {
            setLoading(false);
        }
    }, [apiBase, statusFilter, selectedCircularId, appliedSearch, sortBy]);
    useEffect(() => {
        fetchApplicants(true);
    }, [fetchApplicants]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        const trimmed = searchTerm.trim();
        if (trimmed === appliedSearch) {
            fetchApplicants(true, trimmed);
        } else {
            setAppliedSearch(trimmed);
        }
    };
    const handleEvaluate = async (applicantId: any, newStatus: any) => {
        setActionLoadingId(applicantId);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/applicants`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: applicantId,
                    status: newStatus
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(`Applicant marked as ${newStatus.toUpperCase()}!`);
                fetchApplicants(true);
            }
            else {
                toast.error(data.error || `Failed to update status to ${newStatus}.`);
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Error updating applicant status.');
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const handleIssueSingleAdmitCard = async (applicantId: any) => {
        setActionLoadingId(applicantId);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/applicants`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'issue_single_admit_card',
                    id: applicantId
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Admit card issued to candidate!');
                fetchApplicants(true);
            }
            else {
                toast.error(data.error || 'Failed to issue admit card.');
            }
        }
        catch {
            toast.error('Error issuing admit card.');
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const handleIssueBulkAdmitCards = async () => {
        if (!selectedCircularId) {
            toast.error('Please select an admission circular target first.');
            return;
        }
        setIssuingAdmitCards(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/applicants`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'issue_admit_cards',
                    circular_id: selectedCircularId
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Admit cards issued successfully!');
                fetchApplicants(true);
            }
            else {
                toast.error(data.error || 'Failed to issue admit cards.');
            }
        }
        catch {
            toast.error('Error issuing bulk admit cards.');
        }
        finally {
            setIssuingAdmitCards(false);
        }
    };
    const handleSaveScore = async (applicantId: any) => {
        setActionLoadingId(applicantId);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/applicants`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: applicantId,
                    score: scoreInput ? parseFloat(scoreInput) : null,
                    merit_position: rankInput ? parseInt(rankInput, 10) : null
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Merit score and position updated!');
                setEditingScoreId(null);
                fetchApplicants(true);
            }
            else {
                toast.error(data.error || 'Failed to update score.');
            }
        }
        catch {
            toast.error('Network error updating score.');
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const labels = academicConfig.labels || DEFAULT_ACADEMIC_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Year';
    const classLabel = labels.class || 'Class';
    const formatTargetSummary = (item: any) => {
        const parts: string[] = [];
        if (academicConfig.use_department && item?.department_name) parts.push(`${deptLabel}: ${item.department_name}`);
        if (academicConfig.use_class && item?.class_name) parts.push(`${classLabel}: ${item.class_name}`);
        if (academicConfig.use_session && item?.session_name) parts.push(`${sessionLabel}: ${item.session_name}`);
        return parts.join(' • ') || item?.class_name || item?.department_name || 'General';
    };
    const handleDeleteApplicant = async (applicantId: any) => {
        setActionLoadingId(applicantId);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/applicants?id=${applicantId}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Applicant record deleted.');
                fetchApplicants(true);
            }
            else {
                toast.error(data.error || 'Failed to delete applicant.');
            }
        }
        catch {
            toast.error('Network error deleting applicant.');
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const handlePublishResults = async () => {
        if (!selectedCircularId && circulars.length > 0) {
            toast.error('Please select an admission circular target to publish results.');
            return;
        }
        const targetCircularId = selectedCircularId || circulars[0]?.id;
        if (!targetCircularId) {
            toast.error('No admission circular found to publish results.');
            return;
        }
        setPublishing(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/results/publish`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ admission_id: targetCircularId })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Results published and students enrolled successfully!');
                fetchApplicants(true);
            }
            else {
                toast.error(data.error || 'Failed to publish results.');
            }
        }
        catch {
            toast.error('Network error during result publication.');
        }
        finally {
            setPublishing(false);
        }
    };
    const handleDownloadExcel = () => {
        if (applicants.length === 0) {
            toast.error('No applicant records available to download.');
            return;
        }
        const exportRows = applicants.map((a: any) => ({
            'Application No': a.application_no,
            'Exam Roll': a.exam_roll || a.roll_no || 'N/A',
            'Applicant Name': a.applicant_name,
            'Email': a.email,
            'Phone': a.phone,
            'Gender': a.gender || 'N/A',
            'Date of Birth': a.date_of_birth ? a.date_of_birth.substring(0, 10) : 'N/A',
            'Circular': a.circular_title || 'N/A',
            'Selection Method': a.selection_method ? a.selection_method.toUpperCase() : 'MANUAL',
            ...(academicConfig.use_department ? { [deptLabel]: a.department_name || 'N/A' } : {}),
            ...(academicConfig.use_session ? { [sessionLabel]: a.session_name || 'N/A' } : {}),
            ...(academicConfig.use_class ? { [classLabel]: a.class_name || 'N/A' } : {}),
            'Father Name': a.father_name || 'N/A',
            'Father Phone': a.father_phone || 'N/A',
            'Mother Name': a.mother_name || 'N/A',
            'Guardian Name': a.guardian_name || 'N/A',
            'Present Address': a.present_address || 'N/A',
            'Permanent Address': a.permanent_address || 'N/A',
            'Last Class': a.last_class || 'N/A',
            'Last Class Grade': a.last_class_grade || a.previous_gpa || 'N/A',
            'Last Institution': a.last_institution || a.previous_school || 'N/A',
            'Payment Status': a.payment_status?.toUpperCase() || 'UNPAID',
            'Application Status': a.status?.toUpperCase() || 'PENDING',
            'Admit Card Issued': a.is_admit_card_issued ? 'YES' : 'NO',
            'Merit Score': a.score || '0.00',
            'Merit Rank': a.merit_position || 'N/A',
            'Applied Date': a.created_at ? new Date(a.created_at).toLocaleDateString() : 'N/A'
        }));
        const worksheet = XLSX.utils.json_to_sheet(exportRows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Applicants');
        XLSX.writeFile(workbook, `Admission_Applicants_${new Date().toISOString().split('T')[0]}.xlsx`);
        toast.success('Excel sheet downloaded successfully!');
    };
    const filteredApplicants = useMemo(() => {
        return applicants.filter((a: any) => {
            if (a.status === 'incomplete' || a.status === 'unpaid')
                return false;
            if (statusFilter !== 'all' && a.status !== statusFilter)
                return false;
            return true;
        });
    }, [applicants, statusFilter]);
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <Link href={tenantUrl('/staff-panel/admission-incomplete')} className="flex items-center justify-between p-3 rounded-lg border border-secondary/30 dark:border-secondary/40 bg-secondary/5 dark:bg-secondary/10 text-secondary-dark dark:text-secondary-light hover:bg-secondary/10 transition shadow-2xs group">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-secondary animate-pulse"/>
            <div>
              <p className="text-xs font-bold flex items-center gap-1.5">
                {t("Incomplete Submissions")}<span className="px-1.5 py-0.2 bg-secondary/15 dark:bg-secondary/25 rounded text-[10px] font-mono">
                  {statusCounts.incomplete}
                </span>
              </p>
              <p className="text-[11px] text-secondary/80 dark:text-secondary-light/80">
                {t("Step 1 draft drop-offs isolated strictly in /admission-incomplete")}</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-secondary dark:text-secondary-light group-hover:translate-x-0.5 transition-transform">
            {t("Manage")}{" →"}</span>
        </Link>

        <Link href={tenantUrl('/staff-panel/admission-spams')} className="flex items-center justify-between p-3 rounded-lg border border-primary/30 dark:border-primary/40 bg-primary/5 dark:bg-primary/10 text-primary-dark dark:text-primary-light hover:bg-primary/10 transition shadow-2xs group">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse"/>
            <div>
              <p className="text-xs font-bold flex items-center gap-1.5">
                Unpaid Applications (Spam)
                <span className="px-1.5 py-0.2 bg-primary/15 dark:bg-primary/25 rounded text-[10px] font-mono">
                  {statusCounts.unpaid}
                </span>
              </p>
              <p className="text-[11px] text-primary/80 dark:text-primary-light/80">
                {t("Unpaid submissions isolated strictly in /admission-spams")}</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-primary dark:text-primary-light group-hover:translate-x-0.5 transition-transform">
            {t("Review Spams")}{" →"}</span>
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <button onClick={() => setStatusFilter('all')} className={`p-2.5 rounded border text-left transition cursor-pointer ${statusFilter === 'all'
            ? 'bg-slate-100 dark:bg-slate-800 border-slate-400 dark:border-slate-600 ring-1 ring-slate-400'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}>
          <span className="text-[10px] text-slate-500 uppercase font-bold block">{t("All Completed")}</span>
          <span className="text-base font-bold text-slate-900 dark:text-white font-mono">{statusCounts.all}</span>
        </button>

        <button onClick={() => setStatusFilter('completed')} className={`p-2.5 rounded border text-left transition cursor-pointer ${statusFilter === 'completed'
            ? 'bg-primary/10 dark:bg-primary/20 border-primary/40 ring-1 ring-primary/40'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}>
          <span className="text-[10px] text-primary dark:text-primary-light uppercase font-bold block">{t("Completed")}</span>
          <span className="text-base font-bold text-primary dark:text-primary-light font-mono">{statusCounts.completed}</span>
        </button>

        <button onClick={() => setStatusFilter('selected')} className={`p-2.5 rounded border text-left transition cursor-pointer ${statusFilter === 'selected'
            ? 'bg-primary/15 dark:bg-primary/25 border-primary/50 ring-1 ring-primary'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}>
          <span className="text-[10px] text-primary-dark dark:text-primary-light uppercase font-bold block">{t("Selected")}</span>
          <span className="text-base font-bold text-primary-dark dark:text-primary-light font-mono">{statusCounts.selected}</span>
        </button>

        <button onClick={() => setStatusFilter('rejected')} className={`p-2.5 rounded border text-left transition cursor-pointer ${statusFilter === 'rejected'
            ? 'bg-secondary/10 dark:bg-secondary/20 border-secondary/40 ring-1 ring-secondary/50'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}>
          <span className="text-[10px] text-secondary dark:text-secondary-light uppercase font-bold block">{t("Rejected")}</span>
          <span className="text-base font-bold text-secondary dark:text-secondary-light font-mono">{statusCounts.rejected}</span>
        </button>

        <button onClick={() => setStatusFilter('enrolled')} className={`p-2.5 rounded border text-left transition cursor-pointer ${statusFilter === 'enrolled'
            ? 'bg-primary/10 dark:bg-primary/20 border-primary/40 ring-1 ring-primary/40'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50'}`}>
          <span className="text-[10px] text-primary dark:text-primary-light uppercase font-bold block">{t("Enrolled")}</span>
          <span className="text-base font-bold text-primary dark:text-primary-light font-mono">{statusCounts.enrolled}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1.5 flex-1 sm:w-72">
            <input type="text" placeholder={t("Search name, app no, phone...")} value={searchTerm} onChange={(e: any) => {
                const val = e.target.value;
                setSearchTerm(val);
                if (!val.trim() && appliedSearch) {
                    setAppliedSearch('');
                }
            }} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-primary"/>
            <button type="submit" className="px-2.5 py-1.5 rounded text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              {t("Search")}</button>
          </div>

          <select value={selectedCircularId} onChange={(e: any) => setSelectedCircularId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none cursor-pointer">
            <option value="">{t("All Admission Circulars")}</option>
            {circulars.map((c: any) => (<option key={c.id} value={c.id}>
                {c.title} ({formatTargetSummary(c)}) {c.selection_method ? `[${c.selection_method.toUpperCase()}]` : ''}
              </option>))}
          </select>

          <select value={sortBy} onChange={(e: any) => setSortBy(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none cursor-pointer font-medium">
            <option value="created_at">{t("Sort: Applied Date")}</option>
            <option value="merit">Sort: Merit (Past GPA / Score)</option>
            <option value="score">{t("Sort: Highest Exam Score")}</option>
          </select>
        </form>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          {permissions.canEdit && selectedCircular?.selection_method === 'exam' && (<button onClick={handleIssueBulkAdmitCards} disabled={issuingAdmitCards} className="px-3 py-1.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary-dark text-white transition shadow-2xs cursor-pointer disabled:opacity-50" title={t("Issue admit cards to all completed applicants")}>
              {issuingAdmitCards ? 'Issuing...' : 'Issue Admit Cards (All Completed)'}
            </button>)}

          <button onClick={() => fetchApplicants(true)} title={t("Refresh list")} className="p-1.5 px-3 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition cursor-pointer">
            {t("Refresh")}</button>

          <button onClick={handleDownloadExcel} className="px-3 py-1.5 rounded text-xs font-semibold border border-primary/40 bg-primary/10 text-primary dark:text-primary-light hover:bg-primary/20 transition shadow-2xs cursor-pointer" title={t("Download full applicants data as Excel sheet (.xlsx)")}>
            {t("Download Excel Sheet")}</button>

          {permissions.canEdit && (<button onClick={handlePublishResults} disabled={publishing} className="px-3.5 py-1.5 rounded text-xs font-bold bg-primary hover:bg-primary-dark text-white transition shadow-2xs cursor-pointer disabled:opacity-50" title={t("Publish results and register selected students into student portal")}>
              {publishing ? 'Publishing & Enrolling...' : 'Publish Results'}
            </button>)}
        </div>
      </div>

      {selectedCircular?.selection_method === 'exam' && (<div className="p-3 bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/40 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="text-slate-800 dark:text-slate-200">
            <strong>{t("Exam-based intake active")}</strong> {t("for")}{" '"}{selectedCircular.title}{"'. "}{t("Class Capacity")}{":"}{' '}<strong>{selectedCircular.capacity}</strong>.
            {selectedCircular.admission_exam_date && (<span className="ml-2 font-mono text-[11px] text-secondary dark:text-secondary-light">
                {t("Exam Date")}{":"}{' '}{new Date(selectedCircular.admission_exam_date).toLocaleDateString()}
              </span>)}
          </div>
          <div className="flex items-center gap-2">
            <Link href={tenantUrl(`/staff-panel/admission-exam-marks-upload?admission_id=${selectedCircularId}`)} className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-secondary/40 text-secondary dark:text-secondary-light rounded font-semibold hover:bg-secondary/10 transition">
              Upload Exam Marks (.xlsx)
            </Link>
            <Link href={tenantUrl(`/staff-panel/admission-exam-marks-process?admission_id=${selectedCircularId}`)} className="px-2.5 py-1 bg-secondary hover:bg-secondary-dark text-white rounded font-semibold transition">
              {t("Process & Auto-Select by Seats")}</Link>
          </div>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">{t("Tracking No")}</th>
                <th className="py-2.5 px-3">{t("Exam Roll")}</th>
                <th className="py-2.5 px-3">{t("Candidate Name")}</th>
                <th className="py-2.5 px-3">{t("Photo")}</th>
                <th className="py-2.5 px-3">{t("Signature")}</th>
                <th className="py-2.5 px-3">{t("Email Address")}</th>
                <th className="py-2.5 px-3">{t("Phone")}</th>
                <th className="py-2.5 px-3">{t("Intake & Hierarchy")}</th>
                <th className="py-2.5 px-3">{t("Previous School & GPA")}</th>
                <th className="py-2.5 px-3">{t("Payment")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3">{t("Admit Card")}</th>
                <th className="py-2.5 px-3">{t("Score & Rank")}</th>
                <th className="py-2.5 px-3 text-right sticky right-0 bg-slate-50 dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 shadow-xs">
                  {t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (<tr>
                  <td colSpan={14} className="py-12 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : filteredApplicants.length === 0 ? (<tr>
                  <td colSpan={14} className="py-12 text-center text-slate-400">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {t("No applicant records found in")}{" '"}{statusFilter.toUpperCase()}{"' "}{t("status")}</span>
                  </td>
                </tr>) : (filteredApplicants.map((app: any) => (<tr key={app.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-primary dark:text-primary-light">
                      {app.application_no}
                    </td>

                    <td className="py-2.5 px-3 font-mono font-bold text-secondary dark:text-secondary-light">
                      {app.exam_roll || app.roll_no || '-'}
                    </td>

                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      {app.applicant_name}
                    </td>

                    <td className="py-2 px-3">
                      {app.photo_url ? (<a href={app.photo_url} target="_blank" rel="noreferrer" title={t("View photo")}>
                          <Image src={app.photo_url} alt="Photo" width={36} height={36} className="w-9 h-9 rounded object-cover border border-slate-200 dark:border-slate-700 hover:scale-125 transition-transform"/>
                        </a>) : (<span className="text-[10px] text-slate-400 italic">{t("No Photo")}</span>)}
                    </td>

                    <td className="py-2 px-3">
                      {app.signature_url ? (<a href={app.signature_url} target="_blank" rel="noreferrer" title={t("View signature")}>
                          <Image src={app.signature_url} alt="Signature" width={80} height={24} className="h-6 max-w-[80px] object-contain border border-slate-200 dark:border-slate-700 bg-white p-0.5 rounded hover:scale-125 transition-transform"/>
                        </a>) : (<span className="text-[10px] text-slate-400 italic">{t("No Sig")}</span>)}
                    </td>

                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {app.email}
                    </td>

                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {app.phone}
                    </td>

                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-medium">
                      <span>{app.circular_title || 'Circular'}</span>
                      <span className="text-slate-400 text-[10px] block">{formatTargetSummary(app)}</span>
                    </td>

                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {app.last_class || 'N/A'}
                      </span>
                      <span className="text-slate-400 text-[10px] block font-mono">
                        {t("GPA")}{":"}{' '}{app.last_class_grade !== null && app.last_class_grade !== undefined ? app.last_class_grade : app.previous_gpa || 'N/A'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${app.payment_status === 'paid'
                ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light border border-primary/30'
                : 'bg-secondary/10 text-secondary dark:bg-secondary/20 dark:text-secondary-light border border-secondary/30'}`}>
                        {app.payment_status || 'UNPAID'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${app.status === 'completed'
                ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light border border-primary/30'
                : app.status === 'selected' || app.status === 'accepted'
                    ? 'bg-primary text-white border border-primary'
                    : app.status === 'enrolled'
                        ? 'bg-primary/15 text-primary-dark dark:bg-primary/25 dark:text-primary-light border border-primary/40'
                        : app.status === 'rejected'
                            ? 'bg-secondary/10 text-secondary-dark dark:bg-secondary/20 dark:text-secondary-light border border-secondary/30'
                            : app.status === 'paid'
                                ? 'bg-secondary/15 text-secondary dark:bg-secondary/25 dark:text-secondary-light border border-secondary/40'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}>
                        {app.status || 'incomplete'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3">
                      {app.selection_method === 'exam' ? (app.is_admit_card_issued ? (<span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light">
                            {t("Issued")}</span>) : app.status === 'completed' ? (permissions.canEdit ? (<button onClick={() => handleIssueSingleAdmitCard(app.id)} disabled={actionLoadingId === app.id} className="px-2 py-0.5 rounded text-[10px] font-bold bg-secondary hover:bg-secondary-dark text-white cursor-pointer">
                            {t("Issue Card")}</button>) : (<span className="text-[10px] text-slate-400">{t("Pending Issue")}</span>)) : (<span className="text-[10px] text-slate-400">{t("Needs Completion")}</span>)) : (<span className="text-[10px] text-slate-400">N/A (Non-Exam)</span>)}
                    </td>

                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      {editingScoreId === app.id && permissions.canEdit ? (<div className="flex items-center gap-1">
                          <input type="number" step="0.1" value={scoreInput} onChange={(e: any) => setScoreInput(e.target.value)} className="w-14 px-1 py-0.5 border border-slate-300 dark:border-slate-700 rounded text-xs"/>
                          <input type="number" value={rankInput} onChange={(e: any) => setRankInput(e.target.value)} className="w-12 px-1 py-0.5 border border-slate-300 dark:border-slate-700 rounded text-xs"/>
                          <button onClick={() => handleSaveScore(app.id)} className="px-1.5 py-0.5 text-xs text-primary bg-primary/10 hover:bg-primary/20 rounded cursor-pointer font-medium">
                            {t("Save")}</button>
                          <button onClick={() => setEditingScoreId(null)} className="px-1.5 py-0.5 text-xs text-slate-600 hover:bg-slate-100 rounded cursor-pointer font-medium">
                            X
                          </button>
                        </div>) : (<div onClick={() => {
                    if (!permissions.canEdit)
                        return;
                    setEditingScoreId(app.id);
                    setScoreInput(app.score !== null ? String(app.score) : '');
                    setRankInput(app.merit_position !== null ? String(app.merit_position) : '');
                }} className={`${permissions.canEdit ? 'cursor-pointer hover:underline' : ''} text-slate-700 dark:text-slate-300 flex items-center gap-1.5`} title={permissions.canEdit ? 'Click to edit Score / Rank' : 'Merit score'}>
                          <span>{app.score !== null ? `${parseFloat(app.score).toFixed(2)} pts` : '-'}</span>
                          {app.merit_position && (<span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-secondary/15 text-secondary dark:bg-secondary/25 dark:text-secondary-light">
                              #{app.merit_position}
                            </span>)}
                          {permissions.canEdit && <FiEdit2 className="w-3 h-3 text-slate-400"/>}
                        </div>)}
                    </td>

                    <td className="py-2.5 px-3 text-right sticky right-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 shadow-xs">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && (<>
                            <button onClick={() => handleEvaluate(app.id, 'selected')} disabled={actionLoadingId === app.id || app.status === 'selected' || app.status === 'enrolled'} className="px-2.5 py-1 bg-primary hover:bg-primary-dark text-white rounded text-[11px] font-semibold transition cursor-pointer disabled:opacity-40" title={t("Select candidate")}>
                              {t("Select")}</button>

                            <button onClick={() => handleEvaluate(app.id, 'rejected')} disabled={actionLoadingId === app.id || app.status === 'rejected'} className="px-2.5 py-1 bg-secondary hover:bg-secondary-dark text-white rounded text-[11px] font-semibold transition cursor-pointer disabled:opacity-40" title={t("Reject candidate")}>
                              {t("Reject")}</button>
                          </>)}

                        {permissions.canDelete && (<button onClick={() => handleDeleteApplicant(app.id)} disabled={actionLoadingId === app.id} className="p-1 text-slate-400 hover:text-secondary transition cursor-pointer" title={t("Delete applicant record")}>
                            <FiTrash2 className="w-3.5 h-3.5"/>
                          </button>)}
                      </div>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
export default function AdmissionApplicantsPage() {
    return (<Suspense fallback={<div className="p-12 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <ApplicantsContent />
    </Suspense>);
}
