import React from 'react';

export const metadata: any = {
  title: 'Transaction Fee | Admin Panel',
  description: 'Configure per-transaction gateway fee added server-side to online student, applicant, and learner checkouts.',
};

export default function Layout({ children }: any) {
  return (
    <div className="w-full space-y-4 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle font-medium">
            <span>Admin Portal</span>
            <span className="text-fg-muted">/</span>
            <span>Finance</span>
            <span className="text-fg-muted">/</span>
            <span className="text-fg font-semibold">Transaction Fee</span>
          </div>
          <h1 className="text-lg font-semibold text-fg mt-0.5 tracking-tight">
            Gateway Transaction Fee
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-surface-muted text-fg-muted border border-border">
            Admin-Only Config
          </span>
        </div>
      </div>

      <div className="w-full">{children}</div>
    </div>
  );
}
