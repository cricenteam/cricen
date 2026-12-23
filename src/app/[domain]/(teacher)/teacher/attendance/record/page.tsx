'use client';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiCalendar, FiBook, FiClock, FiDownload, FiUploadCloud, FiSave, FiToggleLeft, FiToggleRight } from 'react-icons/fi';
import * as XLSX from 'xlsx';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STATUS_CONFIG: any = {
    Present: { label: 'P', bg: 'bg-secondary-soft text-secondary border-secondary-border' },
    Absent: { label: 'A', bg: 'bg-primary-soft text-primary border-primary-border' },
    Late: { label: 'L', bg: 'bg-surface-muted text-fg border-border' },
    'On Leave': { label: 'V', bg: 'bg-surface-muted text-fg-muted border-border' },
};
const ALL_STATUSES = ['Present', 'Absent', 'Late', 'On Leave'];
const StatusBadge = ({ status }: any) => {
    const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Present;
    return (<span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cfg.bg}`}>
      {status}
    </span>);
};
const StatusToggle = ({ value, onChange }: any) => (<div className="flex gap-1">
    {ALL_STATUSES.map((st: any) => (<button key={st} type="button" onClick={() => onChange(st)} className={`px-2 py-0.5 text-[10px] font-semibold rounded transition-colors border ${value === st
            ? 'bg-primary text-light border-primary'
            : 'bg-surface text-fg-muted border-border hover:bg-surface-hover'}`}>
        {STATUS_CONFIG[st].label}
      </button>))}
  </div>);
const AttendanceRecordPage = () => {
  const { t: __t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [tab, setTab] = useState<any>('manual');
    const [date, setDate] = useState<any>(() => new Date().toISOString().split('T')[0]);
    const [dayName, setDayName] = useState<any>('');
    const [assignments, setAssignments] = useState<any>([]);
    const [periods, setPeriods] = useState<any>([]);
    const [classOptions, setClassOptions] = useState<any>([]);
    const [selectedClassKey, setSelectedClassKey] = useState<any>('');
    const [selectedPeriodId, setSelectedPeriodId] = useState<any>('');
    const [loadingDropdowns, setLoadingDropdowns] = useState<any>(false);
    const [dropdownError, setDropdownError] = useState<any>('');
    const [studentRows, setStudentRows] = useState<any>([]);
    const [loadingStudents, setLoadingStudents] = useState<any>(false);
    const [saving, setSaving] = useState<any>(false);
    const [parsedRecords, setParsedRecords] = useState<any>([]);
    const [uploading, setUploading] = useState<any>(false);
    const [sheetSaving, setSheetSaving] = useState<any>(false);
    const fileInputRef = useRef<any>(null);
    const selectedClassObj = classOptions.find((c: any) => c.key === selectedClassKey) || null;
    const subjectsForClass = assignments.filter((a: any) => {
        const key = `${a.class_id}|${a.section_id ?? 'null'}`;
        return key === selectedClassKey;
    });
    const canProceed = selectedClassObj && selectedPeriodId && date;
    useEffect(() => {
        if (!date) {
            setDayName('');
            resetSelections();
            return;
        }
        const [y, m, d] = date.split('-').map(Number);
        setDayName(DAY_NAMES[new Date(y, m - 1, d).getDay()]);
        resetSelections();
        fetchDropdowns(date);
    }, [date]);
    useEffect(() => {
        const seen = new Set();
        const opts: any[] = [];
        for (const a of assignments) {
            const key = `${a.class_id}|${a.section_id ?? 'null'}`;
            if (!seen.has(key)) {
                seen.add(key);
                opts.push({ key, class_id: a.class_id, class_name: a.class_name, section_id: a.section_id, section_name: a.section_name });
            }
        }
        setClassOptions(opts);
    }, [assignments]);
    const resetSelections = () => {
        setAssignments([]);
        setPeriods([]);
        setClassOptions([]);
        setSelectedClassKey('');
        setSelectedPeriodId('');
        setStudentRows([]);
        setParsedRecords([]);
        setDropdownError('');
    };
    const fetchDropdowns = async (dateStr: any) => {
        setLoadingDropdowns(true);
        setDropdownError('');
        try {
            const res = await fetch(getApiEndpoint(`teacher/attendance-dropdowns?date=${dateStr}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setAssignments(data.paylod.assignments || []);
                setPeriods(data.paylod.periods || []);
                if ((data.paylod.assignments || []).length === 0)
                    setDropdownError(`No classes scheduled for you on ${dayName || 'this day'}.`);
                else if ((data.paylod.periods || []).length === 0)
                    setDropdownError('No academic periods found. Ask admin to create periods.');
            }
            else {
                setDropdownError(data.message || 'Failed to load class/period data.');
            }
        }
        catch {
            setDropdownError('Network error loading class/period data.');
        }
        finally {
            setLoadingDropdowns(false);
        }
    };
    useEffect(() => {
        if (!selectedClassObj) {
            setStudentRows([]);
            return;
        }
        loadStudents();
    }, [selectedClassKey, selectedPeriodId, date]);
    const loadStudents = async () => {
        if (!selectedClassObj)
            return;
        setLoadingStudents(true);
        try {
            const params = new URLSearchParams({ class_id: selectedClassObj.class_id });
            if (selectedClassObj.section_id)
                params.append('section_id', selectedClassObj.section_id as any);
            if (date)
                params.append('date', String(date));
            if (selectedPeriodId)
                params.append('period_id', String(selectedPeriodId));
            const res = await fetch(getApiEndpoint(`teacher/students-list?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                const students = data.paylod.students || [];
                const statusMap: Record<string, string> = {
                    present: 'Present',
                    absent: 'Absent',
                    late: 'Late',
                    leave: 'On Leave',
                };
                setStudentRows(students.map((s: any) => ({
                    ...s,
                    status: statusMap[String(s.existing_status || '').toLowerCase()] || 'Present',
                })));
            }
            else {
                toast.error(data.message || 'Failed to load students.');
            }
        }
        catch {
            toast.error('Error loading student list.');
        }
        finally {
            setLoadingStudents(false);
        }
    };
    const updateStatus = (idx: any, newStatus: any) => {
        setStudentRows((prev: any) => {
            const updated = [...prev];
            updated[idx] = { ...updated[idx], status: newStatus };
            return updated;
        });
    };
    const setAllStatuses = (status: any) => {
        setStudentRows((prev: any) => prev.map((r: any) => ({ ...r, status })));
    };
    const handleSaveManual = async () => {
        if (!canProceed) {
            toast.error('Select date, class and period first.');
            return;
        }
        if (studentRows.length === 0) {
            toast.error('No students loaded.');
            return;
        }
        const subject = subjectsForClass[0];
        if (!subject) {
            toast.error('No subject found for class.');
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(getApiEndpoint('teacher/attendance'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    class_id: selectedClassObj.class_id,
                    section_id: selectedClassObj.section_id || null,
                    subject_id: subject.subject_id,
                    period_id: selectedPeriodId,
                    date,
                    records: studentRows.map((s: any) => ({
                        registration_number: s.registration_number,
                        status: s.status
                    })),
                }),
            });
            const resData = await res.json();
            if (res.ok && resData.success) {
                toast.success(`Saved attendance for ${resData.paylod.successCount} student(s)!`);
            }
            else {
                toast.error(resData.error || resData.message || 'Failed to save.');
            }
        }
        catch {
            toast.error('Error saving attendance.');
        }
        finally {
            setSaving(false);
        }
    };
    const handleDownloadTemplate = async () => {
        if (!canProceed) {
            toast.error('Select date, class and period first.');
            return;
        }
        try {
            const params = new URLSearchParams({ class_id: selectedClassObj.class_id });
            if (selectedClassObj.section_id)
                params.append('section_id', selectedClassObj.section_id as any);
            const res = await fetch(getApiEndpoint(`teacher/students-list?${params.toString()}`));
            const data = await res.json();
            if (!res.ok || !data.success) {
                toast.error(data.message || 'Failed to fetch student list.');
                return;
            }
            const students = data.paylod.students || [];
            if (students.length === 0) {
                toast.error('No students found.');
                return;
            }
            const rows = [['Registration Number', 'Status (P=Present, A=Absent, L=Late, V=Leave)', 'Student Name']];
            for (const s of students)
                rows.push([s.registration_number, 'P', s.student_name]);
            const ws = XLSX.utils.aoa_to_sheet(rows);
            ws['!cols'] = [{ wch: 24 }, { wch: 36 }, { wch: 30 }];
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
            XLSX.writeFile(wb, `attendance_${selectedClassObj.class_name}_${date}.xlsx`);
            toast.success(`Downloaded template for ${students.length} students.`);
        }
        catch {
            toast.error('Failed to download template.');
        }
    };
    const processFile = (file: any) => {
        if (!file)
            return;
        setUploading(true);
        const reader = new FileReader();
        reader.onload = (evt: any) => {
            try {
                const data = new Uint8Array(evt.target.result as ArrayBuffer);
                const workbook = XLSX.read(data, { type: 'array' });
                const ws = workbook.Sheets[workbook.SheetNames[0]];
                const rows = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
                if (rows.length < 2) {
                    toast.error('Sheet is empty.');
                    return;
                }
                const headerRow = rows[0].map((h: any) => String(h).trim().toLowerCase());
                const regIdx = headerRow.findIndex((h: any) => h.includes('reg') || h.includes('number') || h.includes('id'));
                const statusIdx = headerRow.findIndex((h: any) => h.includes('status') || h.includes('absent') || h.includes('present'));
                const nameIdx = headerRow.findIndex((h: any) => h.includes('name') || h.includes('student'));
                if (regIdx === -1 || statusIdx === -1) {
                    toast.error('Headers must contain "Registration Number" and "Status".');
                    return;
                }
                const records: any[] = [];
                for (let i = 1; i < rows.length; i++) {
                    const row = rows[i];
                    if (!row || row.length === 0)
                        continue;
                    const reg = row[regIdx];
                    const rawStat = row[statusIdx];
                    const name = nameIdx !== -1 ? row[nameIdx] : '';
                    if (reg === undefined || reg === null || String(reg).trim() === '')
                        continue;
                    const s = String(rawStat || 'P').trim().toUpperCase();
                    let status = 'Present';
                    if (s === 'A' || s === 'ABSENT' || s === '0')
                        status = 'Absent';
                    else if (s === 'L' || s === 'LATE')
                        status = 'Late';
                    else if (s === 'V' || s === 'LEAVE' || s === 'ON LEAVE')
                        status = 'On Leave';
                    records.push({ registration_number: String(reg).trim(), student_name: name || String(reg), status });
                }
                if (records.length === 0) {
                    toast.error('No valid records found.');
                    return;
                }
                setParsedRecords(records);
                toast.success(`Parsed ${records.length} records from "${file.name}".`);
            }
            catch {
                toast.error('Failed to parse file.');
            }
            finally {
                setUploading(false);
            }
        };
        reader.readAsArrayBuffer(file);
    };
    const handleSaveSheet = async () => {
        if (!canProceed) {
            toast.error('Select date, class and period first.');
            return;
        }
        if (parsedRecords.length === 0) {
            toast.error('Upload an XLSX sheet first.');
            return;
        }
        const subject = subjectsForClass[0];
        if (!subject) {
            toast.error('No subject found for class.');
            return;
        }
        setSheetSaving(true);
        try {
            const res = await fetch(getApiEndpoint('teacher/attendance'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    class_id: selectedClassObj.class_id,
                    section_id: selectedClassObj.section_id || null,
                    subject_id: subject.subject_id,
                    period_id: selectedPeriodId,
                    date,
                    records: parsedRecords.map((r: any) => ({ registration_number: r.registration_number, status: r.status })),
                }),
            });
            const resData = await res.json();
            if (res.ok && resData.success) {
                toast.success(`Registered attendance for ${resData.paylod.successCount} student(s)!`);
                setParsedRecords([]);
            }
            else {
                toast.error(resData.error || resData.message || 'Failed to save.');
            }
        }
        catch {
            toast.error('Error submitting attendance.');
        }
        finally {
            setSheetSaving(false);
        }
    };
    return (<div className="w-full space-y-5">

      <div className="flex flex-col gap-2 pb-3 border-b border-border">
        <Link href={tenantUrl('/teacher/attendance')} className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-primary">
          <FiArrowLeft className="text-xs"/> {__t("Back to Attendance Sheet")}</Link>
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight">{__t("Record Student Attendance")}</h1>
          <p className="text-xs text-fg-muted">
            {__t("Choose Manual to mark attendance row-by-row, or Sheet to upload a filled XLSX file.")}</p>
        </div>
      </div>

      <div className="flex gap-1 bg-surface-muted border border-border p-1 rounded-lg w-fit">
        {[{ id: 'manual', label: 'Manual Entry' }, { id: 'sheet', label: 'Sheet Upload' }].map((t: any) => (<button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${tab === t.id ? 'bg-surface text-fg border border-border' : 'text-fg-muted hover:text-fg'}`}>
            {t.label}
          </button>))}
      </div>

      <div className="magic-card p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full">

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-fg-muted shrink-0 flex items-center gap-1">
              <FiCalendar className="text-primary text-xs"/> {__t("Date")}{":"}</span>
            <input type="date" value={date} onChange={(e: any) => setDate(e.target.value)} className="input-style py-1.5 px-2.5 text-xs font-medium cursor-pointer"/>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-fg-muted shrink-0 flex items-center gap-1">
              <FiBook className="text-primary text-xs"/> {__t("Class")}{":"}</span>
            <select value={selectedClassKey} onChange={(e: any) => { setSelectedClassKey(e.target.value); setSelectedPeriodId(''); setParsedRecords([]); }} disabled={loadingDropdowns || classOptions.length === 0} className="input-style py-1.5 px-2.5 text-xs font-medium disabled:opacity-60">
              <option value="">
                {loadingDropdowns ? 'Loading...' : classOptions.length === 0 ? '— No classes —' : '— Select Class —'}
              </option>
              {classOptions.map((c: any) => (<option key={c.key} value={c.key}>
                  {__t("Class")}{' '}{c.class_name}{c.section_name ? ` · Sec ${c.section_name}` : ''}
                </option>))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-fg-muted shrink-0 flex items-center gap-1">
              <FiClock className="text-primary text-xs"/> {__t("Period")}{":"}</span>
            <select value={selectedPeriodId} onChange={(e: any) => setSelectedPeriodId(e.target.value)} disabled={loadingDropdowns || periods.length === 0} className="input-style py-1.5 px-2.5 text-xs font-medium disabled:opacity-60">
              <option value="">
                {loadingDropdowns ? 'Loading...' : periods.length === 0 ? '— No periods —' : '— Select Period —'}
              </option>
              {periods.map((p: any) => (<option key={p.id} value={p.id}>
                  {p.name} ({p.start_time} – {p.end_time})
                </option>))}
            </select>
          </div>
        </div>
      </div>

      {dropdownError && <p className="text-xs text-primary font-medium px-1">{dropdownError}</p>}

      {tab === 'manual' && (<>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-fg-muted font-medium">{__t("Set all")}{":"}</span>
              {ALL_STATUSES.map((st: any) => (<button key={st} type="button" onClick={() => setAllStatuses(st)} disabled={studentRows.length === 0} className={`px-2.5 py-1 text-[10px] font-semibold rounded border transition-colors disabled:opacity-40 ${STATUS_CONFIG[st].bg}`}>
                  {__t("All")}{' '}{STATUS_CONFIG[st].label}
                </button>))}
            </div>

            <button onClick={handleSaveManual} disabled={saving || !canProceed || studentRows.length === 0} className="magic-btn-primary text-xs disabled:opacity-50">
              <FiSave className="text-xs"/>
              <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
            </button>
          </div>

          <div className="magic-card overflow-hidden">
            {!selectedClassObj ? (<div className="w-full py-12 text-center text-xs text-fg-muted">
                {__t("Select date, class and period above to load students.")}</div>) : loadingStudents ? (<div className="w-full py-16 flex justify-center items-center">
                <div className="loader loader-md"/>
              </div>) : studentRows.length === 0 ? (<div className="w-full py-12 text-center text-xs text-fg-muted">{__t("No students found for this class.")}</div>) : (<div className="w-full overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-surface-muted border-b border-border text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                      <th className="px-4 py-2.5 w-10 text-center">#</th>
                      <th className="px-4 py-2.5">{__t("Reg. Number")}</th>
                      <th className="px-4 py-2.5">{__t("Student Name")}</th>
                      <th className="px-4 py-2.5">{__t("Status")}</th>
                      <th className="px-4 py-2.5 text-right">{__t("Mark")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {studentRows.map((s: any, idx: any) => (<tr key={idx} className={`hover:bg-surface-hover transition-colors ${s.status !== 'Present' ? 'bg-primary-soft/40' : ''}`}>
                        <td className="px-4 py-2 text-center text-fg-subtle font-medium tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-2 font-mono text-[11px] text-fg-muted tabular-nums">{s.registration_number}</td>
                        <td className="px-4 py-2 font-medium text-fg">{s.student_name}</td>
                        <td className="px-4 py-2"><StatusBadge status={s.status}/></td>
                        <td className="px-4 py-2 text-right">
                          <StatusToggle value={s.status} onChange={(st: any) => updateStatus(idx, st)}/>
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>)}
          </div>
        </>)}

      {tab === 'sheet' && (<>
          <div className="magic-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <button onClick={handleDownloadTemplate} disabled={!canProceed} className="magic-btn-secondary text-xs disabled:opacity-50">
              <FiDownload className="text-xs text-primary"/>
              <span>Sample Template (.xlsx)</span>
            </button>

            <div className="flex items-center gap-2">
              <label className="magic-btn-secondary text-xs cursor-pointer">
                <FiUploadCloud className="text-xs text-primary"/>
                <span>{uploading ? 'Parsing...' : 'Upload XLSX Sheet'}</span>
                <input type="file" ref={fileInputRef} onChange={(e: any) => e.target.files?.[0] && processFile(e.target.files[0])} accept=".xlsx,.xls,.csv" className="hidden"/>
              </label>

              <button onClick={handleSaveSheet} disabled={sheetSaving || !canProceed || parsedRecords.length === 0} className="magic-btn-primary text-xs disabled:opacity-50">
                <FiSave className="text-xs"/>
                <span>{sheetSaving ? 'Saving...' : 'Save Records'}</span>
              </button>
            </div>
          </div>

          <div className="magic-card overflow-hidden">
            {parsedRecords.length === 0 ? (<div className="w-full py-12 text-center text-xs text-fg-muted">
                {__t("Select class & period → Download template → Fill statuses → Upload here.")}</div>) : (<div className="w-full overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-surface-muted border-b border-border text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                      <th className="px-4 py-2.5 w-10 text-center">#</th>
                      <th className="px-4 py-2.5">{__t("Reg. Number")}</th>
                      <th className="px-4 py-2.5">{__t("Student Name")}</th>
                      <th className="px-4 py-2.5">{__t("Status")}</th>
                      <th className="px-4 py-2.5 text-right">{__t("Change")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {parsedRecords.map((item: any, idx: any) => (<tr key={idx} className="hover:bg-surface-hover transition-colors">
                        <td className="px-4 py-2 text-center text-fg-subtle font-medium tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-2 font-mono text-[11px] text-fg-muted tabular-nums">{item.registration_number}</td>
                        <td className="px-4 py-2 font-medium text-fg">{item.student_name}</td>
                        <td className="px-4 py-2"><StatusBadge status={item.status}/></td>
                        <td className="px-4 py-2 text-right">
                          <StatusToggle value={item.status} onChange={(st: any) => {
                        const updated = [...parsedRecords];
                        updated[idx] = { ...updated[idx], status: st };
                        setParsedRecords(updated);
                    }}/>
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>)}
          </div>
        </>)}
    </div>);
};
export default AttendanceRecordPage;
