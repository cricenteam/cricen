'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiShield, FiArrowRight } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ManagementHostelsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [hostels, setHostels] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [savingId, setSavingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels'), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load hostels.');
      const p = data.payload || data;
      setHostels(p.hostels || []);
      setTeachers(p.teachers || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignProvost = async (hostel: any, teacherId: string) => {
    setSavingId(hostel.id);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          id: hostel.id,
          provost_teacher_id: teacherId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update provost assignment.');
      toast.success('Provost teacher assignment updated.');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiShield className="text-primary" /> {t('Hostel Provost Assignments')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Assign teachers as Provost to grant them full hostel management access in their Teacher Panel.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
          </button>
          <Link href={tenantUrl('/admin-panel/hostels-list')} className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5">
            {t('Hostels Directory')} <FiArrowRight className="w-3.5 h-3.5" />
          </Link>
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
                <th className="py-2.5 px-3">{t('Seats (Vacant / Pending / Alloc)')}</th>
                <th className="py-2.5 px-3">{t('Current Provost')}</th>
                <th className="py-2.5 px-3">{t('Assign Teacher Provost')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {hostels.map((h) => (
                <tr key={h.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3 font-semibold text-fg">{h.name}</td>
                  <td className="py-2.5 px-3 font-mono">
                    <span className="text-primary">{h.vacant_seats ?? 0}</span> /{' '}
                    <span className="text-secondary">{h.pending_seats ?? 0}</span> /{' '}
                    <span>{h.allocated_seats ?? 0}</span>
                  </td>
                  <td className="py-2.5 px-3 text-fg-muted">{h.provost_name || t('Unassigned')}</td>
                  <td className="py-2.5 px-3">
                    <select
                      disabled={savingId === h.id}
                      value={h.provost_teacher_id ? String(h.provost_teacher_id) : ''}
                      onChange={(e) => handleAssignProvost(h, e.target.value)}
                      className="input-style py-1 text-xs max-w-xs"
                    >
                      <option value="">-- {t('Unassigned')} --</option>
                      {teachers.map((tch) => (
                        <option key={tch.id} value={tch.id}>{tch.name}</option>
                      ))}
                    </select>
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
