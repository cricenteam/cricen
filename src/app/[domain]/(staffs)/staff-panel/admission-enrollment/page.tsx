'use client';
import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const DEFAULT_ACADEMIC_CONFIG = {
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
function EnrollmentContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const { tenantUrl } = useTenantWebsite();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const [candidates, setCandidates] = useState<any>([]);
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [departments, setDepartments] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [semesters, setSemesters] = useState<any>([]);
    const [sections, setSections] = useState<any>([]);
    const [selectedCircularId, setSelectedCircularId] = useState<any>('');
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [loading, setLoading] = useState<any>(true);
    const [enrollingCandidate, setEnrollingCandidate] = useState<any>(null);
    const [enrollForm, setEnrollForm] = useState<any>({
        registration_no: '',
        roll_no: '',
        department_id: '',
        class_id: '',
        section_id: '',
        session_id: '',
        semester_id: '',
        student_type: 'regular',
        assign_admission_fee: false,
        admission_fee_amount: '',
        admission_fee_title: 'Student Admission Fee',
    });
    const [enrolling, setEnrolling] = useState<any>(false);
    const [enrolledSuccessData, setEnrolledSuccessData] = useState<any>(null);
    const [showBatchForm, setShowBatchForm] = useState<boolean>(false);
    const [batchForm, setBatchForm] = useState<any>({
        admit_count: '10',
        department_id: '',
        class_id: '',
        section_id: '',
        session_id: '',
        semester_id: '',
        student_type: 'regular',
        assign_admission_fee: false,
        admission_fee_amount: '',
        admission_fee_title: 'Student Admission Fee',
    });
    const [batchEnrolling, setBatchEnrolling] = useState<boolean>(false);
    useEffect(() => {
        fetch(`${apiBase}/staff/panel/admissions`).then(async (res: any) => {
            if (!res.ok)
                return {
                    success: false
                };
            return res.json();
        }).then((data: any) => {
            if (data?.success) {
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
                if (data?.circulars) {
                    setCirculars(data.circulars);
                }
            }
        }).catch((err: any) => console.error(err));
    }, [apiBase]);
    const fetchCandidates = async () => {
        setLoading(true);
        try {
            const url = `${apiBase}/staff/panel/admissions/enrollment${selectedCircularId ? `?circular_id=${selectedCircularId}` : ''}`;
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`Server error (${res.status})`);
            }
            const data = await res.json();
            if (data.success) {
                setCandidates(data.candidates || []);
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
                setDepartments(data.departments || []);
                setClasses(data.classes || []);
                setSessions(data.sessions || []);
                setSemesters(data.semesters || []);
                setSections(data.sections || []);
            }
            else {
                toast.error(data.error || 'Failed to fetch selected candidates.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading candidates.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchCandidates();
    }, [selectedCircularId, apiBase]);
    const labels = academicConfig.labels || DEFAULT_ACADEMIC_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Year';
    const semesterLabel = labels.semester || 'Semester';
    const classLabel = labels.class || 'Class';
    const sectionLabel = labels.section || 'Section';
    const openEnrollModal = (cand: any) => {
        setEnrollingCandidate(cand);
        setShowBatchForm(false);
        setEnrolledSuccessData(null);
        const randSuffix = Math.floor(1000 + Math.random() * 9000);
        setEnrollForm({
            registration_no: `${new Date().getFullYear()}-${randSuffix}`,
            roll_no: cand.exam_roll || cand.roll_no || String(cand.merit_position || randSuffix),
            department_id: academicConfig.use_department && cand.circular_department_id ? String(cand.circular_department_id) : '',
            class_id: academicConfig.use_class && cand.circular_class_id ? String(cand.circular_class_id) : '',
            section_id: '',
            session_id: academicConfig.use_session && cand.circular_session_id ? String(cand.circular_session_id) : '',
            semester_id: academicConfig.use_semester && cand.circular_semester_id ? String(cand.circular_semester_id) : '',
            student_type: 'regular',
            assign_admission_fee: false,
            admission_fee_amount: '',
            admission_fee_title: 'Student Admission Fee',
        });
    };
    const handleEnrollSubmit = async (e: any) => {
        e.preventDefault();
        if (!enrollingCandidate)
            return;
        if (academicConfig.use_department && academicConfig.require_department && !enrollForm.department_id) {
            toast.error(`${deptLabel} is required.`);
            return;
        }
        if (academicConfig.use_session && academicConfig.require_session && !enrollForm.session_id) {
            toast.error(`${sessionLabel} is required.`);
            return;
        }
        if (academicConfig.use_semester && academicConfig.require_semester && !enrollForm.semester_id) {
            toast.error(`${semesterLabel} is required.`);
            return;
        }
        if (academicConfig.use_class && academicConfig.require_class && !enrollForm.class_id) {
            toast.error(`${classLabel} is required.`);
            return;
        }
        if (academicConfig.use_section && academicConfig.require_section && !enrollForm.section_id) {
            toast.error(`${sectionLabel} is required.`);
            return;
        }
        setEnrolling(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/enrollment`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    applicant_id: enrollingCandidate.id,
                    registration_no: enrollForm.registration_no.trim().replace(/^REG-?/i, ''),
                    roll_no: enrollForm.roll_no.trim(),
                    department_id: academicConfig.use_department ? (enrollForm.department_id || null) : null,
                    class_id: academicConfig.use_class ? (enrollForm.class_id || null) : null,
                    section_id: academicConfig.use_section ? (enrollForm.section_id || null) : null,
                    session_id: academicConfig.use_session ? (enrollForm.session_id || null) : null,
                    semester_id: academicConfig.use_semester ? (enrollForm.semester_id || null) : null,
                    student_type: enrollForm.student_type || 'regular',
                    assign_admission_fee: Boolean(enrollForm.assign_admission_fee),
                    admission_fee_amount: enrollForm.assign_admission_fee ? Number(enrollForm.admission_fee_amount || 0) : 0,
                    admission_fee_title: enrollForm.admission_fee_title || 'Student Admission Fee',
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Student registered to institutional portal successfully!');
                setEnrolledSuccessData({
                    student_name: enrollingCandidate.applicant_name,
                    email: enrollingCandidate.email,
                    registration_no: data.student?.registration_no || enrollForm.registration_no,
                    roll_no: data.student?.roll_no || enrollForm.roll_no,
                    setup_url: data.setup_url,
                    admission_fee_required: data.student?.admission_fee_required,
                    admission_fee_amount: data.student?.admission_fee_amount,
                    invoice_no: data.student?.invoice_no,
                });
                setEnrollingCandidate(null);
                fetchCandidates();
            }
            else {
                toast.error(data.error || 'Failed to register student to portal.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Error executing student enrollment.');
        }
        finally {
            setEnrolling(false);
        }
    };
    const handleBatchEnrollSubmit = async (e: any) => {
        e.preventDefault();
        const targetCircular = selectedCircularId || circulars[0]?.id;
        if (!targetCircular) {
            toast.error('Please select an admission circular filter first.');
            return;
        }
        const count = parseInt(batchForm.admit_count, 10);
        if (!count || count < 1) {
            toast.error('Enter the number of top selected candidates to admit.');
            return;
        }
        setBatchEnrolling(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/enrollment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    circular_id: targetCircular,
                    admit_count: count,
                    department_id: academicConfig.use_department ? (batchForm.department_id || null) : null,
                    class_id: academicConfig.use_class ? (batchForm.class_id || null) : null,
                    section_id: academicConfig.use_section ? (batchForm.section_id || null) : null,
                    session_id: academicConfig.use_session ? (batchForm.session_id || null) : null,
                    semester_id: academicConfig.use_semester ? (batchForm.semester_id || null) : null,
                    student_type: batchForm.student_type || 'regular',
                    assign_admission_fee: Boolean(batchForm.assign_admission_fee),
                    admission_fee_amount: batchForm.assign_admission_fee ? Number(batchForm.admission_fee_amount || 0) : 0,
                    admission_fee_title: batchForm.admission_fee_title || 'Student Admission Fee',
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Batch admission failed.');
            }
            toast.success(data.message || `Admitted ${data.enrolled_count} candidates!`);
            setShowBatchForm(false);
            fetchCandidates();
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setBatchEnrolling(false);
        }
    };
    const copyToClipboard = (text: any, label: any) => {
        navigator.clipboard.writeText(text);
        toast.success(`${label} copied to clipboard!`);
    };
    const filteredCandidates = useMemo(() => {
        return candidates.filter((c: any) => {
            const matchSearch = c.applicant_name?.toLowerCase().includes(searchTerm.toLowerCase()) || c.application_no?.toLowerCase().includes(searchTerm.toLowerCase()) || c.email?.toLowerCase().includes(searchTerm.toLowerCase()) || c.phone?.includes(searchTerm);
            return matchSearch;
        });
    }, [candidates, searchTerm]);
    return <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            
            {t("Selected Candidates Portal Enrollment")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t("Dedicated workstation for authorized staff to manually register approved admission candidates into the official student portal.")}</p>
        </div>

        <div className="flex items-center gap-2">
          {permissions.canCreate && (
            <button type="button" onClick={() => { setShowBatchForm((v) => !v); setEnrollingCandidate(null); }} className="px-3 py-2 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold transition cursor-pointer">
              {showBatchForm ? 'Close Batch Admit' : 'Admit Top N Students'}
            </button>
          )}
          <button onClick={fetchCandidates} className="px-3 py-2 border border-slate-200 dark:border-slate-800 rounded text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Refresh List")}>
            {t("Refresh")}</button>
          <Link href={tenantUrl('/staff-panel/student-data')} className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded text-xs transition">
            {t("View Active Students List")}{" →"}</Link>
        </div>
      </div>

      {showBatchForm && (
        <form onSubmit={handleBatchEnrollSubmit} className="bg-white dark:bg-slate-900 border border-primary/40 rounded-lg p-5 text-xs space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">{t("Admit Specific Number of Selected Candidates")}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">{t("Select circular, headcount (top N by merit order), student type, and optional post-enrollment admission fee.")}</p>
            </div>
            <button type="button" onClick={() => setShowBatchForm(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">{t("Close")}</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{t("Circular")}{" *"}</label>
              <select value={selectedCircularId || (circulars[0]?.id ? String(circulars[0].id) : '')} onChange={(e: any) => setSelectedCircularId(e.target.value)} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                {circulars.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{t("Number of Students to Admit")}{" *"}</label>
              <input type="number" min={1} max={500} required value={batchForm.admit_count} onChange={(e: any) => setBatchForm({ ...batchForm, admit_count: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{t("Student Category")}</label>
              <select value={batchForm.student_type} onChange={(e: any) => setBatchForm({ ...batchForm, student_type: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                <option value="regular">{t("Regular Student")}</option>
                <option value="irregular">{t("Irregular Student")}</option>
              </select>
            </div>
            {academicConfig.use_department && (
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{t("Override")}{' '}{deptLabel}</label>
                <select value={batchForm.department_id} onChange={(e: any) => setBatchForm({ ...batchForm, department_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">{t("Use Circular")}{' '}{deptLabel}</option>
                  {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            )}
            {academicConfig.use_session && (
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{t("Override")}{' '}{sessionLabel}</label>
                <select value={batchForm.session_id} onChange={(e: any) => setBatchForm({ ...batchForm, session_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">{t("Use Circular")}{' '}{sessionLabel}</option>
                  {sessions.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
            {academicConfig.use_semester && (
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{t("Override")}{' '}{semesterLabel}</label>
                <select value={batchForm.semester_id} onChange={(e: any) => setBatchForm({ ...batchForm, semester_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">{t("Use Circular")}{' '}{semesterLabel}</option>
                  {semesters.map((sem: any) => <option key={sem.id} value={sem.id}>{sem.name}</option>)}
                </select>
              </div>
            )}
            {academicConfig.use_class && (
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{t("Override")}{' '}{classLabel}</label>
                <select value={batchForm.class_id} onChange={(e: any) => setBatchForm({ ...batchForm, class_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">{t("Use Circular")}{' '}{classLabel}</option>
                  {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            )}
            {academicConfig.use_section && (
              <div>
                <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">{sectionLabel}</label>
                <select value={batchForm.section_id} onChange={(e: any) => setBatchForm({ ...batchForm, section_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">{t("Unassigned")}</option>
                  {sections.map((sec: any) => <option key={sec.id} value={sec.id}>{sec.name}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="p-3 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" checked={Boolean(batchForm.assign_admission_fee)} onChange={(e: any) => setBatchForm({ ...batchForm, assign_admission_fee: e.target.checked })} className="rounded border-slate-300 text-primary w-4 h-4" />
              <span>Appoint Post-Enrollment Student Admission Fee (blocks student account activation until paid)</span>
            </label>
            {batchForm.assign_admission_fee && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">{t("Admission Fee Title")}</label>
                  <input type="text" value={batchForm.admission_fee_title} onChange={(e: any) => setBatchForm({ ...batchForm, admission_fee_title: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">{t("Admission Fee Amount")}{" *"}</label>
                  <input type="number" min={1} step="0.01" required value={batchForm.admission_fee_amount} onChange={(e: any) => setBatchForm({ ...batchForm, admission_fee_amount: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                </div>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowBatchForm(false)} className="px-4 py-2 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">{t("Cancel")}</button>
            <button type="submit" disabled={batchEnrolling} className="px-5 py-2 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50">
              {batchEnrolling ? 'Admitting...' : 'Admit Selected Count & Notify'}
            </button>
          </div>
        </form>
      )}

      {enrollingCandidate && (
          <div className="bg-white dark:bg-slate-900 border border-primary/40 rounded-lg p-5 shadow-xs text-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                Register Candidate to Student Portal (Inline)
              </h3>
              <button type="button" onClick={() => setEnrollingCandidate(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">
                {t("Close")}</button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-200 dark:border-slate-700 flex flex-wrap gap-4">
              <div><strong>{t("Candidate")}{":"}</strong> {enrollingCandidate.applicant_name}</div>
              <div><strong>{t("Application No")}{":"}</strong> {enrollingCandidate.application_no}</div>
              <div><strong>{t("Registered Email")}{":"}</strong> <span className="font-mono text-primary dark:text-primary-light">{enrollingCandidate.email}</span></div>
            </div>

            <form onSubmit={handleEnrollSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {t("Registration Number")}{" *"}</label>
                  <input type="text" required value={enrollForm.registration_no} onChange={(e: any) => setEnrollForm({
                  ...enrollForm,
                  registration_no: e.target.value.replace(/^REG-?/i, '')
              })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>

                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {t("Roll Number")}</label>
                  <input type="text" value={enrollForm.roll_no} onChange={(e: any) => setEnrollForm({
                  ...enrollForm,
                  roll_no: e.target.value
              })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>

                <div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {t("Student Type")}</label>
                  <select value={enrollForm.student_type || 'regular'} onChange={(e: any) => setEnrollForm({ ...enrollForm, student_type: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="regular">{t("Regular")}</option>
                    <option value="irregular">{t("Irregular")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {academicConfig.use_department && (<div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {deptLabel} {academicConfig.require_department ? '*' : '(Optional)'}
                  </label>
                  <select required={Boolean(academicConfig.require_department)} value={enrollForm.department_id} onChange={(e: any) => setEnrollForm({ ...enrollForm, department_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="">{t("Select")}{' '}{deptLabel}</option>
                    {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>)}

                {academicConfig.use_session && (<div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {sessionLabel} {academicConfig.require_session ? '*' : '(Optional)'}
                  </label>
                  <select required={Boolean(academicConfig.require_session)} value={enrollForm.session_id} onChange={(e: any) => setEnrollForm({ ...enrollForm, session_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="">{t("Select")}{' '}{sessionLabel}</option>
                    {sessions.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>)}

                {academicConfig.use_semester && (<div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {semesterLabel} {academicConfig.require_semester ? '*' : '(Optional)'}
                  </label>
                  <select required={Boolean(academicConfig.require_semester)} value={enrollForm.semester_id} onChange={(e: any) => setEnrollForm({ ...enrollForm, semester_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="">{t("Select")}{' '}{semesterLabel}</option>
                    {semesters.map((sem: any) => <option key={sem.id} value={sem.id}>{sem.name}</option>)}
                  </select>
                </div>)}

                {academicConfig.use_class && (<div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {classLabel} {academicConfig.require_class ? '*' : '(Optional)'}
                  </label>
                  <select required={Boolean(academicConfig.require_class)} value={enrollForm.class_id} onChange={(e: any) => setEnrollForm({ ...enrollForm, class_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="">{t("Select")}{' '}{classLabel}</option>
                    {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>)}

                {academicConfig.use_section && (<div>
                  <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                    {sectionLabel} {academicConfig.require_section ? '*' : '(Optional)'}
                  </label>
                  <select required={Boolean(academicConfig.require_section)} value={enrollForm.section_id} onChange={(e: any) => setEnrollForm({ ...enrollForm, section_id: e.target.value })} className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="">{t("All / Unassigned")}{' '}{sectionLabel}</option>
                    {sections.map((sec: any) => <option key={sec.id} value={sec.id}>{sec.name}</option>)}
                  </select>
                </div>)}
              </div>

              <div className="p-3 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={Boolean(enrollForm.assign_admission_fee)} onChange={(e: any) => setEnrollForm({ ...enrollForm, assign_admission_fee: e.target.checked })} className="rounded border-slate-300 text-primary w-4 h-4" />
                  <span>Appoint Post-Enrollment Student Admission Fee (blocks student account activation until paid)</span>
                </label>
                {enrollForm.assign_admission_fee && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">{t("Admission Fee Title")}</label>
                      <input type="text" value={enrollForm.admission_fee_title} onChange={(e: any) => setEnrollForm({ ...enrollForm, admission_fee_title: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">{t("Admission Fee Amount")}{" *"}</label>
                      <input type="number" min={1} step="0.01" required value={enrollForm.admission_fee_amount} onChange={(e: any) => setEnrollForm({ ...enrollForm, admission_fee_amount: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 bg-secondary/5 dark:bg-secondary/10 rounded border border-secondary/30 text-[11px] text-secondary-dark dark:text-secondary-light">
                <strong>{t("Notice")}{":"}</strong> {t("Notification will be sent via institutional SMS (with automatic Email fallback if unavailable). If an Admission Fee is appointed, the student must pay it before completing setup.")}</div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setEnrollingCandidate(null)} className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={enrolling} className="px-4 py-2 bg-primary hover:bg-primary-dark text-white font-semibold rounded disabled:opacity-50 cursor-pointer">
                  {enrolling ? 'Enrolling...' : 'Confirm Registration'}
                </button>
              </div>
            </form>
          </div>
      )}

      {enrolledSuccessData && (
          <div className="bg-white dark:bg-slate-900 border border-primary/40 rounded-lg p-5 shadow-xs text-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-sm text-primary">
                  {t("Student Enrolled Successfully")}{" —"}{' '}{enrolledSuccessData.student_name}
                </h3>
                <p className="text-slate-500 text-[11px]">
                  {t("Official student record created in")}{' '}<code>website_students</code>.
                </p>
              </div>
              <button type="button" onClick={() => setEnrolledSuccessData(null)} className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white font-semibold rounded text-xs cursor-pointer">
                {t("Dismiss")}</button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
              <div><span className="text-slate-400 block text-[10px]">{t("Email")}</span><strong className="font-mono">{enrolledSuccessData.email || '—'}</strong></div>
              <div><span className="text-slate-400 block text-[10px]">{t("Registration No")}</span><strong className="font-mono text-primary">{enrolledSuccessData.registration_no}</strong></div>
              <div><span className="text-slate-400 block text-[10px]">{t("Roll No")}</span><strong className="font-mono">{enrolledSuccessData.roll_no}</strong></div>
              <div>
                <span className="text-slate-400 block text-[10px]">{t("Admission Fee Gate")}</span>
                <strong className="font-mono text-secondary">
                  {enrolledSuccessData.admission_fee_required ? `Due: ${enrolledSuccessData.admission_fee_amount} (${enrolledSuccessData.invoice_no})` : 'Not Required'}
                </strong>
              </div>
            </div>

            {enrolledSuccessData.setup_url && (
              <div className="p-3 bg-primary/5 dark:bg-primary/10 rounded border border-primary/30 flex items-center gap-2">
                <input type="text" readOnly value={enrolledSuccessData.setup_url} className="flex-1 px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded text-slate-800 dark:text-slate-200 font-mono text-[10px]"/>
                <button type="button" onClick={() => copyToClipboard(enrolledSuccessData.setup_url, 'Setup Link')} className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded font-medium text-[11px] cursor-pointer">
                  {t("Copy Setup Link")}</button>
              </div>
            )}
          </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">{t("Awaiting Portal Registration")}</span>
            
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {candidates.length}
            </span>
            <span className="text-xs text-primary dark:text-primary-light">{t("Selected candidates")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">{t("Email Requirement")}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-slate-900 dark:text-white">{t("Strict Email Match")}</span>
            <span className="text-xs text-primary dark:text-primary-light font-medium">{t("OTP Verified")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">{t("Security State")}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-slate-900 dark:text-white">{t("Pending Setup")}</span>
            <span className="text-xs text-slate-500">{t("Awaiting Student")}</span>
          </div>
        </div>
      </div>


      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <input type="text" placeholder={t("Search name, app no, email, phone...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
        </div>

        <div className="flex items-center gap-2">
          <select value={selectedCircularId} onChange={(e: any) => setSelectedCircularId(e.target.value)} className="text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden">
            <option value="">{t("All Admission Circulars")}</option>
            {circulars.map((c: any) => <option key={c.id} value={c.id}>
                {c.title} ({[academicConfig.use_department ? c.department_name : '', academicConfig.use_class ? c.class_name : '', academicConfig.use_session ? c.session_name : ''].filter(Boolean).join(' • ') || 'Circular'})
              </option>)}
          </select>
        </div>
      </div>


      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[10px] font-semibold tracking-wider">
              <tr>
                <th className="py-3 px-4">{t("Selected Candidate")}</th>
                <th className="py-3 px-4">{t("Application & Merit")}</th>
                <th className="py-3 px-4">{t("Target Hierarchy")}</th>
                <th className="py-3 px-4">Institutional Email (Required)</th>
                <th className="py-3 px-4">{t("Fee Clearance")}</th>
                <th className="py-3 px-4 text-right">{t("Portal Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? <tr>
                  <td colSpan={6} className="text-center py-12">
                    <div className="flex justify-center items-center py-2">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr> : filteredCandidates.length === 0 ? <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-400">
                    {t("No selected candidates currently pending portal registration.")}</td>
                </tr> : filteredCandidates.map((cand: any) => <tr key={cand.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {cand.photo_url ? <img src={cand.photo_url} alt={cand.applicant_name} className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"/> : <div className="w-8 h-8 rounded-full bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-light font-bold flex items-center justify-center text-xs">
                            {cand.applicant_name?.charAt(0)}
                          </div>}
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {cand.applicant_name}
                          </div>
                          <div className="text-[11px] text-slate-400">{t("Phone")}{":"}{' '}{cand.phone}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {cand.application_no}
                      </div>
                      <div className="text-[10px] text-secondary dark:text-secondary-light font-semibold">
                        {t("Merit Rank #")}{cand.merit_position || cand.merit_rank || 'N/A'} ({cand.score ?? cand.merit_score ?? 0} {t("pts")}{")"}</div>
                    </td>
                    <td className="py-3 px-4">
                      {academicConfig.use_department && cand.department_name && <div className="font-medium text-slate-800 dark:text-slate-200">{deptLabel}: {cand.department_name}</div>}
                      {academicConfig.use_class && cand.class_name && <div className="font-medium text-slate-800 dark:text-slate-200">{classLabel}: {cand.class_name}</div>}
                      {academicConfig.use_session && cand.session_name && <div className="text-[10px] text-slate-400">{sessionLabel}: {cand.session_name}</div>}
                      {(!academicConfig.use_department || !cand.department_name) && (!academicConfig.use_class || !cand.class_name) && (!academicConfig.use_session || !cand.session_name) && <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {cand.email ? <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                          {cand.email}
                        </span> : <span className="text-secondary italic">{t("No email provided in application")}</span>}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light">
                        {t("PAID")}</span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {permissions.canCreate ? (<button onClick={() => openEnrollModal(cand)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary hover:bg-primary-dark text-white font-semibold rounded text-xs shadow-2xs transition cursor-pointer">
                          {t("Register to Portal")}</button>) : (<span className="text-[11px] text-slate-400">{t("Read-only")}</span>)}
                    </td>
                  </tr>)}
            </tbody>
          </table>
        </div>
      </div>


    </div>;
}
export default function AdmissionEnrollmentPage() {
    return <Suspense fallback={<div className="p-12 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <EnrollmentContent />
    </Suspense>;
}
