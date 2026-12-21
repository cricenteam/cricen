'use client';
import React from 'react';

export default function StudentFilterEmptyState({
    title = 'Select Academic Filters to View Data',
    description = 'Use the filter bar above to choose the relevant academic filters and click "View Data" to display records.',
}: any) {
    return (
        <div className="bg-surface border border-border rounded p-8 text-center space-y-2">
            <h4 className="text-sm font-semibold text-fg">
                {title}
            </h4>
            <p className="text-xs text-fg-subtle max-w-md mx-auto leading-relaxed">
                {description}
            </p>
        </div>
    );
}
