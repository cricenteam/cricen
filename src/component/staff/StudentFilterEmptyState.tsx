'use client';
import React from 'react';

export default function StudentFilterEmptyState({
    title = 'Select Academic Filters to View Data',
    description = 'Use the filter bar above to choose the relevant academic filters and click "View Data" to display records.',
}: any) {
    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-8 text-center space-y-2 shadow-2xs">
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {title}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                {description}
            </p>
        </div>
    );
}
