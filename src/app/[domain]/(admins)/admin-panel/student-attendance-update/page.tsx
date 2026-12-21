'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/admin/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/admin/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function StudentAttendanceUpdatePage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [saving, setSaving] = useState<any>(false);
    const [targetDate, setTargetDate] = useState<any>(new Date().toISOString().substring(0, 10));
    const [attendanceRecords, setAttendanceRecords] = useState<any>([]);
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig }: any) => {
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig });
        try {
            const params = new URLSearchParams({
                date: targetDate,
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
                    status: item.status || 'present',
                    remark: item.remark || '',
                }));
                setAttendanceRecords(list);
                setHasFiltered(true);
                toast.success(`Loaded ${list.length} student attendance logs for ${targetDate}.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch attendance logs.');
            }
        }
        catch {
            toast.error('Network error loading attendance logs.');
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
    const updateStudentStatus = (studentId: any, status: any) => {
        setAttendanceRecords((prev: any) => prev.map((r: any) => (r.student_id === studentId ? { ...r, status } : r)));
    };
    const handleSave = async () => {
        if (!filterInfo || attendanceRecords.length === 0)
            return;
        setSaving(true);
        try {
            const res = await fetch(getApiEndpoint('admin-panel/students/attendance'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: targetDate,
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
                throw new Error(data.error || 'Failed to update attendance.');
            }
            toast.success(data.message || 'Attendance logs updated successfully!');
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
        {t("Target Date")}{" *"}</label>
      <input type="date" value={targetDate} onChange={(e: any) => setTargetDate(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"/>
    </div>);
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border">
        <h1 className="text-xl font-bold text-fg tracking-tight">
          {t("Modify & Update Student Attendance")}</h1>
        <p className="text-xs text-fg-subtle">
          {t("Filter by session, class, and section to edit past attendance entries and rectify absent or late marks.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} loading={loading} extraFilters={extraDateFilter} submitLabel="Load Log for Date" title={t("Filter Attendance Log")} description="Select configured academic hierarchy and date to modify attendance"/>

      {!hasFiltered ? (<StudentFilterEmptyState icon="✏️" title={t("Filter by Academic Hierarchy to Update Attendance")} description="Please select configured academic filters and Target Date above, then click 'Load Log for Date' to edit attendance records."/>) : (<div className="space-y-4">
          <div className="bg-surface border border-border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-fg">
                {t("Log for")}{' '}{targetDate}:
              </span>
              <span className="text-fg-subtle">
                {attendanceRecords.length} student records found in {[
                  filterInfo?.academicConfig?.use_department ? filterInfo?.departmentName : null,
                  filterInfo?.academicConfig?.use_semester ? filterInfo?.semesterName : null,
                  filterInfo?.academicConfig?.use_class ? filterInfo?.className : null,
                  filterInfo?.academicConfig?.use_section ? filterInfo?.sectionName : null,
                  filterInfo?.academicConfig?.use_session ? filterInfo?.sessionName : null,
                ].filter(Boolean).join(' • ') || 'Selected Filter'}
              </span>
            </div>

            <button type="button" onClick={handleSave} disabled={saving} className="px-4 py-1.5 bg-primary hover:bg-primary/90 text-light rounded text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center gap-1.5 self-start sm:self-auto">
              {saving ? 'Updating...' : '💾 Save Attendance Updates'}
            </button>
          </div>

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            {attendanceRecords.length === 0 ? (<div className="p-8 text-center text-xs text-fg-subtle">
                {t("No attendance entries found for this class and date.")}</div>) : (<div className="overflow-x-auto border border-border rounded-lg">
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
                          <select value={r.status} onChange={(e: any) => updateStudentStatus(r.student_id, e.target.value)} className={`text-xs px-2 py-1 rounded border font-semibold cursor-pointer outline-none ${r.status === 'present'
                        ? 'bg-secondary-soft text-secondary border-secondary-border'
                        : r.status === 'absent'
                            ? 'bg-primary-soft text-primary border-primary-border'
                            : r.status === 'late'
                                ? 'bg-secondary-soft text-secondary border-secondary-border'
                                : 'bg-primary-soft text-primary border-primary-border'}`}>
                            <option value="present">{t("Present")}</option>
                            <option value="absent">{t("Absent")}</option>
                            <option value="late">{t("Late")}</option>
                            <option value="leave">{t("Leave")}</option>
                          </select>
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
