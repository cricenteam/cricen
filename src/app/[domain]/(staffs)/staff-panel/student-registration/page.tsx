'use client';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'react-hot-toast';
import { FiPlus, FiTrash2, FiCheckCircle, FiAlertCircle, FiCopy } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const DEFAULT_CONFIG = {
    use_department: false,
    use_session: true,
    use_semester: false,
    use_class: true,
    use_section: true,
    require_department: false,
    require_session: true,
    require_semester: false,
    require_class: true,
    require_section: false,
    labels: {
        department: 'Department',
        session: 'Academic Year',
        semester: 'Semester',
        class: 'Class',
        section: 'Section',
    },
};

export default function StudentRegistrationPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<any>('single');
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_CONFIG);
    const [departments, setDepartments] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [sections, setSections] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [semesters, setSemesters] = useState<any>([]);
    const [loadingMetadata, setLoadingMetadata] = useState<any>(true);

    const createManualRow = (seed: string | number = `${Date.now()}-${Math.random()}`) => ({
        key: String(seed),
        registration_no: '',
        roll_no: '',
        error: '',
    });
    const [manualStudents, setManualStudents] = useState<any[]>([createManualRow('row-1')]);
    const [singleDepartmentId, setSingleDepartmentId] = useState<any>('');
    const [singleSessionId, setSingleSessionId] = useState<any>('');
    const [singleSemesterId, setSingleSemesterId] = useState<any>('');
    const [singleClassId, setSingleClassId] = useState<any>('');
    const [singleSectionId, setSingleSectionId] = useState<any>('');
    const [singleStudentType, setSingleStudentType] = useState<'regular' | 'irregular'>('regular');
    const [singleContactEmail, setSingleContactEmail] = useState<string>('');
    const [singleContactPhone, setSingleContactPhone] = useState<string>('');
    const [assignAdmissionFee, setAssignAdmissionFee] = useState<boolean>(false);
    const [admissionFeeAmount, setAdmissionFeeAmount] = useState<string>('');
    const [admissionFeeTitle, setAdmissionFeeTitle] = useState<string>('Student Admission Fee');
    const [submittingSingle, setSubmittingSingle] = useState<any>(false);
    const [singleSuccessResult, setSingleSuccessResult] = useState<any>(null);
    const [manualBatchErrors, setManualBatchErrors] = useState<any[]>([]);
    const [existingManualRegs, setExistingManualRegs] = useState<Set<string>>(new Set());

    const duplicateManualRegs = useMemo(() => {
        const counts = new Map<string, number>();
        for (const r of manualStudents) {
            const norm = String(r.registration_no || '').trim().replace(/^REG-?/i, '').toLowerCase();
            if (!norm) continue;
            counts.set(norm, (counts.get(norm) || 0) + 1);
        }
        const dups = new Set<string>();
        for (const [k, c] of counts.entries()) {
            if (c > 1) dups.add(k);
        }
        return dups;
    }, [manualStudents]);

    const manualRegCheckKey = useMemo(() => {
        return Array.from(
            new Set(
                manualStudents
                    .map((r: any) => String(r.registration_no || '').trim().replace(/^REG-?/i, '').toLowerCase())
                    .filter(Boolean)
            )
        ).sort().join(',');
    }, [manualStudents]);

    useEffect(() => {
        if (!manualRegCheckKey) {
            setExistingManualRegs(new Set());
            return;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                const res = await fetch(getApiEndpoint(`staff/panel/students?check_registrations=${encodeURIComponent(manualRegCheckKey)}`));
                if (!res.ok) return;
                const data = await res.json();
                const list = data?.payload?.existing || [];
                if (!cancelled) {
                    setExistingManualRegs(new Set(list.map((v: any) => String(v || '').trim().toLowerCase()).filter(Boolean)));
                }
            } catch { }
        }, 350);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [manualRegCheckKey, getApiEndpoint]);

    const [bulkFile, setBulkFile] = useState<any>(null);
    const [bulkRows, setBulkRows] = useState<any>([]);
    const [uploadingBulk, setUploadingBulk] = useState<any>(false);
    const [bulkResults, setBulkResults] = useState<any>(null);
    const fileInputRef = useRef<any>(null);

    useEffect(() => {
        let isMounted = true;
        const fetchAcademicData = async () => {
            setLoadingMetadata(true);
            try {
                const resJson = await fetch(getApiEndpoint('staff/panel/students?metadata=1')).then((r: any) => r.json()).catch(() => ({}));
                if (!isMounted) return;
                const rawCfg = resJson?.academicConfig || resJson?.payload?.academicConfig;
                const mergedCfg = rawCfg ? {
                    ...DEFAULT_CONFIG,
                    ...rawCfg,
                    labels: { ...DEFAULT_CONFIG.labels, ...(rawCfg.labels || {}) },
                } : DEFAULT_CONFIG;
                setAcademicConfig(mergedCfg);
                const payload = resJson?.payload || resJson || {};
                const depts = mergedCfg.use_department ? (payload.departments || []) : [];
                const cls = mergedCfg.use_class ? (payload.classes || []) : [];
                const secs = mergedCfg.use_section ? (payload.sections || []) : [];
                const ses = mergedCfg.use_session ? (payload.sessions || []) : [];
                const sems = mergedCfg.use_semester ? (payload.semesters || []) : [];

                setDepartments(Array.isArray(depts) ? depts : []);
                setClasses(Array.isArray(cls) ? cls : []);
                setSections(Array.isArray(secs) ? secs : []);
                setSessions(Array.isArray(ses) ? ses : []);
                setSemesters(Array.isArray(sems) ? sems : []);
                if (mergedCfg.use_session && Array.isArray(ses) && ses.length > 0) {
                    const currentSes = ses.find((s: any) => s.status === 'active') || ses[0];
                    if (currentSes) {
                        setSingleSessionId(String(currentSes.id));
                    }
                }
            }
            catch (err: any) {
                console.error('Failed to load academic metadata:', err);
            }
            finally {
                if (isMounted) setLoadingMetadata(false);
            }
        };
        fetchAcademicData();
        return () => { isMounted = false; };
    }, [getApiEndpoint]);

    const labels = academicConfig.labels || DEFAULT_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Year';
    const semesterLabel = labels.semester || 'Semester';
    const classLabel = labels.class || 'Class';
    const sectionLabel = labels.section || 'Section';

    const availableClasses = classes;
    const availableSections = sections;

    const handleAddManualRow = () => {
        setManualStudents((prev: any[]) => [...prev, createManualRow()]);
    };

    const handleRemoveManualRow = (rowKey: string) => {
        setManualStudents((prev: any[]) => {
            if (prev.length <= 1) return prev;
            return prev.filter((r: any) => r.key !== rowKey);
        });
    };

    const handleUpdateManualRow = (rowKey: string, field: 'registration_no' | 'roll_no', value: string) => {
        setManualStudents((prev: any[]) =>
            prev.map((r: any) =>
                r.key === rowKey
                    ? {
                        ...r,
                        [field]: field === 'registration_no' ? value.replace(/^REG-?/i, '') : value,
                        error: '',
                    }
                    : r
            )
        );
    };

    const handleSingleRegister = async (e: any) => {
        e.preventDefault();
        if (academicConfig.use_department && academicConfig.require_department && !singleDepartmentId) {
            toast.error(`Please select a ${deptLabel}.`);
            return;
        }
        if (academicConfig.use_session && academicConfig.require_session && !singleSessionId) {
            toast.error(`Please select a ${sessionLabel}.`);
            return;
        }
        if (academicConfig.use_semester && academicConfig.require_semester && !singleSemesterId) {
            toast.error(`Please select a ${semesterLabel}.`);
            return;
        }
        if (academicConfig.use_class && academicConfig.require_class && !singleClassId) {
            toast.error(`Please select a ${classLabel}.`);
            return;
        }
        if (academicConfig.use_section && academicConfig.require_section && !singleSectionId) {
            toast.error(`Please select a ${sectionLabel}.`);
            return;
        }

        const preparedRows = manualStudents.map((row: any, index: number) => ({
            ...row,
            index,
            cleanReg: String(row.registration_no || '').trim().replace(/^REG-?/i, ''),
            cleanRoll: String(row.roll_no || '').trim(),
        }));

        if (preparedRows.some((r: any) => !r.cleanReg)) {
            toast.error('Please enter a Registration Number for every student row (or remove empty rows).');
            return;
        }

        const seenRegs = new Set<string>();
        for (const r of preparedRows) {
            const norm = r.cleanReg.toLowerCase();
            if (seenRegs.has(norm)) {
                toast.error(`Duplicate Registration Number "${r.cleanReg}" in your list. Student registration must be unique.`);
                return;
            }
            if (existingManualRegs.has(norm)) {
                toast.error(`Registration Number "${r.cleanReg}" already exists in this institution. Student registration must be unique.`);
                return;
            }
            seenRegs.add(norm);
        }

        setSubmittingSingle(true);
        setManualBatchErrors([]);
        setSingleSuccessResult(null);

        const deptIdVal = academicConfig.use_department ? (singleDepartmentId || null) : null;
        const sessionIdVal = academicConfig.use_session ? (singleSessionId || null) : null;
        const semesterIdVal = academicConfig.use_semester ? (singleSemesterId || null) : null;
        const classIdVal = academicConfig.use_class ? (singleClassId || null) : null;
        const sectionIdVal = academicConfig.use_section ? (singleSectionId || null) : null;
        if (assignAdmissionFee && (!Number.isFinite(Number(admissionFeeAmount)) || Number(admissionFeeAmount) <= 0)) {
            toast.error('Please enter a valid positive admission fee amount.');
            return;
        }

        try {
            if (preparedRows.length === 1) {
                const onlyRow = preparedRows[0];
                const res = await fetch(getApiEndpoint('staff/panel/students'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        registration_no: onlyRow.cleanReg,
                        department_id: deptIdVal,
                        session_id: sessionIdVal,
                        semester_id: semesterIdVal,
                        class_id: classIdVal,
                        section_id: sectionIdVal,
                        roll_no: onlyRow.cleanRoll || null,
                        student_type: singleStudentType,
                        email: singleContactEmail.trim() || null,
                        phone: singleContactPhone.trim() || null,
                        assign_admission_fee: assignAdmissionFee,
                        admission_fee_amount: assignAdmissionFee ? Number(admissionFeeAmount) : 0,
                        admission_fee_title: admissionFeeTitle.trim() || 'Student Admission Fee',
                    }),
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    throw new Error(data.error || 'Failed to register student.');
                }
                toast.success(data.message || 'Student registered successfully!');
                const createdStudent = data.payload?.student || data.student || {
                    registration_no: onlyRow.cleanReg,
                    roll_no: onlyRow.cleanRoll || null,
                };
                setSingleSuccessResult({
                    students: [createdStudent],
                });
                setManualStudents([createManualRow()]);
                setSingleContactEmail('');
                setSingleContactPhone('');
            } else {
                const studentsPayload = preparedRows.map((r: any) => ({
                    registration_no: r.cleanReg,
                    roll_no: r.cleanRoll || null,
                    department_id: deptIdVal,
                    session_id: sessionIdVal,
                    semester_id: semesterIdVal,
                    class_id: classIdVal,
                    section_id: sectionIdVal,
                    student_type: singleStudentType,
                }));
                const res = await fetch(getApiEndpoint('staff/panel/students/bulk'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        students: studentsPayload,
                        student_type: singleStudentType,
                        assign_admission_fee: assignAdmissionFee,
                        admission_fee_amount: assignAdmissionFee ? Number(admissionFeeAmount) : 0,
                        admission_fee_title: admissionFeeTitle.trim() || 'Student Admission Fee',
                    }),
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                    throw new Error(data.error || 'Failed to register students.');
                }
                const payload = data.payload || data;
                const createdList = Array.isArray(payload.created) ? payload.created : [];
                const errorList = Array.isArray(payload.errors) ? payload.errors : [];

                if (createdList.length > 0) {
                    setSingleSuccessResult({ students: createdList });
                }

                if (errorList.length > 0) {
                    setManualBatchErrors(errorList);
                    const errorByRowIdx = new Map<number, string>();
                    for (const errItem of errorList) {
                        if (errItem?.row) {
                            errorByRowIdx.set(Number(errItem.row) - 1, errItem.error || 'Failed');
                        }
                    }
                    const failedRows = preparedRows
                        .filter((_: any, idx: number) => errorByRowIdx.has(idx))
                        .map((r: any, idx: number) => ({
                            key: r.key,
                            registration_no: r.cleanReg,
                            roll_no: r.cleanRoll,
                            error: errorByRowIdx.get(r.index) || errorList[idx]?.error || 'Failed',
                        }));
                    if (failedRows.length > 0) {
                        setManualStudents(failedRows);
                    }
                    if (createdList.length > 0) {
                        toast.error(`${createdList.length} registered, ${errorList.length} failed. Please review the remaining rows.`);
                    } else {
                        toast.error(errorList[0]?.error || 'All student registrations failed.');
                    }
                } else {
                    toast.success(`${createdList.length} students registered successfully!`);
                    setManualStudents([createManualRow()]);
                }
            }
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmittingSingle(false);
        }
    };

    const pickSheetValue = (row: any, candidates: string[]) => {
        for (const k of candidates) {
            if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
                return String(row[k]).trim();
            }
        }
        const entries = Object.entries(row);
        for (const k of candidates) {
            const found = entries.find(([key]) => key.trim().toLowerCase() === k.trim().toLowerCase());
            if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
                return String(found[1]).trim();
            }
        }
        return '';
    };

    const handleFileChange = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        setBulkFile(file);
        setBulkResults(null);
        const reader = new FileReader();
        reader.onload = async (evt: any) => {
            try {
                const data = evt.target.result;
                const workbook = XLSX.read(data, { type: 'binary' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const jsonRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
                const sheetSeen = new Set<string>();
                const initialNormalized = jsonRows.map((row: any, idx: any) => {
                    const regNo = pickSheetValue(row, ['Registration No', 'Registration Number', 'Registration', 'registration_no', 'reginumber', 'Reg No']).replace(/^REG-?/i, '');
                    const deptName = pickSheetValue(row, [deptLabel, 'Department', 'Department Name', 'department_id', 'department', 'dept']);
                    const sessionName = pickSheetValue(row, [sessionLabel, 'Academic Year', 'Session', 'Session Name', 'session_id', 'session']);
                    const className = pickSheetValue(row, [classLabel, 'Class', 'Class Code', 'Class Name', 'class_id', 'class']);
                    const sectionName = pickSheetValue(row, [sectionLabel, 'Section', 'Section Name', 'section_id', 'section']);
                    const rollNo = pickSheetValue(row, ['Roll No', 'Roll Number', 'Roll', 'roll_no']);
                    const errors: any[] = [];
                    if (!regNo) {
                        errors.push('Missing Registration No');
                    } else {
                        const normReg = regNo.toLowerCase();
                        if (sheetSeen.has(normReg)) {
                            errors.push('Duplicate Registration No in spreadsheet');
                        } else {
                            sheetSeen.add(normReg);
                        }
                    }
                    if (academicConfig.use_department && academicConfig.require_department && !deptName)
                        errors.push(`Missing ${deptLabel}`);
                    if (academicConfig.use_session && academicConfig.require_session && !sessionName)
                        errors.push(`Missing ${sessionLabel}`);
                    if (academicConfig.use_class && academicConfig.require_class && !className)
                        errors.push(`Missing ${classLabel}`);
                    if (academicConfig.use_section && academicConfig.require_section && !sectionName)
                        errors.push(`Missing ${sectionLabel}`);
                    return {
                        rowIdx: idx + 1,
                        regNo,
                        deptName,
                        sessionName,
                        className,
                        sectionName,
                        rollNo,
                        isValid: errors.length === 0,
                        errors,
                    };
                });

                const uniqueSheetRegs = Array.from(sheetSeen);
                let finalNormalized = initialNormalized;
                if (uniqueSheetRegs.length > 0) {
                    try {
                        const checkRes = await fetch(
                            getApiEndpoint(`staff/panel/students?check_registrations=${encodeURIComponent(uniqueSheetRegs.join(','))}`)
                        );
                        if (checkRes.ok) {
                            const checkData = await checkRes.json();
                            const existingSet = new Set(
                                (checkData?.payload?.existing || []).map((v: any) => String(v || '').trim().toLowerCase())
                            );
                            if (existingSet.size > 0) {
                                finalNormalized = initialNormalized.map((item: any) => {
                                    const normReg = item.regNo ? item.regNo.toLowerCase() : '';
                                    if (normReg && existingSet.has(normReg)) {
                                        const nextErrors = [...item.errors, 'Already registered (must be unique)'];
                                        return { ...item, isValid: false, errors: nextErrors };
                                    }
                                    return item;
                                });
                            }
                        }
                    } catch { }
                }

                setBulkRows(finalNormalized);
                toast.success(`Loaded ${finalNormalized.length} records from ${file.name}`);
            }
            catch (err: any) {
                console.error('Spreadsheet parsing failed:', err);
                toast.error('Unable to parse file. Please upload a valid .xlsx or .csv template.');
            }
        };
        reader.readAsBinaryString(file);
    };

    const handleBulkUpload = async () => {
        if (!bulkFile) {
            toast.error('Please select an Excel or CSV file.');
            return;
        }
        const validCount = bulkRows.filter((r: any) => r.isValid).length;
        if (validCount === 0) {
            toast.error('All rows have invalid or missing required data. Please review the file.');
            return;
        }
        setUploadingBulk(true);
        setBulkResults(null);
        try {
            const formData = new FormData();
            formData.append('file', bulkFile as any);
            const res = await fetch(getApiEndpoint('staff/panel/students/bulk'), {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Bulk registration failed.');
            }
            toast.success(data.message || 'Batch registration processed successfully!');
            setBulkResults(data.payload || data);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setUploadingBulk(false);
        }
    };

    const handleDownloadTemplate = () => {
        const templateEndpoint = getApiEndpoint('staff/panel/students/template');
        window.open(templateEndpoint, '_blank');
    };

    const copyToClipboard = (text: any) => {
        navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard!');
    };

    const setupPortalUrl = typeof window !== 'undefined'
        ? `${window.location.origin}${tenantUrl('/auth/student/setup')}`
        : tenantUrl('/auth/student/setup');

    return (<div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Student Registration Workstation")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Register student enrollment records manually or via Excel sheet. Students complete personal info and password at Student Setup.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={handleDownloadTemplate} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer">
            <span>{t("Download Excel Template")}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 text-xs">
        {[
            { id: 'single', label: 'Manual Registration' },
            { id: 'bulk', label: 'Excel / CSV Upload' },
        ].map((tab: any) => (<button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`px-4 py-2.5 font-medium border-b-2 cursor-pointer transition-colors ${activeTab === tab.id
                ? 'border-primary text-primary font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
            {tab.label}
          </button>))}
      </div>

      {loadingMetadata ? (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 flex justify-center">
          <div className="loader loader-sm"/>
        </div>) : (<>
      {activeTab === 'single' && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-2xs space-y-5">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Create Student Enrollment Records")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Select one academic configuration and register one or multiple students in")}{' '}<code>website_students</code>. Account setup starts as incomplete (<code>is_completed = FALSE</code>).
            </p>
          </div>

          {singleSuccessResult && (<div className="p-4 rounded bg-secondary/10 border border-secondary/30 text-xs text-slate-900 dark:text-white space-y-2.5">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5 text-secondary-dark dark:text-secondary-light">
                  <FiCheckCircle className="w-4 h-4 text-secondary dark:text-secondary-light"/>
                  {(singleSuccessResult.students?.length || 1) > 1
                    ? `${singleSuccessResult.students.length} Students Registered Successfully`
                    : 'Student Registered Successfully'}
                </span>
                <button type="button" onClick={() => setSingleSuccessResult(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                  x
                </button>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {t("Academic enrollment records created as pending setup. Students can verify their registration details and complete their profile at the Student Setup page.")}</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                {(singleSuccessResult.students || (singleSuccessResult.student ? [singleSuccessResult.student] : [])).map((st: any, idx: number) => (<div key={st.id || st.registration_no || idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-secondary/20">
                    <div>
                      <span className="text-secondary dark:text-secondary-light font-sans">{t("Reg No")}{":"}</span> {st.registration_no}
                    </div>
                    <div>
                      <span className="text-secondary dark:text-secondary-light font-sans">{t("Roll No")}{":"}</span> {st.roll_no || 'N/A'}
                    </div>
                    <div>
                      <span className="text-secondary dark:text-secondary-light font-sans">{t("Status")}{":"}</span> {t("Pending Setup")}</div>
                  </div>))}
              </div>
              <div className="pt-1 flex items-center gap-2">
                <span className="font-semibold text-secondary-dark dark:text-secondary-light font-sans">{t("Setup Page")}{":"}</span>
                <input type="text" readOnly value={setupPortalUrl} className="flex-1 px-2 py-1 text-[10px] font-mono bg-white dark:bg-slate-900 rounded border border-secondary/30"/>
                <button type="button" onClick={() => copyToClipboard(setupPortalUrl)} className="px-2.5 py-1 bg-secondary hover:bg-secondary-dark text-white rounded text-[10px] font-semibold cursor-pointer inline-flex items-center gap-1">
                  <FiCopy className="w-3 h-3"/>
                  <span>{t("Copy URL")}</span>
                </button>
              </div>
            </div>)}

          {manualBatchErrors.length > 0 && (<div className="p-3.5 rounded bg-primary/10 border border-primary/30 text-xs text-slate-900 dark:text-white space-y-1.5">
              <div className="flex items-center justify-between font-semibold text-primary-dark dark:text-primary-light">
                <span className="flex items-center gap-1.5">
                  <FiAlertCircle className="w-4 h-4 text-primary dark:text-primary-light"/>
                  {t("Some students could not be registered")}{":"}</span>
                <button type="button" onClick={() => setManualBatchErrors([])} className="text-primary hover:text-primary-dark cursor-pointer">
                  x
                </button>
              </div>
              <ul className="list-disc pl-5 text-[11px] space-y-0.5 max-h-28 overflow-y-auto">
                {manualBatchErrors.map((err: any, i: number) => (<li key={i}>
                    {err.registration_no ? `Reg ${err.registration_no}: ` : ''}
                    {err.error}
                  </li>))}
              </ul>
            </div>)}

          <form onSubmit={handleSingleRegister} className="space-y-5">
            {(academicConfig.use_department || academicConfig.use_session || academicConfig.use_semester || academicConfig.use_class || academicConfig.use_section) && (<div className="p-4 rounded-lg bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                    Academic Configuration (Applied to All Students Below)
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {academicConfig.use_department && (<div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {deptLabel} {academicConfig.require_department ? '*' : '(Optional)'}
                      </label>
                      <select required={Boolean(academicConfig.require_department)} value={singleDepartmentId} onChange={(e: any) => {
                    setSingleDepartmentId(e.target.value);
                    setSingleClassId('');
                    setSingleSectionId('');
                }} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                        <option value="">{t("Select")}{' '}{deptLabel}</option>
                        {departments.map((d: any) => (<option key={d.id} value={d.id}>
                            {d.name} {d.code ? `(${d.code})` : ''}
                          </option>))}
                      </select>
                    </div>)}

                  {academicConfig.use_session && (<div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {sessionLabel} {academicConfig.require_session ? '*' : '(Optional)'}
                      </label>
                      <select required={Boolean(academicConfig.require_session)} value={singleSessionId} onChange={(e: any) => setSingleSessionId(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                        <option value="">{t("Select")}{' '}{sessionLabel}</option>
                        {sessions.map((s: any) => (<option key={s.id} value={s.id}>
                            {s.name} {s.status === 'active' ? '(Active)' : ''}
                          </option>))}
                      </select>
                    </div>)}

                  {academicConfig.use_semester && (<div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {semesterLabel} {academicConfig.require_semester ? '*' : '(Optional)'}
                      </label>
                      <select required={Boolean(academicConfig.require_semester)} value={singleSemesterId} onChange={(e: any) => setSingleSemesterId(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                        <option value="">{t("Select")}{' '}{semesterLabel}</option>
                        {semesters.map((sem: any) => (<option key={sem.id} value={sem.id}>
                            {sem.name} {sem.code ? `(${sem.code})` : ''}
                          </option>))}
                      </select>
                    </div>)}

                  {academicConfig.use_class && (<div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {classLabel} {academicConfig.require_class ? '*' : '(Optional)'}
                      </label>
                      <select required={Boolean(academicConfig.require_class)} value={singleClassId} onChange={(e: any) => {
                    setSingleClassId(e.target.value);
                    setSingleSectionId('');
                }} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                        <option value="">{t("Select")}{' '}{classLabel}</option>
                        {availableClasses.map((c: any) => (<option key={c.id} value={c.id}>
                            {c.name} {c.code ? `(${c.code})` : ''}
                          </option>))}
                      </select>
                    </div>)}

                  {academicConfig.use_section && (<div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {sectionLabel} {academicConfig.require_section ? '*' : '(Optional)'}
                      </label>
                      <select required={Boolean(academicConfig.require_section)} value={singleSectionId} onChange={(e: any) => setSingleSectionId(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                        <option value="">{t("All / Unassigned")}{' '}{sectionLabel}</option>
                        {availableSections.map((sec: any) => (<option key={sec.id} value={sec.id}>
                            {sec.name}
                          </option>))}
                      </select>
                    </div>)}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      {t("Student Type")}</label>
                    <select value={singleStudentType} onChange={(e: any) => setSingleStudentType(e.target.value === 'irregular' ? 'irregular' : 'regular')} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                      <option value="regular">{t("Regular Student")}</option>
                      <option value="irregular">{t("Irregular / Retake")}</option>
                    </select>
                  </div>
                  {manualStudents.length === 1 && (<>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Email (Optional Notification)
                      </label>
                      <input type="email" value={singleContactEmail} onChange={(e: any) => setSingleContactEmail(e.target.value)} placeholder={t("student@example.com")} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary"/>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Phone (Optional SMS Alert)
                      </label>
                      <input type="text" value={singleContactPhone} onChange={(e: any) => setSingleContactPhone(e.target.value)} placeholder={t("01XXXXXXXXX")} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary"/>
                    </div>
                  </>)}
                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2 px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                      <input type="checkbox" checked={assignAdmissionFee} onChange={(e: any) => setAssignAdmissionFee(e.target.checked)} className="accent-primary rounded cursor-pointer"/>
                      <span>{t("Assign Admission Fee")}</span>
                    </label>
                  </div>
                  {assignAdmissionFee && (<>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {t("Admission Fee Amount")}{" *"}</label>
                      <input type="number" min="1" step="0.01" required={assignAdmissionFee} value={admissionFeeAmount} onChange={(e: any) => setAdmissionFeeAmount(e.target.value)} placeholder="e.g. 2500" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono"/>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {t("Fee Invoice Title")}</label>
                      <input type="text" value={admissionFeeTitle} onChange={(e: any) => setAdmissionFeeTitle(e.target.value)} placeholder={t("Student Admission Fee")} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary"/>
                    </div>
                  </>)}
                </div>
              </div>)}

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                    Students ({manualStudents.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t("Click the + button to add more students under the selected academic configuration.")}</p>
                </div>
                <button type="button" onClick={handleAddManualRow} title={t("Add another student")} aria-label={t("Add another student")} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-primary/40 bg-primary/10 hover:bg-primary hover:text-white text-primary text-xs font-semibold transition-colors cursor-pointer shrink-0">
                  <FiPlus className="w-3.5 h-3.5"/>
                  <span>{t("Add Student")}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {manualStudents.map((row: any, idx: number) => {
                  const normReg = String(row.registration_no || '').trim().replace(/^REG-?/i, '').toLowerCase();
                  const inlineDuplicateMsg = normReg && duplicateManualRegs.has(normReg)
                      ? 'Duplicate registration number in list — student registration must be unique.'
                      : normReg && existingManualRegs.has(normReg)
                          ? 'Registration number already exists in this institution.'
                          : '';
                  const displayError = row.error || inlineDuplicateMsg;
                  return (<div key={row.key} className={`p-3 rounded border transition-colors ${displayError
                    ? 'border-primary/40 bg-primary/5'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40'}`}>
                    <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                      <div className="flex items-center justify-between sm:pb-2 sm:w-8 shrink-0">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-200/80 dark:bg-slate-800 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {idx + 1}
                        </span>
                        {manualStudents.length > 1 && (<button type="button" onClick={() => handleRemoveManualRow(row.key)} title={t("Remove student row")} aria-label={t("Remove student row")} className="sm:hidden p-1.5 rounded text-primary hover:bg-primary/10 transition-colors cursor-pointer">
                            <FiTrash2 className="w-3.5 h-3.5"/>
                          </button>)}
                      </div>

                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                          Registration Number * (Unique)
                        </label>
                        <input type="text" required value={row.registration_no} onChange={(e: any) => handleUpdateManualRow(row.key, 'registration_no', e.target.value)} placeholder="e.g. 2026001" className={`w-full px-3 py-2 bg-white dark:bg-slate-900 border rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono ${displayError ? 'border-primary' : 'border-slate-200 dark:border-slate-800'}`}/>
                      </div>

                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                          Roll Number (Optional)
                        </label>
                        <input type="text" value={row.roll_no} onChange={(e: any) => handleUpdateManualRow(row.key, 'roll_no', e.target.value)} placeholder="e.g. 01" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary font-mono"/>
                      </div>

                      <div className="hidden sm:flex items-center gap-1.5 pb-0.5 shrink-0">
                        {idx === manualStudents.length - 1 && (<button type="button" onClick={handleAddManualRow} title={t("Add another student")} aria-label={t("Add another student")} className="p-2 rounded border border-primary/40 bg-primary/10 hover:bg-primary hover:text-white text-primary transition-colors cursor-pointer">
                            <FiPlus className="w-4 h-4"/>
                          </button>)}
                        {manualStudents.length > 1 && (<button type="button" onClick={() => handleRemoveManualRow(row.key)} title={t("Remove student row")} aria-label={t("Remove student row")} className="p-2 rounded border border-slate-200 dark:border-slate-700 text-primary hover:bg-primary/10 transition-colors cursor-pointer">
                            <FiTrash2 className="w-4 h-4"/>
                          </button>)}
                      </div>
                    </div>
                    {displayError && (<p className="mt-1.5 text-[11px] text-primary dark:text-primary-light font-medium sm:pl-11">
                        {displayError}
                      </p>)}
                  </div>);
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <button type="button" onClick={handleAddManualRow} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer">
                <FiPlus className="w-3.5 h-3.5"/>
                <span>{t("Add More Student")}</span>
              </button>
              <button type="submit" disabled={submittingSingle} className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white rounded text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2">
                {submittingSingle ? (<div className="loader loader-sm loader-white"/>) : (<span>{manualStudents.length > 1 ? `Register ${manualStudents.length} Students` : 'Register Student'}</span>)}
              </button>
            </div>
          </form>
        </div>)}

      {activeTab === 'bulk' && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-2xs space-y-5">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Batch Import from Excel (.xlsx) / CSV")}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("Upload spreadsheet rows for")}{' '}<code>website_students</code> only: Registration No, Roll No, and enabled academic hierarchy columns.
              </p>
            </div>
            <button onClick={handleDownloadTemplate} className="text-xs text-primary hover:underline font-medium cursor-pointer self-start sm:self-auto">
              {t("Download Sample Spreadsheet")}</button>
          </div>

          <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-primary dark:hover:border-primary rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer bg-slate-50/50 dark:bg-slate-950/50 transition-colors">
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".xlsx,.xls,.csv" className="hidden"/>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {bulkFile ? bulkFile.name : 'Click to select Excel / CSV file'}
            </span>
            <span className="text-[10px] text-slate-400 mt-1">
              {t("Supported formats: .xlsx, .xls, .csv. Required: Registration No")}{academicConfig.use_department && academicConfig.require_department ? `, ${deptLabel}` : ''}{academicConfig.use_session && academicConfig.require_session ? `, ${sessionLabel}` : ''}{academicConfig.use_class && academicConfig.require_class ? `, ${classLabel}` : ''}{academicConfig.use_section && academicConfig.require_section ? `, ${sectionLabel}` : ''}.
            </span>
          </div>

          {bulkRows.length > 0 && (<div className="space-y-3 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Spreadsheet Preview ({bulkRows.length} {t("rows loaded")}{")"}</span>
                <span className="text-[11px] text-secondary dark:text-secondary-light font-medium">
                  {bulkRows.filter((r: any) => r.isValid).length} {t("ready for import")}</span>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg max-h-72">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-500 sticky top-0">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">{t("Registration No")}</th>
                      {academicConfig.use_department && <th className="px-3 py-2">{deptLabel}</th>}
                      {academicConfig.use_session && <th className="px-3 py-2">{sessionLabel}</th>}
                      {academicConfig.use_class && <th className="px-3 py-2">{classLabel}</th>}
                      {academicConfig.use_section && <th className="px-3 py-2">{sectionLabel}</th>}
                      <th className="px-3 py-2">{t("Roll")}</th>
                      <th className="px-3 py-2">{t("Status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {bulkRows.slice(0, 50).map((row: any) => (<tr key={row.rowIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-1.5 font-mono text-[10px] text-slate-400">{row.rowIdx}</td>
                        <td className="px-3 py-1.5 font-mono font-medium text-slate-900 dark:text-white">
                          {row.regNo || <span className="text-primary font-sans italic">{t("Missing")}</span>}
                        </td>
                        {academicConfig.use_department && (<td className="px-3 py-1.5 text-slate-700 dark:text-slate-300">{row.deptName || '—'}</td>)}
                        {academicConfig.use_session && (<td className="px-3 py-1.5 text-slate-500">{row.sessionName || '—'}</td>)}
                        {academicConfig.use_class && (<td className="px-3 py-1.5 text-slate-700 dark:text-slate-300">{row.className || '—'}</td>)}
                        {academicConfig.use_section && (<td className="px-3 py-1.5 text-slate-500">{row.sectionName || '—'}</td>)}
                        <td className="px-3 py-1.5 font-mono text-[11px]">{row.rollNo || '—'}</td>
                        <td className="px-3 py-1.5">
                          {row.isValid ? (<span className="text-[10px] font-semibold text-secondary dark:text-secondary-light">
                              {t("Valid")}</span>) : (<span className="text-[10px] font-semibold text-primary dark:text-primary-light">
                              {row.errors.join(', ')}
                            </span>)}
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-2">
                <button type="button" onClick={handleBulkUpload} disabled={uploadingBulk} className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white rounded text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2">
                  {uploadingBulk ? (<div className="loader loader-sm loader-white"/>) : (<span>{t("Import")}{' '}{bulkRows.length} {t("Students")}</span>)}
                </button>
              </div>
            </div>)}

          {bulkResults && (<div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <h3 className="font-semibold text-slate-900 dark:text-white">{t("Batch Import Results")}</h3>
              <div className="flex items-center gap-4 text-xs font-medium">
                <span className="text-slate-600 dark:text-slate-400">
                  {t("Total Processed")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{bulkResults.total || 0}</strong>
                </span>
                <span className="text-secondary dark:text-secondary-light">
                  {t("Successfully Registered")}{":"}{' '}<strong>{bulkResults.successful || 0}</strong>
                </span>
                <span className="text-primary dark:text-primary-light">
                  {t("Failed")}{":"}{' '}<strong>{bulkResults.failed || 0}</strong>
                </span>
              </div>
              {bulkResults.errors && bulkResults.errors.length > 0 && (<div className="mt-2 text-[11px] text-primary dark:text-primary-light max-h-32 overflow-y-auto space-y-1">
                  {bulkResults.errors.map((err: any, i: any) => (<div key={i}>
                      {t("Row")}{' '}{err.row}: {err.error} ({err.registration_no || ''})
                    </div>))}
                </div>)}
            </div>)}
        </div>)}
      </>)}
    </div>);
}
