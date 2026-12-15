'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
    FiBookOpen,
    FiPlus,
    FiEdit2,
    FiTrash2,
    FiRefreshCw,
    FiSearch,
    FiX,
    FiCheck,
    FiUsers,
    FiCalendar,
    FiSliders,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function formatTeacherLabel(teacher: any) {
    if (!teacher) return '';
    return teacher.designation_title ? `${teacher.name} (${teacher.designation_title})` : teacher.name;
}

export default function AcademicSubjectsPage() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';

    const [loading, setLoading] = useState(true);
    const [hasFetched, setHasFetched] = useState(false);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });

    const [academicSubjects, setAcademicSubjects] = useState<any[]>([]);
    const [subjects, setSubjects] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [semesters, setSemesters] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [teachers, setTeachers] = useState<any[]>([]);

    const [filters, setFilters] = useState({
        department_id: '',
        session_id: '',
        semester_id: '',
        class_id: '',
        section_id: '',
        subject_id: '',
        search: '',
    });

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [formData, setFormData] = useState({
        subject_id: '',
        department_id: '',
        session_id: '',
        semester_id: '',
        class_id: '',
        section_id: '',
        full_marks: '100',
        pass_marks: '33',
        is_optional: false,
        teacher_id: '',
    });
    const [saving, setSaving] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleting, setDeleting] = useState(false);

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
            const res = await fetch(`/api/${domain}/staff/panel/academic-subject`);
            const data = await res.json();
            if (!data.success) {
                showToast(data.error || 'Failed to load academic subjects.', true);
                return;
            }
            setAcademicConfig(data.academicConfig || null);
            setEnabledDimensions(data.enabledDimensions || []);
            if (data.permissions) setPermissions(data.permissions);
            setAcademicSubjects(data.academicSubjects || []);
            setSubjects(data.subjects || []);
            setDepartments(data.departments || []);
            setSessions(data.sessions || []);
            setSemesters(data.semesters || []);
            setClasses(data.classes || []);
            setSections(data.sections || []);
            setTeachers(data.teachers || []);
        } catch {
            showToast('Network error loading academic subjects.', true);
        } finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain, showToast]);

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

    const getDimensionOptions = (dim: string) => {
        if (dim === 'department') return departments;
        if (dim === 'session') return sessions;
        if (dim === 'semester') return semesters;
        if (dim === 'class') return classes;
        return sections;
    };

    const isDimensionRequired = (dim: string) => {
        if (!academicConfig) return false;
        return Boolean(academicConfig[`require_${dim}`]);
    };

    const filteredItems = useMemo(() => {
        const q = filters.search.trim().toLowerCase();
        return academicSubjects.filter((item: any) => {
            if (filters.department_id && String(item.department_id || '') !== filters.department_id) return false;
            if (filters.session_id && String(item.session_id || '') !== filters.session_id) return false;
            if (filters.semester_id && String(item.semester_id || '') !== filters.semester_id) return false;
            if (filters.class_id && String(item.class_id || '') !== filters.class_id) return false;
            if (filters.section_id && String(item.section_id || '') !== filters.section_id) return false;
            if (filters.subject_id && String(item.subject_id || '') !== filters.subject_id) return false;
            if (q) {
                const hay = [
                    item.subject_name,
                    item.subject_code,
                    item.department_name,
                    item.session_name,
                    item.semester_name,
                    item.class_name,
                    item.section_name,
                    item.primary_teacher_name,
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [academicSubjects, filters]);

    const stats = useMemo(() => {
        const total = academicSubjects.length;
        const withTeachers = academicSubjects.filter((item: any) => Number(item.teacher_count || 0) > 0).length;
        const optionalCount = academicSubjects.filter((item: any) => Boolean(item.is_optional)).length;
        const routineTotal = academicSubjects.reduce((acc: number, item: any) => acc + Number(item.routine_count || 0), 0);
        return { total, withTeachers, optionalCount, routineTotal };
    }, [academicSubjects]);

    const openCreateModal = () => {
        setEditingItem(null);
        setFormData({
            subject_id: subjects[0]?.id ? String(subjects[0].id) : '',
            department_id: filters.department_id || '',
            session_id: filters.session_id || '',
            semester_id: filters.semester_id || '',
            class_id: filters.class_id || '',
            section_id: filters.section_id || '',
            full_marks: '100',
            pass_marks: '33',
            is_optional: false,
            teacher_id: '',
        });
        setIsModalOpen(true);
    };

    const openEditModal = (item: any) => {
        setEditingItem(item);
        setFormData({
            subject_id: String(item.subject_id || ''),
            department_id: item.department_id ? String(item.department_id) : '',
            session_id: item.session_id ? String(item.session_id) : '',
            semester_id: item.semester_id ? String(item.semester_id) : '',
            class_id: item.class_id ? String(item.class_id) : '',
            section_id: item.section_id ? String(item.section_id) : '',
            full_marks: item.full_marks !== undefined && item.full_marks !== null ? String(Number(item.full_marks)) : '100',
            pass_marks: item.pass_marks !== undefined && item.pass_marks !== null ? String(Number(item.pass_marks)) : '33',
            is_optional: Boolean(item.is_optional),
            teacher_id: item.primary_teacher_id ? String(item.primary_teacher_id) : '',
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.subject_id) {
            showToast('Please select a subject.', true);
            return;
        }
        const hasAnyScope = enabledDimensions.some((dim) => {
            const key = `${dim}_id` as keyof typeof formData;
            return Boolean(formData[key]);
        });
        if (!hasAnyScope) {
            showToast('Select at least one enabled academic scope.', true);
            return;
        }

        try {
            setSaving(true);
            const payload = {
                ...(editingItem ? { id: editingItem.id } : {}),
                subject_id: formData.subject_id,
                department_id: formData.department_id || null,
                session_id: formData.session_id || null,
                semester_id: formData.semester_id || null,
                class_id: formData.class_id || null,
                section_id: formData.section_id || null,
                full_marks: Number(formData.full_marks || 0),
                pass_marks: Number(formData.pass_marks || 0),
                is_optional: formData.is_optional,
                teacher_id: formData.teacher_id || null,
            };

            const res = await fetch(`/api/${domain}/staff/panel/academic-subject`, {
                method: editingItem ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!data.success) {
                showToast(data.error || 'Failed to save academic subject.', true);
                return;
            }
            showToast(data.message || 'Academic subject saved.');
            setIsModalOpen(false);
            await loadData(true);
        } catch {
            showToast('Network error saving academic subject.', true);
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            setDeleting(true);
            const res = await fetch(`/api/${domain}/staff/panel/academic-subject?id=${deleteTarget.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (!data.success) {
                showToast(data.error || 'Failed to delete academic subject.', true);
                return;
            }
            setDeleteTarget(null);
            showToast(data.message || 'Academic subject removed.');
            await loadData(true);
        } catch {
            showToast('Network error deleting academic subject.', true);
        } finally {
            setDeleting(false);
        }
    };

    const clearFilters = () => {
        setFilters({
            department_id: '',
            session_id: '',
            semester_id: '',
            class_id: '',
            section_id: '',
            subject_id: '',
            search: '',
        });
    };

    if (loading && !hasFetched) {
        return (
            <div className="w-full min-h-[50vh] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-5">
            {toastMessage && (
                <div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light text-xs flex items-center justify-between">
                    <span>{toastMessage}</span>
                    <button type="button" onClick={() => setToastMessage(null)} className="cursor-pointer">
                        <FiX className="w-4 h-4" />
                    </button>
                </div>
            )}

            {toastError && (
                <div className="p-3 rounded bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light text-xs flex items-center justify-between">
                    <span>{toastError}</span>
                    <button type="button" onClick={() => setToastError(null)} className="cursor-pointer">
                        <FiX className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Top Action & Stats Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{__t("Mapped Subjects")}</div>
                    <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.total}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{__t("With Assigned Teacher")}</div>
                    <div className="mt-1 text-xl font-bold text-primary dark:text-primary-light font-mono">{stats.withTeachers}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{__t("Elective / Optional")}</div>
                    <div className="mt-1 text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono">{stats.optionalCount}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{__t("Scheduled Periods")}</div>
                    <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.routineTotal}</div>
                </div>
            </div>

            {/* Filter & Toolbar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <FiSliders className="w-4 h-4 text-primary dark:text-primary-light" />
                        <h2 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                            {__t("Filter Academic Subjects")}</h2>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            ({filteredItems.length} {__t("shown")}{")"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                            {__t("Reset Filters")}</button>
                        <button
                            type="button"
                            onClick={() => loadData(false)}
                            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            aria-label={__t("Refresh academic subjects")}
                        >
                            <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                        {permissions.canCreate && (
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white cursor-pointer"
                            >
                                <FiPlus className="w-3.5 h-3.5" />
                                <span>{__t("Map Academic Subject")}</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                    <div className="relative lg:col-span-2">
                        <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={filters.search}
                            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                            placeholder={__t("Search subject, code, scope, or teacher...")}
                            aria-label={__t("Search academic subjects")}
                            className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                        />
                    </div>

                    <div>
                        <select
                            value={filters.subject_id}
                            onChange={(e) => setFilters({ ...filters, subject_id: e.target.value })}
                            aria-label={__t("Filter by subject")}
                            className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                        >
                            <option value="">{__t("All Subjects")}</option>
                            {subjects.map((sub: any) => (
                                <option key={sub.id} value={String(sub.id)}>
                                    {sub.name} ({sub.code})
                                </option>
                            ))}
                        </select>
                    </div>

                    {enabledDimensions.map((dim) => {
                        const key = `${dim}_id` as keyof typeof filters;
                        const options = getDimensionOptions(dim);
                        return (
                            <div key={dim}>
                                <select
                                    value={filters[key]}
                                    onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                                    aria-label={`Filter by ${labels[dim] || dim}`}
                                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">{__t("All")}{' '}{labels[dim] || dim}s</option>
                                    {options.map((opt: any) => (
                                        <option key={opt.id} value={String(opt.id)}>
                                            {opt.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                {loading ? (
                    <div className="p-10 flex justify-center">
                        <div className="loader loader-sm" />
                    </div>
                ) : filteredItems.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                        <FiBookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                            {__t("No academic subject mappings match the selected filters.")}</div>
                        {permissions.canCreate && subjects.length > 0 && (
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white cursor-pointer"
                            >
                                <FiPlus className="w-3.5 h-3.5" />
                                <span>{__t("Create First Academic Subject")}</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3.5">{__t("Subject")}</th>
                                    <th className="py-2.5 px-3.5">{__t("Academic Scope")}</th>
                                    <th className="py-2.5 px-3.5">{__t("Marks & Type")}</th>
                                    <th className="py-2.5 px-3.5">Assigned Teacher(s)</th>
                                    <th className="py-2.5 px-3.5">{__t("Routines")}</th>
                                    <th className="py-2.5 px-3.5 text-right">{__t("Actions")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredItems.map((item: any) => {
                                    const assignedList = Array.isArray(item.assigned_teachers) ? item.assigned_teachers : [];
                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="py-2.5 px-3.5">
                                                <div className="font-semibold text-slate-900 dark:text-white">{item.subject_name}</div>
                                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                                    {item.subject_code}
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3.5">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {item.department_name && (
                                                        <span className="px-2 py-0.5 rounded text-[11px] bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20">
                                                            {labels.department || 'Dept'}: {item.department_name}
                                                        </span>
                                                    )}
                                                    {item.session_name && (
                                                        <span className="px-2 py-0.5 rounded text-[11px] bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20">
                                                            {labels.session || 'Session'}: {item.session_name}
                                                        </span>
                                                    )}
                                                    {item.semester_name && (
                                                        <span className="px-2 py-0.5 rounded text-[11px] bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                                                            {labels.semester || 'Semester'}: {item.semester_name}
                                                        </span>
                                                    )}
                                                    {item.class_name && (
                                                        <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                            {labels.class || 'Class'}: {item.class_name}
                                                        </span>
                                                    )}
                                                    {item.section_name && (
                                                        <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                            {labels.section || 'Section'}: {item.section_name}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3.5">
                                                <div className="font-mono text-slate-800 dark:text-slate-200">
                                                    {Number(item.full_marks)} {"/ "}{__t("Pass")}{' '}{Number(item.pass_marks)}
                                                </div>
                                                <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                                                    item.is_optional
                                                        ? 'bg-secondary/10 border-secondary/30 text-secondary-dark dark:text-secondary-light'
                                                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                                }`}>
                                                    {item.is_optional ? 'Optional' : (item.subject_type || 'Core')}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3.5">
                                                {item.primary_teacher_name ? (
                                                    <div className="space-y-1">
                                                        <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                                                            <span>{item.primary_teacher_name}</span>
                                                            {assignedList.length > 1 && (
                                                                <span className="px-1.5 py-0.5 text-[10px] rounded bg-primary/10 text-primary-dark dark:text-primary-light font-mono">
                                                                    +{assignedList.length - 1}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <Link
                                                            href={`/${domain}/staff-panel/teacher-assign?academic_subject_id=${item.id}`}
                                                            className="text-[11px] text-primary dark:text-primary-light hover:underline inline-flex items-center gap-1"
                                                        >
                                                            <FiUsers className="w-3 h-3" />
                                                            <span>{__t("Manage Allocation")}</span>
                                                        </Link>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-1">
                                                        <span className="text-[11px] text-slate-400">{__t("Unassigned")}</span>
                                                        <div>
                                                            <Link
                                                                href={`/${domain}/staff-panel/teacher-assign?academic_subject_id=${item.id}`}
                                                                className="text-[11px] font-medium text-primary dark:text-primary-light hover:underline inline-flex items-center gap-1"
                                                            >
                                                                <FiPlus className="w-3 h-3" />
                                                                <span>{__t("Assign Teacher")}</span>
                                                            </Link>
                                                        </div>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-2.5 px-3.5">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                                                    <FiCalendar className="w-3 h-3 text-slate-400" />
                                                    <span>{item.routine_count || 0}</span>
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3.5 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    {permissions.canEdit && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(item)}
                                                            className="p-1.5 rounded text-slate-500 hover:text-primary hover:bg-primary/10 cursor-pointer"
                                                            aria-label={__t("Edit academic subject")}
                                                        >
                                                            <FiEdit2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                    {permissions.canDelete && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget(item)}
                                                            className="p-1.5 rounded text-slate-500 hover:text-primary-dark hover:bg-primary/10 cursor-pointer"
                                                            aria-label={__t("Delete academic subject")}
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

            {/* Create / Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-lg shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {editingItem ? 'Edit Academic Subject Mapping' : 'Map Academic Subject'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                aria-label={__t("Close modal")}
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {__t("Subject")}{" *"}</label>
                                <select
                                    required
                                    value={formData.subject_id}
                                    onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">{__t("Select Subject")}</option>
                                    {subjects.map((sub: any) => (
                                        <option key={sub.id} value={String(sub.id)}>
                                            {sub.name} ({sub.code})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {enabledDimensions.map((dim) => {
                                    const key = `${dim}_id` as keyof typeof formData;
                                    const options = getDimensionOptions(dim);
                                    const required = isDimensionRequired(dim);
                                    return (
                                        <div key={dim}>
                                            <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                                {labels[dim] || dim} {required ? '*' : '(Optional)'}
                                            </label>
                                            <select
                                                required={required}
                                                value={String(formData[key] || '')}
                                                onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                                                className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                            >
                                                <option value="">{required ? `Select ${labels[dim] || dim}` : 'All / General'}</option>
                                                {options.map((opt: any) => (
                                                    <option key={opt.id} value={String(opt.id)}>
                                                        {opt.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Full Marks")}</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        value={formData.full_marks}
                                        onChange={(e) => setFormData({ ...formData, full_marks: e.target.value })}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Pass Marks")}</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        value={formData.pass_marks}
                                        onChange={(e) => setFormData({ ...formData, pass_marks: e.target.value })}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Assigned Teacher (Primary Instructor)
                                </label>
                                <select
                                    value={formData.teacher_id}
                                    onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">{__t("Unassigned / Assign Later")}</option>
                                    {teachers.map((t: any) => (
                                        <option key={t.id} value={String(t.id)}>
                                            {formatTeacherLabel(t)}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.is_optional}
                                    onChange={(e) => setFormData({ ...formData, is_optional: e.target.checked })}
                                    className="rounded accent-primary cursor-pointer"
                                />
                                <span>{__t("Mark as optional / elective subject for this scope")}</span>
                            </label>

                            <div className="flex justify-end gap-2 pt-2">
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
                                    <span>{saving ? 'Saving...' : 'Save Mapping'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-sm p-4 space-y-3 shadow-xl">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {__t("Delete Academic Subject Mapping")}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            {__t("Remove")}{' '}{deleteTarget.subject_name} from this academic scope? Linked routine periods and direct teacher allocations will also be removed.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                className="px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                                {__t("Cancel")}</button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                disabled={deleting}
                                className="px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer"
                            >
                                {deleting ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
