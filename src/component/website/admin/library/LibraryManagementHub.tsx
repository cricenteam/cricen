'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function LibraryManagementHub({ isOfficer = false }: any) {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        fetch(getApiEndpoint(isOfficer ? 'officer/library/stats' : 'admin-panel/library/stats'))
            .then((res: any) => res.json())
            .then((data: any) => {
            if (data.success)
                setStats(data.stats);
        })
            .catch((err: any) => console.error('Error loading library stats:', err))
            .finally(() => setLoading(false));
    }, [getApiEndpoint]);
    const basePath = isOfficer ? '/officer/library' : '/admin-panel';
    return (<div className="w-full space-y-4">
      <div className="bg-surface border border-border rounded p-4">
        <h2 className="text-base font-semibold text-fg">
          {t("Library Management Subsystem")}</h2>
        <p className="text-xs text-fg-subtle mt-0.5">
          {t("Integrated catalog accessioning, student & faculty borrowing circulation, shelf capacity monitoring, and stock control.")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Total Catalog Titles")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">
              {stats?.total_titles ?? '—'}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Titles")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Available on Shelves")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">
              {stats?.total_available_copies ?? '—'}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">
              {t("of")}{' '}{stats?.total_inventory_copies ?? '—'} {t("total copies")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Active Student Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {stats?.active_student_loans ?? '—'}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">
              {stats?.overdue_student_loans ? `${stats.overdue_student_loans} overdue` : '0 overdue'}
            </span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Active Faculty Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {stats?.active_teacher_loans ?? '—'}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">
              {stats?.overdue_teacher_loans ? `${stats.overdue_teacher_loans} overdue` : '0 overdue'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded p-4 space-y-3">
          <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
            {t("Setup & Entities")}</h3>
          <div className="space-y-1.5 text-xs">
            <Link href={tenantUrl(isOfficer ? '/officer/library/setup' : '/admin-panel/library-book-category')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Book Categories")}</span>
              <span className="font-mono text-[11px] text-fg-subtle">{stats?.total_categories ?? 0}</span>
            </Link>
            <Link href={tenantUrl(isOfficer ? '/officer/library/setup' : '/admin-panel/library-book-writer')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Authors & Writers")}</span>
              <span className="font-mono text-[11px] text-fg-subtle">{stats?.total_writers ?? 0}</span>
            </Link>
            <Link href={tenantUrl(isOfficer ? '/officer/library/setup' : '/admin-panel/library-books-publishers')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Publishers")}</span>
              <span className="font-mono text-[11px] text-fg-subtle">{stats?.total_publishers ?? 0}</span>
            </Link>
            <Link href={tenantUrl(isOfficer ? '/officer/library/shelves' : '/admin-panel/library-bookshelf')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Shelf Locations & Capacity")}</span>
              <span className="font-mono text-[11px] text-fg-subtle">{stats?.total_shelves ?? 0} {t("racks")}</span>
            </Link>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-4 space-y-3">
          <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
            {t("Books & Stock")}</h3>
          <div className="space-y-1.5 text-xs">
            <Link href={tenantUrl(isOfficer ? '/officer/library/books' : '/admin-panel/library-books')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("All Catalogued Books")}</span>
              <span className="font-mono text-[11px] text-fg-subtle">{stats?.total_titles ?? 0} {t("titles")}</span>
            </Link>
            <div className="p-2 rounded bg-bg-subtle bg-surface-hover text-[11px] text-fg-muted text-fg-subtle space-y-1">
              <div className="flex justify-between">
                <span>{t("Out of Stock Titles")}{":"}</span>
                <span className="font-semibold text-primary">{stats?.out_of_stock_titles ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("Available Physical Books")}{":"}</span>
                <span className="font-semibold text-secondary">{stats?.total_available_copies ?? 0}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-4 space-y-3">
          <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
            {t("Circulation Desks")}</h3>
          <div className="space-y-1.5 text-xs">
            <Link href={tenantUrl(isOfficer ? '/officer/library/student-circulation' : '/admin-panel/library-student-issue')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Student Book Issue Desk")}</span>
              <span className="font-mono text-[11px] text-primary">{stats?.active_student_loans ?? 0} {t("active")}</span>
            </Link>
            <Link href={tenantUrl(isOfficer ? '/officer/library/student-circulation' : '/admin-panel/library-student-return')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Student Book Return Desk")}</span>
              <span className="font-mono text-[11px] text-fg-subtle">{stats?.student_return_logs ?? 0} {t("logs")}</span>
            </Link>
            <Link href={tenantUrl(isOfficer ? '/officer/library/teacher-circulation' : '/admin-panel/library-teacher-issue')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Faculty Book Issue Desk")}</span>
              <span className="font-mono text-[11px] text-primary">{stats?.active_teacher_loans ?? 0} {t("active")}</span>
            </Link>
            <Link href={tenantUrl(isOfficer ? '/officer/library/teacher-circulation' : '/admin-panel/library-teacher-return')} className="flex items-center justify-between p-2 rounded hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted">
              <span>{t("Faculty Book Return Desk")}</span>
              <span className="font-mono text-[11px] text-fg-subtle">{stats?.teacher_return_logs ?? 0} {t("logs")}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>);
}
