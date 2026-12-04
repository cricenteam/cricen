'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiLayers, FiPlus, FiEdit2, FiTrash2, FiSearch, FiX, FiCheck, FiUsers, FiCalendar } from 'react-icons/fi';

export default function AcademicSubjectsPage() {
    const params: any = useParams();
    const domain = params?.domain || '';

    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [academicSubjects, setAcademicSubjects] = useState<any[]>([]);
    const [subjects, setSubjects] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [filters, setFilters] = useState({
        department_id: '',
        session_id: '',
        class_id: '',
        section_id: '',
        search: '',
    });

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [formData, setFormData] = useState({
        subject_id: '',
        department_id: '',
        session_id: '',
        class_id: '',
        section_id: '',
        full_marks: '100',
        pass_marks: '33',
        is_optional: false,
    });

    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    const fetchData = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const res = await fetch(`/api/${domain}/staff/panel/academic-subjects`);
            const data = await res.json();
            if (data.success) {
                setAcademicConfig(data.academicConfig || null);
                setEnabledDimensions(data.enabledDimensions || []);
                setAcademicSubjects(data.academicSubjects || []);
                setSubjects(data.subjects || []);
                setDepartments(data.departments || []);
                setSessions(data.sessions || []);
                setClasses(data.classes || []);
                setSections(data.sections || []);
            } else {
                setErrorMsg(data.error || 'Failed to load academic subjects.');
            }
        } catch {
            setErrorMsg('Network error loading academic subjects.');
        } finally {
            setLoading(false);
        }
    }, [domain]);

    useEffect(() => {
        if (domain) fetchData();
    }, [domain, fetchData]);

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
        section: 'Section',
    };

    const filteredItems = useMemo(() => {
        const q = filters.search.trim().toLowerCase();
        return academicSubjects.filter((item: any) => {
            if (filters.department_id && String(item.department_id || '') !== filters.department_id) return false;
            if (filters.session_id && String(item.session_id || '') !== filters.session_id) return false;
            if (filters.class_id && String(item.class_id || '') !== filters.class_id) return false;
            if (filters.section_id && String(item.section_id || '') !== filters.section_id) return false;
            if (!q) return true;
            return (
                item.subject_name?.toLowerCase().includes(q) ||
                item.subject_code?.toLowerCase().includes(q) ||
                item.department_name?.toLowerCase().includes(q) ||
                item.session_name?.toLowerCase().includes(q) ||
                item.class_name?.toLowerCase().includes(q) ||
                item.section_name?.toLowerCase().includes(q) ||
                item.primary_teacher_name?.toLowerCase().includes(q)
            );
        });
    }, [academicSubjects, filters]);

    const openCreateModal = () => {
        setEditingItem(null);
        setFormData({
            subject_id: subjects[0]?.id ? String(subjects[0].id) : '',
            department_id: filters.department_id || (academicConfig?.use_department && departments[0]?.id ? String(departments[0].id) : ''),
            session_id: filters.session_id || (academicConfig?.use_session && sessions[0]?.id ? String(sessions[0].id) : ''),
            class_id: filters.class_id || (academicConfig?.use_class && classes[0]?.id ? String(classes[0].id) : ''),
            section_id: filters.section_id || '',
            full_marks: '100',
            pass_marks: '33',
            is_optional: false,
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const openEditModal = (item: any) => {
        setEditingItem(item);
        setFormData({
            subject_id: String(item.subject_id || ''),
            department_id: item.department_id ? String(item.department_id) : '',
            session_id: item.session_id ? String(item.session_id) : '',
            class_id: item.class_id ? String(item.class_id) : '',
            section_id: item.section_id ? String(item.section_id) : '',
            full_marks: String(item.full_marks ?? 100),
            pass_marks: String(item.pass_marks ?? 33),
            is_optional: Boolean(item.is_optional),
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.subject_id) {
            setErrorMsg('Please select a subject.');
            return;
        }
        if (!formData.department_id && !formData.session_id && !formData.class_id && !formData.section_id) {
            setErrorMsg('Please select at least one academic scope.');
            return;
        }
        try {
            setSubmitting(true);
            setErrorMsg('');
            const method = editingItem ? 'PUT' : 'POST';
            const body = editingItem ? { id: editingItem.id, ...formData } : formData;
            const res = await fetch(`/api/${domain}/staff/panel/academic-subjects`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to save mapping.');
                return;
            }
            setSuccessMsg(data.message || 'Mapping saved.');
            setIsModalOpen(false);
            await fetchData(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Network error saving mapping.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteId) return;
        try {
            setDeleting(true);
            const res = await fetch(`/api/${domain}/staff/panel/academic-subjects?id=${deleteId}`, { method: 'DELETE' });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to delete mapping.');
                return;
            }
            setDeleteId(null);
            setSuccessMsg(data.message || 'Mapping removed.');
            await fetchData(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Network error deleting mapping.');
        } finally {
            setDeleting(false);
        }
    };

    const renderDimensionOptions = (dim: string) => {
        if (dim === 'department') return departments;
        if (dim === 'session') return sessions;
        if (dim === 'class') return classes;
        return sections;
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
                        <FiLayers className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                        <span>Academic Subjects</span>
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Assign catalog subjects across your active academic structure ({enabledDimensions.map((d) => labels[d] || d).join(' + ')}).
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href={`/${domain}/staff-panel/subjects`}
                        className="px-3.5 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800"
                    >
                        Subject Catalog
                    </Link>
                    <Link
                        href={`/${domain}/staff-panel/teacher-assign`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800"
                    >
                        <FiUsers className="w-4 h-4 text-indigo-500" />
                        <span>Assign Teachers</span>
                    </Link>
                    <Link
                        href={`/${domain}/staff-panel/class-routine`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800"
                    >
                        <FiCalendar className="w-4 h-4 text-emerald-500" />
                        <span>Routine</span>
                    </Link>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                    >
                        <FiPlus className="w-4 h-4" />
                        <span>Assign Subject</span>
                    </button>
                </div>
            </div>

            {successMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-sm flex items-center justify-between">
                    <span>{successMsg}</span>
                    <button type="button" onClick={() => setSuccessMsg('')}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {errorMsg && !isModalOpen && (
                <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex items-center justify-between">
                    <span>{errorMsg}</span>
                    <button type="button" onClick={() => setErrorMsg('')}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl border border-gray-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative lg:col-span-1">
                    <FiSearch className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        aria-label="Search assigned subjects"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                    />
                </div>
                {enabledDimensions.map((dim) => {
                    const key = `${dim}_id` as keyof typeof filters;
                    const options = renderDimensionOptions(dim);
                    return (
                        <select
                            key={dim}
                            value={filters[key]}
                            onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                            aria-label={`Filter by ${labels[dim] || dim}`}
                            className="px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                        >
                            <option value="">All {labels[dim] || dim}</option>
                            {options.map((opt: any) => (
                                <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                            ))}
                        </select>
                    );
                })}
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-sm text-gray-500 dark:text-gray-400">Loading academic subject assignments...</div>
                ) : filteredItems.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                            No subjects assigned to your academic scopes yet.
                        </p>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                        >
                            <FiPlus className="w-4 h-4" />
                            <span>Assign First Subject</span>
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/50 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    <th className="py-3 px-4">Subject</th>
                                    <th className="py-3 px-4">Academic Scope</th>
                                    <th className="py-3 px-4">Marks</th>
                                    <th className="py-3 px-4">Teacher</th>
                                    <th className="py-3 px-4">Routine</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-sm">
                                {filteredItems.map((item: any) => (
                                    <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                                        <td className="py-3.5 px-4">
                                            <div className="font-medium text-gray-900 dark:text-white">{item.subject_name}</div>
                                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-2">
                                                <span>{item.subject_code}</span>
                                                <span>{item.subject_type}</span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex flex-wrap gap-1.5">
                                                {item.department_name && (
                                                    <span className="px-2 py-0.5 rounded-md text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300">
                                                        {labels.department}: {item.department_name}
                                                    </span>
                                                )}
                                                {item.session_name && (
                                                    <span className="px-2 py-0.5 rounded-md text-xs bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300">
                                                        {labels.session}: {item.session_name}
                                                    </span>
                                                )}
                                                {item.class_name && (
                                                    <span className="px-2 py-0.5 rounded-md text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                                                        {labels.class}: {item.class_name}
                                                    </span>
                                                )}
                                                {item.section_name && (
                                                    <span className="px-2 py-0.5 rounded-md text-xs bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300">
                                                        {labels.section}: {item.section_name}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-700 dark:text-gray-300">
                                            <div>{Number(item.full_marks)} / {Number(item.pass_marks)}</div>
                                            {item.is_optional && (
                                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                                                    Optional
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs">
                                            {item.primary_teacher_name ? (
                                                <span className="text-gray-900 dark:text-gray-100 font-medium">
                                                    {item.primary_teacher_name}
                                                    {Number(item.teacher_count) > 1 ? ` (+${Number(item.teacher_count) - 1})` : ''}
                                                </span>
                                            ) : (
                                                <Link href={`/${domain}/staff-panel/teacher-assign`} className="text-indigo-600 dark:text-indigo-400 hover:underline">
                                                    Unassigned
                                                </Link>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600 dark:text-gray-400">
                                            {Number(item.routine_count || 0)} slot{Number(item.routine_count || 0) === 1 ? '' : 's'}
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(item)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                                    aria-label="Edit academic subject"
                                                >
                                                    <FiEdit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteId(item.id)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                                    aria-label="Delete academic subject"
                                                >
                                                    <FiTrash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-lg shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-zinc-800">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                                {editingItem ? 'Update Academic Subject' : 'Assign Subject to Academic Scope'}
                            </h2>
                            <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <FiX className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5 space-y-4">
                            {errorMsg && (
                                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
                                    {errorMsg}
                                </div>
                            )}
                            <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Subject</label>
                                <select
                                    required
                                    value={formData.subject_id}
                                    onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                >
                                    <option value="">Select Subject</option>
                                    {subjects.map((s: any) => (
                                        <option key={s.id} value={String(s.id)}>{s.name} ({s.code})</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {enabledDimensions.map((dim) => {
                                    const key = `${dim}_id` as keyof typeof formData;
                                    const options = renderDimensionOptions(dim);
                                    const isPrimary = academicConfig?.primary_col === dim;
                                    return (
                                        <div key={dim}>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                                {labels[dim] || dim} {isPrimary ? '(Primary)' : '(Optional)'}
                                            </label>
                                            <select
                                                value={String(formData[key] || '')}
                                                onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                                                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                            >
                                                <option value="">Not scoped</option>
                                                {options.map((opt: any) => (
                                                    <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Full Marks</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={formData.full_marks}
                                        onChange={(e) => setFormData({ ...formData, full_marks: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Pass Marks</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={formData.pass_marks}
                                        onChange={(e) => setFormData({ ...formData, pass_marks: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                    />
                                </div>
                            </div>

                            <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.is_optional}
                                    onChange={(e) => setFormData({ ...formData, is_optional: e.target.checked })}
                                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span>Mark as optional subject for this scope</span>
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
                                    disabled={submitting}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
                                >
                                    <FiCheck className="w-4 h-4" />
                                    <span>{submitting ? 'Saving...' : 'Save Mapping'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-sm p-5 space-y-4 shadow-xl">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Remove Academic Subject</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                            Removing this mapping will also remove linked teacher assignments and routine slots for this scope.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteId(null)}
                                className="px-3.5 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className="px-3.5 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
                            >
                                {deleting ? 'Removing...' : 'Remove'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
