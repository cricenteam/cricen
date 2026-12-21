import React from 'react';
export const metadata: any = {
    title: 'Class Routine | Staff Panel',
    description: 'Manage timetable and period allocations for classes and sections.',
};
export default function Layout({ children }: any) {
    return (<div className="w-full space-y-4 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle font-medium">
            <span>Staff Portal</span>
            <span className="text-fg-muted">/</span>
            <span>Class</span>
            <span className="text-fg-muted">/</span>
            <span className="text-fg font-semibold">Class Routine</span>
          </div>
          <h1 className="text-lg font-semibold text-fg mt-0.5 tracking-tight">
            Class Routine &amp; Timetable
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-surface-muted bg-surface-hover text-fg-muted border border-border">
            Class Management
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-secondary-soft text-secondary border border-secondary-border">
            Timetable Engine
          </span>
        </div>
      </div>

      <div className="w-full">
        {children}
      </div>
    </div>);
}
