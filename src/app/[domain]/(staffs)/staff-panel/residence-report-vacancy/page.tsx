'use client';
import React, { useState, useEffect, useCallback } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { FiRefreshCw } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ResidenceReportVacancyPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState('BDT');
  const [data, setData] = useState<any>({
    kpi: {},
    hallBreakdown: [],
    rooms: [],
  });
  const [selectedHall, setSelectedHall] = useState('');
  const [searchRoom, setSearchRoom] = useState('');

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedHall) params.set('hall_id', selectedHall);
      const res = await fetch(getApiEndpoint(`/staff/panel/residence/reports?${params.toString()}`));
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to load vacancy report.');
      }
      setData(result.payload || {});
      if (result.currency || result.payload?.currency) setCurrency(result.currency || result.payload.currency);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedHall]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const kpi = data.kpi || {};
  const halls = data.hallBreakdown || [];
  const rooms = data.rooms || [];
  const filteredRooms = rooms.filter((r: any) => {
    if (!searchRoom.trim()) return true;
    const term = searchRoom.toLowerCase();
    return (
      r.room_number?.toLowerCase().includes(term) ||
      r.hall_name?.toLowerCase().includes(term) ||
      r.room_type?.toLowerCase().includes(term)
    );
  });

  const totalSeats = kpi.total_capacity || 0;
  const occupiedSeats = kpi.occupied_seats || 0;
  const vacantSeats = kpi.vacant_seats || 0;
  const occupancyPercent = totalSeats > 0 ? Math.round((occupiedSeats / totalSeats) * 100) : 0;

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Hall Vacancy & Occupancy Report")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Real-time analytics on hall occupancy percentages, vacant bed counts, floor distributions, and room capacity.")}</p>
        </div>

        <button
          onClick={fetchReport}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <FiRefreshCw className="w-3.5 h-3.5" /> {t("Refresh Report")}</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Campus Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{totalSeats}</span>
            <span className="text-[10px] font-medium text-slate-500">{kpi.total_rooms || 0} {t("Rooms")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Available Vacant Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">{vacantSeats}</span>
            <span className="text-[10px] font-bold text-primary dark:text-primary-light">
              {totalSeats > 0 ? Math.round((vacantSeats / totalSeats) * 100) : 0}{"% "}{t("Vacant")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Occupied Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">{occupiedSeats}</span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{occupancyPercent}{"% "}{t("Occupancy")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Estimated Monthly Rent")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              {currency} {parseFloat(kpi.monthly_revenue || 0).toLocaleString()}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Active")}</span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
          {t("Facility Breakdown by Hall")}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {halls.map((h: any) => {
            const occ = parseFloat(h.occupancy_rate || 0);
            return (
              <div key={h.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">{h.name}</h3>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                      {h.code ? `${h.code} • ` : ''}
                      {h.gender === 'male' ? 'Boys' : h.gender === 'female' ? 'Girls' : 'Co-ed'} • {h.total_floors} {t("Floors")}</div>
                  </div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    {occ}%
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{h.occupied_seats || 0} {t("Occupied")}</span>
                    <span className="font-semibold text-primary dark:text-primary-light">{h.vacant_seats || 0} {t("Vacant")}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${occ > 85 ? 'bg-secondary' : 'bg-primary'}`}
                      style={{ width: `${Math.min(100, occ)}%` }}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                  <span>{t("Rooms")}{":"}{' '}{h.total_rooms || 0}</span>
                  <span>{t("Total Beds")}{":"}{' '}{h.total_seats || 0}</span>
                  <span>{t("Provost")}{":"}{' '}{h.provost_name ? `${h.provost_name}${h.provost_designation ? ` (${h.provost_designation})` : ''}` : '—'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            {t("Room-Level Vacancy Roster")}</h2>

          <div className="flex items-center gap-2">
            <select
              value={selectedHall}
              onChange={(e) => setSelectedHall(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none"
            >
              <option value="">{t("All Halls")}</option>
              {halls.map((h: any) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>

            <input
              type="text"
              placeholder={t("Search room no or type...")}
              value={searchRoom}
              onChange={(e) => setSearchRoom(e.target.value)}
              className="text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary max-w-xs"
            />
          </div>
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : filteredRooms.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            {t("No rooms matching current filter.")}</div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">{t("Room & Floor")}</th>
                  <th className="px-3 py-2.5">{t("Hall Name")}</th>
                  <th className="px-3 py-2.5">{t("Type")}</th>
                  <th className="px-3 py-2.5">{t("Total Beds")}</th>
                  <th className="px-3 py-2.5">{t("Occupied")}</th>
                  <th className="px-3 py-2.5">{t("Vacant Beds")}</th>
                  <th className="px-3 py-2.5">{t("Monthly Rent")}</th>
                  <th className="px-3 py-2.5">{t("Vacancy Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRooms.map((r: any) => {
                  const isFull = (r.vacant_seats || 0) === 0;
                  const isEmpty = (r.occupied_seats || 0) === 0;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-bold font-mono text-slate-900 dark:text-white">
                        {t("Room")}{' '}{r.room_number} <span className="text-[10px] font-normal text-slate-400">{"("}{t("Fl")}{"."}{' '}{r.floor_number})</span>
                      </td>

                      <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-200">{r.hall_name}</td>

                      <td className="px-3 py-2.5 capitalize text-slate-600 dark:text-slate-400">{r.room_type}</td>

                      <td className="px-3 py-2.5 font-mono">{r.total_seats || r.capacity || 0}</td>

                      <td className="px-3 py-2.5 font-mono text-secondary dark:text-secondary-light font-semibold">
                        {r.occupied_seats || 0}
                      </td>

                      <td className="px-3 py-2.5 font-mono text-primary dark:text-primary-light font-bold">
                        {r.vacant_seats || 0}
                      </td>

                      <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                        {currency} {parseFloat(r.rent_monthly || 0).toLocaleString()}
                      </td>

                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            isFull
                              ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border-secondary/30'
                              : isEmpty
                                ? 'bg-primary/10 text-primary dark:text-primary-light border-primary/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {isFull ? '100% Full' : isEmpty ? '100% Empty' : `Partial (${r.vacant_seats} left)`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
