'use client';
import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FiBookOpen, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX, FiArrowLeft, FiUsers, FiRefreshCw, FiSearch } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function formatScopeParts(item: any, labels: any) {
    const parts: string[] = [];
    if (item.department_name) parts.push(`${labels?.department || 'Dept'}: ${item.department_name}`);
    if (item.session_name) parts.push(`${labels?.session || 'Session'}: ${item.session_name}`);
    if (item.semester_name) parts.push(`${labels?.semester || 'Semester'}: ${item.semester_name}`);
    if (item.class_name) parts.push(`${labels?.class || 'Class'}: ${item.class_name}`);
    if (item.section_name) parts.push(`${labels?.section || 'Section'}: ${item.section_name}`);
    return parts;
}

function TeacherAssignContent() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const initialTeacherId = searchParams.get('teacher_id') || '';
    const initialAcademicSubjectId = searchParams.get('academic_subject_id') || '';

    const [teachers, setTeachers] = useState<any[]>([]);
    const [selectedTeacherId, setSelectedTeacherId] = useState<string>(initialTeacherId);
    const [selectedAcademicSubjectId, setSelectedAcademicSubjectId] = useState<string>(initialAcademicSubjectId);
    const [assignments, setAssignments] = useState<any[]>([]);
    const [academicSubjects, setAcademicSubjects] = useState<any[]>([]);
    const [subjects, setSubjects] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [semesters, setSemesters] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState(false);
    const [loading, setLoading] = useState(true);
    const [teacherSearch, setTeacherSearch] = useState('');

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [formData, setFormData] = useState({
        teacher_id: '',
        academic_subject_id: initialAcademicSubjectId || '',
        department_id: '',
        session_id: '',
        semester_id: '',
        class_id: '',
        section_id: '',
        subject_id: '',
        role: 'Subject Teacher',
        is_primary: true,
        remarks: '',
    });
    const [saving, setSaving] = useState(false);
    const [assignmentToDelete, setAssignmentToDelete] = useState<any>(null);
    const [deletingAssignment, setDeletingAssignment] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [toastError, setToastError] = useState<string | null>(null);

    const showToast = useCallback((msg: string, isErr = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        } else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 3500);
        }
    }, []);

    const loadData = useCallback(async (silent = false) => {
        if (!domain) return;
        try {
            if (!silent) setLoading(true);
            const [teachersRes, assignRes] = await Promise.all([
                fetch(`/api/${domain}/staff/panel/teacher?limit=100`),
                fetch(`/api/${domain}/staff/panel/teacher/assign`),
            ]);
            const [teachersData, assignData] = await Promise.all([
                teachersRes.json(),
                assignRes.json(),
            ]);
            if (teachersData.success && Array.isArray(teachersData.teachers)) {
                setTeachers(teachersData.teachers);
                if (!initialAcademicSubjectId) {
                    setSelectedTeacherId((prev) => prev || (teachersData.teachers[0]?.id ? String(teachersData.teachers[0].id) : ''));
                }
            }
            if (assignData.success) {
                setAssignments(assignData.assignments || []);
                setAcademicSubjects(assignData.academicSubjects || []);
                setSubjects(assignData.subjects || []);
                setDepartments(assignData.departments || []);
                setSessions(assignData.sessions || []);
                setSemesters(assignData.semesters || []);
                setClasses(assignData.classes || []);
                setSections(assignData.sections || []);
                setAcademicConfig(assignData.academicConfig || null);
                setEnabledDimensions(assignData.enabledDimensions || []);
                if (assignData.permissions) setPermissions(assignData.permissions);
            }
        } catch {
            showToast('Failed to load teacher academic assignments.', true);
        } finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain, initialAcademicSubjectId, showToast]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        semester: 'Semester',
        class: 'Class',
        section: 'Section',
    };

    const filteredTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        if (!q) return teachers;
        return teachers.filter((t: any) =>
            t.name?.toLowerCase().includes(q) ||
            t.email?.toLowerCase().includes(q) ||
            t.designation_title?.toLowerCase().includes(q)
        );
    }, [teachers, teacherSearch]);

    const selectedTeacher = useMemo(
        () => teachers.find((t: any) => String(t.id) === String(selectedTeacherId)) || null,
        [teachers, selectedTeacherId]
    );

    const displayedAssignments = useMemo(() => {
        return assignments.filter((a: any) => {
            if (selectedTeacherId && String(a.teacher_id) !== String(selectedTeacherId)) return false;
            if (selectedAcademicSubjectId && String(a.academic_subject_id || '') !== String(selectedAcademicSubjectId)) return false;
            return true;
        });
    }, [assignments, selectedTeacherId, selectedAcademicSubjectId]);

    const formatAcademicSubjectOption = useCallback((was: any) => {
        const scope = formatScopeParts(was, labels).join(' • ');
        const sub = `${was.subject_name}${was.subject_code ? ` (${was.subject_code})` : ''}`;
        return scope ? `${sub} — ${scope}` : sub;
    }, [labels]);

    const handleAcademicSubjectChange = (wasId: string) => {
        if (!wasId) {
            setFormData((prev) => ({
                ...prev,
                academic_subject_id: '',
            }));
            return;
        }
        const found = academicSubjects.find((item: any) => String(item.id) === String(wasId));
        if (found) {
            setFormData((prev) => ({
                ...prev,
                academic_subject_id: String(found.id),
                subject_id: found.subject_id ? String(found.subject_id) : '',
                department_id: found.department_id ? String(found.department_id) : '',
                session_id: found.session_id ? String(found.session_id) : '',
                semester_id: found.semester_id ? String(found.semester_id) : '',
                class_id: found.class_id ? String(found.class_id) : '',
                section_id: found.section_id ? String(found.section_id) : '',
                role: prev.role || 'Subject Teacher',
            }));
        }
    };

    const openAssignModal = () => {
        setEditingItem(null);
        const preselectedWas = selectedAcademicSubjectId
            ? academicSubjects.find((item: any) => String(item.id) === String(selectedAcademicSubjectId))
            : null;
        setFormData({
            teacher_id: selectedTeacherId || (teachers[0]?.id ? String(teachers[0].id) : ''),
            academic_subject_id: preselectedWas ? String(preselectedWas.id) : '',
            department_id: preselectedWas?.department_id ? String(preselectedWas.department_id) : '',
            session_id: preselectedWas?.session_id ? String(preselectedWas.session_id) : '',
            semester_id: preselectedWas?.semester_id ? String(preselectedWas.semester_id) : '',
            class_id: preselectedWas?.class_id ? String(preselectedWas.class_id) : '',
            section_id: preselectedWas?.section_id ? String(preselectedWas.section_id) : '',
            subject_id: preselectedWas?.subject_id ? String(preselectedWas.subject_id) : '',
            role: 'Subject Teacher',
            is_primary: true,
            remarks: '',
        });
        setIsModalOpen(true);
    };

    const openEditModal = (item: any) => {
        setEditingItem(item);
        setFormData({
            teacher_id: String(item.teacher_id || ''),
            academic_subject_id: item.academic_subject_id ? String(item.academic_subject_id) : '',
            department_id: item.department_id ? String(item.department_id) : '',
            session_id: item.session_id ? String(item.session_id) : '',
            semester_id: item.semester_id ? String(item.semester_id) : '',
            class_id: item.class_id ? String(item.class_id) : '',
            section_id: item.section_id ? String(item.section_id) : '',
            subject_id: item.subject_id ? String(item.subject_id) : '',
            role: item.role || 'Subject Teacher',
            is_primary: Boolean(item.is_primary),
            remarks: item.remarks || '',
        });
        setIsModalOpen(true);
    };

    const handleAssignSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.teacher_id) {
            showToast('Select a teacher.', true);
            return;
        }
        if (!formData.academic_subject_id && !formData.department_id && !formData.session_id && !formData.semester_id && !formData.class_id && !formData.section_id && !formData.subject_id) {
            showToast('Select an academic subject or at least one academic scope.', true);
            return;
        }
        try {
            setSaving(true);
            const payload = editingItem ? { id: editingItem.id, ...formData } : formData;
            const res = await fetch(`/api/${domain}/staff/panel/teacher/assign`, {
                method: editingItem ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!data.success) {
                showToast(data.error || 'Failed to save assignment.', true);
                return;
            }
            showToast(data.message || 'Assignment saved.');
            setIsModalOpen(false);
            await loadData(true);
        } catch {
            showToast('Network error saving assignment.', true);
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!assignmentToDelete) return;
        try {
            setDeletingAssignment(true);
            const res = await fetch(`/api/${domain}/staff/panel/teacher/assign?id=${assignmentToDelete.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (!data.success) {
                showToast(data.error || 'Failed to remove assignment.', true);
                return;
            }
            setAssignmentToDelete(null);
            showToast(data.message || 'Assignment removed.');
            await loadData(true);
        } catch {
            showToast('Network error removing assignment.', true);
        } finally {
            setDeletingAssignment(false);
        }
    };

    const getDimensionOptions = (dim: string) => {
        if (dim === 'department') return departments;
        if (dim === 'session') return sessions;
        if (dim === 'semester') return semesters;
        if (dim === 'class') return classes;
        return sections;
    };

    if (loading && !hasFetched) {
        return (
            <div className="w-full min-h-[50vh] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-4">
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                        <Link href={`/${domain}/staff-panel/teacher-list`} className="inline-flex items-center gap-1 hover:text-primary">
                            <FiArrowLeft className="w-3.5 h-3.5" />
                            <span>{__t("Teachers Directory")}</span>
                        </Link>
                    </div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiUsers className="w-4 h-4 text-primary dark:text-primary-light" />
                        <span>{__t("Teacher Academic Assignment")}</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {__t("Assign faculty to active scopes and subjects in one unified desk.")}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <Link
                        href={`/${domain}/staff-panel/academic-subject`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary/40 hover:text-primary"
                    >
                        <FiBookOpen className="w-3.5 h-3.5" />
                        <span>{__t("Academic Subjects")}</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => loadData(false)}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label={__t("Refresh assignments")}
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    {permissions.canCreate && (
                        <button
                            type="button"
                            onClick={openAssignModal}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white cursor-pointer"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>{__t("Assign Teacher")}</span>
                        </button>
                    )}
                </div>
            </div>

            {toastMessage && (
                <div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light text-xs flex items-center justify-between">
                    <span>{toastMessage}</span>
                    <button type="button" onClick={() => setToastMessage(null)} className="cursor-pointer"><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {toastError && (
                <div className="p-3 rounded bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light text-xs flex items-center justify-between">
                    <span>{toastError}</span>
                    <button type="button" onClick={() => setToastError(null)} className="cursor-pointer"><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {isModalOpen && (
                <div className="bg-white dark:bg-slate-900 rounded border border-primary/30 w-full shadow-xs overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {editingItem ? 'Edit Teacher Academic Assignment' : 'Assign Teacher Academic Scope'}
                        </h2>
                        <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                            <FiX className="w-4 h-4" />
                        </button>
                    </div>
                    <form onSubmit={handleAssignSubmit} className="p-4 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Teacher")}</label>
                                <select
                                    required
                                    value={formData.teacher_id}
                                    onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">{__t("Select Teacher")}</option>
                                    {teachers.map((t: any) => (
                                        <option key={t.id} value={String(t.id)}>{t.name}{t.designation_title ? ` (${t.designation_title})` : ''}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Academic Subject (Recommended)
                                </label>
                                <select
                                    value={formData.academic_subject_id}
                                    onChange={(e) => handleAcademicSubjectChange(e.target.value)}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">Custom Scope / Coordinator (No specific Academic Subject)</option>
                                    {academicSubjects.map((was: any) => (
                                        <option key={was.id} value={String(was.id)}>
                                            {formatAcademicSubjectOption(was)}
                                        </option>
                                    ))}
                                </select>
                                {formData.academic_subject_id && (
                                    <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                                        {__t("Academic scope and subject are automatically synced from the selected Academic Subject mapping.")}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                            {enabledDimensions.map((dim) => {
                                const key = `${dim}_id` as keyof typeof formData;
                                const options = getDimensionOptions(dim);
                                return (
                                    <div key={dim}>
                                        <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                            {labels[dim] || dim} {"("}{__t("Optional")}{")"}</label>
                                        <select
                                            disabled={Boolean(formData.academic_subject_id)}
                                            value={String(formData[key] || '')}
                                            onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                                            className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary disabled:opacity-60"
                                        >
                                            <option value="">{__t("Any / Not Scoped")}</option>
                                            {options.map((opt: any) => (
                                                <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Subject (Optional)</label>
                                <select
                                    disabled={Boolean(formData.academic_subject_id)}
                                    value={formData.subject_id}
                                    onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary disabled:opacity-60"
                                >
                                    <option value="">{__t("General / Class Coordinator")}</option>
                                    {subjects.map((sub: any) => (
                                        <option key={sub.id} value={String(sub.id)}>
                                            {sub.name} ({sub.code})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Role Title")}</label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="Subject Teacher">{__t("Subject Teacher")}</option>
                                    <option value="Class Teacher">{__t("Class Teacher")}</option>
                                    <option value="Department Coordinator">{__t("Department Coordinator")}</option>
                                    <option value="Co-Teacher">{__t("Co-Teacher")}</option>
                                    <option value="Lab Instructor">{__t("Lab Instructor")}</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Remarks")}</label>
                                <input
                                    type="text"
                                    value={formData.remarks}
                                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.is_primary}
                                    onChange={(e) => setFormData({ ...formData, is_primary: e.target.checked })}
                                    className="rounded accent-primary cursor-pointer"
                                />
                                <span>{__t("Primary instructor / lead")}</span>
                            </label>

                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-3.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                                >
                                    {__t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer"
                                >
                                    <FiCheck className="w-3.5 h-3.5" />
                                    <span>{saving ? 'Saving...' : 'Save Assignment'}</span>
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {assignmentToDelete && (
                <div className="bg-white dark:bg-slate-900 rounded border border-primary/30 w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Remove Teacher Assignment")}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            {__t("Remove")}{' '}{assignmentToDelete.teacher_name} {__t("from")}{' '}{assignmentToDelete.subject_name || assignmentToDelete.role || 'this academic scope'}?
                        </p>
                    </div>
                    <div className="flex justify-end gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setAssignmentToDelete(null)}
                            className="px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                            {__t("Cancel")}</button>
                        <button
                            type="button"
                            onClick={handleConfirmDelete}
                            disabled={deletingAssignment}
                            className="px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer"
                        >
                            {deletingAssignment ? 'Removing...' : 'Confirm Remove'}
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 space-y-3 h-fit">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">{__t("Faculty Members")}</h2>
                        <button
                            type="button"
                            onClick={() => setSelectedTeacherId('')}
                            className={`text-xs font-medium cursor-pointer ${selectedTeacherId === '' ? 'text-primary dark:text-primary-light' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            View All ({assignments.length})
                        </button>
                    </div>
                    <div className="relative">
                        <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder={__t("Filter teachers...")}
                            value={teacherSearch}
                            onChange={(e) => setTeacherSearch(e.target.value)}
                            aria-label={__t("Filter teachers")}
                            className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                        />
                    </div>
                    <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
                        {filteredTeachers.map((teacher: any) => {
                            const count = assignments.filter((a: any) => String(a.teacher_id) === String(teacher.id)).length;
                            const active = String(selectedTeacherId) === String(teacher.id);
                            return (
                                <button
                                    key={teacher.id}
                                    type="button"
                                    onClick={() => setSelectedTeacherId(String(teacher.id))}
                                    className={`w-full text-left p-2.5 rounded border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                                        active
                                            ? 'bg-primary/10 border-primary/30 text-primary-dark dark:text-white'
                                            : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="text-xs font-medium truncate">{teacher.name}</div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                            {teacher.designation_title || teacher.email}
                                        </div>
                                    </div>
                                    <span className="shrink-0 px-2 py-0.5 text-[10px] font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                        {filteredTeachers.length === 0 && (
                            <p className="text-xs text-slate-500 text-center py-6">{__t("No teachers found.")}</p>
                        )}
                    </div>
                </div>

                <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 overflow-hidden">
                    {academicSubjects.length > 0 && (
                        <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 shrink-0">
                                {__t("Academic Subject Filter")}{":"}</span>
                            <select
                                value={selectedAcademicSubjectId}
                                onChange={(e) => setSelectedAcademicSubjectId(e.target.value)}
                                aria-label={__t("Filter by academic subject")}
                                className="flex-1 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                            >
                                <option value="">{__t("All Academic Subjects & Scopes")}</option>
                                {academicSubjects.map((was: any) => (
                                    <option key={was.id} value={String(was.id)}>
                                        {formatAcademicSubjectOption(was)}
                                    </option>
                                ))}
                            </select>
                            {selectedAcademicSubjectId && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedAcademicSubjectId('')}
                                    className="text-xs text-primary dark:text-primary-light hover:underline shrink-0 cursor-pointer"
                                >
                                    {__t("Clear")}</button>
                            )}
                        </div>
                    )}

                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                            <FiBookOpen className="w-3.5 h-3.5 text-primary dark:text-primary-light" />
                            <span>{selectedTeacher ? `Academic Assignments — ${selectedTeacher.name}` : 'All Teacher Academic Assignments'}</span>
                        </h2>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            {displayedAssignments.length} {__t("record")}{displayedAssignments.length === 1 ? '' : 's'}
                        </span>
                    </div>

                    {loading ? (
                        <div className="p-10 flex justify-center"><div className="loader loader-sm" /></div>
                    ) : displayedAssignments.length === 0 ? (
                        <div className="p-10 text-center space-y-3">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {__t("No academic assignments recorded yet.")}</p>
                            {permissions.canCreate && (
                                <button
                                    type="button"
                                    onClick={openAssignModal}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-primary text-white hover:bg-primary-dark cursor-pointer"
                                >
                                    <FiPlus className="w-3.5 h-3.5" />
                                    <span>{__t("Assign Academic Scope")}</span>
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                        {!selectedTeacher && <th className="py-2.5 px-3">{__t("Teacher")}</th>}
                                        <th className="py-2.5 px-3">{__t("Subject / Role")}</th>
                                        <th className="py-2.5 px-3">{__t("Academic Scope")}</th>
                                        <th className="py-2.5 px-3">{__t("Priority")}</th>
                                        <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {displayedAssignments.map((item: any) => {
                                        const scopeParts = formatScopeParts(item, labels);
                                        return (
                                            <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                                {!selectedTeacher && (
                                                    <td className="py-2.5 px-3">
                                                        <div className="font-medium text-slate-900 dark:text-white">{item.teacher_name}</div>
                                                        <div className="text-[11px] text-slate-500">{item.designation_title || item.teacher_email}</div>
                                                    </td>
                                                )}
                                                <td className="py-2.5 px-3">
                                                    <div className="font-medium text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                                                        <span>{item.subject_name ? `${item.subject_name}${item.subject_code ? ` (${item.subject_code})` : ''}` : (item.role || 'Coordinator')}</span>
                                                        {item.academic_subject_id && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20">
                                                                {__t("Academic Subject")}</span>
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">{item.role || 'Subject Teacher'}</div>
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {scopeParts.length > 0 ? scopeParts.map((part) => (
                                                            <span key={part} className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                                                {part}
                                                            </span>
                                                        )) : (
                                                            <span className="text-[11px] text-slate-400">{__t("All Scopes")}</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-2.5 px-3">
                                                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-medium border ${
                                                        item.is_primary
                                                            ? 'bg-secondary/10 border-secondary/30 text-secondary-dark dark:text-secondary-light'
                                                            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                                    }`}>
                                                        {item.is_primary ? 'Primary' : 'Support'}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-3 text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        {permissions.canEdit && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(item)}
                                                                className="p-1.5 rounded text-slate-500 hover:text-primary hover:bg-primary/10 cursor-pointer"
                                                                aria-label={__t("Edit assignment")}
                                                            >
                                                                <FiEdit2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                        {permissions.canDelete && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setAssignmentToDelete(item)}
                                                                className="p-1.5 rounded text-slate-500 hover:text-primary-dark hover:bg-primary/10 cursor-pointer"
                                                                aria-label={__t("Remove assignment")}
                                                            >
                                                                <FiTrash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function TeacherAssignPage() {
    return (
        <Suspense fallback={<div className="w-full min-h-[50vh] flex items-center justify-center"><div className="loader loader-sm" /></div>}>
            <TeacherAssignContent />
        </Suspense>
    );
}
