import React from 'react';
import Link from 'next/link';
import { FiBook, FiLayers, FiUsers } from 'react-icons/fi';

export const metadata = {
    title: 'Academic Subjects | Staff Panel',
    description: 'Manage academic subject mappings and subject teacher allocations.',
};

export default async function AcademicSubjectLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ domain: string }>;
}) {
    const { domain } = await params;

    return (
        <div className="w-full space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        <span>Staff Portal</span>
                        <span className="text-slate-300 dark:text-slate-600">/</span>
                        <span>Academic</span>
                        <span className="text-slate-300 dark:text-slate-600">/</span>
                        <span className="text-slate-900 dark:text-slate-200 font-semibold">Academic Subjects</span>
                    </div>
                    <h1 className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-2 tracking-tight">
                        <FiLayers className="w-4 h-4 text-primary dark:text-primary-light" />
                        <span>Academic Subjects</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light">
                            Curriculum Mapping
                        </span>
                    </h1>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        href={`/${domain}/staff-panel/subjects`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary/40 hover:text-primary transition-colors"
                    >
                        <FiBook className="w-3.5 h-3.5" />
                        <span>Subjects</span>
                    </Link>
                    <Link
                        href={`/${domain}/staff-panel/teacher-assign`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-primary/30 bg-primary/10 text-primary-dark dark:text-primary-light hover:bg-primary/15 transition-colors"
                    >
                        <FiUsers className="w-3.5 h-3.5" />
                        <span>Teacher Allocation</span>
                    </Link>
                </div>
            </div>

            <div className="w-full">
                {children}
            </div>
        </div>
    );
}
