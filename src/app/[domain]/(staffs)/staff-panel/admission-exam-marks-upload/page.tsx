'use client';
import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const DEFAULT_ACADEMIC_CONFIG = {
    use_department: false,
    use_session: true,
    use_class: true,
    labels: {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
    },
};
function ExamMarksUploadContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const { tenantUrl } = useTenantWebsite();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const initialAdmissionId = searchParams.get('admission_id') || '';
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [selectedAdmissionId, setSelectedAdmissionId] = useState<any>(initialAdmissionId);
    const [loadingCirculars, setLoadingCirculars] = useState<any>(true);
    const [examData, setExamData] = useState<any>(null);
    const [loadingData, setLoadingData] = useState<any>(false);
    const [savingMarks, setSavingMarks] = useState<any>(false);
    const [editedMarks, setEditedMarks] = useState<any>({});
    const [searchTerm, setSearchTerm] = useState<any>('');
    useEffect(() => {
        const fetchCirculars = async () => {
            try {
                setLoadingCirculars(true);
                const res = await fetch(`${apiBase}/staff/panel/admissions/exam-marks`);
                if (!res.ok)
                    throw new Error(`Server returned ${res.status}`);
                const data = await res.json();
                if (data.success) {
                    if (data.academic_config) {
                        setAcademicConfig({
                            ...DEFAULT_ACADEMIC_CONFIG,
                            ...data.academic_config,
                            labels: { ...DEFAULT_ACADEMIC_CONFIG.labels, ...(data.academic_config.labels || {}) },
                        });
                    }
                    if (data.permissions) {
                        setPermissions(data.permissions);
                    }
                    if (data.circulars) {
                        setCirculars(data.circulars);
                        setSelectedAdmissionId((prev: any) => prev || (data.circulars.length > 0 ? String(data.circulars[0].id) : ''));
                    }
                }
            }
            catch (err: any) {
                console.error('Error fetching circulars:', err);
                toast.error('Failed to load admission circulars.');
            }
            finally {
                setLoadingCirculars(false);
            }
        };
        fetchCirculars();
    }, [apiBase]);
    const fetchExamData = useCallback(async (silent: any = false) => {
        if (!selectedAdmissionId)
            return;
        if (!silent)
            setLoadingData(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/exam-marks?admission_id=${selectedAdmissionId}`);
            if (!res.ok)
                throw new Error(`Server returned ${res.status}`);
            const data = await res.json();
            if (data.success) {
                setExamData(data);
                if (data.academic_config) {
                    setAcademicConfig({
                        ...DEFAULT_ACADEMIC_CONFIG,
                        ...data.academic_config,
                        labels: { ...DEFAULT_ACADEMIC_CONFIG.labels, ...(data.academic_config.labels || {}) },
                    });
                }
                if (data.permissions) {
                    setPermissions(data.permissions);
                }
                const initialMap: any = {};
                for (const app of data.applicants || []) {
                    initialMap[app.id] = {};
                    for (const b of app.marks_breakdown || []) {
                        initialMap[app.id][b.subject_id] = b.marks_obtained !== null && b.marks_obtained !== undefined ? b.marks_obtained : '';
                    }
                }
                setEditedMarks(initialMap);
            }
            else {
                toast.error(data.error || 'Failed to load exam data.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading exam marks.');
        }
        finally {
            setLoadingData(false);
        }
    }, [apiBase, selectedAdmissionId]);
    useEffect(() => {
        if (selectedAdmissionId) {
            fetchExamData();
        }
    }, [selectedAdmissionId, fetchExamData]);
    const handleMarkChange = (applicantId: any, subjectId: any, value: any) => {
        setEditedMarks((prev: any) => ({
            ...prev,
            [applicantId]: {
                ...(prev[applicantId] || {}),
                [subjectId]: value
            }
        }));
    };
    const handleSaveMarks = async () => {
        if (!examData || !examData.subjects)
            return;
        const marksRecords: any[] = [];
        for (const applicantId in editedMarks) {
            for (const subjectId in editedMarks[applicantId]) {
                const val = editedMarks[applicantId][subjectId];
                if (val !== '' && val !== null && val !== undefined) {
                    marksRecords.push({
                        applicant_id: parseInt(applicantId, 10),
                        subject_id: parseInt(subjectId, 10),
                        marks_obtained: parseFloat(val) || 0
                    });
                }
            }
        }
        if (marksRecords.length === 0) {
            toast.error('No marks entered to save.');
            return;
        }
        setSavingMarks(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/exam-marks`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    admission_id: parseInt(selectedAdmissionId, 10),
                    marks_records: marksRecords
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Marks saved and updateable successfully!');
                fetchExamData(true);
            }
            else {
                toast.error(data.error || 'Failed to update marks.');
            }
        }
        catch {
            toast.error('Network error saving marks.');
        }
        finally {
            setSavingMarks(false);
        }
    };
    const handleDownloadTemplate = () => {
        if (!examData || !examData.subjects || !examData.applicants) {
            toast.error('No exam or applicant data loaded.');
            return;
        }
        const subjects = examData.subjects;
        const applicants = examData.applicants;
        const rows = applicants.map((app: any) => {
            const row: any = {
                'Application No': app.application_no,
                'Roll No': app.roll_no || `ROL-${app.id}`,
                'Applicant Name': app.applicant_name,
                'Phone': app.phone
            };
            for (const sub of subjects) {
                const existing = app.marks_breakdown?.find((b: any) => b.subject_id === sub.id);
                const colHeader = `${sub.title} [Max: ${sub.mark}]`;
                row[colHeader] = existing?.marks_obtained !== null && existing?.marks_obtained !== undefined ? existing.marks_obtained : '';
            }
            row['Remarks'] = '';
            return row;
        });
        const worksheet = XLSX.utils.json_to_sheet(rows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Exam Marks');
        const fileName = `Exam_Marks_${examData.circular.title.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(workbook, fileName);
        toast.success('Excel marks template downloaded!');
    };
    const handleExcelUpload = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        const reader = new FileReader();
        reader.onload = async (evt: any) => {
            try {
                const data = evt.target.result;
                const workbook = XLSX.read(data, {
                    type: 'binary'
                });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const jsonRows = XLSX.utils.sheet_to_json(worksheet);
                if (!jsonRows || jsonRows.length === 0) {
                    toast.error('The uploaded Excel file contains no data.');
                    return;
                }
                const subjects = examData.subjects;
                const applicants = examData.applicants;
                const updatedLocal: any = {
                    ...editedMarks
                };
                let parsedCount = 0;
                for (const row of jsonRows as any[]) {
                    const r = row as any;
                    const appNo = String(r['Application No'] || r['application_no'] || '').trim();
                    const rollNo = String(r['Roll No'] || r['roll_no'] || '').trim();
                    const matchedApp = applicants.find((a: any) => appNo && a.application_no === appNo || rollNo && a.roll_no === rollNo);
                    if (!matchedApp)
                        continue;
                    if (!updatedLocal[matchedApp.id]) {
                        updatedLocal[matchedApp.id] = {};
                    }
                    for (const sub of subjects) {
                        for (const key in r) {
                            if (key.toLowerCase().includes(sub.title.toLowerCase())) {
                                const markVal = parseFloat(r[key]);
                                if (!isNaN(markVal)) {
                                    updatedLocal[matchedApp.id][sub.id] = Math.min(markVal, parseFloat(sub.mark));
                                    parsedCount++;
                                }
                            }
                        }
                    }
                }
                setEditedMarks(updatedLocal);
                toast.success(`Parsed ${parsedCount} subject marks entries from Excel! Click 'Save All Marks' to apply.`);
            }
            catch (err: any) {
                console.error('Error parsing Excel:', err);
                toast.error('Failed to parse Excel file. Please use the downloaded template.');
            }
            finally {
                e.target.value = '';
            }
        };
        reader.readAsBinaryString(file);
    };
    const filteredApplicants = useMemo(() => {
        if (!examData?.applicants)
            return [];
        const completedOnly = examData.applicants.filter((a: any) => a.status === 'completed');
        const q = searchTerm.toLowerCase().trim();
        if (!q)
            return completedOnly;
        return completedOnly.filter((a: any) => (a.applicant_name?.toLowerCase().includes(q) ||
            a.application_no?.toLowerCase().includes(q) ||
            (a.roll_no && a.roll_no.toLowerCase().includes(q))));
    }, [examData, searchTerm]);
    const labels = academicConfig.labels || DEFAULT_ACADEMIC_CONFIG.labels;
    const formatTargetSummary = (item: any) => {
        const parts: string[] = [];
        if (academicConfig.use_department && item?.department_name) parts.push(`${labels.department || 'Department'}: ${item.department_name}`);
        if (academicConfig.use_class && item?.class_name) parts.push(`${labels.class || 'Class'}: ${item.class_name}`);
        if (academicConfig.use_session && item?.session_name) parts.push(`${labels.session || 'Academic Year'}: ${item.session_name}`);
        return parts.join(' • ') || item?.class_name || item?.department_name || 'Circular';
    };
    if (loadingCirculars) {
        return <div className="py-20 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>;
    }
    return <div className="w-full space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold text-primary dark:text-primary-light bg-primary/10 dark:bg-primary/20 px-2.5 py-0.5 rounded uppercase tracking-wider">
              {t("Exam Workstation &bull; Step 1")}</span>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              {t("Upload Subject-Based Exam Marks")}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Download the intake template, enter subject marks via Excel (.xlsx) or direct inline editing, and update marks at any time.")}</p>
          </div>

          <div className="flex items-center gap-2">
            <Link href={tenantUrl(`/staff-panel/admission-exam-marks-process${selectedAdmissionId ? `?admission_id=${selectedAdmissionId}` : ''}`)} className="px-3.5 py-1.5 bg-secondary hover:bg-secondary-dark text-white rounded text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition">
              <span>{t("Process & Auto-Select")}</span>
            </Link>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
              {t("Select Exam Circular")}{":"}</label>
            <select value={selectedAdmissionId} onChange={(e: any) => setSelectedAdmissionId(e.target.value)} className="text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden font-medium cursor-pointer">
              {circulars.length === 0 && <option value="">{t("No Exam Circulars Found")}</option>}
              {circulars.map((c: any) => <option key={c.id} value={c.id}>
                  {c.title} ({formatTargetSummary(c)}) &bull; Seats: {c.capacity}
                </option>)}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={handleDownloadTemplate} disabled={!examData} className="px-3 py-1.5 rounded text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50" title={t("Download pre-filled Excel template")}>
              <span>Download Excel Template (.xlsx)</span>
            </button>

            {permissions.canEdit && (<>
                <label className="px-3 py-1.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary-dark text-white transition flex items-center gap-1.5 cursor-pointer shadow-2xs">
                  <span>Upload Marks (.xlsx)</span>
                  <input type="file" accept=".xlsx, .xls" onChange={handleExcelUpload} className="hidden"/>
                </label>

                <button onClick={handleSaveMarks} disabled={savingMarks || !examData} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 min-w-[110px] justify-center">
                  {savingMarks ? <>
                      <div className="loader loader-xs loader-white"/>
                      <span>{t("Saving...")}</span>
                    </> : <>
                      <span>{t("Save All Marks")}</span>
                    </>}
                </button>
              </>)}
          </div>
        </div>
      </div>

      {examData && <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Target Intake")}</span>
            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
              {formatTargetSummary(examData.circular)}
            </div>
            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
              {t("Capacity")}{":"}{' '}{examData.circular.capacity} {"/ "}{t("Max")}{' '}{examData.circular.class_max_seats || 'Unlimited'} {t("seats")}</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Exam Schedule")}</span>
            <div className="text-xs font-bold text-secondary dark:text-secondary-light mt-0.5">
              {examData.circular.exam_date ? new Date(examData.circular.exam_date).toLocaleDateString() : 'Date Not Set'}
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5" title={examData.circular.venue}>
              {t("Venue")}{":"}{' '}{examData.circular.venue || 'Campus Auditorium'}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Total Applicants")}</span>
            <div className="text-xl font-bold text-primary dark:text-primary-light font-mono mt-0.5">
              {examData.applicants?.length || 0}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Subjects Included")}</span>
            <div className="flex flex-wrap gap-1 mt-1">
              {examData.subjects.map((s: any) => <span key={s.id} className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-[10px] font-mono rounded text-slate-700 dark:text-slate-300">
                  {s.title} ({s.mark} {t("pts")}{")"}</span>)}
            </div>
          </div>
        </div>}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2.5 shadow-2xs flex items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <input type="text" placeholder={t("Search candidate name, app no, roll...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
        </div>

        <button onClick={() => fetchExamData(false)} title={t("Refresh marks data")} className="p-1.5 px-3 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
          {t("Refresh")}</button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">{t("App No")}</th>
                <th className="py-2.5 px-3">{t("Roll No")}</th>
                <th className="py-2.5 px-3">{t("Candidate Name")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                {examData?.subjects.map((sub: any) => <th key={sub.id} className="py-2.5 px-3 bg-primary/5 dark:bg-primary/10 text-primary dark:text-primary-light">
                    {sub.title} {"("}{t("Max")}{":"}{' '}{sub.mark})
                  </th>)}
                <th className="py-2.5 px-3">{t("Total Score")}</th>
                <th className="py-2.5 px-3">{t("Merit Rank")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loadingData ? <tr>
                  <td colSpan={4 + (examData?.subjects?.length || 0) + 2} className="py-12 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr> : filteredApplicants.length === 0 ? <tr>
                  <td colSpan={4 + (examData?.subjects?.length || 0) + 2} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No applicants found")}</span>
                    </div>
                  </td>
                </tr> : filteredApplicants.map((app: any) => {
            let rowTotal = 0;
            const subjects = examData?.subjects || [];
            for (const sub of subjects) {
                const val = editedMarks[app.id]?.[sub.id];
                if (val !== '' && val !== null && val !== undefined) {
                    rowTotal += parseFloat(val) || 0;
                }
            }
            return <tr key={app.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-3 font-mono font-bold text-primary dark:text-primary-light">
                        {app.application_no}
                      </td>

                      <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">
                        {app.roll_no || 'N/A'}
                      </td>

                      <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                        {app.applicant_name}
                      </td>

                      <td className="py-2 px-3">
                        <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${app.status === 'selected' || app.status === 'accepted' ? 'bg-primary text-white' : app.status === 'completed' ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light' : app.status === 'rejected' ? 'bg-secondary/10 text-secondary dark:bg-secondary/20 dark:text-secondary-light' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                          {app.status}
                        </span>
                      </td>

                      {subjects.map((sub: any) => {
                    const currentVal = editedMarks[app.id]?.[sub.id] ?? '';
                    const isOverMax = parseFloat(currentVal) > parseFloat(sub.mark);
                    return <td key={sub.id} className="py-1 px-2 bg-primary/5 dark:bg-primary/10">
                            <input type="number" step="0.5" min="0" max={sub.mark} readOnly={!permissions.canEdit} value={currentVal} onChange={(e: any) => handleMarkChange(app.id, sub.id, e.target.value)} className={`w-20 px-2 py-1 rounded text-xs font-mono font-semibold text-center border focus:outline-hidden ${isOverMax ? 'border-secondary bg-secondary/10 text-secondary-dark dark:text-secondary-light' : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white'}`}/>
                          </td>;
                })}

                      <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">
                        {rowTotal.toFixed(2)} {t("pts")}</td>

                      <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {app.merit_position ? <span className="px-1.5 py-0.5 rounded bg-secondary/15 text-secondary dark:bg-secondary/25 dark:text-secondary-light font-bold text-[10px]">
                            {t("Rank #")}{app.merit_position}
                          </span> : 'Unranked'}
                      </td>
                    </tr>;
        })}
            </tbody>
          </table>
        </div>
      </div>
    </div>;
}
export default function AdmissionExamMarksUploadPage() {
    return <Suspense fallback={<div className="p-12 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <ExamMarksUploadContent />
    </Suspense>;
}
