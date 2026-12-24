'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiCalendar, FiUsers, FiDollarSign, FiCheckCircle, FiAlertCircle, FiBookOpen, FiX } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function ExamListPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [exams, setExams] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>({
        use_department: false,
        use_session: true,
        use_semester: false,
        use_class: true,
        use_section: false,
    });
    const [meta, setMeta] = useState<any>({ departments: [], sessions: [], semesters: [], classes: [], sections: [], subjects: [], academic_subjects: [] });
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedDepartment, setSelectedDepartment] = useState<any>('all');
    const [selectedClass, setSelectedClass] = useState<any>('all');
    const [selectedSession, setSelectedSession] = useState<any>('all');
    const [selectedSemester, setSelectedSemester] = useState<any>('all');
    const [selectedSection, setSelectedSection] = useState<any>('all');
    const [selectedCategory, setSelectedCategory] = useState<any>('all');
    const [selectedTypeFilter, setSelectedTypeFilter] = useState<any>('all');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [editingExam, setEditingExam] = useState<any>(null);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>(null);

    // Exam Subjects Modal (website_academic_subject -> website_exam_subjects)
    const [subjectsExam, setSubjectsExam] = useState<any>(null);
    const [examSubjects, setExamSubjects] = useState<any[]>([]);
    const [loadingExamSubjects, setLoadingExamSubjects] = useState<boolean>(false);
    const [examSubjectForm, setExamSubjectForm] = useState<any>({
        academic_subject_id: '',
        full_marks: '100',
        pass_marks: '33',
        is_optional: false,
    });

    // Routine Modal (connected to academic_subject_id)
    const [routineExam, setRoutineExam] = useState<any>(null);
    const [routines, setRoutines] = useState<any>([]);
    const [routineTeachers, setRoutineTeachers] = useState<any[]>([]);
    const [loadingRoutines, setLoadingRoutines] = useState<any>(false);
    const [routineForm, setRoutineForm] = useState<any>({
        academic_subject_id: '',
        subject_id: '',
        exam_date: '',
        start_time: '10:00 AM',
        end_time: '01:00 PM',
        room_number: 'Hall 101',
        invigilator_teacher_id: '',
        full_marks: '100',
        pass_marks: '33',
        instructions: ''
    });
    const [formData, setFormData] = useState<any>({
        name: '',
        term: 'Final Term',
        exam_category: 'offline',
        exam_type: 'regular',
        allow_irregular: false,
        department_id: '',
        session_id: '',
        semester_id: '',
        class_id: '',
        section_id: '',
        department_ids: [] as string[],
        session_ids: [] as string[],
        semester_ids: [] as string[],
        class_ids: [] as string[],
        section_ids: [] as string[],
        base_fee: '0',
        per_subject_fee: '0',
        registration_mode: 'both',
        start_date: '',
        end_date: '',
        application_start_date: '',
        application_end_date: '',
        status: 'upcoming',
        is_published: true,
        notify_students: false,
        description: ''
    });
    useEffect(() => {
        async function loadMeta() {
            try {
                const res = await fetch(`/api/${domain}/admin-panel/exams/meta`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.academic_config) {
                        setAcademicConfig(data.academic_config);
                    }
                    setMeta({
                        departments: data.departments || [],
                        sessions: data.sessions || [],
                        semesters: data.semesters || [],
                        classes: data.classes || [],
                        sections: data.sections || [],
                        subjects: data.subjects || [],
                        academic_subjects: data.academic_subjects || [],
                    });
                    setFormData((prev: any) => ({
                        ...prev,
                        department_id: prev.department_id || data.departments?.[0]?.id || '',
                        session_id: prev.session_id || data.sessions?.[0]?.id || '',
                        semester_id: prev.semester_id || data.semesters?.[0]?.id || '',
                        class_id: prev.class_id || data.classes?.[0]?.id || '',
                        section_id: prev.section_id || data.sections?.[0]?.id || '',
                    }));
                }
            }
            catch (err: any) {
                console.error('Failed to load metadata:', err);
            }
        }
        loadMeta();
    }, [domain]);
    const fetchExams = useCallback(async (page: any = 1) => {
        setLoading(true);
        try {
            const qParams = new URLSearchParams({
                page: page.toString(),
                limit: '10'
            });
            if (searchTerm)
                qParams.append('search', searchTerm as any);
            if (selectedDepartment !== 'all')
                qParams.append('department_id', selectedDepartment as any);
            if (selectedClass !== 'all')
                qParams.append('class_id', selectedClass as any);
            if (selectedSession !== 'all')
                qParams.append('session_id', selectedSession as any);
            if (selectedSemester !== 'all')
                qParams.append('semester_id', selectedSemester as any);
            if (selectedSection !== 'all')
                qParams.append('section_id', selectedSection as any);
            if (selectedCategory !== 'all')
                qParams.append('exam_category', selectedCategory as any);
            if (selectedTypeFilter !== 'all')
                qParams.append('exam_type', selectedTypeFilter as any);
            if (selectedStatus !== 'all')
                qParams.append('status', selectedStatus as any);
            const res = await fetch(`/api/${domain}/admin-panel/exams?${qParams.toString()}`);
            if (res.ok) {
                const data = await res.json();
                if (data.academic_config) {
                    setAcademicConfig(data.academic_config);
                }
                setExams(data.exams || []);
                if (data.pagination) {
                    setPagination(data.pagination);
                }
            }
        }
        catch (err: any) {
            console.error('Error fetching exams:', err);
        }
        finally {
            setLoading(false);
        }
    }, [domain, searchTerm, selectedDepartment, selectedClass, selectedSession, selectedSemester, selectedSection, selectedCategory, selectedTypeFilter, selectedStatus]);
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchExams(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchExams]);
    const handleOpenCreate = () => {
        setEditingExam(null);
        setFormData({
            name: '',
            term: 'Final Term',
            exam_category: 'offline',
            exam_type: 'regular',
            allow_irregular: false,
            department_id: meta.departments[0]?.id || '',
            session_id: meta.sessions[0]?.id || '',
            semester_id: meta.semesters?.[0]?.id || '',
            class_id: meta.classes[0]?.id || '',
            section_id: '',
            department_ids: meta.departments[0]?.id ? [String(meta.departments[0].id)] : [],
            session_ids: meta.sessions[0]?.id ? [String(meta.sessions[0].id)] : [],
            semester_ids: meta.semesters?.[0]?.id ? [String(meta.semesters[0].id)] : [],
            class_ids: meta.classes[0]?.id ? [String(meta.classes[0].id)] : [],
            section_ids: [],
            base_fee: '0',
            per_subject_fee: '0',
            registration_mode: 'both',
            start_date: new Date().toISOString().split('T')[0],
            end_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
            application_start_date: new Date().toISOString().split('T')[0],
            application_end_date: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
            status: 'upcoming',
            is_published: true,
            notify_students: false,
            description: ''
        });
        setIsModalOpen(true);
    };
    const handleOpenEdit = (exam: any) => {
        setEditingExam(exam);
        const scList = Array.isArray(exam.scopes) ? exam.scopes : [];
        const extractScope = (key: string, fallback: any) => {
            const vals = Array.from(new Set(scList.map((s: any) => s?.[key]).filter(Boolean).map(String)));
            return vals.length > 0 ? vals : (fallback ? [String(fallback)] : []);
        };
        setFormData({
            name: exam.name || '',
            term: exam.term || '',
            exam_category: exam.exam_category || 'offline',
            exam_type: exam.exam_type || 'regular',
            allow_irregular: Boolean(exam.allow_irregular),
            department_id: exam.department_id || '',
            session_id: exam.session_id || '',
            semester_id: exam.semester_id || '',
            class_id: exam.class_id || '',
            section_id: exam.section_id || '',
            department_ids: extractScope('department_id', exam.department_id),
            session_ids: extractScope('session_id', exam.session_id),
            semester_ids: extractScope('semester_id', exam.semester_id),
            class_ids: extractScope('class_id', exam.class_id),
            section_ids: extractScope('section_id', exam.section_id),
            base_fee: exam.base_fee !== undefined ? String(exam.base_fee) : '0',
            per_subject_fee: exam.per_subject_fee !== undefined ? String(exam.per_subject_fee) : '0',
            registration_mode: exam.registration_mode || 'both',
            start_date: exam.start_date ? exam.start_date.split('T')[0] : '',
            end_date: exam.end_date ? exam.end_date.split('T')[0] : '',
            application_start_date: exam.application_start_date ? exam.application_start_date.split('T')[0] : '',
            application_end_date: exam.application_end_date ? exam.application_end_date.split('T')[0] : '',
            status: exam.status || 'upcoming',
            is_published: exam.is_published ?? true,
            notify_students: false,
            description: exam.description || ''
        });
        setIsModalOpen(true);
    };
    const openSubjectsModal = async (exam: any) => {
        setSubjectsExam(exam);
        setExamSubjectForm({
            academic_subject_id: '',
            full_marks: '100',
            pass_marks: '33',
            is_optional: false,
        });
        setLoadingExamSubjects(true);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/exams/subjects?exam_id=${exam.id}`);
            if (res.ok) {
                const data = await res.json();
                setExamSubjects(data.exam_subjects || []);
                if (data.academic_subjects) {
                    setMeta((prev: any) => ({ ...prev, academic_subjects: data.academic_subjects }));
                }
            }
        } finally {
            setLoadingExamSubjects(false);
        }
    };
    const handleAddExamSubject = async (e: any) => {
        e.preventDefault();
        if (!subjectsExam || !examSubjectForm.academic_subject_id) return;
        const res = await fetch(`/api/${domain}/admin-panel/exams/subjects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                exam_id: subjectsExam.id,
                academic_subject_id: examSubjectForm.academic_subject_id,
                full_marks: examSubjectForm.full_marks,
                pass_marks: examSubjectForm.pass_marks,
                is_optional: examSubjectForm.is_optional,
            }),
        });
        if (res.ok) {
            const listRes = await fetch(`/api/${domain}/admin-panel/exams/subjects?exam_id=${subjectsExam.id}`);
            if (listRes.ok) {
                const listData = await listRes.json();
                setExamSubjects(listData.exam_subjects || []);
            }
            fetchExams(pagination.page);
        }
    };
    const handleDeleteExamSubject = async (examSubjectId: any) => {
        const res = await fetch(`/api/${domain}/admin-panel/exams/subjects?id=${examSubjectId}`, { method: 'DELETE' });
        if (res.ok) {
            setExamSubjects((prev) => prev.filter((item: any) => item.id !== examSubjectId));
            fetchExams(pagination.page);
        }
    };
    const openRoutineModal = async (exam: any) => {
        setRoutineExam(exam);
        setRoutineForm({
            academic_subject_id: '',
            subject_id: '',
            exam_date: exam.start_date ? exam.start_date.split('T')[0] : new Date().toISOString().split('T')[0],
            start_time: '10:00 AM',
            end_time: '01:00 PM',
            room_number: 'Hall 101',
            invigilator_teacher_id: '',
            full_marks: '100',
            pass_marks: '33',
            instructions: ''
        });
        setLoadingRoutines(true);
        try {
            const [rtRes, subRes] = await Promise.all([
                fetch(`/api/${domain}/admin-panel/exams/routines?exam_id=${exam.id}`),
                fetch(`/api/${domain}/admin-panel/exams/subjects?exam_id=${exam.id}`),
            ]);
            if (rtRes.ok) {
                const data = await rtRes.json();
                setRoutines(data.routines || []);
                if (data.teachers) setRoutineTeachers(data.teachers || []);
            }
            if (subRes.ok) {
                const subData = await subRes.json();
                setExamSubjects(subData.exam_subjects || []);
                if (subData.academic_subjects) {
                    setMeta((prev: any) => ({ ...prev, academic_subjects: subData.academic_subjects }));
                }
            }
        } finally {
            setLoadingRoutines(false);
        }
    };
    const handleSaveRoutine = async (e: any) => {
        e.preventDefault();
        if (!routineExam) return;
        const res = await fetch(`/api/${domain}/admin-panel/exams/routines`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...routineForm, exam_id: routineExam.id })
        });
        if (res.ok) {
            const rtRes = await fetch(`/api/${domain}/admin-panel/exams/routines?exam_id=${routineExam.id}`);
            if (rtRes.ok) {
                const rtData = await rtRes.json();
                setRoutines(rtData.routines || []);
            }
            fetchExams(pagination.page);
        }
    };
    const handleDeleteRoutine = async (routineId: any) => {
        const res = await fetch(`/api/${domain}/admin-panel/exams/routines?id=${routineId}`, { method: 'DELETE' });
        if (res.ok && routineExam) {
            setRoutines((prev: any) => prev.filter((r: any) => r.id !== routineId));
            fetchExams(pagination.page);
        }
    };
    const handleSaveExam = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const url = `/api/${domain}/admin-panel/exams`;
            const method = editingExam ? 'PUT' : 'POST';
            const payload = editingExam ? { ...formData, id: editingExam.id } : formData;
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const resData = await res.json();
            if (!res.ok || !resData.success) {
                setFeedback({ type: 'error', text: resData.error || 'Failed to save examination.' });
            }
            else {
                setFeedback({ type: 'success', text: resData.message || 'Exam saved successfully.' });
                setTimeout(() => {
                    setIsModalOpen(false);
                    setFeedback(null);
                    fetchExams(pagination.page);
                }, 800);
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', text: 'Network connection error.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/exams?id=${deleteTarget.id}`, { method: 'DELETE' });
            const resData = await res.json();
            if (res.ok && resData.success) {
                setDeleteTarget(null);
                fetchExams(pagination.page);
            }
        }
        finally {
            setDeleting(false);
        }
    };
    const toggleScopeId = (key: 'department_ids' | 'session_ids' | 'semester_ids' | 'class_ids' | 'section_ids', idVal: any) => {
        const strId = String(idVal);
        setFormData((prev: any) => {
            const curr: string[] = Array.isArray(prev[key]) ? prev[key] : [];
            const next = curr.includes(strId) ? curr.filter((x) => x !== strId) : [...curr, strId];
            return { ...prev, [key]: next };
        });
    };
    const getScopedAcademicSubjects = (targetExam: any) => {
        const list = meta.academic_subjects || [];
        if (!targetExam) return list;
        const scList = Array.isArray(targetExam.scopes) && targetExam.scopes.length > 0 ? targetExam.scopes : [targetExam];
        return list.filter((was: any) =>
            scList.some((sc: any) =>
                (!sc.department_id || !was.department_id || String(sc.department_id) === String(was.department_id)) &&
                (!sc.session_id || !was.session_id || String(sc.session_id) === String(was.session_id)) &&
                (!sc.semester_id || !was.semester_id || String(sc.semester_id) === String(was.semester_id)) &&
                (!sc.class_id || !was.class_id || String(sc.class_id) === String(was.class_id)) &&
                (!sc.section_id || !was.section_id || String(sc.section_id) === String(was.section_id))
            )
        );
    };
    const activeCount = exams.filter((e: any) => e.status === 'current').length;
    const upcomingCount = exams.filter((e: any) => e.status === 'upcoming').length;
    const totalCandidates = exams.reduce((sum: any, e: any) => sum + (parseInt(e.candidate_count) || 0), 0);
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Total Examinations")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-fg font-mono">{pagination.total}</span>
            <span className="text-[11px] font-semibold text-secondary-dark dark:text-secondary-light">{t("All Sessions")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Current Active")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">{activeCount}</span>
            <span className="text-[11px] font-medium text-fg-subtle">{t("In Progress")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Upcoming Scheduled")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-fg font-mono">{upcomingCount}</span>
            <span className="text-[11px] font-medium text-fg-subtle">{t("Pending start")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Registered Candidates")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono">{totalCandidates}</span>
            <span className="text-[11px] font-medium text-secondary-dark/80 dark:text-secondary-light/80">{t("Total enrolled")}</span>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <FiSearch className="absolute left-3 top-2.5 text-fg-subtle text-xs"/>
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-border transition"/>
            </div>

            {academicConfig.use_department && (
              <select value={selectedDepartment} onChange={(e: any) => setSelectedDepartment(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
                <option value="all">{t("All Departments")}</option>
                {meta.departments.map((d: any) => (<option key={d.id} value={d.id}>{d.name}</option>))}
              </select>
            )}

            {academicConfig.use_class && (
              <select value={selectedClass} onChange={(e: any) => setSelectedClass(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
                <option value="all">{t("All Classes")}</option>
                {meta.classes.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </select>
            )}

            {academicConfig.use_semester && (
              <select value={selectedSemester} onChange={(e: any) => setSelectedSemester(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
                <option value="all">{t("All Semesters")}</option>
                {(meta.semesters || []).map((sem: any) => (<option key={sem.id} value={sem.id}>{sem.name}</option>))}
              </select>
            )}

            {academicConfig.use_session && (
              <select value={selectedSession} onChange={(e: any) => setSelectedSession(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
                <option value="all">{t("All Sessions")}</option>
                {meta.sessions.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
              </select>
            )}

            {academicConfig.use_section && (
              <select value={selectedSection} onChange={(e: any) => setSelectedSection(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
                <option value="all">{t("All Sections")}</option>
                {meta.sections.map((sec: any) => (<option key={sec.id} value={sec.id}>{sec.name}</option>))}
              </select>
            )}

            <select value={selectedCategory} onChange={(e: any) => setSelectedCategory(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Categories")}</option>
              <option value="offline">{t("Offline")}</option>
              <option value="online">{t("Online")}</option>
            </select>

            <select value={selectedTypeFilter} onChange={(e: any) => setSelectedTypeFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Exam Types")}</option>
              <option value="regular">{t("Regular")}</option>
              <option value="improvement">{t("Improvement")}</option>
              <option value="retake">{t("Retake")}</option>
              <option value="supplementary">{t("Supplementary")}</option>
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="upcoming">{t("Upcoming")}</option>
              <option value="current">{t("Current")}</option>
              <option value="completed">{t("Completed")}</option>
              <option value="published">{t("Published")}</option>
              <option value="cancelled">{t("Cancelled")}</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={handleOpenCreate} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer">
              <FiPlus className="text-sm"/> {t("Create Examination")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-border rounded-lg">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-bold text-fg-subtle">
              <tr>
                <th className="px-3 py-2.5">{t("Examination / Category")}</th>
                <th className="px-3 py-2.5">{t("Academic Scope")}</th>
                <th className="px-3 py-2.5">Timeline (Start - End)</th>
                <th className="px-3 py-2.5 text-center">{t("Exam Subjects")}</th>
                <th className="px-3 py-2.5 text-center">{t("Routine")}</th>
                <th className="px-3 py-2.5 text-center">{t("Candidates")}</th>
                <th className="px-3 py-2.5 text-center">{t("Fees Setup")}</th>
                <th className="px-3 py-2.5">{t("Status")}</th>
                <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (<tr>
                  <td colSpan={9} className="px-3 py-10 text-center">
                    <div className="flex items-center justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : exams.length === 0 ? (<tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-fg-subtle">
                    {t("No examination schedules found matching your query.")}</td>
                </tr>) : (exams.map((row: any) => (<tr key={row.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-fg">{row.name}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${row.exam_category === 'online' ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/25' : 'bg-surface-muted text-fg-muted bg-surface-hover'}`}>
                          {row.exam_category || 'offline'}
                        </span>
                        {row.exam_type && row.exam_type !== 'regular' && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/25">
                            {row.exam_type}
                          </span>
                        )}
                        {row.allow_irregular && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-surface-muted text-fg-muted bg-surface-hover">
                            {t("Irregular Allowed")}</span>
                        )}
                      </div>
                      <div className="text-[10px] text-fg-subtle font-mono">{t("Term")}{":"}{' '}{row.term}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-fg">
                        {Array.isArray(row.scopes) && row.scopes.length > 1
                          ? `${row.scopes.length} Scopes Configured`
                          : [row.department_name, row.class_name, row.semester_name, row.section_name].filter(Boolean).join(' • ') || 'All Scope'}
                      </div>
                      <div className="text-[10px] text-fg-subtle">
                        {row.session_name || 'All Sessions'}
                        {(Number(row.base_fee || 0) > 0 || Number(row.per_subject_fee || 0) > 0) && (
                          <span className="ml-1.5 font-mono text-primary">
                            · Base {Number(row.base_fee || 0)} + {Number(row.per_subject_fee || 0)}/subj
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-[11px] font-mono">
                      <div>{row.start_date ? new Date(row.start_date).toLocaleDateString() : 'TBA'}</div>
                      <div className="text-fg-subtle">{t("to")}{' '}{row.end_date ? new Date(row.end_date).toLocaleDateString() : 'TBA'}</div>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button onClick={() => openSubjectsModal(row)} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/25 hover:bg-primary/15 transition cursor-pointer">
                        <FiBookOpen className="text-[9px]"/> {row.exam_subject_count || 0} {t("Mapped")}</button>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button onClick={() => openRoutineModal(row)} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-muted text-fg-muted bg-surface-hover border border-border hover:border-primary/40 transition cursor-pointer">
                        <FiCalendar className="text-[9px]"/> {row.routine_count || 0} {t("Schedules")}</button>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Link href={`/${domain}/admin-panel/exam-admit-cards?exam_id=${row.id}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/25 hover:bg-primary/15 transition">
                        <FiUsers className="text-[9px]"/> {row.candidate_count} {t("Candidates")}</Link>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Link href={`/${domain}/admin-panel/fees-exam?exam_id=${row.id}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 hover:bg-secondary/15 transition">
                        <FiDollarSign className="text-[9px]"/> {row.fee_count} {t("Fee Types")}</Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${row.status === 'current'
                ? 'bg-primary/10 text-primary-dark border-primary/25 dark:text-primary-light'
                : row.status === 'published' || row.status === 'completed'
                    ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                    : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button onClick={() => handleOpenEdit(row)} title={t("Edit Examination")} className="p-1 rounded text-fg-muted hover:bg-surface-muted hover:bg-surface-hover hover:text-primary transition cursor-pointer">
                        <FiEdit2 className="text-xs"/>
                      </button>
                      <button onClick={() => setDeleteTarget(row)} title={t("Delete Examination")} className="p-1 rounded text-fg-subtle hover:text-primary-dark hover:bg-primary/10 transition cursor-pointer">
                        <FiTrash2 className="text-xs"/>
                      </button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-[11px] text-fg-subtle pt-2 border-t border-border">
          <span>
            {t("Showing")}{' '}{exams.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0} {t("to")}{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} {t("of")}{' '}{pagination.total} {t("entries")}</span>
          <div className="flex items-center gap-1 font-mono">
            <button onClick={() => fetchExams(pagination.page - 1)} disabled={pagination.page <= 1} className="px-2.5 py-1 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2 py-1 bg-surface-muted bg-surface-hover rounded font-bold text-fg">
              {pagination.page} / {pagination.totalPages || 1}
            </span>
            <button onClick={() => fetchExams(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="px-2.5 py-1 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
              {t("Next")}</button>
          </div>
        </div>
      </div>

      {isModalOpen && (<div className="bg-surface rounded-xl border border-primary/30 w-full overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-fg text-base">
                {editingExam ? 'Edit Examination' : 'Create Examination Schedule'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg p-1 rounded-lg cursor-pointer">
                <FiX className="text-lg"/>
              </button>
            </div>

            <form onSubmit={handleSaveExam} className="p-6 space-y-4">
              {feedback && (<div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${feedback.type === 'error'
                    ? 'bg-primary/5 text-primary-dark border border-primary/25 dark:text-primary-light'
                    : 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'}`}>
                  {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                  <span>{feedback.text}</span>
                </div>)}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Exam Title")}{" *"}</label>
                  <input type="text" required value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Term / Session Period")}{" *"}</label>
                  <input type="text" required value={formData.term} onChange={(e: any) => setFormData({ ...formData, term: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Exam Category")}{" *"}</label>
                  <select value={formData.exam_category} onChange={(e: any) => setFormData({ ...formData, exam_category: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="offline">{t("Offline Exam")}</option>
                    <option value="online">{t("Online Exam")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Exam Type")}{" *"}</label>
                  <select value={formData.exam_type} onChange={(e: any) => setFormData({ ...formData, exam_type: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="regular">{t("Regular")}</option>
                    <option value="improvement">{t("Improvement")}</option>
                    <option value="retake">{t("Retake")}</option>
                    <option value="supplementary">{t("Supplementary")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Registration Mode")}</label>
                  <select value={formData.registration_mode || 'both'} onChange={(e: any) => setFormData({ ...formData, registration_mode: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="both">{t("Manual (Student) & Automatic (Admin/Head)")}</option>
                    <option value="manual">{t("Manual (Student Self-Registration Only)")}</option>
                    <option value="auto">{t("Automatic (Admin / Academic Head Only)")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Base Exam Fee")}</label>
                  <input type="number" step="0.01" min="0" value={formData.base_fee} onChange={(e: any) => setFormData({ ...formData, base_fee: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Per-Subject Fee")}</label>
                  <input type="number" step="0.01" min="0" value={formData.per_subject_fee} onChange={(e: any) => setFormData({ ...formData, per_subject_fee: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>

                {academicConfig.use_department && (
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                      {t("Departments (Multi-Scope)")}</label>
                    <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-border bg-surface-muted max-h-24 overflow-y-auto">
                      {meta.departments.map((d: any) => {
                        const active = (formData.department_ids || []).includes(String(d.id));
                        return (
                          <button key={d.id} type="button" onClick={() => toggleScopeId('department_ids', d.id)} className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${active ? 'bg-primary text-light border-primary' : 'bg-surface text-fg border-border'}`}>
                            {d.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {academicConfig.use_session && (
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                      {t("Sessions (Multi-Scope)")}</label>
                    <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-border bg-surface-muted max-h-24 overflow-y-auto">
                      {meta.sessions.map((s: any) => {
                        const active = (formData.session_ids || []).includes(String(s.id));
                        return (
                          <button key={s.id} type="button" onClick={() => toggleScopeId('session_ids', s.id)} className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${active ? 'bg-primary text-light border-primary' : 'bg-surface text-fg border-border'}`}>
                            {s.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {academicConfig.use_semester && (
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                      {t("Semesters (Multi-Scope)")}</label>
                    <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-border bg-surface-muted max-h-24 overflow-y-auto">
                      {(meta.semesters || []).map((sem: any) => {
                        const active = (formData.semester_ids || []).includes(String(sem.id));
                        return (
                          <button key={sem.id} type="button" onClick={() => toggleScopeId('semester_ids', sem.id)} className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${active ? 'bg-primary text-light border-primary' : 'bg-surface text-fg border-border'}`}>
                            {sem.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {academicConfig.use_class && (
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                      {t("Classes (Multi-Scope)")}</label>
                    <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-border bg-surface-muted max-h-24 overflow-y-auto">
                      {meta.classes.map((c: any) => {
                        const active = (formData.class_ids || []).includes(String(c.id));
                        return (
                          <button key={c.id} type="button" onClick={() => toggleScopeId('class_ids', c.id)} className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${active ? 'bg-primary text-light border-primary' : 'bg-surface text-fg border-border'}`}>
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {academicConfig.use_section && (
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                      {t("Sections (Multi-Scope)")}</label>
                    <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-border bg-surface-muted max-h-24 overflow-y-auto">
                      {meta.sections.map((sec: any) => {
                        const active = (formData.section_ids || []).includes(String(sec.id));
                        return (
                          <button key={sec.id} type="button" onClick={() => toggleScopeId('section_ids', sec.id)} className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${active ? 'bg-primary text-light border-primary' : 'bg-surface text-fg border-border'}`}>
                            {sec.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Exam Status")}</label>
                  <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="upcoming">{t("Upcoming")}</option>
                    <option value="current">Current (Active)</option>
                    <option value="completed">{t("Completed")}</option>
                    <option value="published">{t("Published")}</option>
                    <option value="cancelled">{t("Cancelled")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Start Date")}{" *"}</label>
                  <input type="date" required value={formData.start_date} onChange={(e: any) => setFormData({ ...formData, start_date: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("End Date")}{" *"}</label>
                  <input type="date" required value={formData.end_date} onChange={(e: any) => setFormData({ ...formData, end_date: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Application Start Date")}</label>
                  <input type="date" value={formData.application_start_date} onChange={(e: any) => setFormData({ ...formData, application_start_date: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Application End Date")}</label>
                  <input type="date" value={formData.application_end_date} onChange={(e: any) => setFormData({ ...formData, application_end_date: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Description & Instructions")}</label>
                  <textarea rows={2} value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"></textarea>
                </div>

                <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-4 pt-1">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="allow_irregular" checked={Boolean(formData.allow_irregular)} onChange={(e: any) => setFormData({ ...formData, allow_irregular: e.target.checked })} className="rounded accent-primary"/>
                    <label htmlFor="allow_irregular" className="text-xs font-medium text-fg-muted cursor-pointer">
                      {t("Allow Irregular / Older Session or Semester Retake Candidates")}</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="is_published" checked={formData.is_published} onChange={(e: any) => setFormData({ ...formData, is_published: e.target.checked })} className="rounded accent-primary"/>
                    <label htmlFor="is_published" className="text-xs font-medium text-fg-muted cursor-pointer">
                      {t("Publish to Student Portal and Examination timetable")}</label>
                  </div>
                  {!editingExam && (
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="notify_exam_students" checked={Boolean(formData.notify_students)} onChange={(e: any) => setFormData({ ...formData, notify_students: e.target.checked })} className="rounded accent-primary"/>
                      <label htmlFor="notify_exam_students" className="text-xs font-medium text-fg-muted cursor-pointer">
                        Notify eligible students via SMS (Email fallback)
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg text-xs font-semibold text-fg-muted hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition cursor-pointer disabled:opacity-50 min-w-[130px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : editingExam ? ('Update Examination') : ('Create Examination')}
                </button>
              </div>
            </form>
        </div>)}

      {subjectsExam && (<div className="bg-surface rounded-xl border border-primary/30 w-full overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div>
                <h3 className="font-bold text-fg text-base">
                  {t("Exam Subjects")}{":"}{' '}{subjectsExam.name}
                </h3>
                <p className="text-[11px] text-fg-subtle">{t("Connect subjects from Academic Subjects (website_academic_subject) to this exam.")}</p>
              </div>
              <button onClick={() => setSubjectsExam(null)} className="text-fg-subtle hover:text-fg-muted p-1 rounded-lg cursor-pointer">
                <FiX className="text-lg"/>
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <form onSubmit={handleAddExamSubject} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 p-3.5 bg-bg-subtle bg-surface-hover rounded-xl border border-border items-end">
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-semibold uppercase text-fg-subtle mb-1">{t("Academic Subject")}{" *"}</label>
                  <select
                    required
                    value={examSubjectForm.academic_subject_id}
                    onChange={(e: any) => {
                      const val = e.target.value;
                      const match = getScopedAcademicSubjects(subjectsExam).find((w: any) => String(w.id) === String(val));
                      setExamSubjectForm({
                        ...examSubjectForm,
                        academic_subject_id: val,
                        full_marks: match?.full_marks !== undefined ? String(Number(match.full_marks)) : examSubjectForm.full_marks,
                        pass_marks: match?.pass_marks !== undefined ? String(Number(match.pass_marks)) : examSubjectForm.pass_marks,
                        is_optional: match ? Boolean(match.is_optional) : examSubjectForm.is_optional,
                      });
                    }}
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover"
                  >
                    <option value="">{t("Select Academic Subject")}</option>
                    {getScopedAcademicSubjects(subjectsExam).map((w: any) => {
                      const sc = [w.department_name, w.class_name, w.semester_name, w.section_name].filter(Boolean).join(' • ');
                      return (
                        <option key={w.id} value={w.id}>
                          {w.subject_name} ({w.subject_code}){sc ? ` — ${sc}` : ''}{w.primary_teacher_name ? ` • ${w.primary_teacher_name}` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-fg-subtle mb-1">{t("Full")}</label>
                  <input type="number" step="0.5" min="1" value={examSubjectForm.full_marks} onChange={(e: any) => setExamSubjectForm({ ...examSubjectForm, full_marks: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover font-mono"/>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-fg-subtle mb-1">{t("Pass")}</label>
                  <input type="number" step="0.5" min="0" value={examSubjectForm.pass_marks} onChange={(e: any) => setExamSubjectForm({ ...examSubjectForm, pass_marks: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover font-mono"/>
                </div>
                <button type="submit" className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer">
                  {"+ "}{t("Connect")}</button>
              </form>

              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs divide-y divide-border">
                  <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-bold text-fg-subtle">
                    <tr>
                      <th className="px-3 py-2">{t("Subject")}</th>
                      <th className="px-3 py-2">{t("Scope")}</th>
                      <th className="px-3 py-2">{t("Teacher")}</th>
                      <th className="px-3 py-2">{t("Marks")}</th>
                      <th className="px-3 py-2 text-right">{t("Remove")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loadingExamSubjects ? (
                      <tr><td colSpan={5} className="px-3 py-6 text-center text-fg-subtle">{t("Loading subjects...")}</td></tr>
                    ) : examSubjects.length === 0 ? (
                      <tr><td colSpan={5} className="px-3 py-6 text-center text-fg-subtle">{t("No academic subjects attached to this exam yet.")}</td></tr>
                    ) : (
                      examSubjects.map((es: any) => (
                        <tr key={es.id}>
                          <td className="px-3 py-2 font-semibold">{es.subject_name} <span className="text-[10px] font-mono text-fg-subtle">{es.subject_code}</span></td>
                          <td className="px-3 py-2 text-[11px] text-fg-subtle">{[es.department_name, es.class_name, es.semester_name, es.section_name].filter(Boolean).join(' • ') || 'All'}</td>
                          <td className="px-3 py-2 text-[11px]">{es.teacher_name || <span className="text-fg-subtle">{t("Unassigned")}</span>}</td>
                          <td className="px-3 py-2 font-mono">{es.full_marks} {"("}{t("Pass")}{' '}{es.pass_marks}){es.is_optional ? ' • Opt' : ''}</td>
                          <td className="px-3 py-2 text-right">
                            <button onClick={() => handleDeleteExamSubject(es.id)} className="text-fg-subtle hover:text-primary-dark p-1 cursor-pointer">
                              <FiTrash2 className="text-xs"/>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
        </div>)}

      {routineExam && (<div className="bg-surface rounded-xl border border-secondary/30 w-full overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div>
                <h3 className="font-bold text-fg text-base">
                  {t("Exam Routine")}{":"}{' '}{routineExam.name}
                </h3>
                <p className="text-[11px] text-fg-subtle">{t("Schedule exam dates, start/end times, rooms, and connected academic subjects.")}</p>
              </div>
              <button type="button" onClick={() => setRoutineExam(null)} className="text-fg-subtle hover:text-fg-muted p-1 rounded-lg cursor-pointer">
                <FiX className="text-lg"/>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <form onSubmit={handleSaveRoutine} className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 bg-bg-subtle bg-surface-hover rounded-xl border border-border">
                <select
                  required
                  value={routineForm.academic_subject_id}
                  onChange={(e: any) => {
                    const val = e.target.value;
                    const match = getScopedAcademicSubjects(routineExam).find((w: any) => String(w.id) === String(val));
                    setRoutineForm({
                      ...routineForm,
                      academic_subject_id: val,
                      subject_id: match?.subject_id || '',
                      full_marks: match?.full_marks !== undefined ? String(Number(match.full_marks)) : routineForm.full_marks,
                      pass_marks: match?.pass_marks !== undefined ? String(Number(match.pass_marks)) : routineForm.pass_marks,
                    });
                  }}
                  className="col-span-2 text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover"
                >
                  <option value="">{t("Select Academic Subject")}{" *"}</option>
                  {getScopedAcademicSubjects(routineExam).map((w: any) => {
                    const sc = [w.department_name, w.class_name, w.semester_name, w.section_name].filter(Boolean).join(' • ');
                    return (
                      <option key={w.id} value={w.id}>
                        {w.subject_name} ({w.subject_code}){sc ? ` — ${sc}` : ''}
                      </option>
                    );
                  })}
                </select>
                <input type="date" required value={routineForm.exam_date} onChange={(e: any) => setRoutineForm({ ...routineForm, exam_date: e.target.value })} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover"/>
                <input type="text" placeholder={t("Room (e.g. Hall 101)")} value={routineForm.room_number} onChange={(e: any) => setRoutineForm({ ...routineForm, room_number: e.target.value })} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover"/>
                <input type="text" required placeholder={t("Start (10:00 AM)")} value={routineForm.start_time} onChange={(e: any) => setRoutineForm({ ...routineForm, start_time: e.target.value })} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover"/>
                <input type="text" required placeholder={t("End (01:00 PM)")} value={routineForm.end_time} onChange={(e: any) => setRoutineForm({ ...routineForm, end_time: e.target.value })} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover"/>
                <input type="number" step="0.5" placeholder={t("Full Marks")} value={routineForm.full_marks} onChange={(e: any) => setRoutineForm({ ...routineForm, full_marks: e.target.value })} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover"/>
                <select value={routineForm.invigilator_teacher_id} onChange={(e: any) => setRoutineForm({ ...routineForm, invigilator_teacher_id: e.target.value })} className="col-span-2 text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover">
                  <option value="">{t("Select Invigilator (Optional)")}</option>
                  {routineTeachers.map((tr: any) => (
                    <option key={tr.id} value={tr.id}>{tr.name}</option>
                  ))}
                </select>
                <button type="submit" className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer">
                  {"+ "}{t("Save Routine")}</button>
              </form>

              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs divide-y divide-border">
                  <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-bold text-fg-subtle">
                    <tr>
                      <th className="px-3 py-2">{t("Subject")}</th>
                      <th className="px-3 py-2">{t("Date")}</th>
                      <th className="px-3 py-2">{t("Time")}</th>
                      <th className="px-3 py-2">{t("Room")}</th>
                      <th className="px-3 py-2">{t("Invigilator")}</th>
                      <th className="px-3 py-2">{t("Marks")}</th>
                      <th className="px-3 py-2 text-right">{t("Remove")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loadingRoutines ? (
                      <tr><td colSpan={7} className="px-3 py-6 text-center text-fg-subtle">{t("Loading routine...")}</td></tr>
                    ) : routines.length === 0 ? (
                      <tr><td colSpan={7} className="px-3 py-6 text-center text-fg-subtle">{t("No subject routines added yet.")}</td></tr>
                    ) : (
                      routines.map((rt: any) => (
                        <tr key={rt.id}>
                          <td className="px-3 py-2 font-semibold">{rt.subject_name} <span className="text-[10px] font-mono text-fg-subtle">{rt.subject_code}</span></td>
                          <td className="px-3 py-2 font-mono">{rt.exam_date ? new Date(rt.exam_date).toLocaleDateString() : ''}</td>
                          <td className="px-3 py-2 font-mono">{rt.start_time} – {rt.end_time}</td>
                          <td className="px-3 py-2">{rt.room_number || 'N/A'}</td>
                          <td className="px-3 py-2 text-fg-muted">{rt.invigilator_name || 'TBA'}</td>
                          <td className="px-3 py-2 font-mono">{rt.full_marks} {"("}{t("Pass")}{' '}{rt.pass_marks})</td>
                          <td className="px-3 py-2 text-right">
                            <button onClick={() => handleDeleteRoutine(rt.id)} className="text-fg-subtle hover:text-primary-dark p-1 cursor-pointer">
                              <FiTrash2 className="text-xs"/>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
        </div>)}

      {deleteTarget && (<div className="bg-surface rounded-xl border border-primary/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-fg">{t("Delete Examination")}</h3>
              <p className="text-xs text-fg-muted text-fg-subtle">
                {t("Delete")}{' '}<strong>{deleteTarget.name}</strong> and all linked routines, subject links, and exam fees?
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-1.5 rounded-lg text-xs border border-border text-fg-muted cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" onClick={handleConfirmDelete} disabled={deleting} className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light disabled:opacity-50 cursor-pointer">
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
        </div>)}
    </div>);
}
