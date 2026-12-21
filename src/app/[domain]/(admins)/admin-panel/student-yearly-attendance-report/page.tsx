'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/admin/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/admin/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];
export default function StudentYearlyAttendanceReportPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [targetYear, setTargetYear] = useState<any>(String(new Date().getFullYear()));
    const [students, setStudents] = useState<any>([]);
    const [studentSummaries, setStudentSummaries] = useState<any>([]);
    const [dailySummaries, setDailySummaries] = useState<any>([]);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [activeTab, setActiveTab] = useState<any>('students');
    const currentYear = new Date().getFullYear();
    const yearOptions = [currentYear + 1, currentYear, currentYear - 1, currentYear - 2, currentYear - 3, currentYear - 4];
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig }: any) => {
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig });
        try {
            const attParams = new URLSearchParams({ year: targetYear });
            const stuParams = new URLSearchParams();
            if (departmentId) { attParams.set('department_id', departmentId); stuParams.set('department_id', departmentId); }
            if (sessionId) { attParams.set('session_id', sessionId); stuParams.set('session_id', sessionId); }
            if (semesterId) { attParams.set('semester_id', semesterId); stuParams.set('semester_id', semesterId); }
            if (classId) { attParams.set('class_id', classId); stuParams.set('class_id', classId); }
            if (sectionId) { attParams.set('section_id', sectionId); stuParams.set('section_id', sectionId); }
            const [attRes, stuRes] = await Promise.all([
                fetch(getApiEndpoint(`admin-panel/students/attendance?${attParams.toString()}`)).then((r: any) => r.json()).catch(() => ({})),
                fetch(getApiEndpoint(`admin-panel/students?${stuParams.toString()}`)).then((r: any) => r.json()).catch(() => ({})),
            ]);
            const stuList = stuRes?.payload?.students || [];
            const sumList = attRes?.payload?.summary || [];
            const stuSums = attRes?.payload?.student_summaries || [];
            setStudents(stuList);
            setDailySummaries(sumList);
            setStudentSummaries(stuSums);
            setHasFiltered(true);
            toast.success(`Generated annual attendance report for ${targetYear}.`);
        }
        catch {
            toast.error('Network error loading annual attendance report.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setStudents([]);
        setStudentSummaries([]);
        setDailySummaries([]);
        setSearchTerm('');
    };
    const extraYearFilter = (<div>
      <label className="block text-[10px] font-semibold uppercase tracking-wider text-fg-muted text-fg-subtle mb-1">
        {t("Academic Year")}{" *"}</label>
      <select value={targetYear} onChange={(e: any) => setTargetYear(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary cursor-pointer">
        {yearOptions.map((yr: any) => (<option key={yr} value={yr}>
            {yr}
          </option>))}
      </select>
    </div>);
    const statsMap: any = {};
    studentSummaries.forEach((s: any) => {
        statsMap[s.student_id] = {
            present: parseInt(s.present_count || 0, 10),
            absent: parseInt(s.absent_count || 0, 10),
            late: parseInt(s.late_count || 0, 10),
            leave: parseInt(s.leave_count || 0, 10),
            total: parseInt(s.total_days || 0, 10),
        };
    });
    const distinctDates = new Set(dailySummaries.map((s: any) => String(s.date).substring(0, 10)));
    const totalDaysHeld = distinctDates.size;
    const monthlyBreakdown = Array.from({ length: 12 }, (_: any, i: any) => {
        const monthNum = String(i + 1).padStart(2, '0');
        const monthKey = `${targetYear}-${monthNum}`;
        const monthEntries = dailySummaries.filter((d: any) => String(d.date).startsWith(monthKey));
        const datesInMonth = new Set(monthEntries.map((e: any) => String(e.date).substring(0, 10)));
        const presents = monthEntries
            .filter((e: any) => e.status === 'present')
            .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
        const absents = monthEntries
            .filter((e: any) => e.status === 'absent')
            .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
        const late = monthEntries
            .filter((e: any) => e.status === 'late')
            .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
        const leave = monthEntries
            .filter((e: any) => e.status === 'leave')
            .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
        const totalLogs = presents + absents + late + leave;
        const rate = totalLogs > 0 ? Math.round(((presents + late) / totalLogs) * 100) : 0;
        return {
            monthNum,
            monthName: MONTH_NAMES[i],
            days: datesInMonth.size,
            presents,
            absents,
            late,
            leave,
            rate,
            hasData: datesInMonth.size > 0,
        };
    });
    const totalLogsAll = dailySummaries.reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
    const totalPresentsAll = dailySummaries
        .filter((e: any) => e.status === 'present')
        .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
    const totalLatesAll = dailySummaries
        .filter((e: any) => e.status === 'late')
        .reduce((acc: any, curr: any) => acc + parseInt(curr.count, 10), 0);
    const overallAnnualRate = totalLogsAll > 0 ? Math.round(((totalPresentsAll + totalLatesAll) / totalLogsAll) * 100) : 0;
    const filteredStudents = students.filter((s: any) => {
        if (!searchTerm)
            return true;
        const term = searchTerm.toLowerCase();
        return ((s.name && s.name.toLowerCase().includes(term)) ||
            (s.registration_no && s.registration_no.toLowerCase().includes(term)) ||
            (s.roll_no && String(s.roll_no).toLowerCase().includes(term)));
    });
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-fg tracking-tight">
            {t("Yearly Student Attendance Report")}</h1>
          <p className="text-xs text-fg-subtle">
            {t("Filter by academic session, class, section, and year to examine aggregate annual attendance and individual records.")}</p>
        </div>
        {hasFiltered && (<button onClick={() => window.print()} className="self-start sm:self-auto text-xs px-3 py-1.5 rounded border border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted text-fg font-medium transition cursor-pointer">
            {t("🖨️ Print Annual Report")}</button>)}
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} loading={loading} extraFilters={extraYearFilter} submitLabel="Generate Annual Report" title={t("Annual Attendance Filter")} description="Select configured academic hierarchy and academic year to compile annual report"/>

      {!hasFiltered ? (<StudentFilterEmptyState icon="📊" title={t("Filter by Academic Hierarchy to View Annual Report")} description="Please select the configured academic filters and Year above, then click 'Generate Annual Report' to inspect results."/>) : (<div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">{t("Academic Year")}</span>
              <span className="text-lg font-bold font-mono text-fg mt-1 block">{targetYear}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">{t("Enrolled Students")}</span>
              <span className="text-lg font-bold font-mono text-fg mt-1 block">{students.length}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">{t("Instructional Days")}</span>
              <span className="text-lg font-bold font-mono text-primary mt-1 block">{totalDaysHeld} {t("Days")}</span>
            </div>
            <div className="bg-surface border border-border rounded-lg p-3.5">
              <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block">{t("Annual Attendance Rate")}</span>
              <span className={`text-lg font-bold font-mono mt-1 block ${overallAnnualRate >= 80 ? 'text-secondary' : overallAnnualRate >= 60 ? 'text-secondary' : 'text-primary'}`}>
                {overallAnnualRate}%
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 border-b border-border pb-2">
            <button onClick={() => setActiveTab('students')} className={`text-xs px-3 py-1.5 rounded font-medium transition cursor-pointer ${activeTab === 'students'
                ? 'bg-primary bg-surface text-light text-fg'
                : 'text-fg-muted text-fg-subtle hover:bg-surface-muted hover:bg-surface-hover'}`}>
              Student Annual Dossier ({students.length})
            </button>
            <button onClick={() => setActiveTab('monthly')} className={`text-xs px-3 py-1.5 rounded font-medium transition cursor-pointer ${activeTab === 'monthly'
                ? 'bg-primary bg-surface text-light text-fg'
                : 'text-fg-muted text-fg-subtle hover:bg-surface-muted hover:bg-surface-hover'}`}>
              {t("Monthly Aggregate Breakdown")}</button>
          </div>

          {activeTab === 'students' && (<div className="bg-surface border border-border rounded-lg p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-fg">
                  {t("Annual Attendance Summary")}{":"}{' '}
                  {[
                    filterInfo?.academicConfig?.use_department ? filterInfo?.departmentName : null,
                    filterInfo?.academicConfig?.use_semester ? filterInfo?.semesterName : null,
                    filterInfo?.academicConfig?.use_class ? filterInfo?.className : null,
                    filterInfo?.academicConfig?.use_section ? filterInfo?.sectionName : null,
                  ].filter(Boolean).join(' • ') || 'Selected Filter'} - Year {targetYear}
                </h3>
                <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="text-xs px-3 py-1.5 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none w-full sm:w-64"/>
              </div>

              {filteredStudents.length === 0 ? (<div className="p-8 text-center text-xs text-fg-subtle">
                  {t("No students found matching your criteria.")}</div>) : (<div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-left text-xs text-fg-muted">
                    <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
                      <tr>
                        <th className="px-3 py-2.5">{t("Roll")}</th>
                        <th className="px-3 py-2.5">{t("Reg No")}</th>
                        <th className="px-3 py-2.5">{t("Student Name")}</th>
                        <th className="px-3 py-2.5 text-center">{t("Present Days")}</th>
                        <th className="px-3 py-2.5 text-center">{t("Absent Days")}</th>
                        <th className="px-3 py-2.5 text-center">{t("Late")}</th>
                        <th className="px-3 py-2.5 text-center">{t("Leave")}</th>
                        <th className="px-3 py-2.5 text-right">{t("Annual Rate")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredStudents.map((st: any) => {
                        const sStat = statsMap[st.id] || { present: 0, absent: 0, late: 0, leave: 0, total: 0 };
                        const sTotal = sStat.total;
                        const sRate = sTotal > 0 ? Math.round(((sStat.present + sStat.late) / sTotal) * 100) : 0;
                        return (<tr key={st.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                            <td className="px-3 py-2 font-mono font-medium text-fg">
                              {st.roll_no || '—'}
                            </td>
                            <td className="px-3 py-2 font-mono text-fg-muted text-fg-subtle">
                              {st.registration_no}
                            </td>
                            <td className="px-3 py-2 font-medium text-fg">
                              {st.name || <span className="italic text-fg-subtle">{t("No Name")}</span>}
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-secondary font-semibold">
                              {sStat.present}
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-primary font-semibold">
                              {sStat.absent}
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-secondary">
                              {sStat.late}
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-primary">
                              {sStat.leave}
                            </td>
                            <td className="px-3 py-2 text-right">
                              {sTotal === 0 ? (<span className="text-[10px] text-fg-subtle italic">{t("No records")}</span>) : (<span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono ${sRate >= 80
                                    ? 'bg-secondary-soft text-secondary'
                                    : sRate >= 60
                                        ? 'bg-secondary-soft text-secondary'
                                        : 'bg-primary-soft text-primary'}`}>
                                  {sRate}%
                                </span>)}
                            </td>
                          </tr>);
                    })}
                    </tbody>
                  </table>
                </div>)}
            </div>)}

          {activeTab === 'monthly' && (<div className="bg-surface border border-border rounded-lg p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fg">
                {t("12-Month Calendar Analysis for Year")}{' '}{targetYear}
              </h3>
              <div className="overflow-x-auto border border-border rounded-lg">
                <table className="w-full text-left text-xs text-fg-muted">
                  <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
                    <tr>
                      <th className="px-3 py-2.5">{t("Month")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Days Held")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Total Presents")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Total Absences")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Total Late")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Total Leaves")}</th>
                      <th className="px-3 py-2.5 text-right">{t("Average Attendance")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {monthlyBreakdown.map((m: any) => (<tr key={m.monthNum} className="hover:bg-bg-subtle hover:bg-surface-hover">
                        <td className="px-3 py-2 font-medium text-fg">
                          {m.monthName} ({m.monthNum})
                        </td>
                        <td className="px-3 py-2 text-center font-mono text-fg-muted">
                          {m.days}
                        </td>
                        <td className="px-3 py-2 text-center font-mono text-secondary font-semibold">
                          {m.presents}
                        </td>
                        <td className="px-3 py-2 text-center font-mono text-primary font-semibold">
                          {m.absents}
                        </td>
                        <td className="px-3 py-2 text-center font-mono text-secondary">
                          {m.late}
                        </td>
                        <td className="px-3 py-2 text-center font-mono text-primary">
                          {m.leave}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {m.days === 0 ? (<span className="text-[10px] text-fg-subtle italic">{t("No classes held")}</span>) : (<span className={`px-2 py-0.5 rounded text-[11px] font-bold font-mono ${m.rate >= 80
                            ? 'bg-secondary-soft text-secondary'
                            : m.rate >= 60
                                ? 'bg-secondary-soft text-secondary'
                                : 'bg-primary-soft text-primary'}`}>
                              {m.rate}%
                            </span>)}
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>
            </div>)}
        </div>)}
    </div>);
}
