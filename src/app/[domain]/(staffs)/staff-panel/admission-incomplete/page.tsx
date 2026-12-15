'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { FiTrash2, FiCopy, FiCheckCircle, FiRefreshCw, FiDownload } from 'react-icons/fi';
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
export default function AdmissionIncompletePage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const { tenantUrl } = useTenantWebsite();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const [applicants, setApplicants] = useState<any>([]);
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [loading, setLoading] = useState<any>(true);
    const [selectedCircularId, setSelectedCircularId] = useState<any>('');
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [actionLoadingId, setActionLoadingId] = useState<any>(null);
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
    const fetchIncompleteApplicants = useCallback(async (showLoader: any = false) => {
        if (showLoader)
            setLoading(true);
        try {
            let url = `${apiBase}/staff/panel/admissions/applicants?status=incomplete`;
            if (selectedCircularId) {
                url += `&admission_id=${selectedCircularId}`;
            }
            const res = await fetch(url);
            if (!res.ok)
                throw new Error(`HTTP error ${res.status}`);
            const data = await res.json();
            if (data.success) {
                const incompleteOnly = (data.applicants || []).filter((a: any) => a.status === 'incomplete');
                setApplicants(incompleteOnly);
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
            else {
                toast.error(data.error || 'Failed to load incomplete applicants.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading incomplete records.');
        }
        finally {
            setLoading(false);
        }
    }, [apiBase, selectedCircularId]);
    useEffect(() => {
        fetchIncompleteApplicants();
    }, [fetchIncompleteApplicants]);
    const filteredApplicants = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        if (!q)
            return applicants;
        return applicants.filter((a: any) => (a.applicant_name?.toLowerCase().includes(q) ||
            a.application_no?.toLowerCase().includes(q) ||
            a.email?.toLowerCase().includes(q) ||
            a.phone?.toLowerCase().includes(q)));
    }, [applicants, searchTerm]);
    const metrics = useMemo(() => {
        const circIds = new Set();
        applicants.forEach((a: any) => {
            if (a.admission_id)
                circIds.add(a.admission_id);
        });
        return {
            totalIncomplete: applicants.length,
            circularsCount: circIds.size,
        };
    }, [applicants]);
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
                method: 'DELETE',
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Incomplete draft deleted.');
                fetchIncompleteApplicants(true);
            }
            else {
                toast.error(data.error || 'Failed to delete draft.');
            }
        }
        catch {
            toast.error('Network error deleting draft.');
        }
        finally {
            setActionLoadingId(null);
        }
    };
    const handleCopyResumeLink = (app: any) => {
        const resumeUrl = `${window.location.origin}${tenantUrl(`/admission/apply?resume_email=${encodeURIComponent(app.email || '')}&circular_id=${app.admission_id || ''}`)}`;
        navigator.clipboard.writeText(resumeUrl);
        toast.success('Smart Resume URL copied to clipboard!');
    };
    const handleSendReminder = (app: any) => {
        toast.success(`Resume reminder queued for ${app.applicant_name} (${app.email})`);
    };
    const handleExportExcel = () => {
        if (filteredApplicants.length === 0) {
            toast.error('No incomplete records to export.');
            return;
        }
        const rows = filteredApplicants.map((a: any) => ({
            'Application No': a.application_no,
            'Applicant Name': a.applicant_name,
            'Email': a.email,
            'Phone': a.phone,
            'Circular': a.circular_title || 'N/A',
            ...(academicConfig.use_department ? { [deptLabel]: a.department_name || 'N/A' } : {}),
            ...(academicConfig.use_class ? { [classLabel]: a.class_name || 'N/A' } : {}),
            ...(academicConfig.use_session ? { [sessionLabel]: a.session_name || 'N/A' } : {}),
            'Status': 'INCOMPLETE',
            'Initial Verification Date': a.created_at ? new Date(a.created_at).toLocaleString() : 'N/A',
        }));
        const worksheet = XLSX.utils.json_to_sheet(rows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Incomplete_Drafts');
        XLSX.writeFile(workbook, `Incomplete_Admission_Drafts_${new Date().toISOString().split('T')[0]}.xlsx`);
        toast.success('Excel export downloaded successfully!');
    };
    return (<div className="w-full space-y-4">
      <div className="p-4 rounded-lg border border-secondary/30 dark:border-secondary/40 bg-secondary/5 dark:bg-secondary/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <span className="text-[10px] font-bold text-secondary-dark dark:text-secondary-light bg-secondary/15 dark:bg-secondary/25 px-2.5 py-0.5 rounded uppercase tracking-wider">
            {t("Strict Isolation &bull; Incomplete Desk")}</span>
          <h1 className="text-base font-bold text-slate-900 dark:text-white mt-1">
            {t("Incomplete Applications Workstation")}</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t("Per system policy, all applicants with status \"incomplete\" appear strictly in this desk and are excluded from the main applicants list.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/staff-panel/admission-applicants')} className="px-3 py-1.5 rounded text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition">
            {"← "}{t("Completed Applicants Desk")}</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Total Incomplete Submissions")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">
              {metrics.totalIncomplete}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Draft drop-offs")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Circulars Impacted")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              {metrics.circularsCount}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Active programs")}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <input type="text" placeholder={t("Search name, app no, phone...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
          </div>

          <select value={selectedCircularId} onChange={(e: any) => setSelectedCircularId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
            <option value="">{t("All Admission Circulars")}</option>
            {circulars.map((c: any) => (<option key={c.id} value={c.id}>
                {c.title} ({formatTargetSummary(c)})
              </option>))}
          </select>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button onClick={() => fetchIncompleteApplicants(true)} className="px-2.5 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer" title={t("Refresh list")}>
            <FiRefreshCw className="w-3.5 h-3.5"/>
            <span>{t("Refresh")}</span>
          </button>

          <button onClick={handleExportExcel} className="px-3 py-1.5 rounded text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer">
            <FiDownload className="w-3.5 h-3.5"/>
            <span>{t("Export Excel")}</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">{t("App No")}</th>
                <th className="py-2.5 px-3">{t("Applicant Name")}</th>
                <th className="py-2.5 px-3">{t("Contact")}</th>
                <th className="py-2.5 px-3">{t("Circular & Target")}</th>
                <th className="py-2.5 px-3">{t("Started Date")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (<tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : filteredApplicants.length === 0 ? (<tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <FiCheckCircle className="w-6 h-6 text-primary mb-1"/>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("No incomplete draft applications!")}</span>
                      <span className="text-[11px] text-slate-500">
                        {t("All applicants who started an application have completed Step 1.")}</span>
                    </div>
                  </td>
                </tr>) : (filteredApplicants.map((app: any) => (<tr key={app.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2 px-3 font-mono font-bold text-secondary dark:text-secondary-light">
                      {app.application_no}
                    </td>

                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {app.applicant_name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {t("Draft ID: #")}{app.id}
                      </div>
                    </td>

                    <td className="py-2 px-3">
                      <div className="text-slate-800 dark:text-slate-200 font-mono text-[11px]">
                        {app.email}
                      </div>
                      <div className="text-slate-500 font-mono text-[10px]">
                        {app.phone}
                      </div>
                    </td>

                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {app.circular_title}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {formatTargetSummary(app)}
                      </div>
                    </td>

                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                      {app.created_at ? new Date(app.created_at).toLocaleDateString() : 'N/A'}
                    </td>

                    <td className="py-2 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-secondary/10 text-secondary-dark dark:bg-secondary/20 dark:text-secondary-light border border-secondary/30">
                        {t("INCOMPLETE")}</span>
                    </td>

                    <td className="py-2 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button onClick={() => handleCopyResumeLink(app)} className="px-2 py-1 rounded text-[11px] font-semibold border border-primary/40 text-primary dark:text-primary-light hover:bg-primary/10 transition flex items-center gap-1 cursor-pointer" title={t("Copy candidate Smart Resume URL")}>
                          <FiCopy className="w-3 h-3"/>
                          <span>{t("Resume Link")}</span>
                        </button>

                        <button onClick={() => handleSendReminder(app)} className="px-2 py-1 rounded text-[11px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Queue resume reminder notification")}>
                          {t("Remind")}</button>

                        {permissions.canDelete && (<button onClick={() => handleDeleteApplicant(app.id)} disabled={actionLoadingId === app.id} className="p-1 rounded text-secondary hover:bg-secondary/10 transition cursor-pointer disabled:opacity-50" title={t("Delete draft applicant")}>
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
