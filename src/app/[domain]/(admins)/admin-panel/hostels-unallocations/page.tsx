'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiUserMinus, FiX } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsUnallocationsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [target, setTarget] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/allocations?status=active'), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load active seat holders.');
      setAllocations((data.payload || data).allocations || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUnallocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: target.id, action: 'unallocate', vacate_reason: reason || 'Unallocated' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Unallocation failed.');
      toast.success(data.message || 'Seat returned to vacant.');
      setTarget(null);
      setReason('');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiUserMinus className="text-secondary" /> {t('Hostel Seat Unallocations')}
          </h1>
          <p className="text-xs text-fg-muted">{t('Vacate pending or allocated hostel seats and stop future recurring seat fees.')}</p>
        </div>
        <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
        </button>
      </div>

      {target && (
        <form onSubmit={handleUnallocate} className="magic-card border-secondary-border bg-secondary-soft p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-secondary">{t('Vacate Seat')}: {target.student_name} ({target.seat_number})</h2>
            <button type="button" onClick={() => setTarget(null)} className="text-fg-muted cursor-pointer"><FiX /></button>
          </div>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('Reason for unallocation')} className="input-style py-1.5 text-xs bg-surface" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTarget(null)} className="magic-btn-secondary text-xs py-1 px-3 cursor-pointer">{t('Cancel')}</button>
            <button type="submit" disabled={saving} className="px-3 py-1 rounded bg-secondary text-light text-xs font-medium cursor-pointer">{saving ? t('Saving...') : t('Confirm Unallocation')}</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Student')}</th>
                <th className="py-2.5 px-3">{t('Hostel / Seat')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3 text-right">{t('Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {allocations.map((a) => (
                <tr key={a.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-fg">{a.student_name}</div>
                    <div className="text-[11px] text-fg-muted font-mono">{a.registration_no}</div>
                  </td>
                  <td className="py-2.5 px-3">{a.hostel_name} &bull; Rm {a.room_number} ({a.seat_number})</td>
                  <td className="py-2.5 px-3"><span className="magic-pill text-[10px] uppercase">{a.status}</span></td>
                  <td className="py-2.5 px-3 text-right">
                    <button type="button" onClick={() => setTarget(a)} className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer">{t('Unallocate')}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
