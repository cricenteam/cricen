'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiBook, FiPlus, FiEdit2, FiTrash2, FiSearch, FiLayers, FiX, FiCheck } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function SubjectsPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [subjects, setSubjects] = useState<any[]>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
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
                if (data.permissions) setPermissions(data.permissions);
            } else {
                setErrorMsg(data.error || 'Failed to fetch subjects.');
            }
        } catch {
            setErrorMsg('Network error fetching subjects.');
        } finally {
            setHasFetched(true);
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
                        <FiBook className="w-4 h-4 text-primary" />
                        <span>{t("Subject Catalog")}</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t("Manage core courses and subjects independently before assigning them to academic scopes.")}</p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href={`/${domain}/staff-panel/academic-subject`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <FiLayers className="w-3.5 h-3.5 text-primary" />
                        <span>{t("Academic Subjects")}</span>
                    </Link>
                    {permissions.canCreate && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs transition-colors cursor-pointer"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>{t("Add Subject")}</span>
                        </button>
                    )}
                </div>
            </div>

            {successMsg && (
                <div className="p-3 rounded bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light text-xs flex items-center justify-between">
                    <span>{successMsg}</span>
                    <button type="button" onClick={() => setSuccessMsg('')} className="p-1 hover:opacity-75"><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {errorMsg && !isModalOpen && (
                <div className="p-3 rounded bg-primary/10 border border-primary/30 text-primary-dark dark:text-primary-light text-xs flex items-center justify-between">
                    <span>{errorMsg}</span>
                    <button type="button" onClick={() => setErrorMsg('')} className="p-1 hover:opacity-75"><FiX className="w-4 h-4" /></button>
                </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 dark:text-slate-500">{t("Total Subjects")}</div>
                    <div className="text-xl font-semibold text-slate-900 dark:text-white font-mono mt-1">{stats.total}</div>
                </div>
                <div className="p-3.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 dark:text-slate-500">{t("Theory")}</div>
                    <div className="text-xl font-semibold text-primary dark:text-primary-light font-mono mt-1">{stats.theory}</div>
                </div>
                <div className="p-3.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 dark:text-slate-500">{t("Practical / Both")}</div>
                    <div className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono mt-1">{stats.practical}</div>
                </div>
                <div className="p-3.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 dark:text-slate-500">{t("Optional")}</div>
                    <div className="text-xl font-semibold text-primary-dark dark:text-primary-light font-mono mt-1">{stats.optional}</div>
                </div>
                <div className="p-3.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-slate-400 dark:text-slate-500">{t("Scope Mappings")}</div>
                    <div className="text-xl font-semibold text-slate-900 dark:text-white font-mono mt-1">{stats.totalAssignments}</div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 bg-white dark:bg-slate-900 p-3.5 rounded border border-slate-200 dark:border-slate-800 shadow-2xs">
                <div className="relative flex-1">
                    <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        aria-label={t("Search subjects")}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                    />
                </div>
                <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    aria-label={t("Filter by subject type")}
                    className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer"
                >
                    <option value="all">{t("All Types")}</option>
                    <option value="Theory">{t("Theory")}</option>
                    <option value="Practical">{t("Practical")}</option>
                    <option value="Both">{t("Both")}</option>
                    <option value="Optional">{t("Optional")}</option>
                </select>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
                {loading ? (
                    <div className="p-10 flex justify-center"><div className="loader loader-sm" /></div>
                ) : filteredSubjects.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                        <p className="text-xs text-slate-500 dark:text-slate-400">{t("No subjects match your current filters.")}</p>
                        {permissions.canCreate && (
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary text-white hover:bg-primary-dark cursor-pointer"
                            >
                                <FiPlus className="w-3.5 h-3.5" />
                                <span>{t("Create First Subject")}</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/60 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">{t("Subject")}</th>
                                    <th className="py-2.5 px-3">{t("Code")}</th>
                                    <th className="py-2.5 px-3">{t("Type")}</th>
                                    <th className="py-2.5 px-3">{t("Assigned Scopes")}</th>
                                    <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredSubjects.map((sub: any) => (
                                    <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-3 px-3">
                                            <div className="font-medium text-slate-900 dark:text-white">{sub.name}</div>
                                            {sub.description && (
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{sub.description}</div>
                                            )}
                                        </td>
                                        <td className="py-3 px-3">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                {sub.code}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                                                sub.type === 'Optional'
                                                    ? 'bg-primary/10 text-primary-dark dark:text-primary-light border-primary/20'
                                                    : sub.type === 'Practical' || sub.type === 'Both'
                                                    ? 'bg-secondary/10 text-secondary dark:text-secondary-light border-secondary/20'
                                                    : 'bg-primary/10 text-primary dark:text-primary-light border-primary/20'
                                            }`}>
                                                {sub.type}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3">
                                            <Link
                                                href={`/${domain}/staff-panel/academic-subject`}
                                                className="text-xs font-medium text-primary dark:text-primary-light hover:underline"
                                            >
                                                {Number(sub.assignment_count || 0)} {t("scope")}{Number(sub.assignment_count || 0) === 1 ? '' : 's'}
                                            </Link>
                                        </td>
                                        <td className="py-3 px-3 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                {permissions.canEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(sub)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                                                        aria-label={t("Edit subject")}
                                                    >
                                                        <FiEdit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteId(sub.id)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary-dark hover:bg-primary/10 transition-colors cursor-pointer"
                                                        aria-label={t("Delete subject")}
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
                                {editingSubject ? 'Edit Subject' : 'Create Subject'}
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
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Subject Name")}</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Subject Code")}</label>
                                    <input
                                        type="text"
                                        value={formData.code}
                                        onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Type")}</label>
                                    <select
                                        value={formData.type}
                                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer"
                                    >
                                        <option value="Theory">{t("Theory")}</option>
                                        <option value="Practical">{t("Practical")}</option>
                                        <option value="Both">{t("Both")}</option>
                                        <option value="Optional">{t("Optional")}</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Description")}</label>
                                <textarea
                                    rows={3}
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-3.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                    {t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer"
                                >
                                    <FiCheck className="w-3.5 h-3.5" />
                                    <span>{submitting ? 'Saving...' : 'Save Subject'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-sm p-4 space-y-3 shadow-xl">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Delete Subject")}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            {t("Deleting this subject will also remove its academic scope mappings, teacher assignments, and routine slots.")}</p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteId(null)}
                                className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                                {t("Cancel")}</button>
                            <button
                                type="button"
                                onClick={handleDelete}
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
