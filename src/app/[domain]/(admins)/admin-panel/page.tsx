'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';

export default function AdminHomePage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';
  const { getApiEndpoint, tenantUrl, website } = useTenantWebsite();
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [instituteInfo, setInstituteInfo] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let ignore = false;
    const fetchDashboard = async () => {
      try {
        const endpoint = getApiEndpoint
          ? getApiEndpoint('admin-panel/dashboard')
          : domain
            ? `/api/${domain}/admin-panel/dashboard`
            : '/api/admin-panel/dashboard';
        const res = await fetch(endpoint);
        if (ignore) return;
        if (res.ok) {
          const json = await res.json();
          const stats = json.payload?.stats || json.paylod?.stats || json.stats;
          setCalendarEvents(json.calendarEvents || stats?.calendarEvents || []);
          setInstituteInfo(json.instituteInfo || stats?.instituteInfo || null);
        }
      } catch (err) {
        console.error('Failed to load admin home:', err);
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    fetchDashboard();
    return () => {
      ignore = true;
    };
  }, [getApiEndpoint, domain]);

  if (loading) {
    return <TenantLoader fullScreen={false} />;
  }

  const info = instituteInfo || {
    name: website?.name || 'Educational Institution',
    institution_type: website?.institution_type || 'Institution',
    eiin: website?.eiin || null,
    phone: website?.contact_phone || website?.phone || null,
    email: website?.contact_email || website?.email || null,
    currency: website?.currency || 'BDT',
    domain: website?.domain || website?.slug || '',
    address: website?.address || null,
  };

  return (
    <div className="w-full flex flex-col gap-5 pb-10">
      <DashboardCalendar
        title={t('Institution Operations Calendar')}
        subtitle={t('Upcoming campus events, exam schedules, admission deadlines, and notices')}
        events={calendarEvents}
      />

      <div className="bg-surface border border-border rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="text-sm font-semibold text-fg">{t('Institute Information Overview')}</h2>
            <p className="text-xs text-fg-muted">{info.address || info.domain || t('Institutional profile & academic settings')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={tenantUrl('/admin-panel/academic-expenses')} className="magic-btn-primary text-xs py-1.5 px-3">
              {t('Academic Expenses')}
            </Link>
            <Link href={tenantUrl('/admin-panel/settings')} className="magic-btn-secondary text-xs py-1.5 px-3">
              {t('Update Settings')}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded border border-border bg-surface-muted/40">
            <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t('Institution Name')}</span>
            <span className="font-semibold text-fg mt-0.5 block truncate">{info.name}</span>
          </div>
          <div className="p-3 rounded border border-border bg-surface-muted/40">
            <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t('Portal Type / EIIN')}</span>
            <span className="font-semibold text-fg mt-0.5 block truncate">
              {info.institution_type}
              {info.eiin ? ` • ${info.eiin}` : ''}
            </span>
          </div>
          <div className="p-3 rounded border border-border bg-surface-muted/40">
            <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t('Contact Desk')}</span>
            <span className="font-medium text-fg-muted mt-0.5 block truncate">{info.phone || info.email || t('Not configured')}</span>
          </div>
          <div className="p-3 rounded border border-border bg-surface-muted/40">
            <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t('Currency & Domain')}</span>
            <span className="font-mono font-medium text-fg-muted mt-0.5 block truncate">
              {info.currency} • {info.domain || '—'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
