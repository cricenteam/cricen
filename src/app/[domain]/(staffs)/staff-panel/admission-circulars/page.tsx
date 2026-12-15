'use client';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { toast } from 'react-hot-toast';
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
function getInitialFormState() {
    const now = new Date();
    const d30 = new Date(now.getTime() + 30 * 86400000).toISOString().split('T')[0];
    const d35 = new Date(now.getTime() + 35 * 86400000).toISOString().split('T')[0];
    const d32 = new Date(now.getTime() + 32 * 86400000).toISOString().split('T')[0];
    const d25 = new Date(now.getTime() + 25 * 86400000).toISOString().split('T')[0];
    return {
        title: '',
        department_id: '',
        session_id: '',
        semester_id: '',
        class_id: '',
        start_date: now.toISOString().split('T')[0],
        end_date: d30,
        result_date: d35,
        min_age: '10',
        max_age: '16',
        capacity: '100',
        status: 'open',
        is_published: true,
        fee_amount: '500',
        currency: 'BDT',
        description: '',
        selection_method: 'manual',
        last_class: 'N/A',
        last_class_grade: '',
        last_institution: 'N/A',
        exam_date: d32,
        admit_publish_date: d25,
        exam_venue: '',
        exam_instructions: '',
        exam_subjects: [
            { title: 'Mathematics', mark: 100, time: '1 hour' },
            { title: 'English', mark: 100, time: '1 hour' }
        ]
    };
}
export default function AdmissionCircularsPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [configLoaded, setConfigLoaded] = useState<any>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [departments, setDepartments] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [semesters, setSemesters] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [departmentFilter, setDepartmentFilter] = useState<any>('all');
    const [selectionMethodFilter, setSelectionMethodFilter] = useState<any>('all');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [editingCircular, setEditingCircular] = useState<any>(null);
    const [saving, setSaving] = useState<any>(false);
    const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const formSectionRef = useRef<any>(null);
    const [form, setForm] = useState<any>(getInitialFormState);
    const fetchCirculars = useCallback(async (showLoader: any = false) => {
        if (showLoader)
            setLoading(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions`);
            if (!res.ok) {
                throw new Error(`Server error (${res.status})`);
            }
            const data = await res.json();
            if (data.success) {
                setCirculars(data.circulars || []);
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
                setConfigLoaded(true);
                setDepartments(data.departments || []);
                setSessions(data.sessions || []);
                setSemesters(data.semesters || []);
                setClasses(data.classes || []);
            }
            else {
                toast.error(data.error || 'Failed to fetch admission circulars.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading circulars.');
        }
        finally {
            setLoading(false);
        }
    }, [apiBase]);
    useEffect(() => {
        let isMounted = true;
        (async () => {
            try {
                const res = await fetch(`${apiBase}/staff/panel/admissions`);
                if (!res.ok)
                    return;
                const data = await res.json();
                if (isMounted && data.success) {
                    setCirculars(data.circulars || []);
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
                    setConfigLoaded(true);
                    setDepartments(data.departments || []);
                    setSessions(data.sessions || []);
                    setClasses(data.classes || []);
                }
            }
            catch (err: any) {
                console.error(err);
            }
            finally {
                if (isMounted)
                    setLoading(false);
            }
        })();
        return () => {
            isMounted = false;
        };
    }, [apiBase]);
    const labels = academicConfig.labels || DEFAULT_ACADEMIC_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Session';
    const classLabel = labels.class || 'Class';
    const availableClassesForForm = classes;
    const selectedClass = useMemo(() => {
        if (!academicConfig.use_class || !form.class_id) return null;
        return classes.find((c: any) => String(c.id) === String(form.class_id)) || null;
    }, [classes, form.class_id, academicConfig.use_class]);
    const isCapacityExceeded = useMemo(() => {
        if (!selectedClass || !selectedClass.max_seats)
            return false;
        const max = parseInt(selectedClass.max_seats, 10);
        const cap = parseInt(form.capacity, 10) || 0;
        return cap > max;
    }, [selectedClass, form.capacity]);
    const openNewForm = () => {
        setEditingCircular(null);
        const activeSession = sessions.find((s: any) => s.is_current) || sessions[0];
        const firstDept = departments[0];
        const firstSemester = semesters[0];
        const firstClass = classes[0];
        const initial = getInitialFormState();
        setForm({
            ...initial,
            department_id: academicConfig.use_department && firstDept ? String(firstDept.id) : '',
            session_id: academicConfig.use_session && activeSession ? String(activeSession.id) : '',
            semester_id: academicConfig.use_semester && firstSemester ? String(firstSemester.id) : '',
            class_id: academicConfig.use_class && firstClass ? String(firstClass.id) : '',
            capacity: '50'
        });
        setIsFormOpen(true);
        setDeleteConfirmId(null);
        setTimeout(() => {
            formSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 100);
    };
    const openEditForm = (circ: any) => {
        setEditingCircular(circ);
        setForm({
            title: circ.title || '',
            department_id: circ.department_id ? String(circ.department_id) : '',
            session_id: circ.session_id ? String(circ.session_id) : '',
            semester_id: circ.semester_id ? String(circ.semester_id) : '',
            class_id: circ.class_id ? String(circ.class_id) : '',
            start_date: circ.start_date ? circ.start_date.split('T')[0] : '',
            end_date: circ.end_date ? circ.end_date.split('T')[0] : '',
            result_date: circ.result_date ? circ.result_date.split('T')[0] : '',
            min_age: circ.min_age !== null && circ.min_age !== undefined ? String(circ.min_age) : '',
            max_age: circ.max_age !== null && circ.max_age !== undefined ? String(circ.max_age) : '',
            capacity: circ.capacity !== null && circ.capacity !== undefined ? String(circ.capacity) : '100',
            status: circ.status || 'open',
            is_published: circ.is_published !== undefined ? Boolean(circ.is_published) : true,
            fee_amount: circ.fee_amount !== null && circ.fee_amount !== undefined ? String(circ.fee_amount) : '0',
            currency: circ.fee_currency || 'BDT',
            description: circ.description || '',
            selection_method: circ.selection_method || 'manual',
            last_class: circ.last_class || 'N/A',
            last_class_grade: circ.last_class_grade !== null && circ.last_class_grade !== undefined ? String(circ.last_class_grade) : '',
            last_institution: circ.last_institution || 'N/A',
            exam_date: circ.admission_exam_date ? circ.admission_exam_date.split('T')[0] : circ.exam_date ? circ.exam_date.split('T')[0] : '',
            admit_publish_date: circ.admission_admit_publish_date ? circ.admission_admit_publish_date.split('T')[0] : '',
            exam_venue: circ.exam_venue || '',
            exam_instructions: circ.exam_instructions || '',
            exam_subjects: Array.isArray(circ.exam_subjects) && circ.exam_subjects.length > 0 ? circ.exam_subjects.map((s: any) => ({
                title: s.title,
                mark: s.mark,
                time: s.time
            })) : [{
                    title: 'Mathematics',
                    mark: 100,
                    time: '1 hour'
                }, {
                    title: 'English',
                    mark: 100,
                    time: '1 hour'
                }]
        });
        setIsFormOpen(true);
        setDeleteConfirmId(null);
        setTimeout(() => {
            formSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 100);
    };
    const closeForm = () => {
        setIsFormOpen(false);
        setEditingCircular(null);
    };
    const addSubjectRow = () => {
        setForm((prev: any) => ({
            ...prev,
            exam_subjects: [...prev.exam_subjects, {
                    title: '',
                    mark: 100,
                    time: '1 hour'
                }]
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
            updated[index] = {
                ...updated[index],
                [field]: value
            };
            return {
                ...prev,
                exam_subjects: updated
            };
        });
    };
    const handleSave = async (e: any) => {
        e.preventDefault();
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
        if (academicConfig.use_class && academicConfig.require_class && !form.class_id) {
            toast.error(`Target ${classLabel} selection is required.`);
            return;
        }
        if (isCapacityExceeded) {
            toast.error(`Capacity (${form.capacity}) exceeds ${classLabel.toLowerCase()} maximum seats (${selectedClass?.max_seats}).`);
            return;
        }
        if (form.selection_method === 'merit') {
            if (!form.last_class || form.last_class === 'N/A' || !form.last_class.trim()) {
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
                ...form,
                id: editingCircular?.id,
                department_id: academicConfig.use_department && form.department_id ? parseInt(form.department_id, 10) : null,
                session_id: academicConfig.use_session && form.session_id ? parseInt(form.session_id, 10) : null,
                class_id: academicConfig.use_class && form.class_id ? parseInt(form.class_id, 10) : null,
                min_age: form.min_age ? parseInt(form.min_age, 10) : null,
                max_age: form.max_age ? parseInt(form.max_age, 10) : null,
                capacity: form.capacity ? parseInt(form.capacity, 10) : 100,
                fee_amount: form.fee_amount ? parseFloat(form.fee_amount) : 0,
                last_class: form.selection_method === 'merit' ? form.last_class.trim() : 'N/A',
                last_class_grade: form.selection_method === 'merit' && form.last_class_grade !== '' ? parseFloat(form.last_class_grade) : null,
                last_institution: form.selection_method === 'merit' ? form.last_institution.trim() : 'N/A',
                exam_date: form.selection_method === 'exam' ? form.exam_date : null,
                admit_publish_date: form.selection_method === 'exam' ? form.admit_publish_date : null,
                exam_venue: form.selection_method === 'exam' ? form.exam_venue : null,
                exam_instructions: form.selection_method === 'exam' ? form.exam_instructions : null,
                exam_subjects: form.selection_method === 'exam' ? form.exam_subjects.filter((s: any) => s.title && s.title.trim()) : []
            };
            const method = editingCircular ? 'PUT' : 'POST';
            const res = await fetch(`${apiBase}/staff/panel/admissions`, {
                method,
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || (editingCircular ? 'Circular updated.' : 'Circular created.'));
                setIsFormOpen(false);
                setEditingCircular(null);
                fetchCirculars(true);
            }
            else {
                toast.error(data.error || 'Failed to save admission circular.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error during save operation.');
        }
        finally {
            setSaving(false);
        }
    };
    const handleDelete = async (id: any) => {
        try {
            setDeletingId(id);
            const res = await fetch(`${apiBase}/staff/panel/admissions?id=${id}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Admission circular deleted.');
                setDeleteConfirmId(null);
                fetchCirculars(true);
            }
            else {
                toast.error(data.error || 'Failed to delete admission circular.');
            }
        }
        catch {
            toast.error('Network error deleting circular.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredCirculars = useMemo(() => {
        return circulars.filter((circ: any) => {
            const q = searchTerm.toLowerCase();
            const matchesSearch = circ.title.toLowerCase().includes(q) || circ.class_name && circ.class_name.toLowerCase().includes(q) || circ.department_name && circ.department_name.toLowerCase().includes(q);
            const matchesStatus = statusFilter === 'all' || circ.status === statusFilter;
            const matchesDept = departmentFilter === 'all' || String(circ.department_id) === String(departmentFilter);
            const matchesMethod = selectionMethodFilter === 'all' || circ.selection_method === selectionMethodFilter;
            return matchesSearch && matchesStatus && matchesDept && matchesMethod;
        });
    }, [circulars, searchTerm, statusFilter, departmentFilter, selectionMethodFilter]);
    if (loading && !configLoaded) {
        return (<div className="w-full p-16 flex justify-center items-center">
            <div className="loader loader-md"/>
          </div>);
    }
    return <div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Circulars")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{circulars.length}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Admissions")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Open Circulars")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">
              {circulars.filter((c: any) => c.status === 'open').length}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Active Intake")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Applicants")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">
              {circulars.reduce((acc: any, c: any) => acc + (parseInt(c.total_applicants, 10) || 0), 0)}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Submissions")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Exam Based")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono">
              {circulars.filter((c: any) => c.selection_method === 'exam').length}
            </span>
            <span className="text-[10px] font-medium text-secondary-dark dark:text-secondary-light">{t("Scheduled Exams")}</span>
          </div>
        </div>
      </div>

      {deleteConfirmId && <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 text-slate-900 dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-2.5">
            <div>
              <p className="text-xs font-bold text-primary-dark dark:text-primary-light">
                {t("Confirm Deleting Admission Circular")}{":"}{' '}{circulars.find((c: any) => c.id === deleteConfirmId)?.title || `#${deleteConfirmId}`}?
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {t("This will delete the circular configuration, fee structure, and associated exam schedules.")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button onClick={() => setDeleteConfirmId(null)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer">
              {t("Cancel")}</button>
            <button onClick={() => handleDelete(deleteConfirmId)} disabled={deletingId === deleteConfirmId} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
              {deletingId === deleteConfirmId ? <>
                  <div className="loader loader-xs loader-white"/>
                  <span>{t("Deleting...")}</span>
                </> : <>
                  <span>{t("Confirm Delete")}</span>
                </>}
            </button>
          </div>
        </div>}

      {isFormOpen && <div ref={formSectionRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-sm space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary"/>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingCircular ? `Edit Admission Circular: ${editingCircular.title}` : 'Create New Admission Circular'}
              </h3>
            </div>
            <button onClick={closeForm} className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Close form")}>
              {t("Close")}</button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Circular Title")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" value={form.title} onChange={(e: any) => setForm({
                ...form,
                title: e.target.value
            })} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-medium"/>
              </div>

              {academicConfig.use_department && (<div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Target")}{' '}{deptLabel} {academicConfig.require_department ? <span className="text-primary">*</span> : '(Optional)'}
                </label>
                <select value={form.department_id} onChange={(e: any) => setForm({
                ...form,
                department_id: e.target.value
            })} required={Boolean(academicConfig.require_department)} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{deptLabel}...</option>
                  {departments.map((d: any) => <option key={d.id} value={d.id}>
                      {d.name} {d.code ? `(${d.code})` : ''}
                    </option>)}
                </select>
              </div>)}

              {academicConfig.use_session && (<div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {sessionLabel} {academicConfig.require_session ? <span className="text-primary">*</span> : '(Optional)'}
                </label>
                <select value={form.session_id} onChange={(e: any) => setForm({
                ...form,
                session_id: e.target.value
            })} required={Boolean(academicConfig.require_session)} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{sessionLabel}...</option>
                  {sessions.map((s: any) => <option key={s.id} value={s.id}>
                      {s.name} {s.is_current ? '(Current)' : ''}
                    </option>)}
                </select>
              </div>)}

              {academicConfig.use_semester && (<div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {academicConfig.labels?.semester || 'Semester'} {academicConfig.require_semester ? <span className="text-primary">*</span> : '(Optional)'}
                </label>
                <select value={form.semester_id} onChange={(e: any) => setForm({
                ...form,
                semester_id: e.target.value
            })} required={Boolean(academicConfig.require_semester)} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="">{t("Select")}{' '}{academicConfig.labels?.semester || 'Semester'}...</option>
                  {semesters.map((sem: any) => <option key={sem.id} value={sem.id}>
                      {sem.name} {sem.code ? `(${sem.code})` : ''}
                    </option>)}
                </select>
              </div>)}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {academicConfig.use_class && (<div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Target")}{' '}{classLabel} {academicConfig.require_class ? <span className="text-primary">*</span> : '(Optional)'}
                </label>
                <select value={form.class_id} onChange={(e: any) => setForm({
                ...form,
                class_id: e.target.value
            })} required={Boolean(academicConfig.require_class)} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="">{t("Select Target")}{' '}{classLabel}...</option>
                  {availableClassesForForm.map((c: any) => <option key={c.id} value={c.id}>
                      {c.name} {c.max_seats ? `(Max: ${c.max_seats} seats)` : ''}
                    </option>)}
                </select>
                {selectedClass && <p className="text-[10px] text-slate-500 mt-1 font-mono">
                    {classLabel} {t("seat ceiling")}{":"}{' '}<strong className="text-primary">{selectedClass.max_seats || 'Not set'} {t("seats")}</strong>
                  </p>}
              </div>)}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Intake Capacity (Seats) <span className="text-primary">*</span>
                </label>
                <input type="number" value={form.capacity} onChange={(e: any) => setForm({
                ...form,
                capacity: e.target.value
            })} className={`w-full text-xs px-3 py-2 rounded border font-mono ${isCapacityExceeded ? 'border-primary bg-primary/5 text-primary-dark dark:text-primary-light' : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white'}`}/>
                {isCapacityExceeded && <p className="text-[10px] text-primary dark:text-primary-light font-semibold mt-1">
                    Exceeds class maximum seats ({selectedClass?.max_seats})!
                  </p>}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Selection Method")}{' '}<span className="text-primary">*</span>
                </label>
                <select value={form.selection_method} onChange={(e: any) => setForm({
                ...form,
                selection_method: e.target.value
            })} className="w-full text-xs px-3 py-2 rounded border border-primary/30 bg-primary/5 text-primary-dark dark:text-primary-light font-semibold focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="exam">{t("Exam Based Admission")}</option>
                  <option value="merit">Merit Based (Last Class Grade / GPA)</option>
                  <option value="manual">Manual Selection (Direct Staff Review)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Application Fee (BDT)
                </label>
                <input type="number" step="0.01" value={form.fee_amount} onChange={(e: any) => setForm({
                ...form,
                fee_amount: e.target.value
            })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Start Date")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="date" value={form.start_date} onChange={(e: any) => setForm({
                ...form,
                start_date: e.target.value
            })} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Application Deadline")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="date" value={form.end_date} onChange={(e: any) => setForm({
                ...form,
                end_date: e.target.value
            })} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Result Date (Auto / Manual Publish)
                </label>
                <input type="date" value={form.result_date} onChange={(e: any) => setForm({
                ...form,
                result_date: e.target.value
            })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
              </div>
            </div>

            {form.selection_method === 'merit' && (<div className="p-3 bg-secondary/5 border border-secondary/20 rounded-md space-y-2 animate-fade-in">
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
                    <input type="text" value={form.last_class} onChange={(e: any) => setForm({ ...form, last_class: e.target.value })} required={form.selection_method === 'merit'} className="w-full text-xs px-2.5 py-1.5 rounded border border-secondary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Minimum GPA / Grade Required")}</label>
                    <input type="number" step="0.01" value={form.last_class_grade} onChange={(e: any) => setForm({ ...form, last_class_grade: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-secondary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Previous Institution (or N/A)
                    </label>
                    <input type="text" value={form.last_institution} onChange={(e: any) => setForm({ ...form, last_institution: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-secondary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </div>
              </div>)}

            {form.selection_method === 'manual' && (<div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-md">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{t("Manual Selection Mode")}{":"}</span> {t("No entrance exam or prior academic grade minimums required. Staff will manually review and select applicants from the applicant workstation.")}</p>
              </div>)}

            {form.selection_method === 'exam' && <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg space-y-3 animate-fade-in">
                <div className="flex items-center justify-between border-b border-primary/20 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-primary-dark dark:text-primary-light">
                      {t("Admission Exam Schedule & Subject Marks Breakdown")}</span>
                  </div>
                  <span className="text-[10px] text-primary dark:text-primary-light bg-primary/10 px-2 py-0.5 rounded font-mono">
                    {t("Exam-based Intake")}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Exam Date & Time")}{' '}<span className="text-primary">*</span>
                    </label>
                    <input type="date" value={form.exam_date} onChange={(e: any) => setForm({
                    ...form,
                    exam_date: e.target.value
                })} required={form.selection_method === 'exam'} className="w-full text-xs px-2.5 py-1.5 rounded border border-primary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Admit Card Publish Date")}</label>
                    <input type="date" value={form.admit_publish_date} onChange={(e: any) => setForm({
                    ...form,
                    admit_publish_date: e.target.value
                })} className="w-full text-xs px-2.5 py-1.5 rounded border border-primary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Exam Venue")}</label>
                    <input type="text" value={form.exam_venue} onChange={(e: any) => setForm({
                    ...form,
                    exam_venue: e.target.value
                })} className="w-full text-xs px-2.5 py-1.5 rounded border border-primary/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Exam Subjects (Title, Mark, Time)
                    </span>
                    <button type="button" onClick={addSubjectRow} className="text-[11px] font-medium text-primary hover:underline flex items-center gap-1 cursor-pointer">
                      {t("Add Subject")}</button>
                  </div>

                  <div className="space-y-2">
                    {form.exam_subjects.map((sub: any, idx: any) => <div key={idx} className="flex items-center gap-2">
                        <input type="text" value={sub.title} onChange={(e: any) => updateSubjectRow(idx, 'title', e.target.value)} className="flex-2 text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"/>
                        <input type="number" value={sub.mark} onChange={(e: any) => updateSubjectRow(idx, 'mark', e.target.value)} className="w-24 text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                        <input type="text" value={sub.time} onChange={(e: any) => updateSubjectRow(idx, 'time', e.target.value)} className="w-28 text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                        {form.exam_subjects.length > 1 && <button type="button" onClick={() => removeSubjectRow(idx)} className="p-1.5 text-slate-400 hover:text-primary rounded transition cursor-pointer" title={t("Remove subject")}>
                            {t("Delete")}</button>}
                      </div>)}
                  </div>
                </div>
              </div>}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Candidate Age Range")}</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="number" value={form.min_age} onChange={(e: any) => setForm({
                ...form,
                min_age: e.target.value
            })} className="w-full text-xs px-2.5 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                  <input type="number" value={form.max_age} onChange={(e: any) => setForm({
                ...form,
                max_age: e.target.value
            })} className="w-full text-xs px-2.5 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Circular Status")}</label>
                <select value={form.status} onChange={(e: any) => setForm({
                ...form,
                status: e.target.value
            })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer">
                  <option value="open">Open (Accepting Applications)</option>
                  <option value="upcoming">{t("Upcoming")}</option>
                  <option value="closed">{t("Closed")}</option>
                  <option value="archived">{t("Archived")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Publish to Public Portal")}</label>
                <div className="flex items-center gap-2 mt-2">
                  <input type="checkbox" id="is_published_checkbox" checked={form.is_published} onChange={(e: any) => setForm({
                ...form,
                is_published: e.target.checked
            })} className="w-4 h-4 rounded accent-primary"/>
                  <label htmlFor="is_published_checkbox" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    {t("Display in website admission circulars list")}</label>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Circular Description &amp; Detailed Guidelines (Tiptap Rich Text Editor)
                </label>
                <span className="text-[10px] text-slate-400 font-medium">{t("Powered by Tiptap Editor")}</span>
              </div>
              <TiptapEditor value={form.description} onChange={(val: any) => setForm((prev: any) => ({ ...prev, description: val }))} minHeight="220px"/>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={closeForm} className="px-3.5 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={saving || isCapacityExceeded} className="px-4 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50 min-w-[120px] flex items-center justify-center gap-1.5">
                {saving ? <>
                    <div className="loader loader-xs loader-white"/>
                    <span>{t("Saving...")}</span>
                  </> : editingCircular ? <>
                    <span>{t("Update Circular")}</span>
                  </> : <>
                    <span>{t("Create Circular")}</span>
                  </>}
              </button>
            </div>
          </form>
        </div>}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <input type="text" placeholder={t("Search circulars...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
          </div>

          {academicConfig.use_department && (<select value={departmentFilter} onChange={(e: any) => setDepartmentFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer">
            <option value="all">{t("All")}{' '}{deptLabel}s</option>
            {departments.map((d: any) => <option key={d.id} value={d.id}>
                {d.name}
              </option>)}
          </select>)}

          <select value={selectionMethodFilter} onChange={(e: any) => setSelectionMethodFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer">
            <option value="all">{t("All Selection Methods")}</option>
            <option value="exam">{t("Exam Based")}</option>
            <option value="merit">{t("Merit Based")}</option>
            <option value="manual">{t("Manual Selection")}</option>
          </select>

          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer">
            <option value="all">{t("All Status")}</option>
            <option value="open">{t("Open")}</option>
            <option value="upcoming">{t("Upcoming")}</option>
            <option value="closed">{t("Closed")}</option>
            <option value="archived">{t("Archived")}</option>
          </select>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button onClick={() => fetchCirculars(false)} title={t("Refresh list")} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
            {t("Refresh")}</button>

          {!isFormOpen && permissions?.canCreate !== false && <button onClick={openNewForm} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition flex items-center gap-1.5 shadow-2xs cursor-pointer">
              <span>{t("Create Circular")}</span>
            </button>}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">{t("Title & Method")}</th>
                {academicConfig.use_department && <th className="py-2.5 px-3">{deptLabel}</th>}
                {(academicConfig.use_session || academicConfig.use_class) && <th className="py-2.5 px-3">
                    {[academicConfig.use_session ? sessionLabel : '', academicConfig.use_class ? classLabel : ''].filter(Boolean).join(' & ')}
                  </th>}
                <th className="py-2.5 px-3">{t("Capacity / Max")}</th>
                <th className="py-2.5 px-3">{t("Application Window")}</th>
                <th className="py-2.5 px-3">{t("Exam / Result Date")}</th>
                <th className="py-2.5 px-3">{t("Fee")}</th>
                <th className="py-2.5 px-3">{t("Applicants")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="flex justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr> : filteredCirculars.length === 0 ? <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No admission circulars found")}</span>
                      <span className="text-[11px] text-slate-400">{t("Create an admission circular matching your academic configuration")}</span>
                    </div>
                  </td>
                </tr> : filteredCirculars.map((circ: any) => <tr key={circ.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-900 dark:text-white text-xs">{circ.title}</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase ${circ.selection_method === 'exam' ? 'bg-primary/10 text-primary dark:text-primary-light border border-primary/20' : circ.selection_method === 'merit' ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}`}>
                            {circ.selection_method === 'exam' ? 'Exam Based' : circ.selection_method === 'merit' ? 'Merit Based' : 'Manual Select'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">#{circ.id}</span>
                        </div>
                      </div>
                    </td>

                    {academicConfig.use_department && (<td className="py-2.5 px-3 text-slate-800 dark:text-slate-200 font-medium">
                      {circ.department_name ? <span className="inline-flex items-center gap-1">
                          {circ.department_name}
                        </span> : <span className="text-slate-400 italic">{t("None")}</span>}
                    </td>)}

                    {(academicConfig.use_session || academicConfig.use_class) && (<td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        {academicConfig.use_session && (<span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-700 dark:text-slate-300">
                            {circ.session_name || 'N/A'}
                          </span>)}
                        {academicConfig.use_session && academicConfig.use_class && <span className="text-slate-400">{t("&bull")}{";"}</span>}
                        {academicConfig.use_class && (<span className="font-semibold text-primary dark:text-primary-light">
                            {circ.class_name || 'N/A'}
                          </span>)}
                      </div>
                    </td>)}

                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      <span className="font-bold text-slate-900 dark:text-white">{circ.capacity || 100}</span>
                      <span className="text-slate-400 ml-1 text-[10px]">
                        {"/ "}{t("max")}{' '}{circ.class_max_seats || 'unlimited'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {circ.start_date ? new Date(circ.start_date).toLocaleDateString() : 'N/A'}
                      {' '}&rarr;{' '}
                      {circ.end_date ? new Date(circ.end_date).toLocaleDateString() : 'N/A'}
                    </td>

                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      {circ.selection_method === 'exam' && circ.admission_exam_date ? <div className="flex flex-col">
                          <span className="text-primary dark:text-primary-light font-semibold">
                            {t("Exam")}{":"}{' '}{new Date(circ.admission_exam_date).toLocaleDateString()}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {t("Res")}{":"}{' '}{circ.result_date ? new Date(circ.result_date).toLocaleDateString() : 'TBD'}
                          </span>
                        </div> : <span className="text-secondary dark:text-secondary-light font-medium">
                          {circ.result_date ? new Date(circ.result_date).toLocaleDateString() : 'Pending'}
                        </span>}
                    </td>

                    <td className="py-2.5 px-3 font-mono font-semibold text-secondary dark:text-secondary-light">
                      {parseFloat(circ.fee_amount || 0).toFixed(2)} {circ.fee_currency || 'BDT'}
                    </td>

                    <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                      <span className="font-bold text-slate-900 dark:text-white">{circ.total_applicants || 0}</span>
                      <span className="text-slate-400 text-[10px] ml-1">{t("applicants")}</span>
                    </td>

                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${circ.status === 'open' ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20' : circ.status === 'upcoming' ? 'bg-primary/10 text-primary dark:text-primary-light border border-primary/20' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'}`}>
                        {circ.status || 'open'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions?.canEdit !== false && (<button onClick={() => openEditForm(circ)} title={t("Edit Circular")} className="px-2 py-1 rounded text-xs text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 transition cursor-pointer font-medium">
                          {t("Edit")}</button>)}
                        {permissions?.canDelete !== false && (<button onClick={() => setDeleteConfirmId(circ.id)} title={t("Delete Circular")} className="px-2 py-1 rounded text-xs text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 transition cursor-pointer font-medium">
                          {t("Delete")}</button>)}
                      </div>
                    </td>
                  </tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>;
}
