'use client';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiUsers, FiSearch, FiPlus, FiRefreshCw, FiCheckCircle, FiXCircle, FiTrash2, FiEdit, FiExternalLink, FiFileText, FiShield, FiAlertTriangle, FiLogOut, } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const EXIT_TYPE_TABS = [
    { key: 'all', label: 'All Departures' },
    { key: 'graduated', label: 'Graduated' },
    { key: 'transferred', label: 'Transferred' },
    { key: 'dropped_out', label: 'Dropped Out' },
    { key: 'rusticated', label: 'Rusticated' },
];
export default function StudentExitsPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<any>('all');
    const [exits, setExits] = useState<any>([]);
    const [stats, setStats] = useState<any>({ total_exits: 0, total_graduated: 0, total_transferred: 0, total_dropped_out: 0, total_rusticated: 0 });
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canDelete: true });
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 50, total: 0, totalPages: 1 });
    const [showRecordPanel, setShowRecordPanel] = useState<any>(false);
    const [confirmReactivateId, setConfirmReactivateId] = useState<any>(null);
    const [activeStudents, setActiveStudents] = useState<any>([]);
    const [studentSearch, setStudentSearch] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [exitForm, setExitForm] = useState<any>({
        exit_type: 'graduated',
        exit_date: new Date().toISOString().split('T')[0],
        login_duration_preset: '1_year',
        login_allowed_until: '',
        reason: '',
        destination_institution: '',
        destination_address: '',
        financial_clearance: true,
        library_clearance: true,
        hall_clearance: true,
        clearance_notes: '',
    });
    const [detailExit, setDetailExit] = useState<any>(null);
    const fetchExits = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (activeTab !== 'all')
                params.set('exit_type', activeTab);
            if (searchTerm.trim())
                params.set('search', searchTerm.trim());
            params.set('page', pagination.page.toString());
            params.set('limit', '50');
            const res = await fetch(getApiEndpoint(`staff/panel/student-exits?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setExits(data.payload?.exits || []);
                if (data.academicConfig || data.payload?.academicConfig) {
                    setAcademicConfig(data.academicConfig || data.payload.academicConfig);
                }
                if (data.permissions || data.payload?.permissions) {
                    setPermissions(data.permissions || data.payload.permissions);
                }
                if (data.payload?.stats) {
                    setStats(data.payload.stats);
                }
                if (data.payload?.pagination) {
                    setPagination(data.payload.pagination);
                }
            }
            else {
                toast.error(data.error || 'Failed to load exit records.');
            }
        }
        catch {
            toast.error('Network error loading exit records.');
        }
        finally {
            setLoading(false);
        }
    }, [activeTab, searchTerm, pagination.page, getApiEndpoint]);
    useEffect(() => {
        fetchExits();
    }, [fetchExits]);
    const fetchActiveStudents = async (query: any = '') => {
        try {
            const params = new URLSearchParams({ limit: '20', exclude_exited: '1' });
            if (query.trim())
                params.set('search', query.trim());
            const res = await fetch(getApiEndpoint(`staff/panel/students?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setActiveStudents(data.payload?.students || []);
            }
        }
        catch {
            console.warn('Error fetching active students');
        }
    };
    const handleOpenRecordPanel = () => {
        setShowRecordPanel(true);
        fetchActiveStudents('');
        setSelectedStudent(null);
        setExitForm({
            exit_type: 'graduated',
            exit_date: new Date().toISOString().split('T')[0],
            login_duration_preset: '1_year',
            login_allowed_until: '',
            reason: '',
            destination_institution: '',
            destination_address: '',
            financial_clearance: true,
            library_clearance: true,
            hall_clearance: true,
            clearance_notes: '',
        });
    };
    const handleSubmitExit = async (e: any) => {
        e.preventDefault();
        if (!selectedStudent) {
            toast.error('Please select a student.');
            return;
        }
        if (!exitForm.reason.trim()) {
            toast.error('Please provide a reason or summary for the departure.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/student-exits'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_id: selectedStudent.id,
                    ...exitForm,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Exit record saved successfully.');
                setShowRecordPanel(false);
                fetchExits();
            }
            else {
                toast.error(data.error || 'Failed to record student exit.');
            }
        }
        catch {
            toast.error('Network error saving exit record.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleReactivateStudent = async (exit: any) => {
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/student-exits?id=${exit.id}`), {
                method: 'DELETE',
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Student reactivated successfully.');
                setConfirmReactivateId(null);
                fetchExits();
                if (detailExit?.id === exit.id)
                    setDetailExit(null);
            }
            else {
                toast.error(data.error || 'Failed to reactivate student.');
            }
        }
        catch {
            toast.error('Error reactivating student.');
        }
    };
    const formatScopeCell = (item: any) => {
        const parts: string[] = [];
        if ((academicConfig ? academicConfig.use_department : true) && item.department_name) parts.push(item.department_name);
        if ((academicConfig ? academicConfig.use_class : true) && item.class_name) parts.push(`${item.class_name}${item.section_name ? ` (${item.section_name})` : ''}`);
        else if ((academicConfig ? academicConfig.use_section : true) && item.section_name) parts.push(item.section_name);
        if ((academicConfig ? academicConfig.use_session : true) && item.session_name) parts.push(item.session_name);
        return parts.join(' • ') || '—';
    };
    const getExitBadge = (type: any) => {
        switch (type) {
            case 'graduated':
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20">
            {t("Graduated")}</span>);
            case 'transferred':
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {t("Transferred")}</span>);
            case 'dropped_out':
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20">
            {t("Dropped Out")}</span>);
            case 'rusticated':
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/20 text-primary-dark dark:text-primary-light border border-primary/30">
            {t("Rusticated")}</span>);
            default:
                return (<span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {type}
          </span>);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FiLogOut className="text-primary text-lg"/> {t("Student Exit & Transfer Registry")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Maintain official records of departed students, track graduation, transfer destinations, dropouts, and institutional clearances.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchExits} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className={loading ? 'animate-spin' : ''}/> {t("Refresh")}</button>
          {permissions?.canCreate !== false && (<button type="button" onClick={handleOpenRecordPanel} className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium shadow-xs flex items-center gap-1.5 cursor-pointer">
            <FiPlus /> {t("Record Departure")}</button>)}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase text-slate-400">{t("Total Exits")}</span>
          <p className="text-lg font-bold font-mono text-slate-900 dark:text-white">{stats.total_exits || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase text-secondary">{t("Graduated")}</span>
          <p className="text-lg font-bold font-mono text-secondary">{stats.total_graduated || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase text-primary">{t("Transferred")}</span>
          <p className="text-lg font-bold font-mono text-primary">{stats.total_transferred || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase text-slate-500">{t("Dropped Out")}</span>
          <p className="text-lg font-bold font-mono text-slate-800 dark:text-slate-200">{stats.total_dropped_out || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase text-slate-500">{t("Rusticated")}</span>
          <p className="text-lg font-bold font-mono text-slate-800 dark:text-slate-200">{stats.total_rusticated || 0}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {EXIT_TYPE_TABS.map((tab: any) => (<button key={tab.key} type="button" onClick={() => {
                setActiveTab(tab.key);
                setPagination((p: any) => ({ ...p, page: 1 }));
            }} className={`px-3 py-1.5 rounded text-xs font-medium transition cursor-pointer ${activeTab === tab.key
                ? 'bg-primary text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
              {tab.label}
            </button>))}
        </div>

        <div className="w-full md:w-72 relative">
          <input type="text" placeholder={t("Search departed students...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"/>
          <FiSearch className="absolute left-2.5 top-2.5 text-slate-400 text-xs"/>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        {loading ? (<div className="py-16 flex justify-center">
            <div className="loader loader-sm"/>
          </div>) : exits.length === 0 ? (<div className="p-12 text-center text-xs text-slate-400">
            {t("No departure records found matching the active criteria.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3.5 py-2.5">{t("Student")}</th>
                  <th className="px-3.5 py-2.5">{t("Exit Classification")}</th>
                  <th className="px-3.5 py-2.5">{t("Exit Date")}</th>
                  <th className="px-3.5 py-2.5">{t("Destination / Reason")}</th>
                  <th className="px-3.5 py-2.5">{t("Institutional Clearances")}</th>
                  <th className="px-3.5 py-2.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {exits.map((item: any) => (<tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {item.student_name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {t("Reg")}{":"}{' '}{item.registration_no} {item.roll_no ? `| Roll: ${item.roll_no}` : ''}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatScopeCell(item)}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">{getExitBadge(item.exit_type)}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {item.exit_date}
                    </td>
                    <td className="px-3.5 py-2.5 max-w-xs">
                      {item.destination_institution && (<div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {item.destination_institution}
                        </div>)}
                      <div className="text-slate-500 text-[11px] line-clamp-2">
                        {item.reason || 'No detailed reason provided'}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {item.tc_number && (<span className="text-[10px] font-mono text-primary">
                            {t("TC #")}{item.tc_number}
                          </span>)}
                        {item.certificate_no && (<span className="text-[10px] font-mono text-secondary">
                            {t("Cert #")}{item.certificate_no}
                          </span>)}
                        {item.testimonial_no && (<span className="text-[10px] font-mono text-slate-500">
                            {t("Test #")}{item.testimonial_no}
                          </span>)}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex flex-col gap-0.5 text-[10px]">
                        <span className="flex items-center gap-1">
                          {item.financial_clearance ? (<FiCheckCircle className="text-secondary dark:text-secondary-light"/>) : (<FiXCircle className="text-primary dark:text-primary-light"/>)}
                          {t("Finance Cleared")}</span>
                        <span className="flex items-center gap-1">
                          {item.library_clearance ? (<FiCheckCircle className="text-secondary dark:text-secondary-light"/>) : (<FiXCircle className="text-primary dark:text-primary-light"/>)}
                          {t("Library Cleared")}</span>
                        <span className="flex items-center gap-1">
                          {item.hall_clearance ? (<FiCheckCircle className="text-secondary dark:text-secondary-light"/>) : (<FiXCircle className="text-primary dark:text-primary-light"/>)}
                          {t("Hall Cleared")}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => setDetailExit(item)} className="px-2 py-1 rounded text-[11px] font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                          {t("Dossier")}</button>
                        {permissions?.canDelete !== false && (
                          confirmReactivateId === item.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button type="button" onClick={() => handleReactivateStudent(item)} className="px-2 py-1 rounded text-[11px] font-semibold bg-primary text-white cursor-pointer">
                                {t("Confirm")}
                              </button>
                              <button type="button" onClick={() => setConfirmReactivateId(null)} className="px-2 py-1 rounded text-[11px] border border-slate-300 dark:border-slate-700 cursor-pointer">
                                {t("Cancel")}
                              </button>
                            </span>
                          ) : (
                            <button type="button" onClick={() => setConfirmReactivateId(item.id)} className="px-2 py-1 rounded text-[11px] font-medium border border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 cursor-pointer" title={t("Re-admit & Cancel Exit Record")}>
                              {t("Re-Admit")}
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </div>

      {showRecordPanel && (<div className="bg-white dark:bg-slate-900 border border-primary/30 rounded p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FiPlus className="text-primary"/> {t("Record Student Exit or Departure")}</h3>
            <button type="button" onClick={() => setShowRecordPanel(false)} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
              {t("Close")}</button>
          </div>

            <form onSubmit={handleSubmitExit} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {t("Select Departing Student")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" placeholder={t("Search by name or registration no...")} value={studentSearch} onChange={(e: any) => {
                setStudentSearch(e.target.value);
                fetchActiveStudents(e.target.value);
            }} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded divide-y divide-slate-100 dark:divide-slate-800">
                  {activeStudents.map((s: any) => (<div key={s.id} onClick={() => setSelectedStudent(s)} className={`p-2 cursor-pointer flex items-center justify-between transition ${selectedStudent?.id === s.id
                    ? 'bg-primary/10 font-medium text-primary'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                      <div>
                        <p className="font-medium">{s.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {t("Reg")}{":"}{' '}{s.registration_no} {"| "}{t("Roll")}{":"}{' '}{s.roll_no || '—'}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-500">{formatScopeCell(s)}</span>
                    </div>))}
                </div>
                {selectedStudent && (<div className="p-2 rounded bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light font-medium flex items-center justify-between">
                    <span>
                      {t("Selected")}{":"}{' '}{selectedStudent.name} ({selectedStudent.registration_no})
                    </span>
                    <button type="button" onClick={() => setSelectedStudent(null)} className="text-xs hover:underline cursor-pointer">
                      {t("Clear")}</button>
                  </div>)}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Exit Classification")}{' '}<span className="text-primary">*</span>
                  </label>
                  <select value={exitForm.exit_type} onChange={(e: any) => setExitForm({ ...exitForm, exit_type: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="graduated">Graduated (Completed Studies)</option>
                    <option value="transferred">Transferred (Relocated/Another School)</option>
                    <option value="dropped_out">Dropped Out (Discontinued)</option>
                    <option value="rusticated">Rusticated (Disciplinary Action)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Date of Departure")}{' '}<span className="text-primary">*</span>
                  </label>
                  <input type="date" value={exitForm.exit_date} onChange={(e: any) => setExitForm({ ...exitForm, exit_date: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Portal Login Allowance")}
                  </label>
                  <select value={exitForm.login_duration_preset || '1_year'} onChange={(e: any) => setExitForm({ ...exitForm, login_duration_preset: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="1_year">1 Year Portal Access</option>
                    <option value="6_months">6 Months Portal Access</option>
                    <option value="3_months">3 Months Portal Access</option>
                    <option value="1_month">1 Month Portal Access</option>
                    <option value="2_years">2 Years Portal Access</option>
                    <option value="unlimited">Unlimited Access</option>
                    <option value="disabled">Disable Portal Login</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Destination Institution / University (if transferred/graduated)
                </label>
                <input type="text" value={exitForm.destination_institution} onChange={(e: any) => setExitForm({ ...exitForm, destination_institution: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Departure Reason / Academic Remarks")}{' '}<span className="text-primary">*</span>
                </label>
                <textarea rows={2} value={exitForm.reason} onChange={(e: any) => setExitForm({ ...exitForm, reason: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border border-slate-200 dark:border-slate-700 space-y-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  {t("Institutional Clearances")}</span>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={exitForm.financial_clearance} onChange={(e: any) => setExitForm({ ...exitForm, financial_clearance: e.target.checked })}/>
                    {t("Tuition Fees Cleared")}</label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={exitForm.library_clearance} onChange={(e: any) => setExitForm({ ...exitForm, library_clearance: e.target.checked })}/>
                    {t("Library Books Returned")}</label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={exitForm.hall_clearance} onChange={(e: any) => setExitForm({ ...exitForm, hall_clearance: e.target.checked })}/>
                    {t("Hall / Seat Released")}</label>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowRecordPanel(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium cursor-pointer disabled:opacity-50">
                  {submitting ? 'Recording...' : 'Confirm Departure'}
                </button>
              </div>
            </form>
        </div>)}

      {detailExit && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FiFileText className="text-primary"/> {t("Departure Record Dossier")}</h3>
            <button type="button" onClick={() => setDetailExit(null)} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
              {t("Close")}</button>
          </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    {detailExit.student_name}
                  </h4>
                  <p className="font-mono text-slate-500">
                    {t("Reg No")}{":"}{' '}{detailExit.registration_no} {"| "}{t("Roll")}{":"}{' '}{detailExit.roll_no || '—'}
                  </p>
                  <p className="text-slate-500">
                    {formatScopeCell(detailExit)}
                  </p>
                </div>
                <div>{getExitBadge(detailExit.exit_type)}</div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2 border border-slate-200 dark:border-slate-800 rounded">
                  <span className="block text-[10px] uppercase font-semibold text-slate-400">{t("Exit Date")}</span>
                  <span className="font-mono">{detailExit.exit_date}</span>
                </div>
                <div className="p-2 border border-slate-200 dark:border-slate-800 rounded">
                  <span className="block text-[10px] uppercase font-semibold text-slate-400">{t("Destination")}</span>
                  <span className="font-semibold">{detailExit.destination_institution || '—'}</span>
                </div>
              </div>

              <div className="p-2.5 border border-slate-200 dark:border-slate-800 rounded space-y-1">
                <span className="block text-[10px] uppercase font-semibold text-slate-400">{t("Reason / Details")}</span>
                <p className="text-slate-700 dark:text-slate-300">{detailExit.reason || 'None provided'}</p>
              </div>

              <div className="p-2.5 border border-slate-200 dark:border-slate-800 rounded space-y-1.5">
                <span className="block text-[10px] uppercase font-semibold text-slate-400">{t("Institutional Clearances")}</span>
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1">
                    {detailExit.financial_clearance ? <FiCheckCircle className="text-secondary dark:text-secondary-light"/> : <FiXCircle className="text-primary dark:text-primary-light"/>} {t("Finance")}</span>
                  <span className="flex items-center gap-1">
                    {detailExit.library_clearance ? <FiCheckCircle className="text-secondary dark:text-secondary-light"/> : <FiXCircle className="text-primary dark:text-primary-light"/>} {t("Library")}</span>
                  <span className="flex items-center gap-1">
                    {detailExit.hall_clearance ? <FiCheckCircle className="text-secondary dark:text-secondary-light"/> : <FiXCircle className="text-primary dark:text-primary-light"/>} {t("Hall")}</span>
                </div>
                {detailExit.clearance_notes && (<p className="text-[11px] text-slate-500 italic mt-1">{detailExit.clearance_notes}</p>)}
              </div>

              <div className="text-[10px] text-slate-400">
                {t("Recorded By")}{":"}{' '}{detailExit.recorded_by_staff_name || 'Staff Administrator'} {t("on")}{' '}
                {new Date(detailExit.created_at).toLocaleString()}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {detailExit.exit_type === 'transferred' && (
                  <Link href={tenantUrl('/staff-panel/tc')} className="px-2.5 py-1 rounded border border-primary/30 text-primary text-[11px] font-medium hover:bg-primary/10">
                    {t("Manage TC")}
                  </Link>
                )}
                {detailExit.exit_type === 'graduated' && (
                  <Link href={tenantUrl('/staff-panel/certificates')} className="px-2.5 py-1 rounded border border-primary/30 text-primary text-[11px] font-medium hover:bg-primary/10">
                    {t("Manage Certificate")}
                  </Link>
                )}
                <Link href={tenantUrl('/staff-panel/testimonials')} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800">
                  {t("Manage Testimonial")}
                </Link>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              {permissions?.canDelete !== false ? (<button type="button" onClick={() => handleReactivateStudent(detailExit)} className="px-3 py-1.5 rounded text-xs font-semibold text-primary dark:text-primary-light hover:bg-primary/10 cursor-pointer">
                {t("Re-Admit Student")}</button>) : <span />}
              <button type="button" onClick={() => setDetailExit(null)} className="px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer">
                {t("Close")}</button>
            </div>
        </div>)}
    </div>);
}
