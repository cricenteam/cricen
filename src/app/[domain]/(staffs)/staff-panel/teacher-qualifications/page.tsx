'use client';
import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FiAward, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX, FiArrowLeft } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function TeacherQualificationsContent() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const initialTeacherId = searchParams.get('teacher_id') || '';
    const [teachers, setTeachers] = useState<any[]>([]);
    const [selectedTeacherId, setSelectedTeacherId] = useState<string>(initialTeacherId);
    const [qualifications, setQualifications] = useState<any[]>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
    const [editingId, setEditingId] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        degree: '',
        institute: '',
        board: '',
        passing_year: '',
        result: '',
        certificate_url: '',
        certificate_id: '',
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

    useEffect(() => {
        let active = true;
        async function loadTeachers() {
            if (!domain) return;
            try {
                const res = await fetch(`/api/${domain}/staff/panel/teacher?limit=100`);
                const data = await res.json();
                if (!active) return;
                if (data.success && Array.isArray(data.teachers)) {
                    setTeachers(data.teachers);
                    setSelectedTeacherId((prev) => prev || (data.teachers[0]?.id ? String(data.teachers[0].id) : ''));
                    if (data.teachers.length === 0) {
                        setHasFetched(true);
                        setLoading(false);
                    }
                } else {
                    setHasFetched(true);
                    setLoading(false);
                }
            } catch {
                if (active) {
                    setHasFetched(true);
                    setLoading(false);
                }
            }
        }
        loadTeachers();
        return () => { active = false; };
    }, [domain]);

    const fetchQualifications = useCallback(async (tId: string, silent = false) => {
        if (!domain || !tId) return;
        try {
            if (!silent) setLoading(true);
            const res = await fetch(`/api/${domain}/staff/panel/teacher/qualifications?teacher_id=${tId}`);
            const data = await res.json();
            if (data.success) {
                setQualifications(data.qualifications || []);
                if (data.permissions) setPermissions(data.permissions);
            } else {
                showToast(data.error || 'Failed to load qualifications.', true);
            }
        } catch {
            showToast('Error connecting to server.', true);
        } finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain, showToast]);

    useEffect(() => {
        if (domain && selectedTeacherId) {
            fetchQualifications(selectedTeacherId);
        }
    }, [domain, selectedTeacherId, fetchQualifications]);

    const handleOpenCreate = () => {
        if (!selectedTeacherId) {
            showToast('Please select a teacher first.', true);
            return;
        }
        setModalMode('create');
        setEditingId(null);
        setFormData({
            degree: '',
            institute: '',
            board: '',
            passing_year: new Date().getFullYear() - 5,
            result: '',
            certificate_url: '',
            certificate_id: '',
        });
        setIsModalOpen(true);
    };

    const handleOpenEdit = (qual: any) => {
        setModalMode('edit');
        setEditingId(qual.id);
        setFormData({
            degree: qual.degree || '',
            institute: qual.institute || '',
            board: qual.board || '',
            passing_year: qual.passing_year || '',
            result: qual.result || '',
            certificate_url: qual.certificate_url || '',
            certificate_id: qual.certificate_id || '',
        });
        setIsModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.degree.trim() || !formData.institute.trim()) {
            showToast('Degree title and Institute are required.', true);
            return;
        }
        try {
            setSaving(true);
            const url = `/api/${domain}/staff/panel/teacher/qualifications`;
            const method = modalMode === 'create' ? 'POST' : 'PUT';
            const payload = modalMode === 'create' ? { ...formData, teacher_id: selectedTeacherId } : { ...formData, id: editingId };
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Qualification record saved.');
                setIsModalOpen(false);
                await fetchQualifications(selectedTeacherId, true);
            } else {
                showToast(data.error || 'Failed to save qualification.', true);
            }
        } catch {
            showToast('Error saving qualification.', true);
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = (qual: any) => {
        setItemToDelete(qual);
        setDeleteModalOpen(true);
    };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        try {
            setDeleting(true);
            const res = await fetch(`/api/${domain}/staff/panel/teacher/qualifications?id=${itemToDelete.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Qualification removed.');
                setDeleteModalOpen(false);
                setItemToDelete(null);
                await fetchQualifications(selectedTeacherId, true);
            } else {
                showToast(data.error || 'Failed to delete qualification.', true);
            }
        } catch {
            showToast('Error deleting record.', true);
        } finally {
            setDeleting(false);
        }
    };

    const currentTeacher = teachers.find((t: any) => String(t.id) === String(selectedTeacherId));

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
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-0.5">
                        <Link href={`/${domain}/staff-panel/teacher-list`} className="hover:text-primary flex items-center gap-1">
                            <FiArrowLeft className="w-3.5 h-3.5" />
                            <span>{__t("Teacher Directory")}</span>
                        </Link>
                    </div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiAward className="w-4 h-4 text-primary dark:text-primary-light" />
                        <span>{__t("Academic Qualifications Manager")}</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {__t("Document educational degrees, certifications, universities, and graduation credentials for each instructor.")}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{__t("Select Faculty")}{":"}</span>
                        <select value={selectedTeacherId} onChange={(e) => setSelectedTeacherId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                            {teachers.length === 0 && <option value="">{__t("No teachers registered")}</option>}
                            {teachers.map((t: any) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} ({t.designation_title || 'Teacher'})
                                </option>
                            ))}
                        </select>
                    </div>

                    {permissions.canCreate && (
                        <button type="button" onClick={handleOpenCreate} disabled={!selectedTeacherId} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50">
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>{__t("Add Degree")}</span>
                        </button>
                    )}
                </div>
            </div>

            {currentTeacher && (
                <div className="flex items-center gap-3 p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
                    {currentTeacher.photo_url ? (
                        <img src={currentTeacher.photo_url} alt={currentTeacher.name} className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                    ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/25 flex items-center justify-center font-bold text-primary dark:text-primary-light text-sm shrink-0">
                            {currentTeacher.name?.charAt(0) || 'T'}
                        </div>
                    )}
                    <div className="flex-1">
                        <div className="flex items-center gap-2">
                            <h2 className="text-xs font-bold text-slate-900 dark:text-white">{currentTeacher.name}</h2>
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/25">
                                {currentTeacher.designation_title || 'Faculty Member'}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{currentTeacher.email} • {currentTeacher.number}</p>
                    </div>
                    <div className="text-right">
                        <span className="text-[10px] uppercase font-semibold text-slate-400">{__t("Total Degrees")}</span>
                        <p className="text-lg font-bold font-mono text-primary dark:text-primary-light">{qualifications.length}</p>
                    </div>
                </div>
            )}

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                            <tr>
                                <th className="px-3 py-2">{__t("Degree / Certificate")}</th>
                                <th className="px-3 py-2">{__t("Institute / University")}</th>
                                <th className="px-3 py-2">{__t("Board / Department")}</th>
                                <th className="px-3 py-2 text-center">{__t("Passing Year")}</th>
                                <th className="px-3 py-2 text-center">{__t("Result / GPA")}</th>
                                <th className="px-3 py-2 text-right">{__t("Actions")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-8 text-center">
                                        <div className="flex justify-center items-center">
                                            <div className="loader loader-sm" />
                                        </div>
                                    </td>
                                </tr>
                            ) : qualifications.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                                        <FiAward className="w-6 h-6 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                                        <p className="font-medium text-slate-600 dark:text-slate-400">{__t("No qualifications listed")}</p>
                                    </td>
                                </tr>
                            ) : (
                                qualifications.map((row: any) => (
                                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                                            {row.degree}
                                        </td>
                                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                            {row.institute}
                                        </td>
                                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                                            {row.board || <span className="text-slate-400 italic">{__t("None")}</span>}
                                        </td>
                                        <td className="px-3 py-2 text-center font-mono text-slate-700 dark:text-slate-300">
                                            {row.passing_year || 'N/A'}
                                        </td>
                                        <td className="px-3 py-2 text-center">
                                            {row.result ? (
                                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30">
                                                    {row.result}
                                                </span>
                                            ) : (
                                                <span className="text-slate-400 text-[11px]">-</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-right space-x-1">
                                            {permissions.canEdit && (
                                                <button type="button" onClick={() => handleOpenEdit(row)} className="p-1 rounded text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={__t("Edit Degree")}>
                                                    <FiEdit2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                            {permissions.canDelete && (
                                                <button type="button" onClick={() => confirmDelete(row)} className="p-1 rounded text-primary dark:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={__t("Delete Degree")}>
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
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xl w-full max-w-md p-5 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                <FiAward className="w-4 h-4 text-primary" />
                                <span>{modalMode === 'create' ? 'Add Educational Qualification' : 'Edit Qualification'}</span>
                            </h3>
                            <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {__t("Degree / Certificate")}{' '}<span className="text-primary">*</span>
                                </label>
                                <input type="text" required aria-label={__t("Degree or Certificate")} value={formData.degree} onChange={(e) => setFormData({ ...formData, degree: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {__t("Institute / University")}{' '}<span className="text-primary">*</span>
                                </label>
                                <input type="text" required aria-label={__t("Institute or University")} value={formData.institute} onChange={(e) => setFormData({ ...formData, institute: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Board / Department")}</label>
                                    <input type="text" aria-label={__t("Board or Department")} value={formData.board} onChange={(e) => setFormData({ ...formData, board: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Passing Year")}</label>
                                    <input type="number" min="1940" max="2040" aria-label={__t("Passing Year")} value={formData.passing_year} onChange={(e) => setFormData({ ...formData, passing_year: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    {__t("Result / GPA / Division")}</label>
                                <input type="text" aria-label={__t("Result or GPA")} value={formData.result} onChange={(e) => setFormData({ ...formData, result: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                                    {__t("Cancel")}</button>
                                <button type="submit" disabled={saving} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white disabled:opacity-50 transition min-w-[110px] flex items-center justify-center cursor-pointer">
                                    {saving ? (<div className="loader loader-sm loader-white" />) : modalMode === 'create' ? 'Add Degree' : 'Save Changes'}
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
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Delete Qualification?")}</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {__t("Are you sure you want to remove")}{" \""}{itemToDelete.degree}&quot;?
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button type="button" onClick={() => setDeleteModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                                {__t("Cancel")}</button>
                            <button type="button" onClick={handleDelete} disabled={deleting} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white disabled:opacity-50 transition cursor-pointer">
                                {deleting ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function TeacherQualificationsPage() {
    return (
        <Suspense fallback={<div className="w-full min-h-[50vh] flex justify-center items-center"><div className="loader loader-sm" /></div>}>
            <TeacherQualificationsContent />
        </Suspense>
    );
}
