'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function SearchFilteredStudentsPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [students, setStudents] = useState<any>([]);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, className, sectionName, academicConfig: barCfg }: any) => {
        if (barCfg) setAcademicConfig(barCfg);
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, className, sectionName });
        try {
            const params = new URLSearchParams();
            if (departmentId) params.set('department_id', departmentId);
            if (sessionId) params.set('session_id', sessionId);
            if (semesterId) params.set('semester_id', semesterId);
            if (classId) params.set('class_id', classId);
            if (sectionId) params.set('section_id', sectionId);
            const res = await fetch(getApiEndpoint(`staff/panel/students?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setStudents(data.payload?.students || []);
                if (data.academicConfig || data.payload?.academicConfig) {
                    setAcademicConfig(data.academicConfig || data.payload.academicConfig);
                }
                setHasFiltered(true);
                toast.success(`Found ${(data.payload?.students || []).length} students.`);
            }
            else {
                toast.error(data.error || 'Failed to search students.');
            }
        }
        catch {
            toast.error('Network error loading students.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setStudents([]);
        setStatusFilter('all');
    };
    const filtered = students.filter((s: any) => {
        if (statusFilter !== 'all' && s.verification_status !== statusFilter)
            return false;
        if (!searchTerm.trim())
            return true;
        const term = searchTerm.toLowerCase();
        return (s.registration_no?.toLowerCase().includes(term) ||
            s.roll_no?.toLowerCase().includes(term) ||
            s.name?.toLowerCase().includes(term) ||
            s.student_unique_id?.toLowerCase().includes(term));
    });
    const labels = academicConfig?.labels || { department: 'Department', session: 'Academic Year', class: 'Class', section: 'Section' };
    const formatScopeCell = (s: any) => {
        const parts: string[] = [];
        if (academicConfig?.use_department && s.department_name) parts.push(s.department_name);
        if (academicConfig?.use_class && s.class_name) parts.push(`${s.class_name}${s.section_name ? ` (${s.section_name})` : ''}`);
        else if (academicConfig?.use_section && s.section_name) parts.push(s.section_name);
        if (academicConfig?.use_session && s.session_name) parts.push(s.session_name);
        return parts.length > 0 ? parts.join(' • ') : '—';
    };
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
          {t("Advanced Multi-Criteria Student Search")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Filter by configured academic hierarchy and profile verification status to find specific student groups.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} onConfigLoaded={setAcademicConfig} loading={loading} title={t("Multi-Criteria Academic Filter")} description="Select configured hierarchy filters to initiate query"/>

      {!hasFiltered ? (<StudentFilterEmptyState title={t("Select Academic Filters to Search Roster")} description="Choose configured academic filters above and click 'View Data' to run the multi-filter student search."/>) : (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t("Filtered")}{":"}</span>
              {academicConfig?.use_department && (<span className="px-2 py-0.5 rounded text-[11px] font-medium bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                {labels.department}: {filterInfo?.departmentName}
              </span>)}
              {academicConfig?.use_session && (<span className="px-2 py-0.5 rounded text-[11px] font-mono bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                {filterInfo?.sessionName}
              </span>)}
              {academicConfig?.use_class && (<span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {labels.class}: {filterInfo?.className}
              </span>)}
              {academicConfig?.use_section && (<span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {labels.section}: {filterInfo?.sectionName}
              </span>)}
              <span className="text-xs text-slate-400">({filtered.length} {t("matches")}{")"}</span>
            </div>

            <div className="flex items-center gap-2">
              <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                <option value="all">{t("All Verification Statuses")}</option>
                <option value="verified">{t("Verified")}</option>
                <option value="submitted">{t("Submitted")}</option>
                <option value="pending_setup">{t("Pending Setup")}</option>
                <option value="rejected">{t("Rejected")}</option>
              </select>

              <input type="text" placeholder={t("Search reg no, roll, name...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="text-xs px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"/>
            </div>
          </div>

          {filtered.length === 0 ? (<div className="p-8 text-center text-xs text-slate-400">
              {t("No students match the selected filter criteria.")}</div>) : (<div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5">{t("Reg No")}</th>
                    <th className="px-3 py-2.5">{t("Roll No")}</th>
                    <th className="px-3 py-2.5">{t("Student Unique ID")}</th>
                    <th className="px-3 py-2.5">{t("Full Name")}</th>
                    <th className="px-3 py-2.5">{t("Academic Scope")}</th>
                    <th className="px-3 py-2.5">{t("Contact Number")}</th>
                    <th className="px-3 py-2.5">{t("Verification")}</th>
                    <th className="px-3 py-2.5">{t("Active")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((s: any) => (<tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-white">
                        {s.registration_no}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {s.roll_no || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[10px] text-slate-500">
                        {s.student_unique_id}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                        {s.name || <span className="text-slate-400 italic">{t("Not set")}</span>}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                        {formatScopeCell(s)}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {s.number || '—'}
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${s.verification_status === 'verified'
                        ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20'
                        : s.verification_status === 'submitted'
                            ? 'bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}>
                          {s.verification_status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${s.is_active
                        ? 'text-secondary dark:text-secondary-light'
                        : 'text-primary dark:text-primary-light'}`}>
                          {s.is_active ? 'Active' : 'Dropped Out'}
                        </span>
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>)}
        </div>)}
    </div>);
}
