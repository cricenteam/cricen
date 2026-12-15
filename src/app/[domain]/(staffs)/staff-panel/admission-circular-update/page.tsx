'use client';
import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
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
        session: 'Academic Session',
        semester: 'Semester',
        class: 'Class',
        section: 'Section',
    },
};
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (<div className="w-full h-44 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-center bg-slate-50 dark:bg-slate-800 text-xs text-slate-400">
      Loading Tiptap Rich Text Editor...
    </div>)
});
function CircularUpdateContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();
    const { tenantUrl } = useTenantWebsite();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const initialId = searchParams.get('id') || '';
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [permissions, setPermissions] = useState<any>({ canEdit: true });
    const [departments, setDepartments] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [semesters, setSemesters] = useState<any>([]);
    const [selectedId, setSelectedId] = useState<any>(initialId);
    const [loading, setLoading] = useState<any>(true);
    const [saving, setSaving] = useState<any>(false);
    const [selectedCircular, setSelectedCircular] = useState<any>(null);
    const [form, setForm] = useState<any>({
        title: '',
        selection_method: 'manual',
        department_id: '',
        class_id: '',
        session_id: '',
        semester_id: '',
        start_date: '',
        end_date: '',
        exam_date: '',
        min_age: '',
        max_age: '',
        capacity: 100,
        status: 'open',
        is_published: true,
        fee_title: 'Application Form Fee',
        fee_amount: 500,
        fee_currency: 'BDT',
        late_fee: 0,
        description: '',
        last_class: '',
        last_class_grade: '',
        last_institution: '',
        admit_publish_date: '',
        exam_venue: '',
        exam_instructions: '',
        exam_subjects: [
            { title: 'Mathematics', mark: 100, time: '1 hour' },
            { title: 'English', mark: 100, time: '1 hour' }
        ]
    });
    const populateForm = useCallback((circ: any) => {
        setSelectedCircular(circ);
        if (!circ)
            return;
        setForm({
            title: circ.title || '',
            selection_method: circ.selection_method || 'manual',
            department_id: circ.department_id ? String(circ.department_id) : '',
            class_id: circ.class_id ? String(circ.class_id) : '',
            session_id: circ.session_id ? String(circ.session_id) : '',
            semester_id: circ.semester_id ? String(circ.semester_id) : '',
            start_date: circ.start_date ? new Date(circ.start_date).toISOString().split('T')[0] : '',
            end_date: circ.end_date ? new Date(circ.end_date).toISOString().split('T')[0] : '',
            exam_date: circ.admission_exam_date ? new Date(circ.admission_exam_date).toISOString().split('T')[0] : circ.exam_date ? new Date(circ.exam_date).toISOString().split('T')[0] : '',
            admit_publish_date: circ.admission_admit_publish_date ? new Date(circ.admission_admit_publish_date).toISOString().split('T')[0] : circ.admit_publish_date ? new Date(circ.admit_publish_date).toISOString().split('T')[0] : '',
            exam_venue: circ.exam_venue || '',
            exam_instructions: circ.exam_instructions || '',
            last_class: circ.last_class || '',
            last_class_grade: circ.last_class_grade !== null && circ.last_class_grade !== undefined ? String(circ.last_class_grade) : '',
            last_institution: circ.last_institution || '',
            min_age: circ.min_age !== null && circ.min_age !== undefined ? String(circ.min_age) : '',
            max_age: circ.max_age !== null && circ.max_age !== undefined ? String(circ.max_age) : '',
            capacity: circ.capacity || 100,
            status: circ.status || 'open',
            is_published: circ.is_published !== undefined ? Boolean(circ.is_published) : true,
            fee_title: circ.fee_title || 'Application Form Fee',
            fee_amount: circ.fee_amount !== undefined ? circ.fee_amount : 500,
            fee_currency: circ.fee_currency || 'BDT',
            late_fee: circ.late_fee !== undefined ? circ.late_fee : 0,
            description: circ.description || '',
            exam_subjects: Array.isArray(circ.exam_subjects) && circ.exam_subjects.length > 0 ? circ.exam_subjects : [
                { title: 'Mathematics', mark: 100, time: '1 hour' },
                { title: 'English', mark: 100, time: '1 hour' }
            ]
        });
    }, []);
    const fetchData = useCallback(async (showLoader: any = false) => {
        if (showLoader)
            setLoading(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions`);
            if (!res.ok) {
                throw new Error(`Server returned ${res.status}`);
            }
            const data = await res.json();
            if (data.success) {
                const list = data.circulars || [];
                setCirculars(list);
                if (data.academic_config) {
                    setAcademicConfig({
                        ...DEFAULT_ACADEMIC_CONFIG,
                        ...data.academic_config,
                        labels: { ...DEFAULT_ACADEMIC_CONFIG.labels, ...(data.academic_config.labels || {}) },
                    });
                }
                setDepartments(data.departments || []);
                setClasses(data.classes || []);
                setSessions(data.sessions || []);
                setSemesters(data.semesters || []);
                if (list.length > 0) {
                    const match = initialId ? list.find((c: any) => String(c.id) === String(initialId)) : list[0];
                    const target = match || list[0];
                    setSelectedId(String(target.id));
                    populateForm(target);
                }
            }
            else {
                toast.error(data.error || 'Failed to load admission circulars.');
            }
        }
        catch (err: any) {
            console.error('Error loading circulars:', err);
            toast.error('Network error loading admission circulars.');
        }
        finally {
            setLoading(false);
        }
    }, [apiBase, initialId, populateForm]);
    useEffect(() => {
        let isMounted = true;
        (async () => {
            try {
                const res = await fetch(`${apiBase}/staff/panel/admissions`);
                if (!res.ok)
                    return;
                const data = await res.json();
                if (isMounted && data.success) {
                    const list = data.circulars || [];
                    setCirculars(list);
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
                    if (list.length > 0) {
                        const match = initialId ? list.find((c: any) => String(c.id) === String(initialId)) : list[0];
                        const target = match || list[0];
                        setSelectedId(String(target.id));
                        populateForm(target);
                    }
                }
            }
            catch (err: any) {
                console.error('Error loading circulars:', err);
            }
            finally {
                if (isMounted)
                    setLoading(false);
            }
        })();
        return () => {
            isMounted = false;
        };
    }, [apiBase, initialId, populateForm]);
    const labels = academicConfig.labels || DEFAULT_ACADEMIC_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Session';
    const semesterLabel = labels.semester || 'Semester';
    const classLabel = labels.class || 'Class';
    const handleSelectCircular = (id: any) => {
        setSelectedId(id);
        const found = circulars.find((c: any) => String(c.id) === String(id));
        if (found) {
            populateForm(found);
            router.replace(tenantUrl(`/staff-panel/admission-circular-update?id=${id}`));
        }
    };
    const handleChange = (e: any) => {
        const { name, value, type, checked } = e.target;
        setForm((prev: any) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };
    const addSubjectRow = () => {
        setForm((prev: any) => ({
            ...prev,
            exam_subjects: [...prev.exam_subjects, { title: '', mark: 100, time: '1 hour' }]
        }));
    };
    const removeSubjectRow = (index: any) => {
        setForm((prev: any) => ({
            ...prev,
            exam_subjects: prev.exam_subjects.filter((_: any, i: any) => i !== index)
        }));
    };
    const updateSubjectRow = (index: any, field: any, value: any) => {
        setForm((prev: any) => {
            const updated = [...prev.exam_subjects];
            updated[index] = { ...updated[index], [field]: value };
            return { ...prev, exam_subjects: updated };
        });
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!selectedId) {
            toast.error('Please select an admission circular to update.');
            return;
        }
        if (!form.title.trim()) {
            toast.error('Circular title is required.');
            return;
        }
        if (academicConfig.use_department && academicConfig.require_department && !form.department_id) {
            toast.error(`${deptLabel} selection is required.`);
            return;
        }
        if (academicConfig.use_session && academicConfig.require_session && !form.session_id) {
            toast.error(`${sessionLabel} selection is required.`);
            return;
        }
        if (academicConfig.use_semester && academicConfig.require_semester && !form.semester_id) {
            toast.error(`${semesterLabel} selection is required.`);
            return;
        }
        if (academicConfig.use_class && academicConfig.require_class && !form.class_id) {
            toast.error(`${classLabel} selection is required.`);
            return;
        }
        if (!form.start_date || !form.end_date) {
            toast.error('Application start and end dates are required.');
            return;
        }
        if (new Date(form.start_date) > new Date(form.end_date)) {
            toast.error('Start date cannot be after end date.');
            return;
        }
        if (form.selection_method === 'merit') {
            if (!form.last_class || !form.last_class.trim() || form.last_class === 'N/A') {
                toast.error('Previous Class prerequisite is required for Merit-based admission.');
                return;
            }
        }
        if (form.selection_method === 'exam') {
            if (!form.exam_date) {
                toast.error('Exam Date is required for Exam-based admission.');
                return;
            }
            const validSubjects = form.exam_subjects.filter((s: any) => s.title && s.title.trim());
            if (validSubjects.length === 0) {
                toast.error('At least one exam subject is required for Exam-based admission.');
                return;
            }
        }
        setSaving(true);
        try {
            const payload: any = {
                id: parseInt(selectedId, 10),
                title: form.title.trim(),
                selection_method: form.selection_method || 'manual',
                department_id: academicConfig.use_department && form.department_id ? parseInt(form.department_id, 10) : null,
                class_id: academicConfig.use_class && form.class_id ? parseInt(form.class_id, 10) : null,
                session_id: academicConfig.use_session && form.session_id ? parseInt(form.session_id, 10) : null,
                semester_id: academicConfig.use_semester && form.semester_id ? parseInt(form.semester_id, 10) : null,
                start_date: form.start_date,
                end_date: form.end_date,
                exam_date: form.selection_method === 'exam' ? form.exam_date : null,
                admit_publish_date: form.selection_method === 'exam' ? form.admit_publish_date : null,
                exam_venue: form.selection_method === 'exam' ? form.exam_venue : null,
                exam_instructions: form.selection_method === 'exam' ? form.exam_instructions : null,
                last_class: form.selection_method === 'merit' ? form.last_class.trim() : 'N/A',
                last_class_grade: form.selection_method === 'merit' && form.last_class_grade !== '' ? parseFloat(form.last_class_grade) : null,
                last_institution: form.selection_method === 'merit' ? form.last_institution.trim() : 'N/A',
                min_age: form.min_age ? parseInt(form.min_age, 10) : null,
                max_age: form.max_age ? parseInt(form.max_age, 10) : null,
                capacity: form.capacity ? parseInt(form.capacity, 10) : 100,
                status: form.status,
                is_published: Boolean(form.is_published),
                fee_title: form.fee_title.trim() || 'Application Form Fee',
                fee_amount: parseFloat(form.fee_amount) || 0,
                fee_currency: form.fee_currency || 'BDT',
                late_fee: parseFloat(form.late_fee) || 0,
                description: form.description ? form.description.trim() : null,
                exam_subjects: form.selection_method === 'exam' ? form.exam_subjects.filter((s: any) => s.title && s.title.trim()) : []
            };
            const res = await fetch(`${apiBase}/staff/panel/admissions`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Admission circular updated successfully!');
                setCirculars((prev: any) => prev.map((c: any) => String(c.id) === String(selectedId) ? {
                    ...c,
                    ...payload
                } : c));
                setSelectedCircular((prev: any) => ({
                    ...prev,
                    ...payload
                }));
            }
            else {
                toast.error(data.error || 'Failed to update circular.');
            }
        }
        catch (err: any) {
            console.error('Save error:', err);
            toast.error('An error occurred while saving circular updates.');
        }
        finally {
            setSaving(false);
        }
    };
    if (loading) {
        return <div className="w-full p-16 flex justify-center items-center">
        <div className="loader loader-md"/>
      </div>;
    }
    return <div className="w-full space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 max-w-lg space-y-1">
          <label className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
            {t("Select Circular to Update")}</label>
          <select value={selectedId} onChange={(e: any) => handleSelectCircular(e.target.value)} className="w-full text-xs font-medium px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
            {circulars.length === 0 ? <option value="">{t("No circulars found")}</option> : circulars.map((c: any) => <option key={c.id} value={c.id}>
                  {c.title} {"("}{t("ID: #")}{c.id}) — {c.status?.toUpperCase()}
                </option>)}
          </select>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link href={tenantUrl('/staff-panel/admission-circulars')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
            {t("Circulars List")}</Link>

          {selectedId && <>
              <Link href={tenantUrl(`/staff-panel/admission-applicants?circular_id=${selectedId}`)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-primary/10 text-primary dark:text-primary-light border border-primary/20 hover:bg-primary/20 transition">
                Applicants ({selectedCircular?.total_applicants || 0})
              </Link>
              <Link href={tenantUrl('/staff-panel/admission-result')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20 hover:bg-secondary/20 transition">
                {t("Merit Results")}</Link>
            </>}
        </div>
      </div>

      {selectedCircular && <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-slate-400">{t("Total Applicants")}</span>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {selectedCircular.total_applicants || 0}
            </div>
            <span className="text-[10px] text-slate-500">{t("Capacity")}{":"}{' '}{selectedCircular.capacity || 100} {t("seats")}</span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-primary dark:text-primary-light">{t("Pending Review")}</span>
            <div className="text-xl font-bold text-primary dark:text-primary-light mt-0.5">
              {selectedCircular.pending_applicants || 0}
            </div>
            <span className="text-[10px] text-slate-500">{t("Awaiting evaluation")}</span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-secondary dark:text-secondary-light">{t("Selected / Merit")}</span>
            <div className="text-xl font-bold text-secondary dark:text-secondary-light mt-0.5">
              {selectedCircular.selected_applicants || 0}
            </div>
            <span className="text-[10px] text-slate-500">{t("Eligible for admission")}</span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-primary">{t("Enrolled Students")}</span>
            <div className="text-xl font-bold text-primary mt-0.5">
              {selectedCircular.enrolled_applicants || 0}
            </div>
            <span className="text-[10px] text-slate-500">{t("Completed admission")}</span>
          </div>
        </div>}

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {t("Circular Configuration & Criteria")}</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {t("Update intake circular details, application deadline, fees, and age requirements.")}</p>
          </div>

          {permissions?.canEdit !== false && (<button type="submit" disabled={saving || !selectedId} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition shadow-2xs disabled:opacity-50 cursor-pointer min-w-[140px]">
            {saving ? <div className="loader loader-sm loader-white"/> : <>
                <span>{t("Save Circular Updates")}</span>
              </>}
          </button>)}
        </div>

        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t("1. Core Information")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Circular Title")}{' '}<span className="text-primary">*</span>
              </label>
              <input type="text" name="title" value={form.title} onChange={handleChange} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Selection Method")}</label>
              <select name="selection_method" value={form.selection_method} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="exam">{t("Exam Based Admission")}</option>
                <option value="merit">Merit Based (Past Grade / GPA)</option>
                <option value="manual">{t("Manual Selection")}</option>
              </select>
            </div>

            {academicConfig.use_department && (<div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Target")}{' '}{deptLabel} {academicConfig.require_department ? <span className="text-primary">*</span> : ''}
              </label>
              <select name="department_id" value={form.department_id} required={Boolean(academicConfig.require_department)} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="">{t("Select")}{' '}{deptLabel}</option>
                {departments.map((d: any) => <option key={d.id} value={d.id}>
                    {d.name} {d.code ? `(${d.code})` : ''}
                  </option>)}
              </select>
            </div>)}

            {academicConfig.use_class && (<div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Target")}{' '}{classLabel} {academicConfig.require_class ? <span className="text-primary">*</span> : ''}
              </label>
              <select name="class_id" value={form.class_id} required={Boolean(academicConfig.require_class)} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="">{t("General / All")}{' '}{classLabel}s</option>
                {classes.map((cls: any) => <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>)}
              </select>
            </div>)}

            {academicConfig.use_session && (<div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {sessionLabel} {academicConfig.require_session ? <span className="text-primary">*</span> : ''}
              </label>
              <select name="session_id" value={form.session_id} required={Boolean(academicConfig.require_session)} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="">{t("Current")}{' '}{sessionLabel}</option>
                {sessions.map((sess: any) => <option key={sess.id} value={sess.id}>
                    {sess.name}
                  </option>)}
              </select>
            </div>)}

            {academicConfig.use_semester && (<div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {semesterLabel} {academicConfig.require_semester ? <span className="text-primary">*</span> : ''}
              </label>
              <select name="semester_id" value={form.semester_id} required={Boolean(academicConfig.require_semester)} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-primary cursor-pointer">
                <option value="">{t("All / Select")}{' '}{semesterLabel}</option>
                {semesters.map((sem: any) => <option key={sem.id} value={sem.id}>
                    {sem.name}
                  </option>)}
              </select>
            </div>)}

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Intake Capacity (Seats)
              </label>
              <input type="number" name="capacity" value={form.capacity} onChange={handleChange} min="1" className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("2. Timeline & Dates")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Application Start Date")}{' '}<span className="text-primary">*</span>
              </label>
              <input type="date" name="start_date" value={form.start_date} onChange={handleChange} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Application End Date")}{' '}<span className="text-primary">*</span>
              </label>
              <input type="date" name="end_date" value={form.end_date} onChange={handleChange} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
            </div>
          </div>
        </div>

        {form.selection_method === 'merit' && (<div className="p-3 bg-secondary/5 border border-secondary/20 rounded-md space-y-2">
            <div className="flex items-center justify-between border-b border-secondary/20 pb-1.5">
              <span className="text-[11px] font-semibold text-secondary-dark dark:text-secondary-light uppercase tracking-wider">
                Applicant Past Academic Requirements (Required for Merit Evaluation)
              </span>
              <span className="text-[10px] text-secondary dark:text-secondary-light font-mono">
                {t("Merit Selection Mode")}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Previous Class Required")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" name="last_class" value={form.last_class} onChange={handleChange} required={form.selection_method === 'merit'} className="w-full text-xs px-2.5 py-1.5 rounded border border-secondary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Minimum GPA / Grade Required")}</label>
                <input type="number" step="0.01" name="last_class_grade" value={form.last_class_grade} onChange={handleChange} className="w-full text-xs px-2.5 py-1.5 rounded border border-secondary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Previous Institution (or N/A)
                </label>
                <input type="text" name="last_institution" value={form.last_institution} onChange={handleChange} className="w-full text-xs px-2.5 py-1.5 rounded border border-secondary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>
            </div>
          </div>)}

        {form.selection_method === 'exam' && (<div className="p-4 bg-primary/5 border border-primary/20 rounded-lg space-y-3">
            <div className="flex items-center justify-between border-b border-primary/20 pb-2">
              <span className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                {t("Admission Exam Schedule & Subject Marks Breakdown")}</span>
              <span className="text-[10px] text-primary dark:text-primary-light bg-primary/10 px-2 py-0.5 rounded font-mono">
                {t("Exam-based Intake")}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Exam Date & Time")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="date" name="exam_date" value={form.exam_date} onChange={handleChange} required={form.selection_method === 'exam'} className="w-full text-xs px-2.5 py-1.5 rounded border border-primary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Admit Card Publish Date")}</label>
                <input type="date" name="admit_publish_date" value={form.admit_publish_date} onChange={handleChange} className="w-full text-xs px-2.5 py-1.5 rounded border border-primary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Exam Venue")}</label>
                <input type="text" name="exam_venue" value={form.exam_venue} onChange={handleChange} className="w-full text-xs px-2.5 py-1.5 rounded border border-primary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Exam Subjects (Title, Mark, Time)
                </span>
                <button type="button" onClick={addSubjectRow} className="text-[11px] font-medium text-primary hover:underline cursor-pointer">
                  {"+ "}{t("Add Subject")}</button>
              </div>

              <div className="space-y-2">
                {form.exam_subjects.map((sub: any, idx: any) => (<div key={idx} className="flex items-center gap-2">
                    <input type="text" value={sub.title} onChange={(e: any) => updateSubjectRow(idx, 'title', e.target.value)} className="flex-2 text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"/>
                    <input type="number" value={sub.mark} onChange={(e: any) => updateSubjectRow(idx, 'mark', e.target.value)} className="w-24 text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                    <input type="text" value={sub.time} onChange={(e: any) => updateSubjectRow(idx, 'time', e.target.value)} className="w-28 text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    {form.exam_subjects.length > 1 && (<button type="button" onClick={() => removeSubjectRow(idx)} className="px-2 py-1 text-slate-400 hover:text-primary rounded text-xs transition cursor-pointer" title={t("Remove subject")}>
                        {t("Remove")}</button>)}
                  </div>))}
              </div>
            </div>
          </div>)}

        {form.selection_method === 'manual' && (<div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-md">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">{t("Manual Selection Mode")}{":"}</span> {t("No entrance exam or prior academic grade minimums required. Staff will manually review and select applicants from the applicant workstation.")}</p>
          </div>)}

        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t("3. Age Eligibility Criteria")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Minimum Age (Years)
              </label>
              <input type="number" name="min_age" value={form.min_age} onChange={handleChange} min="3" max="30" className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
              <p className="text-[10px] text-slate-400">{t("Leave blank if no minimum age restriction.")}</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Maximum Age (Years)
              </label>
              <input type="number" name="max_age" value={form.max_age} onChange={handleChange} min="3" max="35" className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
              <p className="text-[10px] text-slate-400">{t("Leave blank if no maximum age ceiling.")}</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t("4. Application Fee Structure")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Fee Title")}</label>
              <input type="text" name="fee_title" value={form.fee_title} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Fee Amount")}{' '}<span className="text-primary">*</span>
              </label>
              <input type="number" name="fee_amount" value={form.fee_amount} onChange={handleChange} min="0" step="0.01" required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Currency")}</label>
              <select name="fee_currency" value={form.fee_currency} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer font-mono">
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Late Submission Fee")}</label>
              <input type="number" name="late_fee" value={form.late_fee} onChange={handleChange} min="0" step="0.01" className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"/>
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t("5. Status & Visibility")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("Intake Status")}</label>
              <select name="status" value={form.status} onChange={handleChange} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="open">Open (Accepting Applications)</option>
                <option value="upcoming">{t("Upcoming")}</option>
                <option value="closed">Closed (Intake Ended)</option>
                <option value="archived">{t("Archived")}</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 pt-6">
              <input type="checkbox" id="is_published" name="is_published" checked={form.is_published} onChange={handleChange} className="w-4 h-4 rounded accent-primary border-slate-300 dark:border-slate-700 cursor-pointer"/>
              <label htmlFor="is_published" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                Publish on Public Website (Visible to applicants)
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              6. Guidelines, Instructions &amp; Syllabus (Tiptap Rich Text Editor)
            </h3>
            <span className="text-[10px] text-slate-400 font-medium">{t("Powered by Tiptap Editor")}</span>
          </div>
          <TiptapEditor value={form.description} onChange={(val: any) => setForm((prev: any) => ({ ...prev, description: val }))} minHeight="220px"/>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <Link href={tenantUrl('/staff-panel/admission-circulars')} className="px-4 py-2 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
            {t("Cancel")}</Link>

          {permissions?.canEdit !== false && (<button type="submit" disabled={saving || !selectedId} className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded text-xs font-bold bg-primary hover:bg-primary-dark text-white transition shadow-sm disabled:opacity-50 cursor-pointer min-w-[140px]">
            {saving ? <div className="loader loader-sm loader-white"/> : <>
                <span>{t("Save Circular Updates")}</span>
              </>}
          </button>)}
        </div>
      </form>
    </div>;
}
export default function AdmissionCircularUpdatePage() {
    return <Suspense fallback={<div className="w-full p-16 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <CircularUpdateContent />
    </Suspense>;
}
