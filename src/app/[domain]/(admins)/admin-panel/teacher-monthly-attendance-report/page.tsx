'use client';
import React, { useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function Page() {
  const { t } = useTranslation('common');
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [activeTab, setActiveTab] = useState<any>('overview');
    const [isSubmitting, setIsSubmitting] = useState<any>(false);
    const [submitted, setSubmitted] = useState<any>(false);
    const handleAction = (e: any) => {
        e.preventDefault();
        setIsSubmitting(true);
        setTimeout(() => {
            setIsSubmitting(false);
            setSubmitted(true);
            setTimeout(() => setSubmitted(false), 3000);
        }, 600);
    };
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Total Records")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">1,248</span>
            <span className="text-[10px] font-medium text-secondary">{"+"}{t("12% vs last term")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Active Status")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">98.4%</span>
            <span className="text-[10px] font-medium text-primary">{t("Synchronized")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Pending Action")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">14</span>
            <span className="text-[10px] font-medium text-secondary">{t("Needs review")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("System Cycle")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">2026-T1</span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Current Session")}</span>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-border transition"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active")}</option>
              <option value="pending">{t("Pending")}</option>
              <option value="completed">{t("Completed")}</option>
            </select>

            <button onClick={handleAction} disabled={isSubmitting} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition-colors cursor-pointer disabled:opacity-50">
              {isSubmitting ? 'Processing...' : 'Apply Filters'}
            </button>
          </div>
        </div>

        {submitted && (<div className="p-2.5 rounded text-xs bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-between">
            <span>{t("Action processed successfully for Monthly Details.")}</span>
            <span className="text-[10px] font-mono">{t("OK")}</span>
          </div>)}

        
        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
              <tr>
                <th className="px-3 py-2">{t("ID / Code")}</th>
                <th className="px-3 py-2">{t("Entity Name")}</th>
                <th className="px-3 py-2">{t("Category")}</th>
                <th className="px-3 py-2">{t("Last Updated")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal">
              {[
            { id: 'REC-101', name: 'Monthly Details Primary Entry', category: 'Teacher Attendance', date: '2026-10-08', status: 'Active' },
            { id: 'REC-102', name: 'Monthly Details Secondary Batch', category: 'Teacher Attendance', date: '2026-10-07', status: 'Pending' },
            { id: 'REC-103', name: 'Monthly Details Fallback Registry', category: 'Teacher Attendance', date: '2026-10-05', status: 'Active' },
            { id: 'REC-104', name: 'Monthly Details Archive Log', category: 'Teacher Attendance', date: '2026-09-28', status: 'Completed' },
        ].map((row: any, idx: any) => (<tr key={idx} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                  <td className="px-3 py-2 font-mono text-fg">{row.id}</td>
                  <td className="px-3 py-2 font-medium text-fg">{row.name}</td>
                  <td className="px-3 py-2 text-fg-subtle">{row.category}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">{row.date}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${row.status === 'Active'
                ? 'bg-secondary-soft text-secondary border-secondary-border'
                : row.status === 'Pending'
                    ? 'bg-secondary-soft text-secondary border-secondary-border'
                    : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1">
                    <button className="px-2 py-0.5 rounded text-[10px] font-medium border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover cursor-pointer">
                      {t("Edit")}</button>
                    <button className="px-2 py-0.5 rounded text-[10px] font-medium bg-primary text-light text-fg hover:opacity-90 cursor-pointer">
                      {t("View")}</button>
                  </td>
                </tr>))}
            </tbody>
          </table>
        </div>
        

        <div className="flex items-center justify-between text-[11px] text-fg-subtle pt-2 border-t border-border">
          <span>{t("Showing 1 to 4 of 1,248 entries")}</span>
          <div className="flex items-center gap-1 font-mono">
            <button className="px-2 py-0.5 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40">{t("Previous")}</button>
            <span className="px-2 py-0.5 bg-surface-muted bg-surface-hover rounded font-semibold text-fg">1</span>
            <button className="px-2 py-0.5 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover">{t("Next")}</button>
          </div>
        </div>
      </div>
    </div>);
}
