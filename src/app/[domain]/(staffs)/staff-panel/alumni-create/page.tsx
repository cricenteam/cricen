'use client';
import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Loader from 'src/component/common/Loader';

export default function AlumniCreatePage() {
    const params: any = useParams();
    const router = useRouter();
    const domain = params?.domain || '';
    const [form, setForm] = useState({
        name: '',
        graduation_year: String(new Date().getFullYear()),
        passing_class: '',
        email: '',
        phone: '',
        current_profession: '',
        company_name: '',
        higher_study_institute: '',
        photo_url: '',
        achievements: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name.trim()) {
            setError('Alumni full name is required.');
            return;
        }
        setSubmitting(true);
        setError(null);
        setSuccessMsg(null);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/alumni`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg('Alumni profile saved successfully.');
                setTimeout(() => {
                    router.push(`/${domain}/staff-panel/alumni-list`);
                }, 600);
            } else {
                setError(data.error || 'Failed to add alumni profile.');
                setSubmitting(false);
            }
        } catch (err) {
            console.error('Create alumni error:', err);
            setError('Network error while creating alumni record.');
            setSubmitting(false);
        }
    };

    return (
        <div className="w-full max-w-3xl mx-auto py-2 space-y-4">
            <div className="flex items-center justify-between">
                <Link
                    href={`/${domain}/staff-panel/alumni-list`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                    <span>← Back to Alumni Directory</span>
                </Link>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Register Alumni Profile
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Record a graduate&apos;s cohort details, career placement, higher education, and achievements.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                    {error && (
                        <div className="p-3 rounded-md bg-secondary/10 border border-secondary/20 text-secondary text-xs font-medium">
                            {error}
                        </div>
                    )}
                    {successMsg && (
                        <div className="p-3 rounded-md bg-primary/10 border border-primary/20 text-primary text-xs font-medium">
                            {successMsg}
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-1 sm:col-span-2">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Full Name <span className="text-secondary">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                placeholder="e.g. Ayesha Rahman"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Graduation Year
                            </label>
                            <input
                                type="number"
                                min="1950"
                                max="2100"
                                value={form.graduation_year}
                                onChange={(e) => setForm({ ...form, graduation_year: e.target.value })}
                                placeholder="e.g. 2024"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Passing Class / Department
                            </label>
                            <input
                                type="text"
                                value={form.passing_class}
                                onChange={(e) => setForm({ ...form, passing_class: e.target.value })}
                                placeholder="e.g. Class XII (Science)"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Email Address
                            </label>
                            <input
                                type="email"
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                                placeholder="graduate@example.com"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Contact Phone
                            </label>
                            <input
                                type="text"
                                value={form.phone}
                                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                placeholder="+880..."
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Current Profession / Role
                            </label>
                            <input
                                type="text"
                                value={form.current_profession}
                                onChange={(e) => setForm({ ...form, current_profession: e.target.value })}
                                placeholder="e.g. Research Associate"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Organization / Company
                            </label>
                            <input
                                type="text"
                                value={form.company_name}
                                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                                placeholder="e.g. Bangladesh Academy of Sciences"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Higher Study Institute
                            </label>
                            <input
                                type="text"
                                value={form.higher_study_institute}
                                onChange={(e) => setForm({ ...form, higher_study_institute: e.target.value })}
                                placeholder="e.g. BUET / University of Dhaka"
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Photo URL (Optional)
                            </label>
                            <input
                                type="url"
                                value={form.photo_url}
                                onChange={(e) => setForm({ ...form, photo_url: e.target.value })}
                                placeholder="https://..."
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Notable Achievements
                            </label>
                            <textarea
                                rows={3}
                                value={form.achievements}
                                onChange={(e) => setForm({ ...form, achievements: e.target.value })}
                                placeholder="National scholarships, distinctions, or alumni highlights..."
                                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
                            />
                        </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                        <Link
                            href={`/${domain}/staff-panel/alumni-list`}
                            className="px-3.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
                        >
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-4 py-1.5 rounded-md text-xs font-medium bg-primary hover:bg-primary-dark text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[140px]"
                        >
                            {submitting ? <Loader size="sm" variant="white" /> : <span>Save Alumni Profile</span>}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
