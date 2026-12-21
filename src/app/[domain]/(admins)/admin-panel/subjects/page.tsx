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
            const res = await fetch(`/api/${domain}/admin-panel/subjects`);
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
            const res = await fetch(`/api/${domain}/admin-panel/subjects`, {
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
            const res = await fetch(`/api/${domain}/admin-panel/subjects?id=${deleteId}`, { method: 'DELETE' });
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
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                <div>
                    <h1 className="text-base font-semibold text-fg flex items-center gap-2">
                        <FiBook className="w-4 h-4 text-primary" />
                        <span>{t("Subject Catalog")}</span>
                    </h1>
                    <p className="text-xs text-fg-subtle mt-0.5">
                        {t("Manage core courses and subjects independently before assigning them to academic scopes.")}</p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href={`/${domain}/admin-panel/academic-subject`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-border bg-surface text-fg-muted text-fg hover:bg-surface-muted hover:bg-surface-hover transition-colors"
                    >
                        <FiLayers className="w-3.5 h-3.5 text-primary" />
                        <span>{t("Academic Subjects")}</span>
                    </Link>
                    {permissions.canCreate && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer"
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
                <div className="p-3.5 rounded bg-surface border border-border">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-fg-subtle">{t("Total Subjects")}</div>
                    <div className="text-xl font-semibold text-fg font-mono mt-1">{stats.total}</div>
                </div>
                <div className="p-3.5 rounded bg-surface border border-border">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-fg-subtle">{t("Theory")}</div>
                    <div className="text-xl font-semibold text-primary dark:text-primary-light font-mono mt-1">{stats.theory}</div>
                </div>
                <div className="p-3.5 rounded bg-surface border border-border">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-fg-subtle">{t("Practical / Both")}</div>
                    <div className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono mt-1">{stats.practical}</div>
                </div>
                <div className="p-3.5 rounded bg-surface border border-border">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-fg-subtle">{t("Optional")}</div>
                    <div className="text-xl font-semibold text-primary-dark dark:text-primary-light font-mono mt-1">{stats.optional}</div>
                </div>
                <div className="p-3.5 rounded bg-surface border border-border">
                    <div className="text-[10px] uppercase font-semibold tracking-wider text-fg-subtle">{t("Scope Mappings")}</div>
                    <div className="text-xl font-semibold text-fg font-mono mt-1">{stats.totalAssignments}</div>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 bg-surface p-3.5 rounded border border-border">
                <div className="relative flex-1">
                    <FiSearch className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        aria-label={t("Search subjects")}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                    />
                </div>
                <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    aria-label={t("Filter by subject type")}
                    className="px-2.5 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer"
                >
                    <option value="all">{t("All Types")}</option>
                    <option value="Theory">{t("Theory")}</option>
                    <option value="Practical">{t("Practical")}</option>
                    <option value="Both">{t("Both")}</option>
                    <option value="Optional">{t("Optional")}</option>
                </select>
            </div>

            <div className="bg-surface rounded border border-border overflow-hidden">
                {loading ? (
                    <div className="p-10 flex justify-center"><div className="loader loader-sm" /></div>
                ) : filteredSubjects.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                        <p className="text-xs text-fg-subtle">{t("No subjects match your current filters.")}</p>
                        {permissions.canCreate && (
                            <button
                                type="button"
                                onClick={openCreateModal}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary text-light hover:bg-primary-dark cursor-pointer"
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
                                <tr className="border-b border-border bg-bg-subtle bg-surface-hover text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                                    <th className="py-2.5 px-3">{t("Subject")}</th>
                                    <th className="py-2.5 px-3">{t("Code")}</th>
                                    <th className="py-2.5 px-3">{t("Type")}</th>
                                    <th className="py-2.5 px-3">{t("Assigned Scopes")}</th>
                                    <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filteredSubjects.map((sub: any) => (
                                    <tr key={sub.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                                        <td className="py-3 px-3">
                                            <div className="font-medium text-fg">{sub.name}</div>
                                            {sub.description && (
                                                <div className="text-[11px] text-fg-subtle mt-0.5 line-clamp-1">{sub.description}</div>
                                            )}
                                        </td>
                                        <td className="py-3 px-3">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono bg-surface-muted bg-surface-hover text-fg-muted border border-border">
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
                                                href={`/${domain}/admin-panel/academic-subject`}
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
                                                        className="p-1.5 rounded text-fg-subtle hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                                                        aria-label={t("Edit subject")}
                                                    >
                                                        <FiEdit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteId(sub.id)}
                                                        className="p-1.5 rounded text-fg-subtle hover:text-primary-dark hover:bg-primary/10 transition-colors cursor-pointer"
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
                <div className="fixed inset-0 z-50 bg-dark/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-surface rounded border border-border w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                            <h2 className="text-sm font-semibold text-fg">
                                {editingSubject ? 'Edit Subject' : 'Create Subject'}
                            </h2>
                            <button type="button" onClick={() => setIsModalOpen(false)} className="text-fg-subtle hover:text-fg-muted cursor-pointer">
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
                                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t("Subject Name")}</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-fg-muted mb-1">{t("Subject Code")}</label>
                                    <input
                                        type="text"
                                        value={formData.code}
                                        onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-fg-muted mb-1">{t("Type")}</label>
                                    <select
                                        value={formData.type}
                                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                        className="w-full px-2.5 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer"
                                    >
                                        <option value="Theory">{t("Theory")}</option>
                                        <option value="Practical">{t("Practical")}</option>
                                        <option value="Both">{t("Both")}</option>
                                        <option value="Optional">{t("Optional")}</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t("Description")}</label>
                                <textarea
                                    rows={3}
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-border">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-3.5 py-1.5 text-xs rounded border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer"
                                >
                                    {t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light disabled:opacity-50 cursor-pointer"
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
                <div className="fixed inset-0 z-50 bg-dark/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-surface rounded border border-border w-full max-w-sm p-4 space-y-3">
                        <h3 className="text-sm font-semibold text-fg">{t("Delete Subject")}</h3>
                        <p className="text-xs text-fg-muted text-fg-subtle">
                            {t("Deleting this subject will also remove its academic scope mappings, teacher assignments, and routine slots.")}</p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteId(null)}
                                className="px-3 py-1.5 text-xs rounded border border-border text-fg-muted cursor-pointer"
                            >
                                {t("Cancel")}</button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className="px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light disabled:opacity-50 cursor-pointer"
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
