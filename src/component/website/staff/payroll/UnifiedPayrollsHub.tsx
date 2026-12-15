'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import PayrollsScaleManager from './PayrollsScaleManager';
import useTranslation from 'next-translate/useTranslation';
export default function UnifiedPayrollsHub() {
  const { t } = useTranslation('common');
    const [activeTab, setActiveTab] = useState<any>('teacher');
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link href="./salary-teacher" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors shadow-2xs group">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Teacher Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">{t("Assign Salaries")}</span>
            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200">→</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{t("Map scales to academic teaching staff")}</p>
        </Link>

        <Link href="./salary-teacher-payments" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors shadow-2xs group">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Teacher Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">{t("Teacher Payments")}</span>
            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200">→</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{t("Monthly disbursements & payslips")}</p>
        </Link>

        <Link href="./salary-officers" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors shadow-2xs group">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Officer Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">{t("Assign Salaries")}</span>
            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200">→</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{t("Map scales to administrative officers")}</p>
        </Link>

        <Link href="./salary-officer-payments" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 hover:border-slate-400 dark:hover:border-slate-600 transition-colors shadow-2xs group">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Officer Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">{t("Officer Payments")}</span>
            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200">→</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">{t("Monthly disbursements & payslips")}</p>
        </Link>
      </div>

      <div className="border-b border-slate-200 dark:border-slate-800 flex gap-2">
        <button onClick={() => setActiveTab('teacher')} className={`py-2 px-3 text-xs font-semibold border-b-2 transition-colors ${activeTab === 'teacher'
            ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
            : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
          {t("Teacher Payroll Scales")}</button>
        <button onClick={() => setActiveTab('officer')} className={`py-2 px-3 text-xs font-semibold border-b-2 transition-colors ${activeTab === 'officer'
            ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
            : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
          {t("Officer Payroll Scales")}</button>
      </div>

      {activeTab === 'teacher' ? (<PayrollsScaleManager roleType="teacher" title={t("Teacher Payroll Scales")} subtitle="Define base salary and allowance schedules for academic teaching personnel."/>) : (<PayrollsScaleManager roleType="officer" title={t("Officer Payroll Scales")} subtitle="Define base salary and allowance schedules for administrative officer personnel."/>)}
    </div>);
}
