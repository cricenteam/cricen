'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';

export default function AwardsListPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const domain = params?.domain || '';
    const [awards, setAwards] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [selectedYear, setSelectedYear] = useState('all');
    const [allYears, setAllYears] = useState<any[]>([]);
    const [summaryStats, setSummaryStats] = useState({ total: 0, active: 0, withImages: 0 });
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [awardToDelete, setAwardToDelete] = useState<any>(null);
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
        const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const fetchAwards = useCallback(async () => {
        setLoading(true);
        try {
            let url = `/api/${domain}/staff/panel/awards?`;
            if (selectedStatus !== 'all') url += `status=${encodeURIComponent(selectedStatus)}&`;
            if (selectedYear !== 'all') url += `year=${encodeURIComponent(selectedYear)}&`;
            if (debouncedSearch) url += `search=${encodeURIComponent(debouncedSearch)}&`;

            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                const list = data.awards || [];
                setAwards(list);
                if (selectedStatus === 'all' && selectedYear === 'all' && !debouncedSearch) {
                    const years = Array.from(new Set(list.map((a: any) => a.year).filter(Boolean))).sort(
                        (a: any, b: any) => Number(b) - Number(a)
                    );
                    setAllYears(years);
                    setSummaryStats({
                        total: list.length,
                        active: list.filter((a: any) => a.is_active).length,
                        withImages: list.filter((a: any) => Boolean(a.image_url)).length,
                    });
                }
            } else {
                showToast(data.error || 'Failed to load awards catalog', true);
            }
        } catch (err) {
            console.error('Fetch awards error:', err);
            showToast('Network error while loading awards', true);
        } finally {
            setLoading(false);
        }
    }, [domain, selectedStatus, selectedYear, debouncedSearch, showToast]);

    useEffect(() => {
        fetchAwards();
    }, [fetchAwards]);

    const handleDeleteAward = async () => {
        if (!awardToDelete) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/awards?id=${awardToDelete.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast(`Award "${awardToDelete.title}" deleted`);
                setDeleteModalOpen(false);
                setAwardToDelete(null);
                fetchAwards();
            } else {
                showToast(data.error || 'Failed to delete award', true);
            }
        } catch (err) {
            console.error('Delete award error:', err);
            showToast('Network error deleting award', true);
        } finally {
            setDeleting(false);
        }
    };

    const toggleAwardStatus = async (award: any) => {
        try {
            const res = await fetch(`/api/${domain}/staff/panel/awards`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: award.id,
                    is_active: !award.is_active,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(`Award "${award.title}" set to ${!award.is_active ? 'Active' : 'Inactive'}`);
                fetchAwards();
            } else {
                showToast(data.error || 'Failed to update award status', true);
            }
        } catch (err) {
            console.error('Toggle status error:', err);
            showToast('Network error while updating award status', true);
        }
    };

    return (
        <div className="w-full space-y-4">
            {toastMessage && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-md shadow-lg text-xs font-medium animate-fade-in">
                    <span>{toastMessage}</span>
                </div>
            )}
            {toastError && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-secondary text-white px-4 py-2 rounded-md shadow-lg text-xs font-medium animate-fade-in">
                    <span>{toastError}</span>
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Accolades")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-slate-900 dark:text-white font-mono">{summaryStats.total}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{t("Award entries")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Publicly Active")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{summaryStats.active}</span>
                        <span className="text-[11px] text-primary">{t("Showcased")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Trophy Photos")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{summaryStats.withImages}</span>
                        <span className="text-[11px] text-primary">{t("Stored")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Chronicle Span")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-base font-semibold text-slate-900 dark:text-white font-mono">
                            {allYears.length > 0 ? `${allYears[allYears.length - 1]} – ${allYears[0]}` : 'Current'}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {allYears.length} {t("Years")}</span>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {t("Awards & Recognitions Catalog")}</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Manage school awards, certificates, and trophy photographs (single photo per award).
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={t("Search awards or granting bodies...")}
                            className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition min-w-[210px]"
                        />

                        {allYears.length > 0 && (
                            <select
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(e.target.value)}
                                className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer"
                            >
                                <option value="all">{t("All Years")}</option>
                                {allYears.map((yr) => (
                                    <option key={yr} value={yr}>
                                        {t("Year")}{' '}{yr}
                                    </option>
                                ))}
                            </select>
                        )}

                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer"
                        >
                            <option value="all">{t("All Status")}</option>
                            <option value="active">{t("Active Only")}</option>
                            <option value="inactive">{t("Inactive Only")}</option>
                        </select>

                        <button
                            onClick={fetchAwards}
                            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer"
                        >
                            {t("Refresh")}</button>

                        <button
                            onClick={() => router.push(`/${domain}/staff-panel/awards-create`)}
                            className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white shadow-xs transition cursor-pointer"
                        >
                            {t("Create Award")}</button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400">
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Photo")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Award Title")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Year")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Granting Body")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Status")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider text-right">{t("Actions")}</th>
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
                            ) : awards.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400 dark:text-slate-500">
                                        {t("No awards found. Click \"Create Award\" to add institutional honours.")}</td>
                                </tr>
                            ) : (
                                awards.map((award) => (
                                    <tr key={award.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                            {award.image_url ? (
                                                <div className="w-10 h-10 rounded overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                                                    <img src={award.image_url} alt={award.title} className="w-full h-full object-cover" />
                                                </div>
                                            ) : (
                                                <div className="w-10 h-10 rounded border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 text-[10px] bg-slate-50 dark:bg-slate-800/40">
                                                    {t("No Pic")}</div>
                                            )}
                                        </td>

                                        <td className="py-2.5 px-3 max-w-sm">
                                            <p className="font-medium text-slate-900 dark:text-white line-clamp-1">
                                                {award.title}
                                            </p>
                                        </td>

                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                            <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                                                {award.year || '—'}
                                            </span>
                                        </td>

                                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                            {award.issuer || <span className="text-slate-400 italic">{t("Not specified")}</span>}
                                        </td>

                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                            <button
                                                onClick={() => toggleAwardStatus(award)}
                                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium transition cursor-pointer border ${
                                                    award.is_active
                                                        ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20'
                                                        : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 hover:bg-slate-200'
                                                }`}
                                            >
                                                {award.is_active ? 'Active' : 'Inactive'}
                                            </button>
                                        </td>

                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1">
                                                <Link
                                                    href={`/${domain}/staff-panel/awards-list/${award.slug}`}
                                                    className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                                                    title="Edit Award"
                                                >
                                                    <FiEdit2 className="text-xs" />
                                                </Link>
                                                <button
                                                    onClick={() => {
                                                        setAwardToDelete(award);
                                                        setDeleteModalOpen(true);
                                                    }}
                                                    className="p-1.5 rounded hover:bg-secondary/10 text-secondary transition cursor-pointer"
                                                    title={t("Delete Award")}
                                                >
                                                    <FiTrash2 className="text-xs" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {deleteModalOpen && awardToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-full max-w-md shadow-2xl p-5 space-y-4 animate-scale-up">
                        <div className="flex items-center gap-2 text-secondary">
                            <FiTrash2 className="text-lg" />
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Delete Award Entry")}</h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {t("Are you sure you want to delete")}{' '}<strong className="text-slate-800 dark:text-slate-200">{t("&ldquo")}{";"}{awardToDelete.title}{t("&rdquo")}{";"}</strong>{t("? This will permanently remove the record and trophy image.")}</p>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setDeleteModalOpen(false);
                                    setAwardToDelete(null);
                                }}
                                className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                {t("Cancel")}</button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleDeleteAward}
                                className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-secondary hover:bg-secondary-dark text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[130px]"
                            >
                                {deleting ? <Loader size="sm" variant="white" /> : <span>{t("Delete Permanently")}</span>}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
