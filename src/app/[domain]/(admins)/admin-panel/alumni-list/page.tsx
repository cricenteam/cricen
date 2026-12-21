'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FiEdit2, FiTrash2, FiPlus, FiX } from 'react-icons/fi';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';

export default function AlumniListPage() {
  const { t } = useTranslation('common');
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

            const res = await fetch(`/api/${domain}/admin-panel/alumni?${qs.toString()}`);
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
            const res = await fetch(`/api/${domain}/admin-panel/alumni`, {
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
            const res = await fetch(`/api/${domain}/admin-panel/alumni?id=${deleteTarget.id}`, {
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
                <div className="fixed top-5 right-5 z-50 bg-primary text-light px-4 py-2 rounded-md text-xs font-medium">
                    {toastMessage}
                </div>
            )}
            {toastError && (
                <div className="fixed top-5 right-5 z-50 bg-secondary text-light px-4 py-2 rounded-md text-xs font-medium">
                    {toastError}
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-surface border border-border rounded-md p-3.5">
                    <p className="text-[11px] uppercase font-medium text-fg-subtle tracking-wider">{t("Total Alumni")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-fg font-mono">{pagination.total}</span>
                        <span className="text-[11px] text-fg-subtle">{t("Graduates recorded")}</span>
                    </div>
                </div>

                <div className="bg-surface border border-border rounded-md p-3.5">
                    <p className="text-[11px] uppercase font-medium text-fg-subtle tracking-wider">{t("Cohort Batches")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{years.length}</span>
                        <span className="text-[11px] text-primary">{t("Graduation years")}</span>
                    </div>
                </div>

                <div className="bg-surface border border-border rounded-md p-3.5">
                    <p className="text-[11px] uppercase font-medium text-fg-subtle tracking-wider">{t("Career Listed")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{employedCount}</span>
                        <span className="text-[11px] text-primary">{t("Current view")}</span>
                    </div>
                </div>

                <div className="bg-surface border border-border rounded-md p-3.5">
                    <p className="text-[11px] uppercase font-medium text-fg-subtle tracking-wider">{t("Higher Education")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-secondary font-mono">{higherStudyCount}</span>
                        <span className="text-[11px] text-secondary">{t("Current view")}</span>
                    </div>
                </div>
            </div>

            <div className="bg-surface border border-border rounded-md overflow-hidden">
                <div className="p-4 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold text-fg">
                            {t("Alumni Directory")}</h2>
                        <p className="text-xs text-fg-subtle mt-0.5">
                            {t("Manage graduate profiles, batch cohorts, higher education placements, and career milestones.")}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={t("Search alumni by name, company, or class...")}
                            className="text-xs px-3 py-1.5 rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition min-w-[220px]"
                        />

                        <select
                            value={selectedYear}
                            onChange={(e) => {
                                setSelectedYear(e.target.value);
                                setPage(1);
                            }}
                            className="text-xs px-3 py-1.5 rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg-muted text-fg focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                        >
                            <option value="all">{t("All Batches")}</option>
                            {years.map((yr) => (
                                <option key={yr} value={yr}>
                                    {t("Batch")}{' '}{yr}
                                </option>
                            ))}
                        </select>

                        <button
                            onClick={fetchAlumni}
                            className="px-3 py-1.5 rounded-md border border-border bg-bg-subtle bg-surface-hover hover:bg-surface-muted text-fg-muted text-xs font-medium transition cursor-pointer"
                        >
                            {t("Refresh")}</button>

                        {permissions.canCreate && (
                            <Link
                                href={`/${domain}/admin-panel/alumni-create`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-light transition cursor-pointer"
                            >
                                <FiPlus className="text-xs" />
                                <span>{t("Add Alumni")}</span>
                            </Link>
                        )}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-border bg-bg-subtle bg-surface-hover text-fg-subtle">
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Alumnus")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Batch / Class")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Profession / Company")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Higher Study")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Contact")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider text-right">{t("Actions")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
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
                                    <td colSpan={6} className="py-12 text-center text-fg-subtle">
                                        {t("No alumni records match your criteria.")}</td>
                                </tr>
                            ) : (
                                alumni.map((item) => (
                                    <tr key={item.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                                        <td className="py-2.5 px-3">
                                            <div className="flex items-center gap-2.5">
                                                {item.photo_url ? (
                                                    <img
                                                        src={item.photo_url}
                                                        alt={item.name}
                                                        className="w-8 h-8 rounded-full object-cover border border-border shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-xs shrink-0">
                                                        {(item.name || 'A').charAt(0).toUpperCase()}
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="font-medium text-fg">{item.name}</p>
                                                    {item.registration_no && (
                                                        <p className="text-[10px] text-fg-subtle font-mono">{t("Reg")}{":"}{' '}{item.registration_no}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-primary/10 text-primary border border-primary/20">
                                                {item.graduation_year || '—'}
                                            </span>
                                            {item.passing_class && (
                                                <span className="ml-1.5 text-[11px] text-fg-subtle">{item.passing_class}</span>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <p className="text-fg font-medium">
                                                {item.current_profession || '—'}
                                            </p>
                                            {item.company_name && (
                                                <p className="text-[11px] text-fg-subtle">{item.company_name}</p>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3 text-fg-muted">
                                            {item.higher_study_institute || <span className="text-fg-subtle">—</span>}
                                        </td>
                                        <td className="py-2.5 px-3 text-[11px] text-fg-muted text-fg-subtle">
                                            <div>{item.email || '—'}</div>
                                            <div className="font-mono">{item.phone || ''}</div>
                                        </td>
                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1">
                                                {permissions.canEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-1.5 rounded hover:bg-surface-muted hover:bg-surface-hover text-fg-muted transition cursor-pointer"
                                                        title={t("Edit Alumni Profile")}
                                                    >
                                                        <FiEdit2 className="text-xs" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(item)}
                                                        className="p-1.5 rounded hover:bg-secondary/10 text-secondary transition cursor-pointer"
                                                        title={t("Delete Alumni Record")}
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
                    <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-fg-subtle">
                        <span>
                            {t("Page")}{' '}{pagination.page} {t("of")}{' '}{pagination.totalPages} ({pagination.total} {t("records")}{")"}</span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-2.5 py-1 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
                            >
                                {t("Previous")}</button>
                            <button
                                type="button"
                                disabled={page >= pagination.totalPages}
                                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                                className="px-2.5 py-1 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
                            >
                                {t("Next")}</button>
                        </div>
                    </div>
                )}
            </div>

            {editingRecord && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark/60 backdrop-blur-xs">
                    <div className="bg-surface border border-border rounded-md w-full max-w-2xl shadow-2xl overflow-hidden">
                        <div className="p-4 border-b border-border flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-fg">{t("Edit Alumni Profile")}</h3>
                            <button
                                type="button"
                                onClick={() => setEditingRecord(null)}
                                className="p-1 text-fg-subtle hover:text-fg-muted hover:text-fg cursor-pointer"
                            >
                                <FiX className="text-base" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEdit} className="p-4 space-y-3 max-h-[80vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Full Name")}{' '}<span className="text-secondary">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={editForm.name || ''}
                                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                        placeholder={t("Enter full name...")}
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Graduation Year")}</label>
                                    <input
                                        type="number"
                                        value={editForm.graduation_year || ''}
                                        onChange={(e) => setEditForm({ ...editForm, graduation_year: e.target.value })}
                                        placeholder="e.g. 2024"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg font-mono focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Passing Class / Program")}</label>
                                    <input
                                        type="text"
                                        value={editForm.passing_class || ''}
                                        onChange={(e) => setEditForm({ ...editForm, passing_class: e.target.value })}
                                        placeholder={t("e.g. HSC Science")}
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Current Profession / Role")}</label>
                                    <input
                                        type="text"
                                        value={editForm.current_profession || ''}
                                        onChange={(e) => setEditForm({ ...editForm, current_profession: e.target.value })}
                                        placeholder={t("e.g. Software Engineer")}
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Company / Organization")}</label>
                                    <input
                                        type="text"
                                        value={editForm.company_name || ''}
                                        onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })}
                                        placeholder={t("e.g. Acme Corp")}
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Higher Study Institute")}</label>
                                    <input
                                        type="text"
                                        value={editForm.higher_study_institute || ''}
                                        onChange={(e) => setEditForm({ ...editForm, higher_study_institute: e.target.value })}
                                        placeholder="e.g. University of Dhaka"
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Email")}</label>
                                    <input
                                        type="email"
                                        value={editForm.email || ''}
                                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                        placeholder={t("alumni@example.com")}
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-medium text-fg-muted">
                                        {t("Phone")}</label>
                                    <input
                                        type="text"
                                        value={editForm.phone || ''}
                                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                        placeholder="+880..."
                                        className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-medium text-fg-muted">
                                    {t("Notable Achievements / Bio")}</label>
                                <textarea
                                    rows={3}
                                    value={editForm.achievements || ''}
                                    onChange={(e) => setEditForm({ ...editForm, achievements: e.target.value })}
                                    placeholder={t("Scholarships, awards, or alumni highlights...")}
                                    className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                />
                            </div>

                            <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingRecord(null)}
                                    className="px-3.5 py-1.5 rounded-md text-xs font-medium border border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted cursor-pointer"
                                >
                                    {t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-4 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[110px]"
                                >
                                    {saving ? <Loader size="sm" variant="white" /> : <span>{t("Save Changes")}</span>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark/60 backdrop-blur-xs">
                    <div className="bg-surface border border-border rounded-md w-full max-w-md shadow-2xl p-5 space-y-4">
                        <div className="flex items-center gap-2 text-secondary">
                            <FiTrash2 className="text-lg" />
                            <h3 className="text-sm font-semibold text-fg">{t("Delete Alumni Record")}</h3>
                        </div>
                        <p className="text-xs text-fg-subtle leading-relaxed">
                            {t("Are you sure you want to remove")}{' '}<strong className="text-fg">{t("&ldquo")}{";"}{deleteTarget.name}{t("&rdquo")}{";"}</strong> from the alumni directory?
                        </p>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                className="px-3 py-1.5 rounded-md text-xs font-medium border border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted cursor-pointer"
                            >
                                {t("Cancel")}</button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleDelete}
                                className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-secondary hover:bg-secondary-dark text-light cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[120px]"
                            >
                                {deleting ? <Loader size="sm" variant="white" /> : <span>{t("Delete Record")}</span>}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
