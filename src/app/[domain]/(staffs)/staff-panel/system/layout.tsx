import React from 'react';
export const metadata: any = {
    title: 'System & Architecture | Staff Panel',
    description: 'Manage institution profile, domains, academic hierarchy, and platform configuration.',
};
export default function Layout({ children }: any) {
    return (<div className="w-full space-y-4 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle font-medium">
            <span>Staff Portal</span>
            <span className="text-fg-muted">/</span>
            <span>Administration</span>
            <span className="text-fg-muted">/</span>
            <span className="text-fg font-semibold">System & Architecture</span>
          </div>
          <h1 className="text-lg font-semibold text-fg mt-0.5 tracking-tight">
            System & Architecture Studio
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-surface-muted bg-surface-hover text-fg-muted border border-border">
            System Core
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-primary-soft text-primary border border-primary-border">
            Modular Hierarchy
          </span>
        </div>
      </div>

      <div className="w-full">
        {children}
      </div>
    </div>);
}
