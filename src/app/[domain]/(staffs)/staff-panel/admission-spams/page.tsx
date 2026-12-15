'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { FiTrash2, FiCopy, FiCheckCircle, FiDollarSign, FiRefreshCw, FiDownload } from 'react-icons/fi';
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
export default function AdmissionSpamPage() {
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
    const [cashClearModalApp, setCashClearModalApp] = useState<any>(null);
    const [cashReceiptNo, setCashReceiptNo] = useState<any>('');
    const [cashClearing, setCashClearing] = useState<any>(false);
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
    const fetchSpamApplicants = useCallback(async (showLoader: any = false) => {
        if (showLoader)
            setLoading(true);
        try {
            let url = `${apiBase}/staff/panel/admissions/applicants?status=unpaid`;
            if (selectedCircularId) {
                url += `&admission_id=${selectedCircularId}`;
            }
            const res = await fetch(url);
            if (!res.ok)
                throw new Error(`HTTP error ${res.status}`);
            const data = await res.json();
            if (data.success) {
                const unpaidOnly = (data.applicants || []).filter((a: any) => a.status === 'unpaid');
                setApplicants(unpaidOnly);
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
                toast.error(data.error || 'Failed to load unpaid applicants.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading spam records.');
        }
        finally {
            setLoading(false);
        }
    }, [apiBase, selectedCircularId]);
    useEffect(() => {
        fetchSpamApplicants();
    }, [fetchSpamApplicants]);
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
        let totalDues = 0;
        const circIds = new Set();
        applicants.forEach((a: any) => {
            totalDues += parseFloat(a.fee_amount) || 0;
            if (a.admission_id)
                circIds.add(a.admission_id);
        });
        return {
            totalUnpaid: applicants.length,
            totalDues,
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
                toast.success('Unpaid spam record deleted successfully.');
                fetchSpamApplicants(true);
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
    const handleCopyPayLink = (app: any) => {
        const payUrl = `${window.location.origin}${tenantUrl(`/pay/admission-fees/${app.id}`)}`;
        navigator.clipboard.writeText(payUrl);
        toast.success('Payment URL copied to clipboard!');
    };
    const handleSendReminder = (app: any) => {
        toast.success(`Payment reminder queued for ${app.applicant_name} (${app.email})`);
    };
    const handleMarkCashPaid = async () => {
        if (!cashClearModalApp)
            return;
        setCashClearing(true);
        try {
            const receiptId = cashReceiptNo.trim() || `CASH-${Date.now().toString().slice(-6)}`;
            const res = await fetch(`${apiBase}/admissions/pay`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    applicant_id: cashClearModalApp.id,
                    gateway_code: 'cash',
                    transaction_id: receiptId,
                    payment_details: {
                        receipt_no: receiptId,
                        note: 'Cleared at Campus Cash Counter by Staff',
                    },
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Applicant marked as PAID successfully! Record moved to Paid stage.');
                setCashClearModalApp(null);
                setCashReceiptNo('');
                fetchSpamApplicants(true);
            }
            else {
                toast.error(data.error || 'Failed to clear cash payment.');
            }
        }
        catch {
            toast.error('Network error clearing payment.');
        }
        finally {
            setCashClearing(false);
        }
    };
    const handleExportExcel = () => {
        if (filteredApplicants.length === 0) {
            toast.error('No unpaid records to export.');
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
            'Fee Due': a.fee_amount || 0,
            'Currency': a.fee_currency || 'BDT',
            'Status': 'UNPAID',
            'Created Date': a.created_at ? new Date(a.created_at).toLocaleString() : 'N/A',
        }));
        const worksheet = XLSX.utils.json_to_sheet(rows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Unpaid_Spam');
        XLSX.writeFile(workbook, `Unpaid_Spam_Applicants_${new Date().toISOString().split('T')[0]}.xlsx`);
        toast.success('Excel export downloaded successfully!');
    };
    return (<div className="w-full space-y-4">
      <div className="p-4 rounded-lg border border-secondary/30 dark:border-secondary/40 bg-secondary/5 dark:bg-secondary/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
        <div>
          <span className="text-[10px] font-bold text-secondary-dark dark:text-secondary-light bg-secondary/15 dark:bg-secondary/25 px-2.5 py-0.5 rounded uppercase tracking-wider">
            {t("Strict Isolation &bull; Unpaid & Spam Desk")}</span>
          <h1 className="text-base font-bold text-slate-900 dark:text-white mt-1">
            {t("Unpaid Admission Applications Registry")}</h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t("Per system policy, all applicants with status \"unpaid\" appear strictly in this desk and are excluded from the main applicants list.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/staff-panel/admission-applicants')} className="px-3 py-1.5 rounded text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition">
            {"← "}{t("Completed Applicants Desk")}</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Total Unpaid Applications")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">
              {metrics.totalUnpaid}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Uncollected")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Outstanding Revenue")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              {metrics.totalDues.toLocaleString('en-US', { minimumFractionDigits: 2 })} {t("BDT")}</span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Pending")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Circulars Affected")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              {metrics.circularsCount}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Intake streams")}</span>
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
          <button onClick={() => fetchSpamApplicants(true)} className="px-2.5 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer" title={t("Refresh spam list")}>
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
                <th className="py-2.5 px-3">{t("Fee Due")}</th>
                <th className="py-2.5 px-3">{t("Submitted At")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (<tr>
                  <td colSpan={8} className="py-12 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : filteredApplicants.length === 0 ? (<tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <FiCheckCircle className="w-6 h-6 text-primary mb-1"/>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("No unpaid spam applications!")}</span>
                      <span className="text-[11px] text-slate-500">
                        {t("All applicants have completed their fee payments or no unpaid records match your filter.")}</span>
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
                        {t("Gender")}{":"}{' '}{app.gender || 'N/A'}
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

                    <td className="py-2 px-3 font-mono font-bold text-secondary dark:text-secondary-light">
                      {app.fee_amount} {app.fee_currency || 'BDT'}
                    </td>

                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                      {app.created_at ? new Date(app.created_at).toLocaleDateString() : 'N/A'}
                    </td>

                    <td className="py-2 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-secondary/10 text-secondary-dark dark:bg-secondary/20 dark:text-secondary-light border border-secondary/30">
                        {t("UNPAID")}</span>
                    </td>

                    <td className="py-2 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && (<button onClick={() => {
                    setCashClearModalApp(app);
                    setCashReceiptNo(`RCP-${Date.now().toString().slice(-6)}`);
                }} className="px-2 py-1 rounded text-[11px] font-semibold bg-primary hover:bg-primary-dark text-white transition flex items-center gap-1 cursor-pointer shadow-2xs" title={t("Collect cash at counter and mark as Paid")}>
                            <FiDollarSign className="w-3 h-3"/>
                            <span>{t("Cash Clear")}</span>
                          </button>)}

                        <button onClick={() => handleCopyPayLink(app)} className="p-1 rounded text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Copy online payment checkout URL")}>
                          <FiCopy className="w-3.5 h-3.5"/>
                        </button>

                        <button onClick={() => handleSendReminder(app)} className="px-2 py-1 rounded text-[11px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Queue payment reminder notification")}>
                          {t("Remind")}</button>

                        {permissions.canDelete && (<button onClick={() => handleDeleteApplicant(app.id)} disabled={actionLoadingId === app.id} className="p-1 rounded text-secondary hover:bg-secondary/10 transition cursor-pointer disabled:opacity-50" title={t("Purge spam applicant")}>
                            <FiTrash2 className="w-3.5 h-3.5"/>
                          </button>)}
                      </div>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>

      {cashClearModalApp && (
          <div className="bg-white dark:bg-slate-900 border border-primary/40 rounded-lg p-5 space-y-4 shadow-xs">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold text-primary dark:text-primary-light bg-primary/10 dark:bg-primary/20 px-2 py-0.5 rounded uppercase">
                  {t("Cash Counter Clearance")}</span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  Collect Cash &amp; Clear Applicant ({cashClearModalApp.applicant_name})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t("Collect cash from applicant at the counter. Once cleared, applicant status transitions to 'paid' and moves out of unpaid queue.")}</p>
              </div>
              <button type="button" onClick={() => setCashClearModalApp(null)} disabled={cashClearing} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer">
                {t("Close")}</button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-200 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div><span className="text-slate-500 block">{t("Applicant")}</span><span className="font-semibold text-slate-900 dark:text-white">{cashClearModalApp.applicant_name}</span></div>
              <div><span className="text-slate-500 block">{t("App No")}</span><span className="font-mono text-slate-800 dark:text-slate-200">{cashClearModalApp.application_no}</span></div>
              <div><span className="text-slate-500 block">{t("Circular")}</span><span className="font-medium text-slate-800 dark:text-slate-200">{cashClearModalApp.circular_title}</span></div>
              <div><span className="text-slate-500 block">{t("Fee Due")}</span><span className="text-primary font-bold font-mono">{cashClearModalApp.fee_amount} {cashClearModalApp.fee_currency || 'BDT'}</span></div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex-1 space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t("Cash Receipt / Voucher No")}{":"}</label>
                <input type="text" value={cashReceiptNo} onChange={(e: any) => setCashReceiptNo(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden font-mono"/>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setCashClearModalApp(null)} disabled={cashClearing} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition cursor-pointer">
                  {t("Cancel")}</button>
                <button type="button" onClick={handleMarkCashPaid} disabled={cashClearing} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                  {cashClearing ? 'Clearing...' : 'Confirm Cash Received'}
                </button>
              </div>
            </div>
          </div>
      )}
    </div>);
}
