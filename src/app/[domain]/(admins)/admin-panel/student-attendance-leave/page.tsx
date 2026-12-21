'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/admin/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/admin/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function StudentAttendanceLeavePage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [students, setStudents] = useState<any>([]);
    const [selectedStudentId, setSelectedStudentId] = useState<any>('');
    const [leaveDate, setLeaveDate] = useState<any>(new Date().toISOString().substring(0, 10));
    const [leaveReason, setLeaveReason] = useState<any>('Medical Leave');
    const [leaveNotes, setLeaveNotes] = useState<any>('');
    const [submittingLeave, setSubmittingLeave] = useState<any>(false);
    const loadData = async ({ sessionId, classId, sectionId, sessionName, className, sectionName }: any) => {
        setLoading(true);
        setFilterInfo({ sessionId, classId, sectionId, sessionName, className, sectionName });
        try {
            const params = new URLSearchParams({ session_id: sessionId, class_id: classId });
            if (sectionId)
                params.set('section_id', sectionId);
            const res = await fetch(getApiEndpoint(`admin-panel/students?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                const list = data.payload?.students || [];
                setStudents(list);
                if (list[0])
                    setSelectedStudentId(String(list[0].id));
                setHasFiltered(true);
                toast.success(`Loaded ${list.length} students in this class/section.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch students.');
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
        setSelectedStudentId('');
    };
    const handleRecordLeave = async (e: any) => {
        e.preventDefault();
        if (!selectedStudentId) {
            toast.error('Please select a student.');
            return;
        }
        setSubmittingLeave(true);
        try {
            const res = await fetch(getApiEndpoint('admin-panel/students/attendance'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: leaveDate,
                    class_id: filterInfo?.classId,
                    section_id: filterInfo?.sectionId || null,
                    session_id: filterInfo?.sessionId || null,
                    records: [
                        {
                            student_id: selectedStudentId,
                            status: 'leave',
                            remark: `${leaveReason}: ${leaveNotes}`.trim(),
                        },
                    ],
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to record leave.');
            }
            toast.success(`Leave recorded for student on ${leaveDate}!`);
            setLeaveNotes('');
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmittingLeave(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border">
        <h1 className="text-xl font-bold text-fg tracking-tight">
          {t("Student Leave Management & Excusal Input")}</h1>
        <p className="text-xs text-fg-subtle">
          {t("Filter by session, class, and section to authorize excused absences and record official medical/family leaves.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} loading={loading} title={t("Filter Roster for Leave Input")} description="Select session, class, and section to record student leave"/>

      {!hasFiltered ? (<StudentFilterEmptyState icon="📝" title={t("Filter by Session, Class & Section to Manage Leaves")} description="Please select Academic Session, Class, and Section above, then click 'View Data' to grant and record student leaves."/>) : (<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-surface border border-border rounded-lg p-5 space-y-4">
            <div className="border-b border-border pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Record Leave for Student")}</h3>
              <p className="text-[11px] text-fg-subtle">
                {t("Grant authorized leave for enrolled student in")}{' '}{filterInfo?.className}
              </p>
            </div>

            <form onSubmit={handleRecordLeave} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                  {t("Select Student")}{" *"}</label>
                <select required value={selectedStudentId} onChange={(e: any) => setSelectedStudentId(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary cursor-pointer">
                  <option value="">{t("Select Student")}</option>
                  {students.map((s: any) => (<option key={s.id} value={s.id}>
                      {s.roll_no ? `[Roll: ${s.roll_no}] ` : ''}{s.name || 'Unnamed'} {"("}{t("Reg")}{":"}{' '}{s.registration_no})
                    </option>))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                  {t("Leave Date")}{" *"}</label>
                <input type="date" required value={leaveDate} onChange={(e: any) => setLeaveDate(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                  {t("Reason for Absence")}</label>
                <select value={leaveReason} onChange={(e: any) => setLeaveReason(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary cursor-pointer">
                  <option value="Medical Leave">{t("Medical / Sick Leave")}</option>
                  <option value="Family Emergency">{t("Family Emergency")}</option>
                  <option value="Religious Observance">{t("Religious Observance")}</option>
                  <option value="Official Institutional Representation">{t("Institutional Representation")}</option>
                  <option value="Other Excused Reason">{t("Other Excused Reason")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                  {t("Additional Notes & Parent Approval Remark")}</label>
                <textarea rows={2} value={leaveNotes} onChange={(e: any) => setLeaveNotes(e.target.value)} className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary resize-none"/>
              </div>

              <div className="pt-2 flex justify-end">
                <button type="submit" disabled={submittingLeave || students.length === 0} className="px-5 py-2 bg-primary hover:bg-primary/90 text-light rounded text-xs font-semibold cursor-pointer disabled:opacity-50">
                  {submittingLeave ? 'Recording...' : '📝 Submit Leave Entry'}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg">
              Eligible Students Roster ({students.length})
            </h3>
            <div className="max-h-80 overflow-y-auto border border-border rounded-lg">
              <table className="w-full text-left text-xs text-fg-muted">
                <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle sticky top-0">
                  <tr>
                    <th className="px-3 py-2">{t("Roll")}</th>
                    <th className="px-3 py-2">{t("Reg No")}</th>
                    <th className="px-3 py-2">{t("Student Name")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {students.map((s: any) => (<tr key={s.id} onClick={() => setSelectedStudentId(String(s.id))} className={`cursor-pointer transition-colors ${selectedStudentId === String(s.id)
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'hover:bg-bg-subtle hover:bg-surface-hover'}`}>
                      <td className="px-3 py-1.5 font-mono">{s.roll_no || '—'}</td>
                      <td className="px-3 py-1.5 font-mono text-[11px]">{s.registration_no}</td>
                      <td className="px-3 py-1.5 truncate">{s.name || 'Unnamed'}</td>
                    </tr>))}
                </tbody>
              </table>
            </div>
          </div>
        </div>)}
    </div>);
}
