'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelDetailPage() {
  const { t } = useTranslation('common');
  const params = useParams();
  const hallId = params?.id ? String(params.id) : '';
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [hall, setHall] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hallId) return;
    fetch(getApiEndpoint(`hostels?id=${encodeURIComponent(hallId)}`))
      .then((r) => r.json())
      .then((data) => {
        const list = data.hostels || data.halls || data.payload?.hostels || [];
        setHall(list[0] || null);
      })
      .catch(() => setHall(null))
      .finally(() => setLoading(false));
  }, [getApiEndpoint, hallId]);

  return (
    <div className="w-full min-h-[calc(100vh-120px)] bg-slate-50 dark:bg-slate-950 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link
          href={tenantUrl('/facilities/hostels')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-primary px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          {"← "}{t("Back to Hostels")}</Link>

        {loading ? (
          <div className="py-16 flex justify-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="loader loader-md" />
          </div>
        ) : !hall ? (
          <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
            {t("Residence hall record not found.")}</div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {hall.gender ? `${hall.gender} Residence` : 'Residential Hall'}
                </span>
                <h1 className="text-2xl font-serif font-semibold text-slate-900 dark:text-white mt-2">
                  {hall.name}
                </h1>
                {hall.location && (
                  <p className="text-xs text-slate-500 font-mono mt-1">{hall.location}</p>
                )}
              </div>
              <Link
                href={tenantUrl(`/student/residence?hall_id=${hall.id}`)}
                className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold"
              >
                {t("Apply via Student Portal")}{" →"}</Link>
            </div>

            {hall.description && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {hall.description}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">{t("Rooms")}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{hall.total_rooms ?? hall.total_room ?? 0}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">{t("Available Seats")}</span>
                <span className="font-semibold text-emerald-600">{hall.available_seats ?? 0} / {hall.total_seats ?? 0}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">{t("Monthly Fee")}</span>
                <span className="font-semibold text-slate-900 dark:text-white font-mono">৳{Number(hall.monthly_fee || 0).toFixed(2)}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-400 block">{t("Provost")}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{hall.warden_name || hall.provost_name || 'Administration'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
