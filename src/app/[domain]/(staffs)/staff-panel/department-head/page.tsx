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
                setHeads(data.academic_heads || data.dept_heads || []);
                setDepartments(data.available_departments || data.departments || []);
                setClasses(data.available_classes || data.classes || []);
                setSections(data.available_sections || data.sections || []);
                setTeachers(data.available_teachers || data.teachers || []);
            } else {
                setErrorMsg(data.error || 'Failed to load academic heads.');
            }
        } catch {
            setErrorMsg('Network error loading academic heads.');
        } finally {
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

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
                        <FiAward className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                        <span>Academic Heads</span>
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Link faculty members as designated heads of Departments, Classes, or Sections.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href={`/${domain}/staff-panel/teacher-list`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800"
                    >
                        <FiUsers className="w-4 h-4 text-indigo-500" />
                        <span>Faculty Directory</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => fetchData(false)}
                        className="p-2 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-600 dark:text-gray-300 hover:bg-gray-50"
                        aria-label="Refresh academic heads"
                    >
                        <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                    >
                        <FiPlus className="w-4 h-4" />
                        <span>Assign Academic Head</span>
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

            <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl border border-gray-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                    <FiSearch className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        aria-label="Search academic heads"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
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
                    <div className="p-12 text-center text-sm text-gray-500">Loading academic heads...</div>
                ) : filteredHeads.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                        <p className="text-sm text-gray-500 dark:text-gray-400">No academic heads assigned yet.</p>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                        >
                            <FiPlus className="w-4 h-4" />
                            <span>Assign First Academic Head</span>
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/50 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    <th className="py-3 px-4">Teacher</th>
                                    <th className="py-3 px-4">Designation</th>
                                    <th className="py-3 px-4">Head Scope</th>
                                    <th className="py-3 px-4">Contact</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-sm">
                                {filteredHeads.map((item: any) => (
                                    <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40">
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-3">
                                                {item.image ? (
                                                    <img src={item.image} alt={item.teacher_name} className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-zinc-700" />
                                                ) : (
                                                    <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xs font-medium">
                                                        {item.teacher_name?.charAt(0) || 'H'}
                                                    </div>
                                                )}
                                                <div className="font-medium text-gray-900 dark:text-white">{item.teacher_name}</div>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-700 dark:text-gray-300">
                                            {item.designation || 'Faculty Member'}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex flex-wrap gap-1.5">
                                                {item.department_name && (
                                                    <span className="px-2 py-0.5 rounded-md text-xs bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300">
                                                        {labels.department}: {item.department_name}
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
                                        <td className="py-3.5 px-4 text-xs text-gray-500 dark:text-gray-400">
                                            <div>{item.email}</div>
                                            {item.phone && <div>{item.phone}</div>}
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(item)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                                    aria-label="Edit academic head"
                                                >
                                                    <FiEdit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteId(item.id)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                                    aria-label="Remove academic head"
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
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-md shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-zinc-800">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                                {editingItem ? 'Update Academic Head' : 'Assign Academic Head'}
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
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Teacher</label>
                                <select
                                    required
                                    value={formData.teacher_id}
                                    onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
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
                                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                            {labels[dim] || dim} (Optional)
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
                                    <span>{submitting ? 'Saving...' : 'Save Academic Head'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-sm p-5 space-y-4 shadow-xl">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Remove Academic Head</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Are you sure you want to unassign this academic head?</p>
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
