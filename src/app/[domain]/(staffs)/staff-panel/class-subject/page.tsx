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
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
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
                if (data.permissions) setPermissions(data.permissions);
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
            setHasFetched(true);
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
        for (const dim of enabledDimensions) {
            const key = `${dim}_id` as keyof typeof formData;
            if (academicConfig?.[`require_${dim}`] && !formData[key]) {
                setErrorMsg(`${labels[dim] || dim} is required.`);
                return;
            }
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
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiLayers className="w-4 h-4 text-primary" />
                        <span>Academic Subjects</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Assign catalog subjects across your active academic structure ({enabledDimensions.map((d) => labels[d] || d).join(' + ')}).
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href={`/${domain}/staff-panel/subjects`}
                        className="px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        Subject Catalog
                    </Link>
                    <Link
                        href={`/${domain}/staff-panel/teacher-assign`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <FiUsers className="w-3.5 h-3.5 text-primary" />
                        <span>Assign Teachers</span>
                    </Link>
                    <Link
                        href={`/${domain}/staff-panel/class-routine`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <FiCalendar className="w-3.5 h-3.5 text-secondary" />
                        <span>Routine</span>
                    </Link>
                    {permissions.canCreate && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs cursor-pointer"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>Assign Subject</span>
                        </button>
                    )}
                </div>
            </div>

            {successMsg && (
                <div className="p-3 rounded bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light text-xs flex items-center justify-between">
                    <span>{successMsg}</span>
                    <button type="button" onClick={() => setSuccessMsg('')}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {errorMsg && !isModalOpen && (
                <div className="p-3 rounded bg-primary/10 border border-primary/30 text-primary-dark dark:text-primary-light text-xs flex items-center justify-between">
                    <span>{errorMsg}</span>
                    <button type="button" onClick={() => setErrorMsg('')}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            <div className="bg-white dark:bg-slate-900 p-3.5 rounded border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 shadow-2xs">
                <div className="relative lg:col-span-1">
                    <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        aria-label="Search assigned subjects"
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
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
                            className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer"
                        >
                            <option value="">All {labels[dim] || dim}</option>
                            {options.map((opt: any) => (
                                <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                            ))}
                        </select>
                    );
                })}
            </div>

            <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
                {loading ? (
                    <div className="p-10 flex justify-center"><div className="loader loader-sm" /></div>
                ) : filteredItems.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            No subjects assigned to your academic scopes yet.
                        </p>
                        {permissions.canCreate && (
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary text-white hover:bg-primary-dark cursor-pointer"
                            >
                                <FiPlus className="w-3.5 h-3.5" />
                                <span>Assign First Subject</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/60 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Subject</th>
                                    <th className="py-2.5 px-3">Academic Scope</th>
                                    <th className="py-2.5 px-3">Marks</th>
                                    <th className="py-2.5 px-3">Teacher</th>
                                    <th className="py-2.5 px-3">Routine</th>
                                    <th className="py-2.5 px-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredItems.map((item: any) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-3 px-3">
                                            <div className="font-medium text-slate-900 dark:text-white">{item.subject_name}</div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                                                <span>{item.subject_code}</span>
                                                <span>{item.subject_type}</span>
                                            </div>
                                        </td>
                                        <td className="py-3 px-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                {enabledDimensions.includes('department') && item.department_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                                                        {labels.department}: {item.department_name}
                                                    </span>
                                                )}
                                                {enabledDimensions.includes('session') && item.session_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                                                        {labels.session}: {item.session_name}
                                                    </span>
                                                )}
                                                {enabledDimensions.includes('class') && item.class_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20">
                                                        {labels.class}: {item.class_name}
                                                    </span>
                                                )}
                                                {enabledDimensions.includes('section') && item.section_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                        {labels.section}: {item.section_name}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-mono">
                                            <div>{Number(item.full_marks)} / {Number(item.pass_marks)}</div>
                                            {item.is_optional && (
                                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20 font-sans text-[10px]">
                                                    Optional
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3 px-3">
                                            {item.primary_teacher_name ? (
                                                <span className="text-slate-900 dark:text-slate-100 font-medium">
                                                    {item.primary_teacher_name}
                                                    {Number(item.teacher_count) > 1 ? ` (+${Number(item.teacher_count) - 1})` : ''}
                                                </span>
                                            ) : (
                                                <Link href={`/${domain}/staff-panel/teacher-assign`} className="text-primary dark:text-primary-light hover:underline">
                                                    Unassigned
                                                </Link>
                                            )}
                                        </td>
                                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                                            {Number(item.routine_count || 0)} slot{Number(item.routine_count || 0) === 1 ? '' : 's'}
                                        </td>
                                        <td className="py-3 px-3 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                {permissions.canEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary hover:bg-primary/10 cursor-pointer"
                                                        aria-label="Edit academic subject"
                                                    >
                                                        <FiEdit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteId(item.id)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary-dark hover:bg-primary/10 cursor-pointer"
                                                        aria-label="Delete academic subject"
                                                    >
                                                        <FiTrash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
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
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-lg shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {editingItem ? 'Update Academic Subject' : 'Assign Subject to Academic Scope'}
                            </h2>
                            <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-4 space-y-3">
                            {errorMsg && (
                                <div className="p-2.5 rounded bg-primary/10 border border-primary/30 text-primary-dark dark:text-primary-light text-xs">
                                    {errorMsg}
                                </div>
                            )}
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Subject</label>
                                <select
                                    required
                                    value={formData.subject_id}
                                    onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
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
                                    const isRequired = Boolean(academicConfig?.[`require_${dim}`]);
                                    return (
                                        <div key={dim}>
                                            <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                                {labels[dim] || dim} {isRequired ? <span className="text-primary">*</span> : isPrimary ? '(Primary)' : '(Optional)'}
                                            </label>
                                            <select
                                                required={isRequired}
                                                value={String(formData[key] || '')}
                                                onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                                                className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                            >
                                                <option value="">{isRequired ? `Select ${labels[dim] || dim}` : 'Not scoped'}</option>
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
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Full Marks</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={formData.full_marks}
                                        onChange={(e) => setFormData({ ...formData, full_marks: e.target.value })}
                                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Pass Marks</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={formData.pass_marks}
                                        onChange={(e) => setFormData({ ...formData, pass_marks: e.target.value })}
                                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"
                                    />
                                </div>
                            </div>

                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.is_optional}
                                    onChange={(e) => setFormData({ ...formData, is_optional: e.target.checked })}
                                    className="rounded border-slate-300 accent-primary cursor-pointer"
                                />
                                <span>Mark as optional subject for this scope</span>
                            </label>

                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-3.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer"
                                >
                                    <FiCheck className="w-3.5 h-3.5" />
                                    <span>{submitting ? 'Saving...' : 'Save Mapping'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-sm p-4 space-y-3 shadow-xl">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Remove Academic Subject</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            Removing this mapping will also remove linked teacher assignments and routine slots for this scope.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteId(null)}
                                className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className="px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer"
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
