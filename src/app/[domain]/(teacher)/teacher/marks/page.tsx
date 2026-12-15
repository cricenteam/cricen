'use client';
import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import { FiAward, FiSave, FiUploadCloud, FiDownload, FiCheck, FiEdit3 } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const MarksEntryPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [activeMode, setActiveMode] = useState<any>('manual');
    const [academicConfig, setAcademicConfig] = useState<any>({
        use_department: false,
        use_session: true,
        use_class: true,
        use_section: false,
    });
    const [exams, setExams] = useState<any>([]);
    const [departments, setDepartments] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [sections, setSections] = useState<any>([]);
    const [subjects, setSubjects] = useState<any>([]);
    const [examSubjects, setExamSubjects] = useState<any>([]);
    const [students, setStudents] = useState<any>([]);
    const [examId, setExamId] = useState<any>('');
    const [departmentId, setDepartmentId] = useState<any>('');
    const [sessionId, setSessionId] = useState<any>('');
    const [classId, setClassId] = useState<any>('');
    const [sectionId, setSectionId] = useState<any>('');
    const [academicSubjectId, setAcademicSubjectId] = useState<any>('');
    const [loadingDropdowns, setLoadingDropdowns] = useState<any>(true);
    const [loadingStudents, setLoadingStudents] = useState<any>(false);
    const [saving, setSaving] = useState<any>(false);
    const [xlsxLoaded, setXlsxLoaded] = useState<any>(false);
    const [downloadingTemplate, setDownloadingTemplate] = useState<any>(false);
    const [fileName, setFileName] = useState<any>('');
    const [parsedRecords, setParsedRecords] = useState<any>([]);
    const [dragActive, setDragActive] = useState<any>(false);
    const fileInputRef = useRef<any>(null);
    const [uploadSummary, setUploadSummary] = useState<any>(null);
    useEffect(() => {
        if (typeof window !== 'undefined' && window.XLSX) {
            setXlsxLoaded(true);
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
        script.async = true;
        script.onload = () => setXlsxLoaded(true);
        script.onerror = () => toast.error('Failed to load Excel library.');
        document.head.appendChild(script);
    }, []);
    useEffect(() => {
        const fetchResources = async () => {
            try {
                const res = await fetch(getApiEndpoint('teacher/marks'));
                if (res.ok) {
                    const data = await res.json();
                    const payload = data.payload || data.paylod || data;
                    if (payload.academic_config) setAcademicConfig(payload.academic_config);
                    setExams(payload.exams || []);
                    setDepartments(payload.departments || []);
                    setSessions(payload.sessions || []);
                    setClasses(payload.classes || []);
                    setSections(payload.sections || []);
                    setSubjects(payload.academic_subjects || payload.subjects || []);
                    setExamSubjects(payload.exam_subjects || []);
                }
            }
            catch (err: any) {
                console.error('Failed to load form dropdowns:', err);
            }
            finally {
                setLoadingDropdowns(false);
            }
        };
        fetchResources();
    }, [getApiEndpoint]);
    const availableSubjects = React.useMemo(() => {
        if (!examId) return subjects;
        const forExam = examSubjects.filter((es: any) => String(es.exam_id) === String(examId));
        if (forExam.length > 0) return forExam;
        const selectedEx = exams.find((e: any) => String(e.id) === String(examId));
        if (!selectedEx) return subjects;
        return subjects.filter((s: any) =>
            (!selectedEx.department_id || !s.department_id || String(s.department_id) === String(selectedEx.department_id)) &&
            (!selectedEx.class_id || !s.class_id || String(s.class_id) === String(selectedEx.class_id))
        );
    }, [examId, exams, examSubjects, subjects]);

    const selectedSubjectObj = availableSubjects.find(
        (s: any) => String(s.academic_subject_id || s.id) === String(academicSubjectId)
    );

    const handleLoadStudents = async () => {
        if (!examId || !academicSubjectId) {
            toast.error('Exam and assigned Academic Subject are required to load student lists.');
            return;
        }
        setLoadingStudents(true);
        try {
            const qs = new URLSearchParams({
                exam_id: String(examId),
                academic_subject_id: String(academicSubjectId),
            });
            if (selectedSubjectObj?.subject_id) qs.set('subject_id', String(selectedSubjectObj.subject_id));
            if (departmentId) qs.set('department_id', departmentId);
            if (sessionId) qs.set('session_id', sessionId);
            if (classId) qs.set('class_id', classId);
            if (sectionId) qs.set('section_id', sectionId);
            const res = await fetch(`${getApiEndpoint('teacher/marks')}?${qs.toString()}`);
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
                setStudents(data.students || data.paylod?.students || []);
                toast.success('Student list loaded.');
            }
            else {
                toast.error(data.error || 'Failed to load student list.');
            }
        }
        catch (err: any) {
            toast.error('An error occurred loading students.');
        }
        finally {
            setLoadingStudents(false);
        }
    };
    const handleMarkChange = (studentId: any, value: any) => {
        setStudents((prev: any) => prev.map((s: any) => (s.student_id === studentId ? { ...s, marks_obtained: value } : s)));
    };
    const handleTotalMarkChange = (studentId: any, value: any) => {
        setStudents((prev: any) => prev.map((s: any) => (s.student_id === studentId ? { ...s, total_marks: value } : s)));
    };
    const handleRemarksChange = (studentId: any, value: any) => {
        setStudents((prev: any) => prev.map((s: any) => (s.student_id === studentId ? { ...s, remarks: value } : s)));
    };
    const handleSaveMarks = async () => {
        if (students.length === 0)
            return;
        setSaving(true);
        try {
            const marksPayload = students.map((s: any) => ({
                student_id: s.student_id,
                exam_id: parseInt(examId, 10),
                academic_subject_id: parseInt(academicSubjectId, 10),
                subject_id: selectedSubjectObj?.subject_id ? parseInt(selectedSubjectObj.subject_id, 10) : undefined,
                marks_obtained: s.marks_obtained !== null && s.marks_obtained !== '' ? parseFloat(s.marks_obtained) : 0,
                total_marks: s.total_marks ? parseFloat(s.total_marks) : 100,
                remarks: s.remarks || null
            }));
            const res = await fetch(getApiEndpoint('teacher/marks'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    exam_id: parseInt(examId, 10),
                    academic_subject_id: parseInt(academicSubjectId, 10),
                    subject_id: selectedSubjectObj?.subject_id ? parseInt(selectedSubjectObj.subject_id, 10) : undefined,
                    marks: marksPayload,
                })
            });
            if (res.ok) {
                toast.success('Marks saved successfully!');
            }
            else {
                const err = await res.json();
                toast.error(err.error || 'Failed to save marks.');
            }
        }
        catch (err: any) {
            toast.error('An error occurred saving marks.');
        }
        finally {
            setSaving(false);
        }
    };
    const handleDownloadTemplate = async () => {
        if (!examId || !academicSubjectId) {
            toast.error('Please select Exam and Subject to download template.');
            return;
        }
        if (!xlsxLoaded || !window.XLSX) {
            toast.error('Excel library is loading, please wait.');
            return;
        }
        setDownloadingTemplate(true);
        try {
            const qs = new URLSearchParams({
                exam_id: String(examId),
                academic_subject_id: String(academicSubjectId),
            });
            if (selectedSubjectObj?.subject_id) qs.set('subject_id', String(selectedSubjectObj.subject_id));
            if (departmentId) qs.set('department_id', departmentId);
            if (sessionId) qs.set('session_id', sessionId);
            if (classId) qs.set('class_id', classId);
            if (sectionId) qs.set('section_id', sectionId);
            const res = await fetch(`${getApiEndpoint('teacher/marks')}?${qs.toString()}`);
            const data = await res.json();
            if (!res.ok) {
                toast.error(data.error || 'Failed to load student list for template.');
                return;
            }
            const roster = data.students || data.paylod?.students || [];
            if (roster.length === 0) {
                toast.error('No students found for the selected class/section.');
                return;
            }
            const subCode = selectedSubjectObj?.subject_code || selectedSubjectObj?.code || 'SUB';
            const rows = [
                ['Subject Code', 'Student Registration Number', 'Mark', 'Exam ID', 'Student Name (read-only)']
            ];
            for (const st of roster) {
                rows.push([subCode, st.registration_number, st.marks_obtained ?? '', examId, st.name]);
            }
            const ws = window.XLSX.utils.aoa_to_sheet(rows);
            ws['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 12 }, { wch: 12 }, { wch: 28 }];
            const wb = window.XLSX.utils.book_new();
            window.XLSX.utils.book_append_sheet(wb, ws, 'Marks');
            const fileName = `marks_exam${examId}_class${classId}_${subCode}.xlsx`;
            window.XLSX.writeFile(wb, fileName);
            toast.success(`Downloaded template with ${roster.length} student rows.`);
        }
        catch {
            toast.error('Failed to generate spreadsheet template.');
        }
        finally {
            setDownloadingTemplate(false);
        }
    };
    const processFile = (file: any) => {
        if (!file)
            return;
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['xlsx', 'xls', 'csv'].includes(ext)) {
            toast.error('Unsupported format. Please upload an Excel (.xlsx, .xls) or CSV file.');
            return;
        }
        if (!xlsxLoaded || !window.XLSX) {
            toast.error('Excel library is loading, please wait.');
            return;
        }
        setFileName(file.name);
        setUploadSummary(null);
        const reader = new FileReader();
        reader.onload = (evt: any) => {
            try {
                const data = new Uint8Array(evt.target.result);
                const workbook = window.XLSX.read(data, { type: 'array' });
                const worksheet = workbook.Sheets[workbook.SheetNames[0]];
                const rows = window.XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                if (rows.length < 2) {
                    toast.error('The sheet is empty or has no header row.');
                    return;
                }
                const headerRow = rows[0].map((h: any) => String(h).trim().toLowerCase());
                const subCodeIdx = headerRow.findIndex((h: any) => h.includes('subject') || h.includes('sub'));
                const regIdx = headerRow.findIndex((h: any) => h.includes('reg') || h.includes('number') || h.includes('student'));
                const markIdx = headerRow.findIndex((h: any) => h.includes('mark') || h.includes('score'));
                const examIdx = headerRow.findIndex((h: any) => h.includes('exam'));
                if (regIdx === -1 || markIdx === -1 || subCodeIdx === -1 || examIdx === -1) {
                    toast.error('Sheet must contain headers: "Subject Code", "Student Registration Number", "Mark", and "Exam ID".');
                    return;
                }
                const records: any[] = [];
                for (let i = 1; i < rows.length; i++) {
                    const row = rows[i];
                    if (!row || row.length === 0)
                        continue;
                    const subCode = row[subCodeIdx];
                    const reg = row[regIdx];
                    const markVal = row[markIdx];
                    const exVal = row[examIdx];
                    if (reg !== undefined && reg !== null && String(reg).trim() !== '') {
                        records.push({
                            subject_code: String(subCode || '').trim(),
                            registration_number: String(reg).trim(),
                            mark: markVal !== undefined && markVal !== null ? String(markVal).trim() : '',
                            exam_id: String(exVal || examId || '').trim()
                        });
                    }
                }
                if (records.length === 0) {
                    toast.error('No valid records found in spreadsheet.');
                    return;
                }
                setParsedRecords(records);
                toast.success(`Parsed ${records.length} records from spreadsheet "${file.name}".`);
            }
            catch (err: any) {
                toast.error('Failed to parse spreadsheet file.');
            }
        };
        reader.readAsArrayBuffer(file);
    };
    const handleDrag = (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover')
            setDragActive(true);
        else if (e.type === 'dragleave')
            setDragActive(false);
    };
    const handleDrop = (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files?.[0])
            processFile(e.dataTransfer.files[0]);
    };
    const handleFileChange = (e: any) => {
        if (e.target.files?.[0])
            processFile(e.target.files[0]);
    };
    const handleSaveSpreadsheetMarks = async () => {
        if (parsedRecords.length === 0) {
            toast.error('Please upload and parse a spreadsheet file first.');
            return;
        }
        setSaving(true);
        setUploadSummary(null);
        try {
            const res = await fetch(getApiEndpoint('teacher/marks'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ records: parsedRecords })
            });
            const resData = await res.json();
            if (res.ok && resData.success) {
                const summary = resData.paylod;
                setUploadSummary(summary);
                toast.success(`Successfully uploaded marks for ${summary.successCount} student(s).`);
                if (summary.warningCount > 0) {
                    toast(`⚠ ${summary.warningCount} row warnings logged during import.`);
                }
                setParsedRecords([]);
                setFileName('');
            }
            else {
                toast.error(resData.error || resData.message || 'Failed to upload spreadsheet marks.');
            }
        }
        catch {
            toast.error('An error occurred during spreadsheet marks submission.');
        }
        finally {
            setSaving(false);
        }
    };
    const filteredSections = classId ? sections.filter((s: any) => !s.class_id || String(s.class_id) === String(classId)) : sections;
    const filteredSubjects = availableSubjects;
    return (<div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <FiAward className="text-primary"/> {t("Student Marks Evaluation")}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{t("Record and update student marks strictly for your assigned Academic Subjects.")}</p>
        </div>

        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit">
          <button onClick={() => setActiveMode('manual')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${activeMode === 'manual' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            <FiEdit3 className="text-xs"/> {t("Manual")}</button>
          <button onClick={() => setActiveMode('spreadsheet')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${activeMode === 'spreadsheet' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            <FiUploadCloud className="text-xs"/> {t("Sheet Upload")}</button>
        </div>
      </div>

      {!loadingDropdowns && subjects.length === 0 && (
        <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/5 text-xs text-primary-dark">
          {t("You currently have no Academic Subject assigned in")}{' '}<strong>{t("Teacher Academics")}</strong>{". "}{t("Ask staff administration to allocate an Academic Subject to your profile before entering exam marks")}{"."}</div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs flex flex-wrap items-center gap-2">
        <select value={examId} onChange={(e: any) => { setExamId(e.target.value); setAcademicSubjectId(''); setStudents([]); }} disabled={loadingDropdowns} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-primary">
          <option value="">{"— "}{t("Select Exam")}{" —"}</option>
          {exams.map((e: any) => (<option key={e.id} value={e.id}>{e.name} ({e.term || 'General'} • {e.exam_category || 'offline'})</option>))}
        </select>

        {academicConfig.use_department && (
          <select value={departmentId} onChange={(e: any) => setDepartmentId(e.target.value)} disabled={loadingDropdowns} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-primary">
            <option value="">{"— "}{t("All Departments")}{" —"}</option>
            {departments.map((d: any) => (<option key={d.id} value={d.id}>{d.name}</option>))}
          </select>
        )}

        {academicConfig.use_session && (
          <select value={sessionId} onChange={(e: any) => setSessionId(e.target.value)} disabled={loadingDropdowns} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-primary">
            <option value="">{"— "}{t("All Sessions")}{" —"}</option>
            {sessions.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
          </select>
        )}

        {academicConfig.use_class && (
          <select value={classId} onChange={(e: any) => setClassId(e.target.value)} disabled={loadingDropdowns} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-primary">
            <option value="">{"— "}{t("All Classes")}{" —"}</option>
            {classes.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
        )}

        {academicConfig.use_section && (
          <select value={sectionId} onChange={(e: any) => setSectionId(e.target.value)} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-primary">
            <option value="">{"— "}{t("All Sections")}{" —"}</option>
            {filteredSections.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
          </select>
        )}

        <select value={academicSubjectId} onChange={(e: any) => { setAcademicSubjectId(e.target.value); setStudents([]); }} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-primary">
          <option value="">{"— "}{t("Select Assigned Subject")}{" —"}</option>
          {filteredSubjects.map((s: any) => {
            const scope = [s.department_name, s.class_name, s.section_name, s.session_name].filter(Boolean).join(' • ');
            return (
              <option key={s.academic_subject_id || s.id} value={s.academic_subject_id || s.id}>
                {s.subject_name || s.name}{s.subject_code || s.code ? ` (${s.subject_code || s.code})` : ''}{scope ? ` — ${scope}` : ''}
              </option>
            );
          })}
        </select>

        {activeMode === 'manual' ? (<button onClick={handleLoadStudents} disabled={!examId || !academicSubjectId || loadingStudents} className="px-3 py-1.5 bg-primary hover:bg-primary-dark disabled:bg-slate-100 text-white disabled:text-slate-400 rounded-lg text-xs font-medium transition-colors cursor-pointer">
            {loadingStudents ? 'Loading...' : 'Load Students'}
          </button>) : (<button onClick={handleDownloadTemplate} disabled={!examId || !academicSubjectId || downloadingTemplate} className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-1 justify-center cursor-pointer">
            <FiDownload className="text-xs text-primary"/>
            {downloadingTemplate ? 'Downloading...' : 'Get Template'}
          </button>)}
      </div>

      {activeMode === 'manual' && (<div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {students.length === 0 ? (<div className="py-12 text-center text-xs text-slate-400">
              Select exam, class, and subject above, then click &quot;Load Students&quot;.
            </div>) : (<>
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                <span className="text-xs font-semibold text-slate-600">{students.length} {t("Students Loaded")}</span>
                <button onClick={handleSaveMarks} disabled={saving} className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary hover:bg-primary-dark text-white disabled:opacity-50 rounded-lg text-xs font-medium transition-colors cursor-pointer">
                  <FiSave className="text-xs"/>
                  {saving ? 'Saving...' : 'Save Marks'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="text-[10px] font-semibold text-slate-500 uppercase border-b border-slate-200">
                      <th className="px-4 py-2.5">{t("Student")}</th>
                      <th className="px-4 py-2.5 text-center w-28">{t("Marks Obtained")}</th>
                      <th className="px-4 py-2.5 text-center w-28">{t("Total Marks")}</th>
                      <th className="px-4 py-2.5">{t("Remarks")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((s: any) => (<tr key={s.student_id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-800">{s.name}</p>
                          <span className="text-[10px] font-mono text-slate-400">{s.registration_number}</span>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <input type="number" min="0" step="0.01" value={s.marks_obtained !== null && s.marks_obtained !== undefined ? s.marks_obtained : ''} onChange={(e: any) => handleMarkChange(s.student_id, e.target.value)} className="w-20 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs font-bold text-slate-700 outline-none focus:border-primary"/>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <input type="number" min="1" step="0.01" value={s.total_marks !== null && s.total_marks !== undefined ? s.total_marks : 100} onChange={(e: any) => handleTotalMarkChange(s.student_id, e.target.value)} className="w-20 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-center text-xs font-bold text-slate-400 outline-none focus:border-primary"/>
                        </td>
                        <td className="px-4 py-2.5">
                          <input type="text" value={s.remarks || ''} onChange={(e: any) => handleRemarksChange(s.student_id, e.target.value)} className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 outline-none focus:border-primary"/>
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>
            </>)}
        </div>)}

      {activeMode === 'spreadsheet' && (<div className="flex flex-col gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">{t("Required columns")}{":"}{' '}<strong>{t("Subject Code")}</strong>, <strong>{t("Student Registration Number")}</strong>, <strong>{t("Mark")}</strong>, <strong>{t("Exam ID")}</strong></p>
            <div className="flex items-center gap-2">
              <label className="px-3.5 py-1.5 bg-primary hover:bg-primary-dark text-white rounded-lg text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5">
                <FiUploadCloud className="text-xs"/>
                {fileName ? fileName.slice(0, 20) + (fileName.length > 20 ? '...' : '') : 'Upload Sheet'}
                <input type="file" ref={fileInputRef} onChange={handleFileChange} onDragEnter={handleDrag} onDragOver={handleDrag} onDragLeave={handleDrag} onDrop={handleDrop} accept=".xlsx,.xls,.csv" className="hidden"/>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {parsedRecords.length === 0 && !uploadSummary ? (<div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-xs text-slate-400">
                {t("Upload a marks sheet above to preview and submit.")}</div>) : parsedRecords.length > 0 ? (<div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                  <span className="text-xs font-semibold text-slate-600">{parsedRecords.length} {t("records parsed")}</span>
                  <button onClick={handleSaveSpreadsheetMarks} disabled={saving} className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary hover:bg-primary-dark text-white disabled:opacity-50 rounded-lg text-xs font-medium cursor-pointer">
                    <FiCheck className="text-xs"/>
                    {saving ? 'Uploading...' : 'Submit Marks'}
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="text-[10px] font-semibold text-slate-500 uppercase border-b border-slate-200">
                        <th className="px-4 py-2">#</th>
                        <th className="px-4 py-2">{t("Sub Code")}</th>
                        <th className="px-4 py-2">{t("Registration No.")}</th>
                        <th className="px-4 py-2 text-center">{t("Mark")}</th>
                        <th className="px-4 py-2 text-center">{t("Exam ID")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedRecords.map((row: any, idx: any) => (<tr key={idx} className="hover:bg-slate-50/50">
                          <td className="px-4 py-2 text-slate-400">{idx + 1}</td>
                          <td className="px-4 py-2 font-mono text-[11px] text-slate-600">{row.subject_code}</td>
                          <td className="px-4 py-2 font-semibold text-slate-800">{row.registration_number}</td>
                          <td className="px-4 py-2 font-bold text-primary text-center">{row.mark}</td>
                          <td className="px-4 py-2 text-slate-500 text-center">{row.exam_id}</td>
                        </tr>))}
                    </tbody>
                  </table>
                </div>
              </div>) : uploadSummary && (<div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3">
                <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <FiCheck className="text-secondary-dark"/> {t("Upload Summary")}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-secondary/10 rounded-lg border border-secondary/30 text-center">
                    <span className="text-[10px] font-semibold text-secondary-dark uppercase block mb-1">{t("Saved")}</span>
                    <span className="text-xl font-bold text-secondary-dark">{uploadSummary.successCount}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-center">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase block mb-1">{t("Warnings")}</span>
                    <span className={`text-xl font-bold ${uploadSummary.warningCount > 0 ? 'text-primary' : 'text-slate-400'}`}>{uploadSummary.warningCount}</span>
                  </div>
                </div>
                {uploadSummary.warnings?.length > 0 && (<div className="p-3 bg-primary/5 border border-primary/20 rounded-lg text-xs text-primary-dark space-y-1 max-h-32 overflow-y-auto">
                    {uploadSummary.warnings.map((w: any, i: any) => <p key={i}>• {w}</p>)}
                  </div>)}
              </div>)}
          </div>
        </div>)}
    </div>);
};
export default MarksEntryPage;
