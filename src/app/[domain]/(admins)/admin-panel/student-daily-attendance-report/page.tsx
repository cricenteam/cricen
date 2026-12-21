'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/admin/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/admin/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function StudentDailyAttendanceReportPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [reportDate, setReportDate] = useState<any>(new Date().toISOString().substring(0, 10));
    const [records, setRecords] = useState<any>([]);
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig }: any) => {
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig });
        try {
            const params = new URLSearchParams({
                date: reportDate,
            });
            if (departmentId)
                params.set('department_id', departmentId);
            if (sessionId)
                params.set('session_id', sessionId);
            if (semesterId)
                params.set('semester_id', semesterId);
            if (classId)
                params.set('class_id', classId);
            if (sectionId)
                params.set('section_id', sectionId);
            const res = await fetch(getApiEndpoint(`admin-panel/students/attendance?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                const list = data.payload?.attendance || [];
                setRecords(list);
                setHasFiltered(true);
                toast.success(`Generated daily report for ${reportDate}.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch attendance report.');
            }
        }
        catch {
            toast.error('Network error generating report.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setRecords([]);
    };
    const extraDateFilter = (<div>
      <label className="block text-[10px] font-semibold uppercase tracking-wider text-fg-muted text-fg-subtle mb-1">
        {t("Report Date")}{" *"}</label>
      <input type="date" value={reportDate} onChange={(e: any) => setReportDate(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"/>
    </div>);
    const total = records.length;
    const present = records.filter((r: any) => r.status === 'present').length;
    const absent = records.filter((r: any) => r.status === 'absent').length;
    const late = records.filter((r: any) => r.status === 'late').length;
    const leave = records.filter((r: any) => r.status === 'leave').length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-fg tracking-tight">
            {t("Daily Student Attendance Report")}</h1>
          <p className="text-xs text-fg-subtle">
            {t("Filter by session, class, section, and date to generate daily attendance metrics and printable audit records.")}</p>
        </div>

        {hasFiltered && (<button type="button" onClick={() => window.print()} className="px-3 py-1.5 rounded border border-border hover:bg-bg-subtle text-xs font-semibold cursor-pointer flex items-center gap-1.5 self-start sm:self-auto">
            <span>🖨️</span> {t("Print Report")}</button>)}
      </div>

      <div className="print:hidden">
        <StudentFilterBar onFilter={loadData} onReset={handleReset} loading={loading} extraFilters={extraDateFilter} submitLabel="Generate Report" title={t("Daily Attendance Report Filter")} description="Select configured academic hierarchy and date to produce report"/>
      </div>

      {!hasFiltered ? (<StudentFilterEmptyState icon="📊" title={t("Filter by Academic Hierarchy to Generate Daily Report")} description="Please select configured academic filters and Date above, then click 'Generate Report' to view attendance metrics."/>) : (<div className="space-y-4">
          <div className="hidden print:block text-center border-b pb-3 mb-3">
            <h2 className="text-lg font-bold uppercase">{website?.name || 'Institutional Portal'}</h2>
            <p className="text-xs text-fg-muted">{t("Daily Student Attendance Audit Report")}</p>
            <p className="text-[11px] font-mono text-fg-subtle mt-1">
              {t("Date")}{":"}{' '}{reportDate} {"| "}
              {[
                filterInfo?.academicConfig?.use_department ? filterInfo?.departmentName : null,
                filterInfo?.academicConfig?.use_semester ? filterInfo?.semesterName : null,
                filterInfo?.academicConfig?.use_class ? filterInfo?.className : null,
                filterInfo?.academicConfig?.use_section ? filterInfo?.sectionName : null,
                filterInfo?.academicConfig?.use_session ? filterInfo?.sessionName : null,
              ].filter(Boolean).join(' | ')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-surface border border-border rounded-lg p-3">
              <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">{t("Total Roster")}</span>
              <span className="text-xl font-bold font-mono text-fg mt-1 block">{total}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3">
              <span className="text-[10px] font-semibold text-secondary uppercase tracking-wider block">{t("Present")}</span>
              <span className="text-xl font-bold font-mono text-secondary mt-1 block">{present}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3">
              <span className="text-[10px] font-semibold text-primary uppercase tracking-wider block">{t("Absent")}</span>
              <span className="text-xl font-bold font-mono text-primary mt-1 block">{absent}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3">
              <span className="text-[10px] font-semibold text-secondary uppercase tracking-wider block">{t("Late / Leave")}</span>
              <span className="text-xl font-bold font-mono text-secondary mt-1 block">{late + leave}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3">
              <span className="text-[10px] font-semibold text-primary uppercase tracking-wider block">{t("Attendance Rate")}</span>
              <span className="text-xl font-bold font-mono text-primary mt-1 block">{rate}%</span>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            {records.length === 0 ? (<div className="p-8 text-center text-xs text-fg-subtle">
                {t("No attendance logs found for this date and class.")}</div>) : (<div className="overflow-x-auto border border-border rounded-lg">
                <table className="w-full text-left text-xs text-fg-muted">
                  <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
                    <tr>
                      <th className="px-3 py-2.5">{t("Roll No")}</th>
                      <th className="px-3 py-2.5">{t("Reg No")}</th>
                      <th className="px-3 py-2.5">{t("Student Name")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Status")}</th>
                      <th className="px-3 py-2.5">{t("Remark")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {records.map((r: any) => (<tr key={r.student_id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                        <td className="px-3 py-2 font-mono font-bold text-fg">{r.roll_no || '—'}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-fg-muted text-fg-subtle">{r.registration_no}</td>
                        <td className="px-3 py-2 font-medium text-fg">{r.name || 'Unnamed'}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${r.status === 'present'
                        ? 'bg-secondary-soft text-secondary'
                        : r.status === 'absent'
                            ? 'bg-primary-soft text-primary'
                            : r.status === 'late'
                                ? 'bg-secondary-soft text-secondary'
                                : 'bg-primary-soft text-primary'}`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-fg-subtle text-[11px]">{r.remark || '—'}</td>
                      </tr>))}
                  </tbody>
                </table>
              </div>)}
          </div>
        </div>)}
    </div>);
}
