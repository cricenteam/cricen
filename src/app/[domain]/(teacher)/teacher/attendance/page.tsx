'use client';
import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiCalendar, FiSearch, FiRefreshCw, FiFileText, FiDownload } from 'react-icons/fi';
import * as XLSX from 'xlsx';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
const AttendanceViewPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [filterDate, setFilterDate] = useState<any>('');
    const [filterClassId, setFilterClassId] = useState<any>('');
    const [filterSubjectId, setFilterSubjectId] = useState<any>('');
    const [filterPeriodId, setFilterPeriodId] = useState<any>('');
    const [records, setRecords] = useState<any>([]);
    const [loading, setLoading] = useState<any>(false);
    const [classOptions, setClassOptions] = useState<any>([]);
    const [subjectOptions, setSubjectOptions] = useState<any>([]);
    const [periodOptions, setPeriodOptions] = useState<any>([]);
    useEffect(() => {
        const fetchMetadata = async () => {
            try {
                const res = await fetch(getApiEndpoint('teacher/attendance-dropdowns'));
                const data = await res.json();
                if (res.ok && data.success) {
                    const { assignments, periods } = data.paylod;
                    const classesMap = new Map();
                    for (const a of assignments || []) {
                        const label = `Class ${a.class_name}${a.section_name ? ` · Sec ${a.section_name}` : ''}`;
                        classesMap.set(a.class_id, label);
                    }
                    setClassOptions([...classesMap.entries()].map(([id, name]: any) => ({ id, name })));
                    const subjectsMap = new Map();
                    for (const a of assignments || []) {
                        subjectsMap.set(a.subject_id, `${a.subject_name} (${a.subject_code})`);
                    }
                    setSubjectOptions([...subjectsMap.entries()].map(([id, name]: any) => ({ id, name })));
                    setPeriodOptions((periods || []).map((p: any) => ({
                        id: p.id,
                        name: `${p.name} (${p.start_time} – ${p.end_time})`
                    })));
                }
            }
            catch (err: any) {
                console.error('Failed to load metadata:', err);
            }
        };
        fetchMetadata();
    }, []);
    const fetchRecords = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ mode: 'records' });
            if (filterDate)
                params.append('date', filterDate as any);
            if (filterClassId)
                params.append('class_id', filterClassId as any);
            if (filterSubjectId)
                params.append('subject_id', filterSubjectId as any);
            if (filterPeriodId)
                params.append('period_id', filterPeriodId as any);
            const res = await fetch(getApiEndpoint(`teacher/attendance?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setRecords(data.paylod.records || []);
            }
            else {
                toast.error(data.message || 'Failed to load records.');
            }
        }
        catch {
            toast.error('Error loading attendance records.');
        }
        finally {
            setLoading(false);
        }
    }, [filterDate, filterClassId, filterSubjectId, filterPeriodId]);
    useEffect(() => {
        fetchRecords();
    }, [fetchRecords]);
    const handleExportXLSX = () => {
        if (records.length === 0) {
            toast.error('No attendance records to export.');
            return;
        }
        const exportData = records.map((r: any, i: any) => ({
            '#': i + 1,
            'Date': r.date ? String(r.date).split('T')[0] : '',
            'Student Name': r.student_name,
            'Registration Number': r.registration_number,
            'Class': `${r.class_name}${r.section_name ? ` (${r.section_name})` : ''}`,
            'Subject': r.subject_name,
            'Period': r.period_name,
            'Status': r.status,
            'Remarks': r.remarks || ''
        }));
        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance_Records');
        XLSX.writeFile(workbook, `Teacher_Attendance_Records_${new Date().toISOString().split('T')[0]}.xlsx`);
        toast.success('Exported attendance records to XLSX!');
    };
    const presentCount = records.filter((r: any) => r.status === 'Present').length;
    const absentCount = records.filter((r: any) => r.status === 'Absent').length;
    const lateCount = records.filter((r: any) => r.status === 'Late').length;
    const leaveCount = records.filter((r: any) => r.status === 'On Leave').length;
    return (<div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiCalendar className="text-primary"/> {t("Teacher Attendance Sheet")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("View attendance logs, download XLSX reports, or record student attendance via XLSX.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/teacher/attendance/record')} className="magic-btn-primary text-xs">
            <FiFileText className="text-xs"/> {t("Record via XLSX")}</Link>

          <button onClick={handleExportXLSX} disabled={loading || records.length === 0} className="magic-btn-secondary text-xs disabled:opacity-50">
            <FiDownload className="text-xs"/> {t("Export XLSX")}</button>
        </div>
      </div>

      <div className="magic-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full sm:w-auto">
          <input type="date" value={filterDate} onChange={(e: any) => setFilterDate(e.target.value)} className="input-style py-1.5 px-2.5 text-xs font-medium cursor-pointer"/>

          <select value={filterClassId} onChange={(e: any) => setFilterClassId(e.target.value)} className="input-style py-1.5 px-2.5 text-xs font-medium">
            <option value="">{"— "}{t("All Classes")}{" —"}</option>
            {classOptions.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>

          <select value={filterSubjectId} onChange={(e: any) => setFilterSubjectId(e.target.value)} className="input-style py-1.5 px-2.5 text-xs font-medium">
            <option value="">{"— "}{t("All Subjects")}{" —"}</option>
            {subjectOptions.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
          </select>

          <select value={filterPeriodId} onChange={(e: any) => setFilterPeriodId(e.target.value)} className="input-style py-1.5 px-2.5 text-xs font-medium">
            <option value="">{"— "}{t("All Periods")}{" —"}</option>
            {periodOptions.map((p: any) => (<option key={p.id} value={p.id}>{p.name}</option>))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-fg-muted font-medium self-end sm:self-auto tabular-nums">
          <span><strong className="text-secondary">P:</strong> {presentCount}</span>
          <span><strong className="text-fg">L:</strong> {lateCount}</span>
          <span><strong className="text-primary">A:</strong> {absentCount}</span>
          <span><strong className="text-fg-muted">V:</strong> {leaveCount}</span>

          <button onClick={fetchRecords} disabled={loading} className="p-1 text-fg-subtle hover:text-fg rounded transition-colors" title={t("Refresh")}>
            <FiRefreshCw className={`text-xs ${loading ? 'animate-spin' : ''}`}/>
          </button>
        </div>
      </div>

      <div className="magic-card overflow-hidden">
        {loading ? (<div className="w-full py-16 flex justify-center items-center">
            <div className="loader loader-md"/>
          </div>) : records.length === 0 ? (<div className="w-full py-12 text-center text-xs text-fg-muted">{t("No attendance records found.")}</div>) : (<div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                  <th className="px-3 py-2 text-center w-10">#</th>
                  <th className="px-3 py-2">{t("Student Name")}</th>
                  <th className="px-3 py-2">{t("Reg. Number")}</th>
                  <th className="px-3 py-2">{t("Class")}</th>
                  <th className="px-3 py-2">{t("Subject")}</th>
                  <th className="px-3 py-2">{t("Period")}</th>
                  <th className="px-3 py-2 text-center">{t("Status")}</th>
                  <th className="px-3 py-2">{t("Date")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((r: any, i: any) => (<tr key={r.id || i} className="hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2 text-center text-fg-subtle font-medium tabular-nums">{i + 1}</td>
                    <td className="px-3 py-2 font-medium text-fg">{r.student_name}</td>
                    <td className="px-3 py-2 text-fg-muted font-mono text-[11px] tabular-nums">{r.registration_number}</td>
                    <td className="px-3 py-2 text-fg-muted">{r.class_name}{r.section_name ? ` · ${r.section_name}` : ''}</td>
                    <td className="px-3 py-2 text-fg-muted">{r.subject_name}</td>
                    <td className="px-3 py-2 text-fg-muted">{r.period_name}</td>
                    <td className="px-3 py-2 text-center">
                      <span className={r.status === 'Present' ? 'magic-pill-secondary text-[10px]' :
                    r.status === 'Late' ? 'magic-pill text-[10px] text-fg' :
                        r.status === 'On Leave' ? 'magic-pill text-[10px]' :
                            'magic-pill-primary text-[10px]'}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-fg-muted font-mono text-[11px] tabular-nums">
                      {r.date ? String(r.date).split('T')[0] : ''}
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </div>
    </div>);
};
export default AttendanceViewPage;
