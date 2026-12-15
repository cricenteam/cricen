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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Records")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">1,248</span>
            <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">{"+"}{t("12% vs last term")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active Status")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">98.4%</span>
            <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400">{t("Synchronized")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Pending Action")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">14</span>
            <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">{t("Needs review")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("System Cycle")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">2026-T1</span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{t("Current Session")}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active")}</option>
              <option value="pending">{t("Pending")}</option>
              <option value="completed">{t("Completed")}</option>
            </select>

            <button onClick={handleAction} disabled={isSubmitting} className="px-3 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-50">
              {isSubmitting ? 'Processing...' : 'Apply Filters'}
            </button>
          </div>
        </div>

        {submitted && (<div className="p-2.5 rounded text-xs bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
            <span>{t("Action processed successfully for Monthly Details.")}</span>
            <span className="text-[10px] font-mono">{t("OK")}</span>
          </div>)}

        
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{t("ID / Code")}</th>
                <th className="px-3 py-2">{t("Entity Name")}</th>
                <th className="px-3 py-2">{t("Category")}</th>
                <th className="px-3 py-2">{t("Last Updated")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {[
            { id: 'REC-101', name: 'Monthly Details Primary Entry', category: 'Teacher Attendance', date: '2026-10-08', status: 'Active' },
            { id: 'REC-102', name: 'Monthly Details Secondary Batch', category: 'Teacher Attendance', date: '2026-10-07', status: 'Pending' },
            { id: 'REC-103', name: 'Monthly Details Fallback Registry', category: 'Teacher Attendance', date: '2026-10-05', status: 'Active' },
            { id: 'REC-104', name: 'Monthly Details Archive Log', category: 'Teacher Attendance', date: '2026-09-28', status: 'Completed' },
        ].map((row: any, idx: any) => (<tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-3 py-2 font-mono text-slate-900 dark:text-slate-200">{row.id}</td>
                  <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{row.name}</td>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{row.category}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">{row.date}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${row.status === 'Active'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                : row.status === 'Pending'
                    ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1">
                    <button className="px-2 py-0.5 rounded text-[10px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                      {t("Edit")}</button>
                    <button className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 cursor-pointer">
                      {t("View")}</button>
                  </td>
                </tr>))}
            </tbody>
          </table>
        </div>
        

        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span>{t("Showing 1 to 4 of 1,248 entries")}</span>
          <div className="flex items-center gap-1 font-mono">
            <button className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40">{t("Previous")}</button>
            <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-semibold text-slate-900 dark:text-white">1</span>
            <button className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800">{t("Next")}</button>
          </div>
        </div>
      </div>
    </div>);
}
