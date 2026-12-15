'use client';
import React, { useState, useEffect, useCallback } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { FiRefreshCw } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ResidenceReportFeesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState('BDT');
  const [allocations, setAllocations] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedHall, setSelectedHall] = useState('');
  const [halls, setHalls] = useState<any[]>([]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('status', 'active');
      if (selectedHall) params.set('hall_id', selectedHall);
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      const res = await fetch(getApiEndpoint(`/staff/panel/residence/allocations?${params.toString()}`));
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load residence fees report.');
      setAllocations(data.payload?.allocations || []);
      if (data.currency || data.payload?.currency) setCurrency(data.currency || data.payload.currency);
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch residence fee data.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedHall, appliedSearch]);

  const fetchHalls = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/halls'));
      const data = await res.json();
      if (res.ok && data.success) setHalls(data.payload?.halls || []);
    } catch (e) {
      console.error(e);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    fetchHalls();
  }, [fetchHalls]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totalMonthlyBilled = allocations.reduce((sum, a) => sum + parseFloat(a.fee_monthly || 0), 0);

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Residence Accommodation Fees Report")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Monthly accommodation billings, bed rent breakdown, and resident financial roster.")}</p>
        </div>

        <button
          onClick={fetchData}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <FiRefreshCw className="w-3.5 h-3.5" /> {t("Refresh")}</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active Billing Residents")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{allocations.length}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Students")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Total Monthly Billed")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">
              {currency} {totalMonthlyBilled.toLocaleString()}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Per Month")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Average Monthly Rent")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">
              {currency} {allocations.length > 0 ? Math.round(totalMonthlyBilled / allocations.length).toLocaleString() : 0}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Per Student")}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchTerm.trim());
          }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800"
        >
          <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            {t("Resident Monthly Fee Ledger")}</h2>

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
              placeholder={t("Search student, reg no, seat...")}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!e.target.value.trim() && appliedSearch) setAppliedSearch('');
              }}
              className="text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary max-w-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium cursor-pointer"
            >
              {t("Filter")}</button>
          </div>
        </form>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : allocations.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            {t("No active residents found for billing.")}</div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">{t("Resident Student")}</th>
                  <th className="px-3 py-2.5">{t("Registration")}</th>
                  <th className="px-3 py-2.5">{t("Hall & Room")}</th>
                  <th className="px-3 py-2.5">{t("Seat No")}</th>
                  <th className="px-3 py-2.5">{t("Allocated Since")}</th>
                  <th className="px-3 py-2.5">{t("Monthly Rent")}</th>
                  <th className="px-3 py-2.5">{t("Billing Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {allocations.map((a: any) => (
                  <tr key={a.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{a.student_name || 'Resident Student'}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-800 dark:text-slate-200">{a.registration_no}</td>
                    <td className="px-3 py-2.5">{a.hall_name} {"• "}{t("Room")}{' '}{a.room_number}</td>
                    <td className="px-3 py-2.5 font-mono font-bold">{a.seat_number}</td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-500 font-mono">
                      {a.allocated_date ? new Date(a.allocated_date).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                      {a.currency || currency} {parseFloat(a.fee_monthly || 0).toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light border border-primary/30">
                        {t("Active Billed")}</span>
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
