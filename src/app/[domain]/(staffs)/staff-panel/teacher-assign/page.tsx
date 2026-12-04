'use client';
import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FiBookOpen, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX, FiArrowLeft, FiUsers, FiRefreshCw, FiSearch } from 'react-icons/fi';

function formatScopeParts(item: any, labels: any) {
    const parts: string[] = [];
    if (item.department_name) parts.push(`${labels?.department || 'Dept'}: ${item.department_name}`);
    if (item.session_name) parts.push(`${labels?.session || 'Session'}: ${item.session_name}`);
    if (item.class_name) parts.push(`${labels?.class || 'Class'}: ${item.class_name}`);
    if (item.section_name) parts.push(`${labels?.section || 'Section'}: ${item.section_name}`);
    return parts;
}

function TeacherAssignContent() {
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const initialTeacherId = searchParams.get('teacher_id') || '';

    const [teachers, setTeachers] = useState<any[]>([]);
    const [selectedTeacherId, setSelectedTeacherId] = useState<string>(initialTeacherId);
    const [assignments, setAssignments] = useState<any[]>([]);
    const [subjects, setSubjects] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [teacherSearch, setTeacherSearch] = useState('');

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [formData, setFormData] = useState({
        teacher_id: '',
        department_id: '',
        session_id: '',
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

    const loadData = useCallback(async () => {
        if (!domain) return;
        try {
            setLoading(true);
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
                setSelectedTeacherId((prev) => prev || (teachersData.teachers[0]?.id ? String(teachersData.teachers[0].id) : ''));
            }
            if (assignData.success) {
                setAssignments(assignData.assignments || []);
                setSubjects(assignData.subjects || []);
                setDepartments(assignData.departments || []);
                setSessions(assignData.sessions || []);
                setClasses(assignData.classes || []);
                setSections(assignData.sections || []);
                setAcademicConfig(assignData.academicConfig || null);
                setEnabledDimensions(assignData.enabledDimensions || []);
            }
        } catch {
            showToast('Failed to load teacher academic assignments.', true);
        } finally {
            setLoading(false);
        }
    }, [domain, showToast]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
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
        if (!selectedTeacherId) return assignments;
        return assignments.filter((a: any) => String(a.teacher_id) === String(selectedTeacherId));
    }, [assignments, selectedTeacherId]);

    const openAssignModal = () => {
        setEditingItem(null);
        setFormData({
            teacher_id: selectedTeacherId || (teachers[0]?.id ? String(teachers[0].id) : ''),
            department_id: '',
            session_id: '',
            class_id: '',
            section_id: '',
            subject_id: '',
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
            department_id: item.department_id ? String(item.department_id) : '',
            session_id: item.session_id ? String(item.session_id) : '',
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
        if (!formData.department_id && !formData.session_id && !formData.class_id && !formData.section_id && !formData.subject_id) {
            showToast('Select at least one academic scope or subject.', true);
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
            await loadData();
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
            await loadData();
        } catch {
            showToast('Network error removing assignment.', true);
        } finally {
            setDeletingAssignment(false);
        }
    };

    const getDimensionOptions = (dim: string) => {
        if (dim === 'department') return departments;
        if (dim === 'session') return sessions;
        if (dim === 'class') return classes;
        return sections;
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mb-1">
                        <Link href={`/${domain}/staff-panel/teacher-list`} className="inline-flex items-center gap-1 hover:text-indigo-600">
                            <FiArrowLeft className="w-3.5 h-3.5" />
                            <span>Teachers Directory</span>
                        </Link>
                    </div>
                    <h1 className="text-2xl font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
                        <FiUsers className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                        <span>Teacher Academic Assignment</span>
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Assign faculty to active departments, sessions, classes, sections, and subjects in one unified desk.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={loadData}
                        className="p-2 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-600 dark:text-gray-300 hover:bg-gray-50"
                        aria-label="Refresh assignments"
                    >
                        <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        type="button"
                        onClick={openAssignModal}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                    >
                        <FiPlus className="w-4 h-4" />
                        <span>Assign Academic Scope</span>
                    </button>
                </div>
            </div>

            {toastMessage && (
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-sm flex items-center justify-between">
                    <span>{toastMessage}</span>
                    <button type="button" onClick={() => setToastMessage(null)}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {toastError && (
                <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex items-center justify-between">
                    <span>{toastError}</span>
                    <button type="button" onClick={() => setToastError(null)}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-4 bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 p-4 space-y-3 h-fit">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Faculty Members</h2>
                        <button
                            type="button"
                            onClick={() => setSelectedTeacherId('')}
                            className={`text-xs font-medium ${selectedTeacherId === '' ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            View All ({assignments.length})
                        </button>
                    </div>
                    <div className="relative">
                        <FiSearch className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={teacherSearch}
                            onChange={(e) => setTeacherSearch(e.target.value)}
                            aria-label="Filter teachers"
                            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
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
                                    className={`w-full text-left p-3 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                                        active
                                            ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-white'
                                            : 'border-transparent hover:bg-gray-50 dark:hover:bg-zinc-800/60 text-gray-700 dark:text-gray-300'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="text-sm font-medium truncate">{teacher.name}</div>
                                        <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                            {teacher.designation_title || teacher.email}
                                        </div>
                                    </div>
                                    <span className="shrink-0 px-2 py-0.5 text-xs rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-300">
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                        {filteredTeachers.length === 0 && (
                            <p className="text-xs text-gray-500 text-center py-6">No teachers found.</p>
                        )}
                    </div>
                </div>

                <div className="lg:col-span-8 bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-200 dark:border-zinc-800 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                            <FiBookOpen className="w-4 h-4 text-indigo-500" />
                            <span>{selectedTeacher ? `Academic Assignments — ${selectedTeacher.name}` : 'All Teacher Academic Assignments'}</span>
                        </h2>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                            {displayedAssignments.length} record{displayedAssignments.length === 1 ? '' : 's'}
                        </span>
                    </div>

                    {loading ? (
                        <div className="p-12 text-center text-sm text-gray-500">Loading assignments...</div>
                    ) : displayedAssignments.length === 0 ? (
                        <div className="p-12 text-center space-y-3">
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                No academic assignments recorded yet.
                            </p>
                            <button
                                type="button"
                                onClick={openAssignModal}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                            >
                                <FiPlus className="w-4 h-4" />
                                <span>Assign Academic Scope</span>
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/50 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        {!selectedTeacher && <th className="py-3 px-4">Teacher</th>}
                                        <th className="py-3 px-4">Subject / Role</th>
                                        <th className="py-3 px-4">Academic Scope</th>
                                        <th className="py-3 px-4">Priority</th>
                                        <th className="py-3 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-sm">
                                    {displayedAssignments.map((item: any) => {
                                        const scopeParts = formatScopeParts(item, labels);
                                        return (
                                            <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40">
                                                {!selectedTeacher && (
                                                    <td className="py-3.5 px-4">
                                                        <div className="font-medium text-gray-900 dark:text-white">{item.teacher_name}</div>
                                                        <div className="text-xs text-gray-500">{item.designation_title || item.teacher_email}</div>
                                                    </td>
                                                )}
                                                <td className="py-3.5 px-4">
                                                    <div className="font-medium text-gray-900 dark:text-white">
                                                        {item.subject_name ? `${item.subject_name}${item.subject_code ? ` (${item.subject_code})` : ''}` : (item.role || 'Coordinator')}
                                                    </div>
                                                    <div className="text-xs text-gray-500">{item.role || 'Subject Teacher'}</div>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {scopeParts.length > 0 ? scopeParts.map((part) => (
                                                            <span key={part} className="px-2 py-0.5 rounded-md text-xs bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300">
                                                                {part}
                                                            </span>
                                                        )) : (
                                                            <span className="text-xs text-gray-400">All Scopes</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                                                        item.is_primary
                                                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                                            : 'bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-300'
                                                    }`}>
                                                        {item.is_primary ? 'Primary' : 'Support'}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(item)}
                                                            className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                                            aria-label="Edit assignment"
                                                        >
                                                            <FiEdit2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setAssignmentToDelete(item)}
                                                            className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                                            aria-label="Remove assignment"
                                                        >
                                                            <FiTrash2 className="w-4 h-4" />
                                                        </button>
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

            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-lg shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-zinc-800">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                                {editingItem ? 'Edit Teacher Academic Assignment' : 'Assign Teacher Academic Scope'}
                            </h2>
                            <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <FiX className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleAssignSubmit} className="p-5 space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Teacher</label>
                                <select
                                    required
                                    value={formData.teacher_id}
                                    onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                >
                                    <option value="">Select Teacher</option>
                                    {teachers.map((t: any) => (
                                        <option key={t.id} value={String(t.id)}>{t.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {enabledDimensions.map((dim) => {
                                    const key = `${dim}_id` as keyof typeof formData;
                                    const options = getDimensionOptions(dim);
                                    return (
                                        <div key={dim}>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                {labels[dim] || dim} (Optional)
                                            </label>
                                            <select
                                                value={String(formData[key] || '')}
                                                onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                                                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                            >
                                                <option value="">Any / Not Scoped</option>
                                                {options.map((opt: any) => (
                                                    <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Subject (Optional)</label>
                                    <select
                                        value={formData.subject_id}
                                        onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                    >
                                        <option value="">General / Class Coordinator</option>
                                        {subjects.map((sub: any) => (
                                            <option key={sub.id} value={String(sub.id)}>
                                                {sub.name} ({sub.code})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Role Title</label>
                                    <select
                                        value={formData.role}
                                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                    >
                                        <option value="Subject Teacher">Subject Teacher</option>
                                        <option value="Class Teacher">Class Teacher</option>
                                        <option value="Department Coordinator">Department Coordinator</option>
                                        <option value="Co-Teacher">Co-Teacher</option>
                                        <option value="Lab Instructor">Lab Instructor</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Remarks</label>
                                <input
                                    type="text"
                                    value={formData.remarks}
                                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                />
                            </div>

                            <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.is_primary}
                                    onChange={(e) => setFormData({ ...formData, is_primary: e.target.checked })}
                                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span>Primary instructor / lead</span>
                            </label>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
                                >
                                    <FiCheck className="w-4 h-4" />
                                    <span>{saving ? 'Saving...' : 'Save Assignment'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {assignmentToDelete && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-sm p-5 space-y-4 shadow-xl">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Remove Teacher Assignment</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                            Remove {assignmentToDelete.teacher_name} from {assignmentToDelete.subject_name || assignmentToDelete.role || 'this academic scope'}?
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setAssignmentToDelete(null)}
                                className="px-3.5 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                disabled={deletingAssignment}
                                className="px-3.5 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
                            >
                                {deletingAssignment ? 'Removing...' : 'Remove'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function TeacherAssignPage() {
    return (
        <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading...</div>}>
            <TeacherAssignContent />
        </Suspense>
    );
}
