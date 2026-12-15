'use client';
import React, { useState, useEffect, useCallback } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { FiRefreshCw } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ResidenceReportPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState('BDT');
  const [data, setData] = useState<any>({ kpi: {}, hallBreakdown: [] });

  const fetchSummary = useCallback(async () => {
    try {
      setLoading(true);
      const url = getApiEndpoint('/staff/panel/residence/reports');
      const res = await fetch(url);
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || 'Failed to load residence summary.');
      setData(result.payload || {});
      if (result.currency || result.payload?.currency) setCurrency(result.currency || result.payload.currency);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load residence summary.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const kpi = data.kpi || {};
  const halls = data.hallBreakdown || [];

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Comprehensive Residence Executive Report")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Overview of campus accommodation capacity, student resident distribution, and monthly rent revenue.")}</p>
        </div>

        <button
          onClick={fetchSummary}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <FiRefreshCw className="w-3.5 h-3.5" /> {t("Refresh")}</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Halls")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{kpi.total_halls || 0}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Active Facilities")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Rooms")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{kpi.total_rooms || 0}</span>
            <span className="text-[10px] font-medium text-slate-500">{kpi.total_capacity || 0} {t("Beds")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Occupied Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">{kpi.occupied_seats || 0}</span>
            <span className="text-[10px] font-medium text-slate-500">
              {kpi.total_capacity > 0 ? Math.round(((kpi.occupied_seats || 0) / kpi.total_capacity) * 100) : 0}{"% "}{t("Occupancy")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Vacant Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">{kpi.vacant_seats || 0}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">
              {t("Est.")}{' '}{currency} {parseFloat(kpi.monthly_revenue || 0).toLocaleString()}{"/"}{t("mo")}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          {t("Hall Performance & Summary Roster")}</h2>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : halls.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            {t("No residence halls configured yet.")}</div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">{t("Hall Name")}</th>
                  <th className="px-3 py-2.5">{t("Type")}</th>
                  <th className="px-3 py-2.5">{t("Provost")}</th>
                  <th className="px-3 py-2.5">{t("Rooms")}</th>
                  <th className="px-3 py-2.5">{t("Total Beds")}</th>
                  <th className="px-3 py-2.5">{t("Occupied")}</th>
                  <th className="px-3 py-2.5">{t("Vacant")}</th>
                  <th className="px-3 py-2.5">{t("Occupancy Rate")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Quick Navigation")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {halls.map((h: any) => (
                  <tr key={h.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{h.name}</td>
                    <td className="px-3 py-2.5 capitalize text-slate-600 dark:text-slate-400">
                      {h.gender === 'male' ? 'Boys' : h.gender === 'female' ? 'Girls' : 'Co-ed'}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{h.provost_name || '—'}</div>
                      {h.provost_designation && <div className="text-[10px] text-slate-400">{h.provost_designation}</div>}
                    </td>
                    <td className="px-3 py-2.5 font-mono">{h.total_rooms || 0}</td>
                    <td className="px-3 py-2.5 font-mono">{h.total_seats || 0}</td>
                    <td className="px-3 py-2.5 font-mono text-secondary dark:text-secondary-light font-semibold">
                      {h.occupied_seats || 0}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-primary dark:text-primary-light font-bold">
                      {h.vacant_seats || 0}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold">{h.occupancy_rate || 0}%</td>
                    <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                      <Link href={tenantUrl(`/staff-panel/residence-room?hall_id=${h.id}`)} className="text-xs text-primary dark:text-primary-light hover:underline font-medium">
                        {t("Rooms")}{" →"}</Link>
                      <Link href={tenantUrl(`/staff-panel/residence-allocations?hall_id=${h.id}`)} className="text-xs text-secondary dark:text-secondary-light hover:underline font-medium">
                        {t("Allocations")}{" →"}</Link>
                    </td>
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
