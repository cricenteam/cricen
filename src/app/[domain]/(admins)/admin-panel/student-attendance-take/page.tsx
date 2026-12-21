'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/admin/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/admin/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function StudentAttendanceTakePage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [saving, setSaving] = useState<any>(false);
    const [attendanceDate, setAttendanceDate] = useState<any>(new Date().toISOString().substring(0, 10));
    const [attendanceRecords, setAttendanceRecords] = useState<any>([]);
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName }: any) => {
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName });
        try {
            const params = new URLSearchParams({
                date: attendanceDate,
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
                const list = (data.payload?.attendance || []).map((item: any) => ({
                    student_id: item.student_id,
                    registration_no: item.registration_no,
                    roll_no: item.roll_no,
                    name: item.name,
                    class_name: item.class_name,
                    section_name: item.section_name,
                    status: item.status || 'present',
                    remark: item.remark || '',
                }));
                setAttendanceRecords(list);
                setHasFiltered(true);
                toast.success(`Loaded ${list.length} students for ${attendanceDate}.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch student attendance list.');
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
        setAttendanceRecords([]);
    };
    const setAllStatus = (status: any) => {
        setAttendanceRecords((prev: any) => prev.map((r: any) => ({ ...r, status })));
        toast.success(`Set all students to ${status}.`);
    };
    const updateStudentStatus = (studentId: any, status: any) => {
        setAttendanceRecords((prev: any) => prev.map((r: any) => (r.student_id === studentId ? { ...r, status } : r)));
    };
    const handleSaveAttendance = async () => {
        if (!filterInfo || attendanceRecords.length === 0)
            return;
        setSaving(true);
        try {
            const res = await fetch(getApiEndpoint('admin-panel/students/attendance'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: attendanceDate,
                    department_id: filterInfo.departmentId || null,
                    class_id: filterInfo.classId || null,
                    section_id: filterInfo.sectionId || null,
                    session_id: filterInfo.sessionId || null,
                    semester_id: filterInfo.semesterId || null,
                    records: attendanceRecords.map((r: any) => ({
                        student_id: r.student_id,
                        status: r.status,
                        remark: r.remark,
                    })),
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to submit attendance.');
            }
            toast.success(data.message || 'Daily attendance recorded successfully!');
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSaving(false);
        }
    };
    const extraDateFilter = (<div>
      <label className="block text-[10px] font-semibold uppercase tracking-wider text-fg-muted text-fg-subtle mb-1">
        {t("Attendance Date")}{" *"}</label>
      <input type="date" value={attendanceDate} onChange={(e: any) => setAttendanceDate(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"/>
    </div>);
    const presentCount = attendanceRecords.filter((r: any) => r.status === 'present').length;
    const absentCount = attendanceRecords.filter((r: any) => r.status === 'absent').length;
    const lateCount = attendanceRecords.filter((r: any) => r.status === 'late').length;
    const leaveCount = attendanceRecords.filter((r: any) => r.status === 'leave').length;
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border">
        <h1 className="text-xl font-bold text-fg tracking-tight">
          {t("Take Student Daily Attendance")}</h1>
        <p className="text-xs text-fg-subtle">
          {t("Filter by session, class, and section to record daily classroom attendance and roll calls.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} loading={loading} extraFilters={extraDateFilter} submitLabel="Load Roll Call" title={t("Classroom Roll Call Filter")} description="Select configured academic hierarchy and date to take attendance"/>

      {!hasFiltered ? (<StudentFilterEmptyState icon="📅" title={t("Filter by Academic Hierarchy to Take Attendance")} description="Please select the configured academic filters and Attendance Date above, then click 'Load Roll Call' to record attendance."/>) : (<div className="space-y-4">
          <div className="bg-surface border border-border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-fg">
                {t("Date")}{":"}{' '}{attendanceDate}
              </span>
              <span className="px-2.5 py-1 rounded bg-secondary-soft text-secondary font-semibold text-[11px]">
                {t("Present")}{":"}{' '}{presentCount}
              </span>
              <span className="px-2.5 py-1 rounded bg-primary-soft text-primary font-semibold text-[11px]">
                {t("Absent")}{":"}{' '}{absentCount}
              </span>
              <span className="px-2.5 py-1 rounded bg-secondary-soft text-secondary font-semibold text-[11px]">
                {t("Late")}{":"}{' '}{lateCount}
              </span>
              <span className="px-2.5 py-1 rounded bg-primary-soft text-primary font-semibold text-[11px]">
                {t("Leave")}{":"}{' '}{leaveCount}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setAllStatus('present')} className="px-2.5 py-1 text-[11px] font-medium rounded border border-secondary-border text-secondary hover:bg-secondary-soft cursor-pointer">
                {t("All Present")}</button>
              <button type="button" onClick={() => setAllStatus('absent')} className="px-2.5 py-1 text-[11px] font-medium rounded border border-primary-border text-primary hover:bg-primary-soft cursor-pointer">
                {t("All Absent")}</button>
              <button type="button" onClick={handleSaveAttendance} disabled={saving} className="px-4 py-1.5 bg-primary hover:bg-primary/90 text-light rounded text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
                {saving ? 'Saving...' : '💾 Save Roll Call'}
              </button>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            {attendanceRecords.length === 0 ? (<div className="p-8 text-center text-xs text-fg-subtle">
                {t("No active students found in this class/section.")}</div>) : (<div className="overflow-x-auto border border-border rounded-lg">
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
                    {attendanceRecords.map((r: any) => (<tr key={r.student_id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                        <td className="px-3 py-2 font-mono font-bold text-fg">
                          {r.roll_no || '—'}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-fg-muted text-fg-subtle">
                          {r.registration_no}
                        </td>
                        <td className="px-3 py-2 font-medium text-fg">
                          {r.name || <span className="text-fg-subtle italic">{t("Unnamed")}</span>}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <div className="inline-flex rounded-lg border border-border p-0.5 bg-surface-muted bg-surface-hover gap-0.5">
                            {['present', 'absent', 'late', 'leave'].map((st: any) => (<button key={st} type="button" onClick={() => updateStudentStatus(r.student_id, st)} className={`px-2 py-1 rounded text-[10px] font-bold uppercase transition-colors cursor-pointer ${r.status === st
                            ? st === 'present'
                                ? 'bg-secondary text-light'
                                : st === 'absent'
                                    ? 'bg-primary text-light'
                                    : st === 'late'
                                        ? 'bg-secondary text-light'
                                        : 'bg-primary text-light'
                            : 'text-fg-muted text-fg-subtle hover:text-fg'}`}>
                                {st[0]}
                              </button>))}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <input type="text" value={r.remark} onChange={(e: any) => {
                        const val = e.target.value;
                        setAttendanceRecords((prev: any) => prev.map((item: any) => item.student_id === r.student_id ? { ...item, remark: val } : item));
                    }} className="w-full text-[11px] px-2 py-1 rounded border border-border bg-surface text-fg outline-none focus:border-primary"/>
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>)}
          </div>
        </div>)}
    </div>);
}
