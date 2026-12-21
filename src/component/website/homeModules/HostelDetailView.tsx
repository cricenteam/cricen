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
    fetch(getApiEndpoint(`home/hostels?id=${encodeURIComponent(hallId)}`))
      .then((r) => r.json())
      .then((data) => {
        const list = data.hostels || data.halls || data.payload?.hostels || [];
        setHall(list[0] || null);
      })
      .catch(() => setHall(null))
      .finally(() => setLoading(false));
  }, [getApiEndpoint, hallId]);

  return (
    <div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link
          href={tenantUrl('/facilities/hostels')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-muted hover:text-primary px-3 py-1.5 rounded-xl border border-border bg-surface"
        >
          {"← "}{t("Back to Hostels")}</Link>

        {loading ? (
          <div className="py-16 flex justify-center bg-surface rounded-2xl border border-border">
            <div className="loader loader-md" />
          </div>
        ) : !hall ? (
          <div className="p-8 text-center bg-surface rounded-2xl border border-border text-sm text-fg-subtle">
            {t("Residence hall record not found.")}</div>
        ) : (
          <div className="bg-surface border border-border rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {hall.gender ? `${hall.gender} Residence` : 'Residential Hall'}
                </span>
                <h1 className="text-2xl font-serif font-semibold text-fg mt-2">
                  {hall.name}
                </h1>
                {hall.location && (
                  <p className="text-xs text-fg-subtle font-mono mt-1">{hall.location}</p>
                )}
              </div>
              <Link
                href={tenantUrl(`/student/residence?hall_id=${hall.id}`)}
                className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-light text-xs font-semibold"
              >
                {t("Apply via Student Portal")}{" →"}</Link>
            </div>

            {hall.description && (
              <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                {hall.description}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-bg-subtle bg-surface-hover border border-border">
                <span className="text-[10px] uppercase font-mono text-fg-subtle block">{t("Rooms")}</span>
                <span className="font-semibold text-fg">{hall.total_rooms ?? hall.total_room ?? 0}</span>
              </div>
              <div className="p-3 rounded-xl bg-bg-subtle bg-surface-hover border border-border">
                <span className="text-[10px] uppercase font-mono text-fg-subtle block">{t("Available Seats")}</span>
                <span className="font-semibold text-secondary">{hall.available_seats ?? 0} / {hall.total_seats ?? 0}</span>
              </div>
              <div className="p-3 rounded-xl bg-bg-subtle bg-surface-hover border border-border">
                <span className="text-[10px] uppercase font-mono text-fg-subtle block">{t("Monthly Fee")}</span>
                <span className="font-semibold text-fg font-mono">৳{Number(hall.monthly_fee || 0).toFixed(2)}</span>
              </div>
              <div className="p-3 rounded-xl bg-bg-subtle bg-surface-hover border border-border">
                <span className="text-[10px] uppercase font-mono text-fg-subtle block">{t("Provost")}</span>
                <span className="font-semibold text-fg">{hall.warden_name || hall.provost_name || 'Administration'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
