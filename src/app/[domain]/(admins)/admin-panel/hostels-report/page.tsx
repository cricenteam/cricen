'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiBarChart2 } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsReportSummaryPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [kpi, setKpi] = useState<any>({});
  const [hostelBreakdown, setHostelBreakdown] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/reports'), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load hostel summary report.');
      const p = data.payload || data;
      setKpi(p.kpi || {});
      setHostelBreakdown(p.hostelBreakdown || []);
      setCurrency(data.currency || p.currency || 'BDT');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiBarChart2 className="text-primary" /> {t('Hostels Overview & Occupancy Report')}
          </h1>
          <p className="text-xs text-fg-muted">{t('Seat capacity, vacant, pending, allocated counts, and recurring monthly revenue.')}</p>
        </div>
        <button type="button" onClick={loadReport} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: t('Total Hostels'), value: kpi.total_hostels ?? 0 },
              { label: t('Total Seats'), value: kpi.total_capacity ?? 0 },
              { label: t('Vacant Seats'), value: kpi.vacant_seats ?? 0, tone: 'primary' },
              { label: t('Pending Seats'), value: kpi.pending_seats ?? 0, tone: 'secondary' },
              { label: t('Allocated Seats'), value: kpi.allocated_seats ?? 0 },
              { label: t('Monthly Projected'), value: `${currency} ${Number(kpi.monthly_revenue || 0).toFixed(0)}` },
            ].map((item, i) => (
              <div key={i} className="magic-card p-3 space-y-1">
                <div className="text-[11px] text-fg-muted">{item.label}</div>
                <div className={`text-lg font-semibold font-mono ${item.tone === 'primary' ? 'text-primary' : item.tone === 'secondary' ? 'text-secondary' : 'text-fg'}`}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          <div className="magic-card overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">{t('Hostel')}</th>
                  <th className="py-2.5 px-3">{t('Provost')}</th>
                  <th className="py-2.5 px-3">{t('Rooms / Total Seats')}</th>
                  <th className="py-2.5 px-3">{t('Vacant')}</th>
                  <th className="py-2.5 px-3">{t('Pending')}</th>
                  <th className="py-2.5 px-3">{t('Allocated')}</th>
                  <th className="py-2.5 px-3 text-right">{t('Occupancy')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hostelBreakdown.map((h) => (
                  <tr key={h.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 font-semibold text-fg">{h.name}</td>
                    <td className="py-2.5 px-3 text-fg-muted">{h.provost_name || '—'}</td>
                    <td className="py-2.5 px-3 font-mono">{h.total_rooms} / {h.total_seats}</td>
                    <td className="py-2.5 px-3 font-mono text-primary font-semibold">{h.vacant_seats}</td>
                    <td className="py-2.5 px-3 font-mono text-secondary font-semibold">{h.pending_seats}</td>
                    <td className="py-2.5 px-3 font-mono">{h.allocated_seats}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{h.occupancy_rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
