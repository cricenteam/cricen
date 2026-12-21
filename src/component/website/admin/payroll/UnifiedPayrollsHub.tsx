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
        <Link href="./salary-teacher" className="bg-surface border border-border rounded p-3 hover:border-border-hover transition-colors group">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Teacher Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-fg">{t("Assign Salaries")}</span>
            <span className="text-xs text-fg-subtle group-hover:text-fg-muted group-hover:text-fg">→</span>
          </div>
          <p className="text-[11px] text-fg-subtle mt-0.5">{t("Map scales to academic teaching admin")}</p>
        </Link>

        <Link href="./salary-teacher-payments" className="bg-surface border border-border rounded p-3 hover:border-border-hover transition-colors group">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Teacher Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-fg">{t("Teacher Payments")}</span>
            <span className="text-xs text-fg-subtle group-hover:text-fg-muted group-hover:text-fg">→</span>
          </div>
          <p className="text-[11px] text-fg-subtle mt-0.5">{t("Monthly disbursements & payslips")}</p>
        </Link>

        <Link href="./salary-officers" className="bg-surface border border-border rounded p-3 hover:border-border-hover transition-colors group">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Officer Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-fg">{t("Assign Salaries")}</span>
            <span className="text-xs text-fg-subtle group-hover:text-fg-muted group-hover:text-fg">→</span>
          </div>
          <p className="text-[11px] text-fg-subtle mt-0.5">{t("Map scales to administrative officers")}</p>
        </Link>

        <Link href="./salary-officer-payments" className="bg-surface border border-border rounded p-3 hover:border-border-hover transition-colors group">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Officer Subsystem")}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-semibold text-fg">{t("Officer Payments")}</span>
            <span className="text-xs text-fg-subtle group-hover:text-fg-muted group-hover:text-fg">→</span>
          </div>
          <p className="text-[11px] text-fg-subtle mt-0.5">{t("Monthly disbursements & payslips")}</p>
        </Link>
      </div>

      <div className="border-b border-border flex gap-2">
        <button onClick={() => setActiveTab('teacher')} className={`py-2 px-3 text-xs font-semibold border-b-2 transition-colors ${activeTab === 'teacher'
            ? 'border-border text-fg border-fg'
            : 'border-transparent text-fg-subtle hover:text-fg-muted'}`}>
          {t("Teacher Payroll Scales")}</button>
        <button onClick={() => setActiveTab('officer')} className={`py-2 px-3 text-xs font-semibold border-b-2 transition-colors ${activeTab === 'officer'
            ? 'border-border text-fg border-fg'
            : 'border-transparent text-fg-subtle hover:text-fg-muted'}`}>
          {t("Officer Payroll Scales")}</button>
      </div>

      {activeTab === 'teacher' ? (<PayrollsScaleManager roleType="teacher" title={t("Teacher Payroll Scales")} subtitle="Define base salary and allowance schedules for academic teaching personnel."/>) : (<PayrollsScaleManager roleType="officer" title={t("Officer Payroll Scales")} subtitle="Define base salary and allowance schedules for administrative officer personnel."/>)}
    </div>);
}
