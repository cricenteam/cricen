'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiBook, FiPlus, FiEdit2, FiTrash2, FiSearch, FiLayers, FiX, FiCheck } from 'react-icons/fi';

export default function SubjectsPage() {
    const params: any = useParams();
    const domain = params?.domain || '';
    const [subjects, setSubjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<any>(null);
    const [formData, setFormData] = useState({
        name: '',
        code: '',
        type: 'Theory',
        description: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    const fetchSubjects = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const res = await fetch(`/api/${domain}/staff/panel/subjects`);
            const data = await res.json();
            if (data.success) {
                setSubjects(data.subjects || []);
            } else {
                setErrorMsg(data.error || 'Failed to fetch subjects.');
            }
        } catch {
            setErrorMsg('Network error fetching subjects.');
        } finally {
            setLoading(false);
        }
    }, [domain]);

    useEffect(() => {
        if (domain) fetchSubjects();
    }, [domain, fetchSubjects]);

    const filteredSubjects = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return subjects.filter((s: any) => {
            const matchesSearch = !q ||
                s.name?.toLowerCase().includes(q) ||
                (s.code && s.code.toLowerCase().includes(q)) ||
                (s.description && s.description.toLowerCase().includes(q));
            const matchesType = typeFilter === 'all' || s.type === typeFilter;
            return matchesSearch && matchesType;
        });
    }, [subjects, searchTerm, typeFilter]);

    const stats = useMemo(() => ({
        total: subjects.length,
        theory: subjects.filter((s: any) => s.type === 'Theory').length,
        practical: subjects.filter((s: any) => s.type === 'Practical' || s.type === 'Both').length,
        optional: subjects.filter((s: any) => s.type === 'Optional').length,
        totalAssignments: subjects.reduce((sum: number, s: any) => sum + Number(s.assignment_count || 0), 0),
    }), [subjects]);

    const openCreateModal = () => {
        setEditingSubject(null);
        setFormData({
            name: '',
            code: '',
            type: 'Theory',
            description: '',
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const openEditModal = (sub: any) => {
        setEditingSubject(sub);
        setFormData({
            name: sub.name || '',
            code: sub.code || '',
            type: sub.type || 'Theory',
            description: sub.description || '',
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.name.trim()) {
            setErrorMsg('Subject name is required.');
            return;
        }
        try {
            setSubmitting(true);
            setErrorMsg('');
            const method = editingSubject ? 'PUT' : 'POST';
            const body = editingSubject ? { id: editingSubject.id, ...formData } : formData;
            const res = await fetch(`/api/${domain}/staff/panel/subjects`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to save subject.');
                return;
            }
            setSuccessMsg(data.message || 'Subject saved.');
            setIsModalOpen(false);
            await fetchSubjects(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Failed to save subject.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteId) return;
        try {
            setDeleting(true);
            const res = await fetch(`/api/${domain}/staff/panel/subjects?id=${deleteId}`, { method: 'DELETE' });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to delete subject.');
                return;
            }
            setDeleteId(null);
            setSuccessMsg(data.message || 'Subject deleted.');
            await fetchSubjects(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Network error deleting subject.');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
                        <FiBook className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                        <span>Subject Catalog</span>
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Manage core courses and subjects independently before assigning them to classes, sessions, or departments.
                    </p>
                </div>
                <div className="flex items-center gap-2.5">
                    <Link
                        href={`/${domain}/staff-panel/class-subject`}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
                    >
                        <FiLayers className="w-4 h-4 text-indigo-500" />
                        <span>Academic Subjects</span>
                    </Link>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
                    >
                        <FiPlus className="w-4 h-4" />
                        <span>Add Subject</span>
                    </button>
                </div>
            </div>

            {successMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-sm flex items-center justify-between">
                    <span>{successMsg}</span>
                    <button type="button" onClick={() => setSuccessMsg('')} className="p-1 hover:opacity-75"><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {errorMsg && !isModalOpen && (
                <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex items-center justify-between">
                    <span>{errorMsg}</span>
                    <button type="button" onClick={() => setErrorMsg('')} className="p-1 hover:opacity-75"><FiX className="w-4 h-4" /></button>
                </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800">
                    <div className="text-xs text-gray-500 dark:text-gray-400">Total Subjects</div>
                    <div className="text-2xl font-semibold text-gray-900 dark:text-white mt-1">{stats.total}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800">
                    <div className="text-xs text-gray-500 dark:text-gray-400">Theory</div>
                    <div className="text-2xl font-semibold text-indigo-600 dark:text-indigo-400 mt-1">{stats.theory}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800">
                    <div className="text-xs text-gray-500 dark:text-gray-400">Practical / Both</div>
                    <div className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1">{stats.practical}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800">
                    <div className="text-xs text-gray-500 dark:text-gray-400">Optional</div>
                    <div className="text-2xl font-semibold text-amber-600 dark:text-amber-400 mt-1">{stats.optional}</div>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800">
                    <div className="text-xs text-gray-500 dark:text-gray-400">Scope Mappings</div>
                    <div className="text-2xl font-semibold text-gray-900 dark:text-white mt-1">{stats.totalAssignments}</div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 bg-white dark:bg-zinc-900 p-4 rounded-xl border border-gray-200 dark:border-zinc-800">
                <div className="relative flex-1">
                    <FiSearch className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        aria-label="Search subjects"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                </div>
                <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    aria-label="Filter by subject type"
                    className="px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                    <option value="all">All Types</option>
                    <option value="Theory">Theory</option>
                    <option value="Practical">Practical</option>
                    <option value="Both">Both</option>
                    <option value="Optional">Optional</option>
                </select>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-sm text-gray-500 dark:text-gray-400">Loading subject catalog...</div>
                ) : filteredSubjects.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                        <p className="text-sm text-gray-500 dark:text-gray-400">No subjects match your current filters.</p>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                        >
                            <FiPlus className="w-4 h-4" />
                            <span>Create First Subject</span>
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/50 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    <th className="py-3 px-4">Subject</th>
                                    <th className="py-3 px-4">Code</th>
                                    <th className="py-3 px-4">Type</th>
                                    <th className="py-3 px-4">Assigned Scopes</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-sm">
                                {filteredSubjects.map((sub: any) => (
                                    <tr key={sub.id} className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                                        <td className="py-3.5 px-4">
                                            <div className="font-medium text-gray-900 dark:text-white">{sub.name}</div>
                                            {sub.description && (
                                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">{sub.description}</div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-zinc-700">
                                                {sub.code}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                                sub.type === 'Optional'
                                                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                                    : sub.type === 'Practical' || sub.type === 'Both'
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                                    : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                                            }`}>
                                                {sub.type}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <Link
                                                href={`/${domain}/staff-panel/class-subject`}
                                                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                            >
                                                {Number(sub.assignment_count || 0)} scope{Number(sub.assignment_count || 0) === 1 ? '' : 's'}
                                            </Link>
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(sub)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                                                    aria-label="Edit subject"
                                                >
                                                    <FiEdit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteId(sub.id)}
                                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                                    aria-label="Delete subject"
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
                                {editingSubject ? 'Edit Subject' : 'Create Subject'}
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
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Subject Name</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Subject Code</label>
                                    <input
                                        type="text"
                                        value={formData.code}
                                        onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Type</label>
                                    <select
                                        value={formData.type}
                                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="Theory">Theory</option>
                                        <option value="Practical">Practical</option>
                                        <option value="Both">Both</option>
                                        <option value="Optional">Optional</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                                <textarea
                                    rows={3}
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-zinc-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
                                >
                                    <FiCheck className="w-4 h-4" />
                                    <span>{submitting ? 'Saving...' : 'Save Subject'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-sm p-5 space-y-4 shadow-xl">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Delete Subject</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                            Deleting this subject will also remove its academic scope mappings, teacher assignments, and routine slots.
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
                                {deleting ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
