'use client';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ManagementHallPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>({ kpi: {}, hallBreakdown: [] });
  const [appStats, setAppStats] = useState<any>({});
  const [feeMetrics, setFeeMetrics] = useState<any>({});
  const [currency, setCurrency] = useState('BDT');
  const [error, setError] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [repRes, appRes, feeRes] = await Promise.all([
        fetch(getApiEndpoint('/staff/panel/residence/reports')).then((r) => r.json()),
        fetch(getApiEndpoint('/staff/panel/residence/applications')).then((r) => r.json()),
        fetch(getApiEndpoint('/staff/panel/residence/fees')).then((r) => r.json()),
      ]);
      if (repRes.success) setReport(repRes.payload || {});
      else setError(repRes.error || 'Failed to load residence metrics.');
      if (appRes.success) setAppStats(appRes.payload?.stats || {});
      if (feeRes.success) {
        setFeeMetrics(feeRes.payload?.metrics || {});
        if (feeRes.currency) setCurrency(feeRes.currency);
      }
    } catch {
      setError('Network error while loading hall management dashboard.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const kpi = report.kpi || {};
  const halls = report.hallBreakdown || [];

  if (loading && !halls.length && !error) {
    return <TenantLoader fullScreen={false} />;
  }

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Residence & Hall Executive Hub")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Central command for residence halls, rooms, seat allocations, student applications, and hall fee collections.")}</p>
        </div>
        <button
          onClick={loadHub}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          {loading ? 'Refreshing...' : 'Refresh Hub'}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Active Halls")}</p>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1">{kpi.total_halls ?? 0}</div>
          <span className="text-[10px] text-slate-500">{kpi.total_rooms ?? 0} {t("rooms")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Occupied Seats")}</p>
          <div className="text-lg font-bold font-mono text-secondary dark:text-secondary-light mt-1">{kpi.occupied_seats ?? 0}</div>
          <span className="text-[10px] text-slate-500">{t("of")}{' '}{kpi.total_capacity ?? 0} {t("capacity")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Vacant Seats")}</p>
          <div className="text-lg font-bold font-mono text-primary dark:text-primary-light mt-1">{kpi.vacant_seats ?? 0}</div>
          <span className="text-[10px] text-primary dark:text-primary-light">{t("Ready to assign")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Pending Requests")}</p>
          <div className="text-lg font-bold font-mono text-secondary dark:text-secondary-light mt-1">{appStats.pending ?? 0}</div>
          <span className="text-[10px] text-slate-500">{appStats.approved ?? 0} {t("approved")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Fees Collected")}</p>
          <div className="text-lg font-bold font-mono text-primary dark:text-primary-light mt-1">{currency} {Number(feeMetrics.total_collected ?? 0).toLocaleString()}</div>
          <span className="text-[10px] text-slate-500">{feeMetrics.paid_count ?? 0} {t("invoices paid")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Pending Dues")}</p>
          <div className="text-lg font-bold font-mono text-secondary dark:text-secondary-light mt-1">{currency} {Number(feeMetrics.total_due ?? 0).toLocaleString()}</div>
          <span className="text-[10px] text-slate-500">{feeMetrics.unpaid_count ?? 0} {t("unpaid bills")}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          {t("Residence Workstations & Fee Desks")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          {[
            { title: 'Halls & Dormitories →', desc: 'Create halls, assign provosts & rates', href: '/staff-panel/residence-list' },
            { title: 'Rooms & Seat Matrix →', desc: 'Manage floors, rooms, capacities & beds', href: '/staff-panel/residence-room' },
            { title: 'Seat Allocations Desk →', desc: 'Assign seats & enforce gender policy', href: '/staff-panel/residence-allocations' },
            { title: 'Applications Queue →', desc: 'Approve or reject student seat requests', href: '/staff-panel/residence-applicants' },
            { title: 'Clearance & Disallocation →', desc: 'Vacate residents & record clearance', href: '/staff-panel/residence-disallocations' },
            { title: 'Generate Residence Fees →', desc: 'Bill monthly rents & counter collect', href: '/staff-panel/fees-residence' },
            { title: 'Residence Payments Ledger →', desc: 'Track paid, partial & unpaid invoices', href: '/staff-panel/payment-residence-list' },
            { title: 'Vacancy & Fee Reports →', desc: 'Hall occupancy & billing summaries', href: '/staff-panel/residence-report' },
          ].map((item) => (
            <Link
              key={item.href}
              href={tenantUrl(item.href)}
              className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block"
            >
              <div className="font-semibold text-slate-900 dark:text-white">{item.title}</div>
              <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          {t("Hall Breakdown & Live Occupancy")}</h2>
        {halls.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            {t("No residence halls registered yet. Visit Halls & Dormitories to configure one.")}</div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2">{t("Hall Name & Provost")}</th>
                  <th className="px-3 py-2">{t("Category")}</th>
                  <th className="px-3 py-2 text-center">{t("Rooms")}</th>
                  <th className="px-3 py-2 text-center">{t("Occupied / Total Seats")}</th>
                  <th className="px-3 py-2 text-right">{t("Occupancy")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {halls.map((h: any) => (
                  <tr key={h.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900 dark:text-white">{h.name}</div>
                      <div className="text-[10px] text-slate-400">{h.provost_name || 'No provost assigned'}</div>
                    </td>
                    <td className="px-3 py-2 capitalize">{h.gender || 'male'}</td>
                    <td className="px-3 py-2 text-center font-mono">{h.total_rooms ?? 0}</td>
                    <td className="px-3 py-2 text-center font-mono">
                      <span className="text-primary dark:text-primary-light font-semibold">{h.occupied_seats ?? 0}</span> / {h.total_seats ?? 0}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{h.occupancy_rate ?? 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
