'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiAward, FiPlus, FiEdit2, FiTrash2, FiSearch, FiX, FiCheck, FiUsers, FiRefreshCw } from 'react-icons/fi';

export default function AcademicHeadsPage() {
    const params: any = useParams();
    const domain = params?.domain || '';

    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [locked, setLocked] = useState<boolean>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [heads, setHeads] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [filters, setFilters] = useState({
        department_id: '',
        class_id: '',
        section_id: '',
        search: '',
    });

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [formData, setFormData] = useState({
        teacher_id: '',
        department_id: '',
        class_id: '',
        section_id: '',
    });

    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    const fetchData = useCallback(async (silent = false) => {
        if (!domain) return;
        try {
            if (!silent) setLoading(true);
            const res = await fetch(`/api/${domain}/staff/panel/dept-heads`);
            const data = await res.json();
            if (data.success) {
                setAcademicConfig(data.academicConfig || null);
                setEnabledDimensions(data.enabledDimensions || []);
                if (data.locked !== undefined) setLocked(Boolean(data.locked));
                if (data.permissions) setPermissions(data.permissions);
                setHeads(data.academic_heads || data.dept_heads || []);
                setDepartments(data.available_departments || data.departments || []);
                setClasses(data.available_classes || data.classes || []);
                setSections(data.available_sections || data.sections || []);
                setTeachers(data.available_teachers || data.teachers || []);
            } else {
                if (data.locked) setLocked(true);
                setErrorMsg(data.error || 'Failed to load academic heads.');
            }
        } catch {
            setErrorMsg('Network error loading academic heads.');
        } finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const labels = academicConfig?.labels || {
        department: 'Department',
        class: 'Class',
        section: 'Section',
    };

    const filteredHeads = useMemo(() => {
        const q = filters.search.trim().toLowerCase();
        return heads.filter((item: any) => {
            if (filters.department_id && String(item.department_id || '') !== filters.department_id) return false;
            if (filters.class_id && String(item.class_id || '') !== filters.class_id) return false;
            if (filters.section_id && String(item.section_id || '') !== filters.section_id) return false;
            if (!q) return true;
            return (
                item.teacher_name?.toLowerCase().includes(q) ||
                item.teacher_email?.toLowerCase().includes(q) ||
                item.designation?.toLowerCase().includes(q) ||
                item.department_name?.toLowerCase().includes(q) ||
                item.class_name?.toLowerCase().includes(q) ||
                item.section_name?.toLowerCase().includes(q)
            );
        });
    }, [heads, filters]);

    const openCreateModal = () => {
        setEditingItem(null);
        setFormData({
            teacher_id: teachers[0]?.id ? String(teachers[0].id) : '',
            department_id: filters.department_id || '',
            class_id: filters.class_id || '',
            section_id: filters.section_id || '',
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const openEditModal = (item: any) => {
        setEditingItem(item);
        setFormData({
            teacher_id: String(item.teacher_id || ''),
            department_id: item.department_id ? String(item.department_id) : '',
            class_id: item.class_id ? String(item.class_id) : '',
            section_id: item.section_id ? String(item.section_id) : '',
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.teacher_id) {
            setErrorMsg('Please select a teacher.');
            return;
        }
        if (!formData.department_id && !formData.class_id && !formData.section_id) {
            setErrorMsg('Please select at least one scope (Department, Class, or Section).');
            return;
        }
        try {
            setSubmitting(true);
            setErrorMsg('');
            const method = editingItem ? 'PUT' : 'POST';
            const body = editingItem ? { id: editingItem.id, ...formData } : formData;
            const res = await fetch(`/api/${domain}/staff/panel/dept-heads`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to save academic head.');
                return;
            }
            setSuccessMsg(data.message || 'Academic head saved.');
            setIsModalOpen(false);
            await fetchData(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Network error saving academic head.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteId) return;
        try {
            setDeleting(true);
            const res = await fetch(`/api/${domain}/staff/panel/dept-heads?id=${deleteId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to remove academic head.');
                return;
            }
            setDeleteId(null);
            setSuccessMsg(data.message || 'Academic head removed.');
            await fetchData(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Network error removing academic head.');
        } finally {
            setDeleting(false);
        }
    };

    const getDimensionOptions = (dim: string) => {
        if (dim === 'department') return departments;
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

    if (locked || (academicConfig && enabledDimensions.length === 0)) {
        return (
            <div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 text-center space-y-3 shadow-2xs">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Academic Heads Unavailable</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    At least one structural dimension ({labels.department || 'Department'}, {labels.class || 'Class'}, or {labels.section || 'Section'}) must be enabled in Education System settings.
                </p>
                <Link href={`/${domain}/staff-panel/system`} className="inline-flex items-center px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white">
                    Configure Education System
                </Link>
            </div>
        );
    }

    return (
        <div className="w-full space-y-4">
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiAward className="w-4 h-4 text-primary" />
                        <span>Academic Heads</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Link faculty members as designated heads for enabled academic scopes.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href={`/${domain}/staff-panel/teacher-list`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <FiUsers className="w-3.5 h-3.5 text-primary" />
                        <span>Faculty Directory</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => fetchData(false)}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label="Refresh academic heads"
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    {permissions.canCreate && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs cursor-pointer"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>Assign Academic Head</span>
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

            <div className="bg-white dark:bg-slate-900 p-3.5 rounded border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-2xs">
                <div className="relative">
                    <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        aria-label="Search academic heads"
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                    />
                </div>
                {enabledDimensions.map((dim) => {
                    const key = `${dim}_id` as keyof typeof filters;
                    const options = getDimensionOptions(dim);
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
                ) : filteredHeads.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                        <p className="text-xs text-slate-500 dark:text-slate-400">No academic heads assigned yet.</p>
                        {permissions.canCreate && (
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary text-white hover:bg-primary-dark cursor-pointer"
                            >
                                <FiPlus className="w-3.5 h-3.5" />
                                <span>Assign First Academic Head</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/60 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Teacher</th>
                                    <th className="py-2.5 px-3">Designation</th>
                                    <th className="py-2.5 px-3">Head Scope</th>
                                    <th className="py-2.5 px-3">Contact</th>
                                    <th className="py-2.5 px-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredHeads.map((item: any) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                        <td className="py-3 px-3">
                                            <div className="flex items-center gap-2.5">
                                                {item.image ? (
                                                    <img src={item.image} alt={item.teacher_name} className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700" />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center text-xs font-medium border border-primary/20">
                                                        {item.teacher_name?.charAt(0) || 'H'}
                                                    </div>
                                                )}
                                                <div className="font-medium text-slate-900 dark:text-white">{item.teacher_name}</div>
                                            </div>
                                        </td>
                                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                                            {item.designation || 'Faculty Member'}
                                        </td>
                                        <td className="py-3 px-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                {enabledDimensions.includes('department') && item.department_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                                                        {labels.department}: {item.department_name}
                                                    </span>
                                                )}
                                                {enabledDimensions.includes('class') && item.class_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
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
                                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                                            <div>{item.email}</div>
                                            {item.phone && <div>{item.phone}</div>}
                                        </td>
                                        <td className="py-3 px-3 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                {permissions.canEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary hover:bg-primary/10 cursor-pointer"
                                                        aria-label="Edit academic head"
                                                    >
                                                        <FiEdit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteId(item.id)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary-dark hover:bg-primary/10 cursor-pointer"
                                                        aria-label="Remove academic head"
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
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {editingItem ? 'Update Academic Head' : 'Assign Academic Head'}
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
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Teacher</label>
                                <select
                                    required
                                    value={formData.teacher_id}
                                    onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">Select Teacher</option>
                                    {teachers.map((t: any) => (
                                        <option key={t.id} value={String(t.id)}>
                                            {t.name}{t.designation ? ` (${t.designation})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {enabledDimensions.map((dim) => {
                                const key = `${dim}_id` as keyof typeof formData;
                                const options = getDimensionOptions(dim);
                                return (
                                    <div key={dim}>
                                        <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                            {labels[dim] || dim} (Optional)
                                        </label>
                                        <select
                                            value={String(formData[key] || '')}
                                            onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                                            className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                        >
                                            <option value="">Not scoped</option>
                                            {options.map((opt: any) => (
                                                <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                );
                            })}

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
                                    <span>{submitting ? 'Saving...' : 'Save Academic Head'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-sm p-4 space-y-3 shadow-xl">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Remove Academic Head</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">Are you sure you want to unassign this academic head?</p>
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
