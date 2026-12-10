'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FiEdit2, FiTrash2, FiPlus, FiX } from 'react-icons/fi';
import Loader from 'src/component/common/Loader';

export default function AlumniListPage() {
    const params: any = useParams();
    const domain = params?.domain || '';
    const [alumni, setAlumni] = useState<any[]>([]);
    const [years, setYears] = useState<number[]>([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
    const [permissions, setPermissions] = useState({ canView: true, canCreate: false, canEdit: false, canDelete: false });
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedYear, setSelectedYear] = useState('all');
    const [page, setPage] = useState(1);

    const [editingRecord, setEditingRecord] = useState<any>(null);
    const [editForm, setEditForm] = useState<any>({});
    const [saving, setSaving] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleting, setDeleting] = useState(false);

    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [toastError, setToastError] = useState<string | null>(null);

    const showToast = useCallback((msg: string, isErr = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        } else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 4000);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const fetchAlumni = useCallback(async () => {
        if (!domain) return;
        setLoading(true);
        try {
            const qs = new URLSearchParams();
            qs.set('page', String(page));
            qs.set('limit', '25');
            if (selectedYear !== 'all') qs.set('graduation_year', selectedYear);
            if (debouncedSearch) qs.set('search', debouncedSearch);

            const res = await fetch(`/api/${domain}/staff/panel/alumni?${qs.toString()}`);
            const data = await res.json();
            if (data.success) {
                setAlumni(data.alumni || []);
                setYears(data.years || []);
                setPagination(data.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 });
                if (data.permissions) {
                    setPermissions({
                        canView: Boolean(data.permissions.canView ?? true),
                        canCreate: Boolean(data.permissions.canCreate),
                        canEdit: Boolean(data.permissions.canEdit),
                        canDelete: Boolean(data.permissions.canDelete),
                    });
                }
            } else {
                showToast(data.error || 'Failed to load alumni records.', true);
            }
        } catch (err) {
            console.error('Load alumni error:', err);
            showToast('Network error while loading alumni records.', true);
        } finally {
            setLoading(false);
        }
    }, [domain, page, selectedYear, debouncedSearch, showToast]);

    useEffect(() => {
        fetchAlumni();
    }, [fetchAlumni]);

    const openEditModal = (item: any) => {
        setEditingRecord(item);
        setEditForm({
            id: item.id,
            name: item.name || '',
            graduation_year: item.graduation_year ? String(item.graduation_year) : '',
            passing_class: item.passing_class || '',
            email: item.email || '',
            phone: item.phone || '',
            current_profession: item.current_profession || '',
            company_name: item.company_name || '',
            higher_study_institute: item.higher_study_institute || '',
            achievements: item.achievements || '',
            photo_url: item.photo_url || '',
        });
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editForm.name?.trim()) {
            showToast('Alumni full name is required.', true);
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/alumni`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editForm),
            });
            const data = await res.json();
            if (data.success) {
                showToast('Alumni profile updated successfully.');
                setEditingRecord(null);
                fetchAlumni();
            } else {
                showToast(data.error || 'Failed to update alumni profile.', true);
            }
        } catch (err) {
            console.error('Update alumni error:', err);
            showToast('Network error updating alumni profile.', true);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/alumni?id=${deleteTarget.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast(`Removed "${deleteTarget.name}" from alumni directory.`);
                setDeleteTarget(null);
                fetchAlumni();
            } else {
                showToast(data.error || 'Failed to delete alumni record.', true);
            }
        } catch (err) {
            console.error('Delete alumni error:', err);
            showToast('Network error deleting alumni record.', true);
        } finally {
            setDeleting(false);
        }
    };

    const employedCount = alumni.filter((a) => a.current_profession || a.company_name).length;
    const higherStudyCount = alumni.filter((a) => a.higher_study_institute).length;

    return (
        <div className="w-full space-y-4">
            {toastMessage && (
                <div className="fixed top-5 right-5 z-50 bg-primary text-white px-4 py-2 rounded-md shadow-lg text-xs font-medium">
                    {toastMessage}
                </div>
            )}
            {toastError && (
                <div className="fixed top-5 right-5 z-50 bg-secondary text-white px-4 py-2 rounded-md shadow-lg text-xs font-medium">
                    {toastError}
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">Total Alumni</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-slate-900 dark:text-white font-mono">{pagination.total}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Graduates recorded</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">Cohort Batches</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{years.length}</span>
                        <span className="text-[11px] text-primary">Graduation years</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">Career Listed</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{employedCount}</span>
                        <span className="text-[11px] text-primary">Current view</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">Higher Education</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-secondary font-mono">{higherStudyCount}</span>
                        <span className="text-[11px] text-secondary">Current view</span>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Alumni Directory
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Manage graduate profiles, batch cohorts, higher education placements, and career milestones.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search alumni by name, company, or class..."
                            className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition min-w-[220px]"
                        />

                        <select
                            value={selectedYear}
                            onChange={(e) => {
                                setSelectedYear(e.target.value);
                                setPage(1);
                            }}
                            className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                        >
                            <option value="all">All Batches</option>
                            {years.map((yr) => (
                                <option key={yr} value={yr}>
                                    Batch {yr}
                                </option>
                            ))}
                        </select>

                        <button
                            onClick={fetchAlumni}
                            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer"
                        >
                            Refresh
                        </button>

                        {permissions.canCreate && (
                            <Link
                                href={`/${domain}/staff-panel/alumni-create`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white shadow-xs transition cursor-pointer"
                            >
                                <FiPlus className="text-xs" />
                                <span>Add Alumni</span>
                            </Link>
                        )}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400">
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">Alumnus</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">Batch / Class</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">Profession / Company</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">Higher Study</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">Contact</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center">
                                        <div className="flex justify-center items-center">
                                            <Loader size="md" />
                                        </div>
                                    </td>
                                </tr>
                            ) : alumni.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400 dark:text-slate-500">
                                        No alumni records match your criteria.
                                    </td>
                                </tr>
                            ) : (
                                alumni.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-2.5 px-3">
                                            <div className="flex items-center gap-2.5">
                                                {item.photo_url ? (
                                                    <img
                                                        src={item.photo_url}
                                                        alt={item.name}
                                                        className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-xs shrink-0">
                                                        {(item.name || 'A').charAt(0).toUpperCase()}
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="font-medium text-slate-900 dark:text-white">{item.name}</p>
                                                    {item.registration_no && (
                                                        <p className="text-[10px] text-slate-400 font-mono">Reg: {item.registration_no}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-primary/10 text-primary border border-primary/20">
                                                {item.graduation_year || '—'}
                                            </span>
                                            {item.passing_class && (
                                                <span className="ml-1.5 text-[11px] text-slate-500">{item.passing_class}</span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <p className="text-slate-800 dark:text-slate-200 font-medium">
                                                {item.current_profession || '—'}
                                            </p>
                                            {item.company_name && (
                                                <p className="text-[11px] text-slate-500">{item.company_name}</p>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                                            {item.higher_study_institute || <span className="text-slate-400">—</span>}
                                        </td>
                                        <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                                            <div>{item.email || '—'}</div>
                                            <div className="font-mono">{item.phone || ''}</div>
                                        </td>
                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1">
                                                {permissions.canEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                                                        title="Edit Alumni Profile"
                                                    >
                                                        <FiEdit2 className="text-xs" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(item)}
                                                        className="p-1.5 rounded hover:bg-secondary/10 text-secondary transition cursor-pointer"
                                                        title="Delete Alumni Record"
                                                    >
                                                        <FiTrash2 className="text-xs" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {pagination.totalPages > 1 && (
                    <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                        <span>
                            Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                disabled={page >= pagination.totalPages}
                                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {editingRecord && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-full max-w-2xl shadow-2xl overflow-hidden">
                        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Edit Alumni Profile</h3>
                            <button
                                type="button"
                                onClick={() => setEditingRecord(null)}
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                                <FiX className="text-base" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEdit} className="p-4 space-y-3 max-h-[80vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Full Name <span className="text-secondary">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={editForm.name || ''}
                                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                        placeholder="Enter full name..."
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Graduation Year
                                    </label>
                                    <input
                                        type="number"
                                        value={editForm.graduation_year || ''}
                                        onChange={(e) => setEditForm({ ...editForm, graduation_year: e.target.value })}
                                        placeholder="e.g. 2024"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Passing Class / Program
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.passing_class || ''}
                                        onChange={(e) => setEditForm({ ...editForm, passing_class: e.target.value })}
                                        placeholder="e.g. HSC Science"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Current Profession / Role
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.current_profession || ''}
                                        onChange={(e) => setEditForm({ ...editForm, current_profession: e.target.value })}
                                        placeholder="e.g. Software Engineer"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Company / Organization
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.company_name || ''}
                                        onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })}
                                        placeholder="e.g. Acme Corp"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Higher Study Institute
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.higher_study_institute || ''}
                                        onChange={(e) => setEditForm({ ...editForm, higher_study_institute: e.target.value })}
                                        placeholder="e.g. University of Dhaka"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Email
                                    </label>
                                    <input
                                        type="email"
                                        value={editForm.email || ''}
                                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                        placeholder="alumni@example.com"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Phone
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.phone || ''}
                                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                        placeholder="+880..."
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    Notable Achievements / Bio
                                </label>
                                <textarea
                                    rows={3}
                                    value={editForm.achievements || ''}
                                    onChange={(e) => setEditForm({ ...editForm, achievements: e.target.value })}
                                    placeholder="Scholarships, awards, or alumni highlights..."
                                    className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                />
                            </div>

                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingRecord(null)}
                                    className="px-3.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-4 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[110px]"
                                >
                                    {saving ? <Loader size="sm" variant="white" /> : <span>Save Changes</span>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-full max-w-md shadow-2xl p-5 space-y-4">
                        <div className="flex items-center gap-2 text-secondary">
                            <FiTrash2 className="text-lg" />
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Delete Alumni Record</h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            Are you sure you want to remove <strong className="text-slate-800 dark:text-slate-200">&ldquo;{deleteTarget.name}&rdquo;</strong> from the alumni directory?
                        </p>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleDelete}
                                className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-secondary hover:bg-secondary-dark text-white cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[120px]"
                            >
                                {deleting ? <Loader size="sm" variant="white" /> : <span>Delete Record</span>}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
