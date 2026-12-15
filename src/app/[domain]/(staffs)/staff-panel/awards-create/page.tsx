'use client';
import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';

export default function AwardsCreatePage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const domain = params?.domain || '';
    const [title, setTitle] = useState('');
    const [year, setYear] = useState(String(new Date().getFullYear()));
    const [issuer, setIssuer] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) {
            setError('Award title is required.');
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/awards`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: title.trim(),
                    year: year ? year.trim() : null,
                    issuer: issuer.trim() || null,
                    is_active: false,
                }),
            });
            const data = await res.json();
            if (data.success && data.award?.slug) {
                router.replace(`/${domain}/staff-panel/awards-list/${data.award.slug}`);
            } else {
                setError(data.error || 'Failed to create award entry.');
                setSubmitting(false);
            }
        } catch (err) {
            console.error('Create award error:', err);
            setError('Network error while creating award entry.');
            setSubmitting(false);
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto py-4 space-y-4">
            <div className="flex items-center justify-between">
                <Link
                    href={`/${domain}/staff-panel/awards-list`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                    <span>{"← "}{t("Back to Awards Catalog")}</span>
                </Link>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t("Create New Award Entry")}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {t("Initialize an institutional accolade to upload trophy imagery and write full citation details.")}</p>
                </div>

                <form onSubmit={handleCreate} className="p-4 space-y-4">
                    {error && (
                        <div className="p-3 rounded-md bg-secondary/10 border border-secondary/20 text-secondary text-xs font-medium">
                            {error}
                        </div>
                    )}

                    <div className="space-y-1">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            {t("Award Title")}{' '}<span className="text-secondary">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder={t("Enter award or honour title...")}
                            className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                {t("Award Year")}</label>
                            <input
                                type="number"
                                min="1950"
                                max="2100"
                                value={year}
                                onChange={(e) => setYear(e.target.value)}
                                placeholder="e.g. 2026"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                {t("Granting Body / Issuer")}</label>
                            <input
                                type="text"
                                value={issuer}
                                onChange={(e) => setIssuer(e.target.value)}
                                placeholder="e.g. Ministry of Education"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary transition"
                            />
                        </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                        <Link
                            href={`/${domain}/staff-panel/awards-list`}
                            className="px-3.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
                        >
                            {t("Cancel")}</Link>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-4 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[140px]"
                        >
                            {submitting ? <Loader size="sm" variant="white" /> : <span>{t("Create & Open Editor")}</span>}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
