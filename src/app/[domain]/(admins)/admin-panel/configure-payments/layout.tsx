import React from 'react';
export const metadata: any = {
    title: 'Payment Gateways & Routing | Admin Panel',
    description: 'Manage institutional payment gateway accounts, credentials, and fee routing assignments.',
};
export default function Layout({ children }: any) {
    return (<div className="w-full space-y-4 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle font-medium">
            <span>Admin Portal</span>
            <span className="text-fg-muted">/</span>
            <span>Configuration</span>
            <span className="text-fg-muted">/</span>
            <span className="text-fg font-semibold">Payment Gateways</span>
          </div>
          <h1 className="text-xl font-bold text-fg mt-0.5 tracking-tight flex items-center gap-2">
            Multi-Gateway & Task Routing Engine
          </h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            Configure merchant accounts for bKash, Nagad, Stripe, SSLCommerz, Paddle, Sonali Gateway, and SurjoPay with sandbox/live switching and fee task routing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-surface-muted bg-surface-hover text-fg-muted border border-border">
            Configuration
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/25">
            Operational
          </span>
        </div>
      </div>

      <div className="w-full">
        {children}
      </div>
    </div>);
}
