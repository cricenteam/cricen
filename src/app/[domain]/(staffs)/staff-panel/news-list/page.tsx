'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';

const DEFAULT_CATEGORIES = [
    'General',
    'Academic',
    'Sports',
    'Cultural',
    'Events',
    'Achievements',
    'Campus Life',
];

export default function NewsListPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const domain = params?.domain || '';
    const [newsList, setNewsList] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [summaryStats, setSummaryStats] = useState({ total: 0, published: 0, drafts: 0, images: 0 });
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [newsToDelete, setNewsToDelete] = useState<any>(null);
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

    const fetchNews = useCallback(async () => {
        setLoading(true);
        try {
            let url = `/api/${domain}/staff/panel/news?`;
            if (selectedStatus !== 'all') url += `status=${encodeURIComponent(selectedStatus)}&`;
            if (selectedCategory !== 'all') url += `category=${encodeURIComponent(selectedCategory)}&`;
            if (debouncedSearch) url += `search=${encodeURIComponent(debouncedSearch)}&`;

            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                const list = data.news || [];
                setNewsList(list);
                if (selectedStatus === 'all' && selectedCategory === 'all' && !debouncedSearch) {
                    setSummaryStats({
                        total: list.length,
                        published: list.filter((n: any) => n.is_published).length,
                        drafts: list.filter((n: any) => !n.is_published).length,
                        images: list.reduce((acc: number, n: any) => acc + (Array.isArray(n.images) ? n.images.length : 0), 0),
                    });
                }
            } else {
                showToast(data.error || 'Failed to load news articles', true);
            }
        } catch (err) {
            console.error('Fetch news error:', err);
            showToast('Network error while loading news articles', true);
        } finally {
            setLoading(false);
        }
    }, [domain, selectedStatus, selectedCategory, debouncedSearch, showToast]);

    useEffect(() => {
        fetchNews();
    }, [fetchNews]);

    const handleDeleteNews = async () => {
        if (!newsToDelete) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/news?id=${newsToDelete.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast(`Article "${newsToDelete.title}" deleted`);
                setDeleteModalOpen(false);
                setNewsToDelete(null);
                fetchNews();
            } else {
                showToast(data.error || 'Failed to delete news article', true);
            }
        } catch (err) {
            console.error('Delete news error:', err);
            showToast('Network error deleting article', true);
        } finally {
            setDeleting(false);
        }
    };

    const togglePublishStatus = async (article: any) => {
        try {
            const res = await fetch(`/api/${domain}/staff/panel/news`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: article.id,
                    is_published: !article.is_published,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToast(`Article "${article.title}" marked as ${!article.is_published ? 'Published' : 'Draft'}`);
                fetchNews();
            } else {
                showToast(data.error || 'Failed to update publish status', true);
            }
        } catch (err) {
            console.error('Toggle status error:', err);
            showToast('Network error while updating status', true);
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
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Articles")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-slate-900 dark:text-white font-mono">{summaryStats.total}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{t("Stories posted")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Live Feed")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{summaryStats.published}</span>
                        <span className="text-[11px] text-primary">{t("Active online")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Pending Drafts")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-secondary font-mono">{summaryStats.drafts}</span>
                        <span className="text-[11px] text-secondary">{t("In review")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 shadow-xs">
                    <p className="text-[11px] uppercase font-medium text-slate-400 dark:text-slate-500 tracking-wider">{t("Media Gallery")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-2xl font-semibold text-primary font-mono">{summaryStats.images}</span>
                        <span className="text-[11px] text-primary">{t("Photos attached")}</span>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {t("Campus News & Announcements")}</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {t("Comprehensive list of academic events, bulletin posts, and institutional achievements.")}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={t("Search articles by title or content...")}
                            className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition min-w-[210px]"
                        />

                        <select
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer"
                        >
                            <option value="all">{t("All Categories")}</option>
                            {DEFAULT_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>

                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer"
                        >
                            <option value="all">{t("All Status")}</option>
                            <option value="published">{t("Published Only")}</option>
                            <option value="draft">{t("Drafts Only")}</option>
                        </select>

                        <button
                            onClick={fetchNews}
                            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer"
                        >
                            {t("Refresh")}</button>

                        <button
                            onClick={() => router.push(`/${domain}/staff-panel/news-create`)}
                            className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white shadow-xs transition cursor-pointer"
                        >
                            {t("Create News")}</button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400">
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Cover")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Headline")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Category")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Photos")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Date")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider">{t("Status")}</th>
                                <th className="py-2.5 px-3 font-semibold uppercase text-[10px] tracking-wider text-right">{t("Actions")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center">
                                        <div className="flex justify-center items-center">
                                            <Loader size="md" />
                                        </div>
                                    </td>
                                </tr>
                            ) : newsList.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500">
                                        {t("No news articles found. Click \"Create News\" to publish your first story.")}</td>
                                </tr>
                            ) : (
                                newsList.map((article) => {
                                    const coverImage = Array.isArray(article.images)
                                        ? article.images.find((img: any) => img.is_cover) || article.images[0]
                                        : null;
                                    const photosCount = Array.isArray(article.images) ? article.images.length : 0;
                                    return (
                                        <tr key={article.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-2.5 px-3 whitespace-nowrap">
                                                {coverImage?.image_url ? (
                                                    <div className="w-10 h-10 rounded overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                                                        <img src={coverImage.image_url} alt={article.title} className="w-full h-full object-cover" />
                                                    </div>
                                                ) : (
                                                    <div className="w-10 h-10 rounded border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 text-[10px] bg-slate-50 dark:bg-slate-800/40">
                                                        {t("No Pic")}</div>
                                                )}
                                            </td>

                                            <td className="py-2.5 px-3 max-w-sm">
                                                <p className="font-medium text-slate-900 dark:text-white line-clamp-1">
                                                    {article.title}
                                                </p>
                                            </td>

                                            <td className="py-2.5 px-3 whitespace-nowrap">
                                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/20">
                                                    {article.category || 'General'}
                                                </span>
                                            </td>

                                            <td className="py-2.5 px-3 whitespace-nowrap">
                                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                    {photosCount} {t("photo")}{photosCount !== 1 ? 's' : ''}
                                                </span>
                                            </td>

                                            <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                {article.published_date ? new Date(article.published_date).toLocaleDateString() : '—'}
                                            </td>

                                            <td className="py-2.5 px-3 whitespace-nowrap">
                                                <button
                                                    onClick={() => togglePublishStatus(article)}
                                                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium transition cursor-pointer border ${
                                                        article.is_published
                                                            ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20'
                                                            : 'bg-secondary/10 text-secondary border-secondary/20 hover:bg-secondary/20'
                                                    }`}
                                                >
                                                    {article.is_published ? 'Published' : 'Draft'}
                                                </button>
                                            </td>

                                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <Link
                                                        href={`/${domain}/staff-panel/news-list/${article.slug}`}
                                                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                                                        title="Edit News Article"
                                                    >
                                                        <FiEdit2 className="text-xs" />
                                                    </Link>
                                                    <button
                                                        onClick={() => {
                                                            setNewsToDelete(article);
                                                            setDeleteModalOpen(true);
                                                        }}
                                                        className="p-1.5 rounded hover:bg-secondary/10 text-secondary transition cursor-pointer"
                                                        title={t("Delete News Article")}
                                                    >
                                                        <FiTrash2 className="text-xs" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {deleteModalOpen && newsToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-full max-w-md shadow-2xl p-5 space-y-4 animate-scale-up">
                        <div className="flex items-center gap-2 text-secondary">
                            <FiTrash2 className="text-lg" />
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Delete News Article")}</h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            {t("Are you sure you want to delete")}{' '}<strong className="text-slate-800 dark:text-slate-200">{t("&ldquo")}{";"}{newsToDelete.title}{t("&rdquo")}{";"}</strong>{t("? This will permanently remove the article and all attached gallery photos.")}</p>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setDeleteModalOpen(false);
                                    setNewsToDelete(null);
                                }}
                                className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                                {t("Cancel")}</button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleDeleteNews}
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
