'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiGrid } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsReportVacancyPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState<any[]>([]);
  const [hostelBreakdown, setHostelBreakdown] = useState<any[]>([]);
  const [hostelId, setHostelId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = hostelId ? `?hostel_id=${encodeURIComponent(hostelId)}` : '';
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/reports${qs}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load vacancy report.');
      const p = data.payload || data;
      setRooms(p.rooms || []);
      setHostelBreakdown(p.hostelBreakdown || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, hostelId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiGrid className="text-primary" /> {t('Room Vacancy & Seat Breakdown')}
          </h1>
          <p className="text-xs text-fg-muted">{t('Per-room vacant, pending, allocated, maintenance, and reserved seat counts.')}</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={hostelId} onChange={(e) => setHostelId(e.target.value)} className="input-style py-1.5 text-xs w-auto">
            <option value="">{t('All Hostels')}</option>
            {hostelBreakdown.map((h) => (<option key={h.id} value={h.id}>{h.name}</option>))}
          </select>
          <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Hostel')}</th>
                <th className="py-2.5 px-3">{t('Room / Floor')}</th>
                <th className="py-2.5 px-3">{t('Total Seats')}</th>
                <th className="py-2.5 px-3">{t('Vacant')}</th>
                <th className="py-2.5 px-3">{t('Pending')}</th>
                <th className="py-2.5 px-3">{t('Allocated')}</th>
                <th className="py-2.5 px-3">{t('Maintenance / Reserved')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rooms.map((r) => (
                <tr key={r.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3 font-medium text-fg">{r.hostel_name}</td>
                  <td className="py-2.5 px-3 font-mono">Rm {r.room_number} (F{r.floor_number})</td>
                  <td className="py-2.5 px-3 font-mono">{r.total_seats}</td>
                  <td className="py-2.5 px-3 font-mono text-primary font-semibold">{r.vacant_seats}</td>
                  <td className="py-2.5 px-3 font-mono text-secondary font-semibold">{r.pending_seats}</td>
                  <td className="py-2.5 px-3 font-mono">{r.allocated_seats}</td>
                  <td className="py-2.5 px-3 font-mono text-fg-muted">{r.maintenance_seats} / {r.reserved_seats}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
