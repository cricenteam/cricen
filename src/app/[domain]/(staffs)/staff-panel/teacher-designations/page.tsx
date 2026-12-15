'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiAward, FiPlus, FiEdit2, FiTrash2, FiSearch, FiCheckCircle, FiXCircle, FiRefreshCw, FiCheck, FiX, FiUsers, FiLayers } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherDesignationsPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const { slug } = useTenantWebsite();
    const domain = params?.domain || slug || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const [designations, setDesignations] = useState<any[]>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState(false);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
    const [editingId, setEditingId] = useState<any>(null);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        display_order: 0,
        is_active: true,
    });
    const [saving, setSaving] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<any>(null);
    const [deleting, setDeleting] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [toastError, setToastError] = useState<string | null>(null);

    const showToast = useCallback((msg: string, isErr = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        } else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 3000);
        }
    }, []);

    const fetchDesignations = useCallback(async (silent = false) => {
        if (!domain) return;
        try {
            if (!silent) setLoading(true);
            const res = await fetch(`${apiBase}/staff/panel/teacher/designations`);
            const data = await res.json();
            if (data.success) {
                setDesignations(data.designations || []);
                if (data.permissions) setPermissions(data.permissions);
            } else {
                showToast(data.error || 'Failed to load designations.', true);
            }
        } catch {
            showToast('Error connecting to server.', true);
        } finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain, apiBase, showToast]);

    useEffect(() => {
        fetchDesignations();
    }, [fetchDesignations]);

    const handleOpenCreate = () => {
        setModalMode('create');
        setEditingId(null);
        setFormData({
            title: '',
            description: '',
            display_order: designations.length + 1,
            is_active: true,
        });
        setIsModalOpen(true);
    };

    const handleOpenEdit = (des: any) => {
        setModalMode('edit');
        setEditingId(des.id);
        setFormData({
            title: des.title || '',
            description: des.description || '',
            display_order: des.display_order ?? 0,
            is_active: Boolean(des.is_active),
        });
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.title.trim()) {
            showToast('Designation title is required.', true);
            return;
        }
        try {
            setSaving(true);
            const url = `${apiBase}/staff/panel/teacher/designations`;
            const method = modalMode === 'create' ? 'POST' : 'PUT';
            const payload = modalMode === 'create' ? formData : { ...formData, id: editingId };
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || `Designation ${modalMode === 'create' ? 'created' : 'updated'} successfully.`);
                setIsModalOpen(false);
                await fetchDesignations(true);
            } else {
                showToast(data.error || 'Operation failed.', true);
            }
        } catch {
            showToast('Error saving designation.', true);
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = (des: any) => {
        setItemToDelete(des);
        setDeleteModalOpen(true);
    };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        try {
            setDeleting(true);
            const res = await fetch(`${apiBase}/staff/panel/teacher/designations?id=${itemToDelete.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Designation deleted.');
                setDeleteModalOpen(false);
                setItemToDelete(null);
                await fetchDesignations(true);
            } else {
                showToast(data.error || 'Failed to delete designation.', true);
            }
        } catch {
            showToast('Error deleting designation.', true);
        } finally {
            setDeleting(false);
        }
    };

    const filteredList = designations.filter((d: any) => {
        const matchesSearch = !searchTerm ||
            d.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (d.description && d.description.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesStatus = selectedStatus === 'all' ||
            (selectedStatus === 'active' && d.is_active) ||
            (selectedStatus === 'inactive' && !d.is_active);
        return matchesSearch && matchesStatus;
    });

    const totalTeachersAssigned = designations.reduce((acc: number, curr: any) => acc + (Number(curr.teacher_count) || 0), 0);
    const activeCount = designations.filter((d: any) => d.is_active).length;
    const inactiveCount = designations.length - activeCount;

    if (loading && !hasFetched) {
        return (
            <div className="w-full min-h-[50vh] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-4">
            {toastMessage && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-secondary text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium">
                    <FiCheck className="w-4 h-4" />
                    <span>{toastMessage}</span>
                </div>
            )}
            {toastError && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-primary text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium">
                    <FiX className="w-4 h-4" />
                    <span>{toastError}</span>
                </div>
            )}

            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiAward className="w-4 h-4 text-primary dark:text-primary-light" />
                        <span>{t("Teacher Designations & Ranks")}</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t("Manage faculty hierarchy titles, ordering, and rank availability.")}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={() => fetchDesignations(false)} className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded border border-slate-300 dark:border-slate-700 transition cursor-pointer" title={t("Refresh")}>
                        <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    {permissions.canCreate && (
                        <button type="button" onClick={handleOpenCreate} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer">
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>{t("Add Designation")}</span>
                        </button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Designations")}</p>
                        <FiLayers className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{designations.length}</span>
                        <span className="text-[10px] font-medium text-slate-500">{t("Configured")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active Status")}</p>
                        <FiCheckCircle className="w-3.5 h-3.5 text-secondary dark:text-secondary-light" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">{activeCount}</span>
                        <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Available")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Inactive")}</p>
                        <FiXCircle className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-semibold text-slate-600 dark:text-slate-400 font-mono">{inactiveCount}</span>
                        <span className="text-[10px] font-medium text-slate-500">{t("Disabled")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Teachers Assigned")}</p>
                        <FiUsers className="w-3.5 h-3.5 text-primary dark:text-primary-light" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">{totalTeachersAssigned}</span>
                        <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Faculty Members")}</span>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-1 max-w-md">
                        <div className="relative w-full">
                            <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                            <input
                                type="text"
                                placeholder={t("Search designations...")}
                                aria-label={t("Search designations by title or description")}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary transition"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer">
                            <option value="all">{t("All Status")}</option>
                            <option value="active">{t("Active Only")}</option>
                            <option value="inactive">{t("Inactive Only")}</option>
                        </select>
                    </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                            <tr>
                                <th className="px-3 py-2 w-14">{t("Order")}</th>
                                <th className="px-3 py-2">{t("Designation Title")}</th>
                                <th className="px-3 py-2">{t("Description")}</th>
                                <th className="px-3 py-2 text-center w-28">{t("Assigned Faculty")}</th>
                                <th className="px-3 py-2 text-center w-24">{t("Status")}</th>
                                <th className="px-3 py-2 text-right w-24">{t("Actions")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                            {loading && designations.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-10 text-center">
                                        <div className="flex justify-center items-center">
                                            <div className="loader loader-sm" />
                                        </div>
                                    </td>
                                </tr>
                            ) : filteredList.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                                        <FiAward className="w-6 h-6 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                                        <p className="font-medium text-slate-600 dark:text-slate-400">{t("No designations found")}</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredList.map((row: any) => (
                                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500 font-semibold">
                                            #{row.display_order ?? 0}
                                        </td>
                                        <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                                            {row.title}
                                        </td>
                                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                                            {row.description || <span className="text-slate-400 italic">{t("None")}</span>}
                                        </td>
                                        <td className="px-3 py-2 text-center">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/25">
                                                {row.teacher_count || 0} {t("teachers")}</span>
                                        </td>
                                        <td className="px-3 py-2 text-center">
                                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border ${row.is_active
                                                ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border-secondary/30'
                                                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                                                {row.is_active ? 'Active' : 'Disabled'}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 text-right space-x-1">
                                            {permissions.canEdit && (
                                                <button type="button" onClick={() => handleOpenEdit(row)} className="p-1 rounded text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={t("Edit Designation")}>
                                                    <FiEdit2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                            {permissions.canDelete && (
                                                <button type="button" onClick={() => confirmDelete(row)} className="p-1 rounded text-primary dark:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={t("Delete Designation")}>
                                                    <FiTrash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span>{t("Showing")}{' '}{filteredList.length} {t("of")}{' '}{designations.length} {t("total designations")}</span>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xl w-full max-w-md p-5 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                <FiAward className="w-4 h-4 text-primary" />
                                <span>{modalMode === 'create' ? 'Create New Designation' : 'Edit Designation'}</span>
                            </h3>
                            <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {t("Designation Title")}{' '}<span className="text-primary">*</span>
                                </label>
                                <input type="text" required aria-label={t("Designation Title")} value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Description / Responsibilities (Optional)
                                </label>
                                <textarea rows={3} aria-label={t("Description / Responsibilities")} value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary resize-none" />
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-1">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {t("Display Order")}</label>
                                    <input type="number" min="0" value={formData.display_order} onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value, 10) || 0 })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
                                    <p className="text-[10px] text-slate-400 mt-0.5">{t("Lower numbers appear first")}</p>
                                </div>

                                <div className="flex flex-col justify-center pt-2">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} className="rounded accent-primary w-4 h-4 cursor-pointer" />
                                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{t("Active Status")}</span>
                                    </label>
                                    <p className="text-[10px] text-slate-400 mt-0.5 ml-6">{t("Available in dropdowns")}</p>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                                    {t("Cancel")}</button>
                                <button type="submit" disabled={saving} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white disabled:opacity-50 transition min-w-[130px] flex items-center justify-center cursor-pointer">
                                    {saving ? (<div className="loader loader-sm loader-white" />) : modalMode === 'create' ? 'Create Designation' : 'Update Designation'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteModalOpen && itemToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xl w-full max-w-sm p-5 space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary dark:text-primary-light shrink-0">
                                <FiTrash2 className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Delete Designation?")}</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {t("Are you sure you want to remove")}{" \""}{itemToDelete.title}&quot;?
                                </p>
                            </div>
                        </div>

                        {itemToDelete.teacher_count > 0 && (
                            <div className="p-2.5 rounded bg-primary/10 border border-primary/30 text-primary-dark dark:text-primary-light text-xs">
                                {t("Action blocked")}{":"}{' '}<strong>{itemToDelete.teacher_count}</strong> teacher(s) are currently assigned to this mandatory designation. Reassign them before deleting.
                            </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button type="button" onClick={() => setDeleteModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                                {t("Cancel")}</button>
                            <button type="button" onClick={handleDelete} disabled={deleting || itemToDelete.teacher_count > 0} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white disabled:opacity-50 transition cursor-pointer">
                                {deleting ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
