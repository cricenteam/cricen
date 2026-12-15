'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function ClassDaysPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [days, setDays] = useState<any>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [submittingId, setSubmittingId] = useState<any>(null);
    const [errorMsg, setErrorMsg] = useState<any>('');
    const [successMsg, setSuccessMsg] = useState<any>('');
    const fetchDays = useCallback(async () => {
        try {
            setLoading(true);
            const res = await fetch(`/api/${domain}/staff/panel/days`);
            const data = await res.json();
            if (data.success) {
                setDays(data.days || []);
                if (data.permissions) setPermissions(data.permissions);
            }
            else {
                setErrorMsg(data.error || 'Failed to fetch academic days.');
            }
        }
        catch (err: any) {
            setErrorMsg('Network error fetching academic days.');
        }
        finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain]);
    useEffect(() => {
        fetchDays();
    }, [fetchDays]);
    const toggleDayStatus = async (day: any) => {
        const newStatus = day.status === 'on' ? 'off' : 'on';
        try {
            setSubmittingId(day.id);
            const res = await fetch(`/api/${domain}/staff/panel/days`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    id: day.id,
                    status: newStatus
                })
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg(`${day.name} marked as ${newStatus === 'on' ? 'Working Day' : 'Off / Weekend'}.`);
                setTimeout(() => setSuccessMsg(''), 3000);
                setDays((prev: any) => prev.map((d: any) => d.id === day.id ? {
                    ...d,
                    status: newStatus
                } : d));
            }
            else {
                setErrorMsg(data.error || 'Failed to update day status.');
            }
        }
        catch (err: any) {
            setErrorMsg('Network error updating day status.');
        }
        finally {
            setSubmittingId(null);
        }
    };
    const handleResetStandard = async () => {
        try {
            setLoading(true);
            const res = await fetch(`/api/${domain}/staff/panel/days`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    action: 'reset_standard'
                })
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg('Academic week restored to standard school schedule.');
                setTimeout(() => setSuccessMsg(''), 4000);
                fetchDays();
            }
            else {
                setErrorMsg(data.error || 'Failed to reset standard days.');
            }
        }
        catch (err: any) {
            setErrorMsg('Network error resetting days.');
        }
        finally {
            setLoading(false);
        }
    };
    const workingDaysCount = useMemo(() => {
        return days.filter((d: any) => d.status === 'on').length;
    }, [days]);
    const totalPeriodsScheduled = useMemo(() => {
        return days.reduce((sum: any, d: any) => sum + (parseInt(d.period_count, 10) || 0), 0);
    }, [days]);

    if (loading && !hasFetched) {
        return <div className="w-full min-h-[50vh] flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>;
    }

    return <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">{t("Academic Weekdays & Operating Status")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Configure which days your campus operates classes and attendance.")}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={fetchDays} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer text-xs font-medium">
            {t("Refresh")}</button>
          {permissions.canCreate && <button type="button" onClick={handleResetStandard} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer" title={t("Reset to Sun-Thu on, Fri-Sat off")}>
            <span>{t("Standard Week Reset")}</span>
          </button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Scheduled Days")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{days.length} {t("Days")}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Weekly Cycle")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Working School Days")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">
              {workingDaysCount} {t("Days")}</span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Active Lessons")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Weekend / Holidays")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-700 dark:text-slate-300 font-mono">
              {days.length - workingDaysCount} {t("Days")}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Off-duty")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Configured Periods")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">
              {totalPeriodsScheduled}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Time Slots")}</span>
          </div>
        </div>
      </div>

      {successMsg && <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between">
          <span>{successMsg}</span>
          <span className="text-[10px] font-mono">{t("OK")}</span>
        </div>}
      {errorMsg && <div className="p-3 rounded text-xs bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{t("DISMISS")}</button>
        </div>}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
        <div className="overflow-x-auto">
          {loading ? <div className="py-12 flex justify-center items-center">
              <div className="loader loader-sm"/>
            </div> : days.length === 0 ? <div className="py-12 text-center space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No days configured.")}</p>
              {permissions.canCreate && <button type="button" onClick={handleResetStandard} className="text-xs text-primary dark:text-primary-light hover:underline cursor-pointer">
                {t("Initialize standard week")}</button>}
            </div> : <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">{t("Order")}</th>
                  <th className="py-2.5 px-3">{t("Weekday Name")}</th>
                  <th className="py-2.5 px-3">{t("Status")}</th>
                  <th className="py-2.5 px-3">{t("Configured Periods")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Quick Toggle")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                {days.map((day: any) => <tr key={day.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-mono text-slate-400 text-[11px]">
                      #{day.day_order}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{day.name}</span>
                    </td>
                    <td className="py-3 px-3">
                      {day.status === 'on' ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30">
                           {t("Working Day")}</span> : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                           {t("Off / Holiday")}</span>}
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary dark:text-primary-light">
                        <span>{day.period_count} {t("periods scheduled")}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {permissions.canEdit && <button type="button" onClick={() => toggleDayStatus(day)} disabled={submittingId === day.id} className={`px-3 py-1 rounded text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${day.status === 'on' ? 'bg-primary/10 hover:bg-primary/20 text-primary-dark dark:text-primary-light border border-primary/30' : 'bg-secondary/10 hover:bg-secondary/20 text-secondary-dark dark:text-secondary-light border border-secondary/30'}`}>
                        {submittingId === day.id ? 'Updating...' : day.status === 'on' ? 'Mark as Weekend' : 'Activate as Working Day'}
                      </button>}
                    </td>
                  </tr>)}
              </tbody>
            </table>}
        </div>
      </div>
    </div>;
}
