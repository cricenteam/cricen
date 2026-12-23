'use client';

import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';

function resolveOfficerDestination(slug: string): string {
  const s = String(slug || '').toLowerCase();
  if (s.includes('hostel') || s.includes('residence') || s.includes('hall')) {
    return s.includes('payment')
      ? s.includes('paid') && !s.includes('unpaid')
        ? '/officer/payment-residence-paid'
        : s.includes('unpaid')
          ? '/officer/payment-residence-unpaid'
          : '/officer/payment-residence-list'
      : s.includes('fee')
        ? '/officer/fees-residence'
        : '/officer/residential';
  }
  if (s.includes('library')) return '/officer/library';
  if (s.includes('club')) return '/officer/club';
  if (s.includes('event')) return '/officer/events';
  if (s.includes('notice')) return '/officer/notices';
  if (s === 'finance-counter') return '/officer/finance-counter';
  if (s === 'finance-withdraw-transactions') return '/officer/finance-withdraw-transactions';
  if (s === 'finance-withdraw') return '/officer/finance-withdraw';
  if (s === 'fee-accounting') return '/officer/fee-accounting';
  if (s === 'fees-education-configure') return '/officer/fees-education-configure';
  if (s === 'fees-education-make') return '/officer/fees-education-make';
  if (s === 'fees-admissions' || s === 'admission-fees') return '/officer/fees-admissions';
  if (s === 'fees-courses' || s === 'course-fees') return '/officer/fees-courses';
  if (s === 'fees-exam' || s === 'exam-fees') return '/officer/fees-exam';
  if (s === 'fees-others' || s === 'other-fees') return '/officer/fees-others';
  if (s === 'configure-payments' || s === 'payment-gateways' || s === 'settings') return '/officer/configure-payments';
  if (s === 'course-payments') return '/officer/course-payments';
  if (s === 'course-transactions') return '/officer/course-transactions';
  if (s === 'transactions' || s === 'accounting' || s === 'finance' || s === 'fees') return '/officer/transactions';
  if (
    s.startsWith('payment-education-') ||
    s.startsWith('payment-admission-') ||
    s.startsWith('payment-exam-') ||
    s.startsWith('payment-residence-') ||
    s.startsWith('payment-other-')
  ) {
    return `/officer/${s}`;
  }
  if (s === 'courses') return '/officer/fees-courses';
  return '/officer';
}

export default function OfficerDashboardPage() {
  const { t } = useTranslation('common');
  const { tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [permissions, setPermissions] = useState<Record<string, any>>({});
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function load() {
      try {
        const [meRes, dashRes] = await Promise.all([
          fetch(getApiEndpoint('officer/me')),
          fetch(getApiEndpoint('officer/dashboard')).catch(() => null),
        ]);
        if (meRes.ok) {
          const data = await meRes.json();
          setPermissions(data.permissions || data.payload?.permissions || {});
        }
        if (dashRes && dashRes.ok) {
          const dData = await dashRes.json();
          setCalendarEvents(dData.calendarEvents || []);
        }
      } catch (err) {
        console.warn('Error loading officer home:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [getApiEndpoint]);

  const allowedSlugs = Object.keys(permissions).filter((k) => permissions[k]?.can_view);

  return (
    <div className="w-full space-y-5">
      <DashboardCalendar
        title={t('Officer Schedule & Operations Calendar')}
        subtitle={t('Events, notices, exam schedules, and dates scoped to your assigned permissions')}
        events={calendarEvents}
      />

      <div className="bg-surface border border-border rounded p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-fg">{t('Quick-Access Modules')}</h2>
          <p className="text-xs text-fg-subtle mt-0.5">{t('Strictly filtered to your assigned officer permissions.')}</p>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center items-center">
            <div className="loader loader-sm" />
          </div>
        ) : allowedSlugs.length === 0 ? (
          <div className="p-4 bg-bg-subtle border border-border rounded text-xs text-fg-muted">
            {t('No specific operational modules have been granted yet.')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {allowedSlugs.map((slug) => {
              const perm = permissions[slug];
              const destination = resolveOfficerDestination(slug);
              return (
                <div key={slug} className="p-3.5 border border-border rounded bg-bg-subtle flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-fg">{perm.module_name || slug}</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-surface-muted text-fg-muted">{slug}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-border text-[10px]">
                    <div className="space-x-1.5 text-fg-subtle">
                      {perm.can_create && <span className="text-primary font-medium">+{t('Create')}</span>}
                      {perm.can_edit && <span className="text-secondary font-medium">{t('Edit')}</span>}
                      {perm.can_delete && <span className="text-secondary-dark dark:text-secondary-light font-medium">{t('Delete')}</span>}
                    </div>
                    <Link href={tenantUrl(destination)} className="font-medium text-fg hover:underline">
                      {t('Open Desk')} →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
