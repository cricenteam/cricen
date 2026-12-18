'use client';
import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function OfficerDashboardPage() {
  const { t } = useTranslation('common');
    const { website, tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [officer, setOfficer] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        async function fetchMe() {
            try {
                const res = await fetch(getApiEndpoint('officer/me'));
                if (res.ok) {
                    const data = await res.json();
                    setOfficer(data.officer || data.payload?.officer);
                    setPermissions(data.permissions || data.payload?.permissions || {});
                }
            }
            catch (err: any) {
                console.warn('Error fetching officer details in dashboard:', err);
            }
            finally {
                setLoading(false);
            }
        }
        fetchMe();
    }, [getApiEndpoint]);
    const permKeys = Object.keys(permissions);
    const allowedCount = permKeys.filter((k: any) => permissions[k]?.can_view).length;
    return (<div className="w-full space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">

            <span className="text-[10px] text-slate-400 font-mono">
              {officer ? ((officer.isActive ?? officer.is_active) ? 'Status: Verified & Active' : 'Status: Inactive') : 'Checking status...'}
            </span>
          </div>
          <h1 className="text-lg md:text-xl font-semibold text-slate-900 dark:text-white">
            {t("Welcome")}{","}{' '}{officer?.name || 'Officer'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Institutional Operations Portal for")}{' '}{website?.name || 'Campus'}{". "}{t("Manage granted package modules and records below")}{"."}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/officer/profile')} className="px-3 py-1.5 rounded text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition">
            {t("Manage Security")}</Link>
          <Link href={tenantUrl('/officer/settings')} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition">
            {t("Preferences")}</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Assigned Designation")}</p>
          <div className="mt-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate block">
              {officer?.designation || 'Officer'}
            </span>
            <span className="text-[10px] text-slate-500">{t("Official Campus Title")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Operational Department")}</p>
          <div className="mt-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate block">
              {officer?.department || 'General'}
            </span>
            <span className="text-[10px] text-slate-500">{t("Assigned Branch")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Package Modules")}</p>
          <div className="mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">
              {allowedCount}
            </span>
            <span className="text-[10px] text-primary ml-2">{t("Access Granted")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Current Session")}</p>
          <div className="mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">
              {new Date().getFullYear()}
            </span>
            <span className="text-[10px] text-slate-500 ml-2">{t("Active Cycle")}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {t("Assigned Operations Modules")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Module privileges configured for your officer ID by institution staff.")}</p>
        </div>

        {loading ? (<div className="py-12 flex justify-center items-center">
            <div className="loader loader-sm"/>
          </div>) : allowedCount === 0 ? (<div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-600 dark:text-slate-400">
            {t("No specific operational modules have been granted yet. Please contact campus administration to adjust your package module permissions.")}</div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {permKeys
                .filter((k: any) => permissions[k]?.can_view)
                .map((slug: any) => {
                const perm = permissions[slug];
                const s = String(slug || '').toLowerCase();
                let destination = '/officer';
                if (s.includes('hostel') || s.includes('residence') || s.includes('hall')) {
                    destination = s.includes('payment')
                        ? (s.includes('paid') && !s.includes('unpaid') ? '/officer/payment-residence-paid' : s.includes('unpaid') ? '/officer/payment-residence-unpaid' : '/officer/payment-residence-list')
                        : s.includes('fee') ? '/officer/fees-residence' : '/officer/residential';
                }
                else if (s.includes('library')) {
                    destination = '/officer/library';
                }
                else if (s.includes('club')) {
                    destination = '/officer/club';
                }
                else if (s.includes('event')) {
                    destination = '/officer/events';
                }
                else if (s.includes('notice')) {
                    destination = '/officer/notices';
                }
                else if (s === 'finance-counter') {
                    destination = '/officer/finance-counter';
                }
                else if (s === 'finance-withdraw-transactions') {
                    destination = '/officer/finance-withdraw-transactions';
                }
                else if (s === 'finance-withdraw') {
                    destination = '/officer/finance-withdraw';
                }
                else if (s === 'fee-accounting') {
                    destination = '/officer/fee-accounting';
                }
                else if (s === 'fees-education-configure') {
                    destination = '/officer/fees-education-configure';
                }
                else if (s === 'fees-education-make') {
                    destination = '/officer/fees-education-make';
                }
                else if (s === 'fees-admissions' || s === 'admission-fees') {
                    destination = '/officer/fees-admissions';
                }
                else if (s === 'fees-courses' || s === 'course-fees') {
                    destination = '/officer/fees-courses';
                }
                else if (s === 'fees-exam' || s === 'exam-fees') {
                    destination = '/officer/fees-exam';
                }
                else if (s === 'fees-residence') {
                    destination = '/officer/fees-residence';
                }
                else if (s === 'fees-others' || s === 'other-fees') {
                    destination = '/officer/fees-others';
                }
                else if (s === 'configure-payments' || s === 'payment-gateways' || s === 'settings') {
                    destination = '/officer/configure-payments';
                }
                else if (s === 'course-payments') {
                    destination = '/officer/course-payments';
                }
                else if (s === 'course-transactions') {
                    destination = '/officer/course-transactions';
                }
                else if (s === 'transactions' || s === 'accounting' || s === 'finance' || s === 'fees') {
                    destination = '/officer/transactions';
                }
                else if (s.startsWith('payment-education-')) {
                    destination = `/officer/${s}`;
                }
                else if (s.startsWith('payment-admission-')) {
                    destination = `/officer/${s}`;
                }
                else if (s.startsWith('payment-exam-')) {
                    destination = `/officer/${s}`;
                }
                else if (s.startsWith('payment-residence-')) {
                    destination = `/officer/${s}`;
                }
                else if (s.startsWith('payment-other-')) {
                    destination = `/officer/${s}`;
                }
                else if (s === 'courses') {
                    destination = '/officer/fees-courses';
                }
                return (<div key={slug} className="p-3.5 border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {perm.module_name || slug}
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {slug}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t("Institutional package module authorized for operations.")}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[10px]">
                      <div className="space-x-1.5 text-slate-500">
                        {perm.can_create && <span className="text-primary font-medium">{"+"}{t("Create")}</span>}
                        {perm.can_edit && <span className="text-secondary font-medium">{t("Edit")}</span>}
                        {perm.can_delete && <span className="text-secondary-dark dark:text-secondary-light font-medium">{t("Delete")}</span>}
                      </div>

                      <Link href={tenantUrl(destination)} className="font-medium text-slate-900 dark:text-white hover:underline">
                        {t("Open Desk")}{" →"}</Link>
                    </div>
                  </div>);
            })}
          </div>)}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {t("Officer Responsibilities & Policy Notes")}</h2>
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
          <p>
            {"• "}{t("All actions logged under your officer credentials are associated with your active multi-device token sessions")}{"."}</p>
          <p>
            {"• "}{t("Ensure two-factor authentication is kept active under Officer Profile for higher administrative integrity")}{"."}</p>
          <p>
            {"• "}{t("If you require access to additional school modules, request your staff administrator to update your package permissions matrix")}{"."}</p>
        </div>
      </div>
    </div>);
}
