'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/admin/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/admin/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function StudentMonthlyAttendanceReportPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [targetMonth, setTargetMonth] = useState<any>(new Date().toISOString().substring(0, 7));
    const [summaryData, setSummaryData] = useState<any>([]);
    const [students, setStudents] = useState<any>([]);
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig }: any) => {
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig });
        try {
            const attParams = new URLSearchParams({ month: targetMonth });
            const stuParams = new URLSearchParams();
            if (departmentId) { attParams.set('department_id', departmentId); stuParams.set('department_id', departmentId); }
            if (sessionId) { attParams.set('session_id', sessionId); stuParams.set('session_id', sessionId); }
            if (semesterId) { attParams.set('semester_id', semesterId); stuParams.set('semester_id', semesterId); }
            if (classId) { attParams.set('class_id', classId); stuParams.set('class_id', classId); }
            if (sectionId) { attParams.set('section_id', sectionId); stuParams.set('section_id', sectionId); }
            const [sumRes, stuRes] = await Promise.all([
                fetch(getApiEndpoint(`admin-panel/students/attendance?${attParams.toString()}`)).then((r: any) => r.json()).catch(() => ({})),
                fetch(getApiEndpoint(`admin-panel/students?${stuParams.toString()}`)).then((r: any) => r.json()).catch(() => ({})),
            ]);
            const sumList = sumRes?.payload?.summary || [];
            const stuList = stuRes?.payload?.students || [];
            setSummaryData(sumList);
            setStudents(stuList);
            setHasFiltered(true);
            toast.success(`Generated monthly report for ${targetMonth}.`);
        }
        catch {
            toast.error('Network error loading monthly report.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setSummaryData([]);
        setStudents([]);
    };
    const extraMonthFilter = (<div>
      <label className="block text-[10px] font-semibold uppercase tracking-wider text-fg-muted text-fg-subtle mb-1">
        {t("Target Month")}{" *"}</label>
      <input type="month" value={targetMonth} onChange={(e: any) => setTargetMonth(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"/>
    </div>);
    const dateMap: any = {};
    summaryData.forEach((item: any) => {
        const dStr = String(item.date).substring(0, 10);
        if (!dateMap[dStr])
            dateMap[dStr] = { date: dStr, present: 0, absent: 0, late: 0, leave: 0 };
        if (item.status === 'present')
            dateMap[dStr].present += parseInt(item.count, 10);
        if (item.status === 'absent')
            dateMap[dStr].absent += parseInt(item.count, 10);
        if (item.status === 'late')
            dateMap[dStr].late += parseInt(item.count, 10);
        if (item.status === 'leave')
            dateMap[dStr].leave += parseInt(item.count, 10);
    });
    const dateRows = Object.values(dateMap).sort((a: any, b: any) => b.date.localeCompare(a.date));
    const totalRecordedDays = dateRows.length;
    const totalPresents = summaryData
        .filter((s: any) => s.status === 'present')
        .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
    const totalAbsents = summaryData
        .filter((s: any) => s.status === 'absent')
        .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border">
        <h1 className="text-xl font-bold text-fg tracking-tight">
          {t("Monthly Student Attendance Report")}</h1>
        <p className="text-xs text-fg-subtle">
          {t("Filter by session, class, section, and month to evaluate attendance consistency and monthly attendance rates.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} loading={loading} extraFilters={extraMonthFilter} submitLabel="Generate Monthly Summary" title={t("Monthly Attendance Filter")} description="Select configured academic hierarchy and month to generate analytics"/>

      {!hasFiltered ? (<StudentFilterEmptyState icon="🗓️" title={t("Filter by Academic Hierarchy to View Monthly Report")} description="Please select configured academic filters and Month above, then click 'Generate Monthly Summary' to display attendance data."/>) : (<div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">{t("Month Target")}</span>
              <span className="text-lg font-bold font-mono text-fg mt-1 block">{targetMonth}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">{t("Instructional Days")}</span>
              <span className="text-lg font-bold font-mono text-fg mt-1 block">{totalRecordedDays} {t("Days")}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-secondary uppercase tracking-wider block">{t("Total Presents")}</span>
              <span className="text-lg font-bold font-mono text-secondary mt-1 block">{totalPresents}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-primary uppercase tracking-wider block">{t("Total Absences")}</span>
              <span className="text-lg font-bold font-mono text-primary mt-1 block">{totalAbsents}</span>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-fg">
              {t("Daily Breakdown for")}{' '}
              {[
                filterInfo?.academicConfig?.use_department ? filterInfo?.departmentName : null,
                filterInfo?.academicConfig?.use_semester ? filterInfo?.semesterName : null,
                filterInfo?.academicConfig?.use_class ? filterInfo?.className : null,
                filterInfo?.academicConfig?.use_section ? filterInfo?.sectionName : null,
              ].filter(Boolean).join(' • ') || 'Selected Filter'} - {targetMonth}
            </h3>

            {dateRows.length === 0 ? (<div className="p-8 text-center text-xs text-fg-subtle">
                {t("No attendance records logged in this month for selected class.")}</div>) : (<div className="overflow-x-auto border border-border rounded-lg">
                <table className="w-full text-left text-xs text-fg-muted">
                  <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
                    <tr>
                      <th className="px-3 py-2.5">{t("Date")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Present")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Absent")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Late")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Leave")}</th>
                      <th className="px-3 py-2.5 text-right">{t("Attendance Ratio")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {dateRows.map((row: any) => {
                    const dayTotal = row.present + row.absent + row.late + row.leave;
                    const dayPct = dayTotal > 0 ? Math.round(((row.present + row.late) / dayTotal) * 100) : 0;
                    return (<tr key={row.date} className="hover:bg-bg-subtle hover:bg-surface-hover">
                          <td className="px-3 py-2 font-mono font-medium text-fg">
                            {row.date}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-secondary font-semibold">
                            {row.present}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-primary font-semibold">
                            {row.absent}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-secondary">
                            {row.late}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-primary">
                            {row.leave}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono ${dayPct >= 80
                            ? 'bg-secondary-soft text-secondary'
                            : dayPct >= 60
                                ? 'bg-secondary-soft text-secondary'
                                : 'bg-primary-soft text-primary'}`}>
                              {dayPct}%
                            </span>
                          </td>
                        </tr>);
                })}
                  </tbody>
                </table>
              </div>)}
          </div>
        </div>)}
    </div>);
}
