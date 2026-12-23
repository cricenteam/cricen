'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiHome, FiPlus, FiRefreshCw, FiX, FiCheckCircle } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerHostelsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currency, setCurrency] = useState('BDT');
  const [hostels, setHostels] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [seats, setSeats] = useState<any[]>([]);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [eligibleStudents, setEligibleStudents] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'allocations' | 'applications' | 'rooms'>('overview');

  const [allocFormOpen, setAllocFormOpen] = useState(false);
  const [allocForm, setAllocForm] = useState({ seat_id: '', student_id: '', allocated_date: new Date().toISOString().split('T')[0], fee_monthly: '' });
  const [unallocTarget, setUnallocTarget] = useState<any>(null);
  const [unallocReason, setUnallocReason] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, rRes, sRes, aRes, appRes] = await Promise.all([
        fetch(getApiEndpoint('officer/hostels'), { credentials: 'include' }),
        fetch(getApiEndpoint('officer/hostels/rooms'), { credentials: 'include' }),
        fetch(getApiEndpoint('officer/hostels/seats'), { credentials: 'include' }),
        fetch(getApiEndpoint('officer/hostels/allocations?status=active'), { credentials: 'include' }),
        fetch(getApiEndpoint('officer/hostels/applications'), { credentials: 'include' }),
      ]);
      const [hJ, rJ, sJ, aJ, appJ] = await Promise.all([hRes.json(), rRes.json(), sRes.json(), aRes.json(), appRes.json()]);
      if (!hRes.ok || !hJ.success) throw new Error(hJ.error || 'Access denied or failed to load hostels.');
      const hp = hJ.payload || hJ;
      setHostels(hp.hostels || []);
      setCurrency(hJ.currency || hp.currency || 'BDT');
      if (rJ.success) setRooms((rJ.payload || rJ).rooms || []);
      if (sJ.success) setSeats((sJ.payload || sJ).seats || []);
      if (aJ.success) {
        const ap = aJ.payload || aJ;
        setAllocations(ap.allocations || []);
        setEligibleStudents(ap.eligibleStudents || []);
      }
      if (appJ.success) setApplications((appJ.payload || appJ).applications || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load officer hostels desk.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('officer/hostels/allocations'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(allocForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Allocation failed.');
      toast.success(json.message);
      setAllocFormOpen(false);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAdmission = async (id: number) => {
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('officer/hostels/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id, action: 'confirm_admission' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Confirmation failed.');
      toast.success(json.message);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUnallocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unallocTarget) return;
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('officer/hostels/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: unallocTarget.id, action: 'unallocate', vacate_reason: unallocReason || 'Vacated by Officer' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Unallocation failed.');
      toast.success(json.message);
      setUnallocTarget(null);
      setUnallocReason('');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateApplication = async (id: number, status: string) => {
    try {
      const res = await fetch(getApiEndpoint('officer/hostels/applications'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update application.');
      toast.success(json.message);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const vacantSeats = seats.filter((s) => s.status === 'vacant' && s.is_active !== false);

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiHome className="text-primary" /> {t('Officer Hostels Management')}
          </h1>
          <p className="text-xs text-fg-muted">{t('Inspect vacant, pending, and allocated seats and manage hostel allocations.')}</p>
        </div>
        <button type="button" onClick={loadAll} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer self-start">
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2">
        {(
          [
            ['overview', `${t('Hostels')} (${hostels.length})`],
            ['allocations', `${t('Allocations')} (${allocations.length})`],
            ['applications', `${t('Applications')} (${applications.length})`],
            ['rooms', `${t('Rooms')} (${rooms.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setActiveTab(k)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
              activeTab === k ? 'bg-primary-soft text-primary border-primary-border' : 'bg-surface border-border text-fg-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {hostels.map((h) => (
                <div key={h.id} className="magic-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <h2 className="text-sm font-semibold text-fg">{h.name}</h2>
                    <span className="magic-pill text-[10px] font-mono">{currency} {Number(h.monthly_fee || 0).toFixed(0)}/mo</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-surface-muted border border-border rounded p-2">
                      <div className="text-[10px] text-fg-muted">{t('Vacant')}</div>
                      <div className="font-mono font-semibold text-primary">{h.vacant_seats ?? h.available_seats ?? 0}</div>
                    </div>
                    <div className="bg-surface-muted border border-border rounded p-2">
                      <div className="text-[10px] text-fg-muted">{t('Pending')}</div>
                      <div className="font-mono font-semibold text-secondary">{h.pending_seats ?? 0}</div>
                    </div>
                    <div className="bg-surface-muted border border-border rounded p-2">
                      <div className="text-[10px] text-fg-muted">{t('Allocated')}</div>
                      <div className="font-mono font-semibold">{h.allocated_seats ?? 0}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'allocations' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button type="button" onClick={() => setAllocFormOpen((p) => !p)} className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
                  <FiPlus className="w-3.5 h-3.5" /> {t('Allocate Vacant Seat')}
                </button>
              </div>
              {allocFormOpen && (
                <form onSubmit={handleAllocate} className="magic-card border-primary-border p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select required value={allocForm.seat_id} onChange={(e) => setAllocForm((p) => ({ ...p, seat_id: e.target.value }))} className="input-style py-1.5 text-xs">
                      <option value="">{t('Vacant Seat')} ({vacantSeats.length})</option>
                      {vacantSeats.map((s) => (<option key={s.id} value={s.id}>{s.hostel_name} — Rm {s.room_number} ({s.seat_number})</option>))}
                    </select>
                    <select required value={allocForm.student_id} onChange={(e) => setAllocForm((p) => ({ ...p, student_id: e.target.value }))} className="input-style py-1.5 text-xs">
                      <option value="">{t('Student')} ({eligibleStudents.length})</option>
                      {eligibleStudents.map((stu) => (<option key={stu.id} value={stu.id}>{stu.name} ({stu.registration_no})</option>))}
                    </select>
                    <input type="number" min={0} step="0.01" value={allocForm.fee_monthly} onChange={(e) => setAllocForm((p) => ({ ...p, fee_monthly: e.target.value }))} placeholder={t('Monthly Fee Override')} className="input-style py-1.5 text-xs" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setAllocFormOpen(false)} className="magic-btn-secondary py-1 px-3 cursor-pointer">{t('Cancel')}</button>
                    <button type="submit" disabled={saving} className="magic-btn-primary py-1 px-3 cursor-pointer">{t('Allocate Seat')}</button>
                  </div>
                </form>
              )}
              {unallocTarget && (
                <form onSubmit={handleUnallocate} className="magic-card border-secondary-border bg-secondary-soft p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-secondary">{t('Unallocate')}: {unallocTarget.student_name} ({unallocTarget.seat_number})</span>
                    <button type="button" onClick={() => setUnallocTarget(null)} className="cursor-pointer"><FiX /></button>
                  </div>
                  <input value={unallocReason} onChange={(e) => setUnallocReason(e.target.value)} placeholder={t('Reason')} className="input-style py-1.5 text-xs bg-surface" />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setUnallocTarget(null)} className="magic-btn-secondary py-1 px-3 cursor-pointer">{t('Cancel')}</button>
                    <button type="submit" disabled={saving} className="px-3 py-1 rounded bg-secondary text-light cursor-pointer">{t('Confirm Unallocation')}</button>
                  </div>
                </form>
              )}
              <div className="magic-card overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">{t('Student')}</th>
                      <th className="py-2.5 px-3">{t('Hostel / Seat')}</th>
                      <th className="py-2.5 px-3">{t('Status')}</th>
                      <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {allocations.map((a) => (
                      <tr key={a.id} className="hover:bg-surface-hover">
                        <td className="py-2.5 px-3 font-semibold">{a.student_name}</td>
                        <td className="py-2.5 px-3">{a.hostel_name} &bull; Rm {a.room_number} ({a.seat_number})</td>
                        <td className="py-2.5 px-3"><span className={`text-[10px] uppercase ${a.status === 'allocated' ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>{a.status}</span></td>
                        <td className="py-2.5 px-3 text-right space-x-2">
                          {a.status === 'pending' && (
                            <button type="button" onClick={() => handleConfirmAdmission(a.id)} className="magic-btn-primary py-1 px-2 text-[11px] cursor-pointer">
                              <FiCheckCircle className="inline mr-1" /> {t('Confirm')}
                            </button>
                          )}
                          <button type="button" onClick={() => setUnallocTarget(a)} className="magic-btn-secondary py-1 px-2 text-[11px] cursor-pointer">{t('Unallocate')}</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'applications' && (
            <div className="magic-card overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">{t('Student')}</th>
                    <th className="py-2.5 px-3">{t('Preferred Hostel')}</th>
                    <th className="py-2.5 px-3">{t('Status')}</th>
                    <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {applications.map((app) => (
                    <tr key={app.id} className="hover:bg-surface-hover">
                      <td className="py-2.5 px-3 font-semibold">{app.student_name}</td>
                      <td className="py-2.5 px-3">{app.preferred_hostel_name || t('Any')}</td>
                      <td className="py-2.5 px-3"><span className="magic-pill text-[10px] uppercase">{app.status}</span></td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        {app.status === 'pending' && (
                          <>
                            <button type="button" onClick={() => handleUpdateApplication(app.id, 'approved')} className="magic-btn-primary py-1 px-2 text-[11px] cursor-pointer">{t('Approve')}</button>
                            <button type="button" onClick={() => handleUpdateApplication(app.id, 'rejected')} className="magic-btn-secondary py-1 px-2 text-[11px] cursor-pointer">{t('Reject')}</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'rooms' && (
            <div className="magic-card overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">{t('Hostel')}</th>
                    <th className="py-2.5 px-3">{t('Room')}</th>
                    <th className="py-2.5 px-3">{t('Vacant / Pending / Allocated')}</th>
                    <th className="py-2.5 px-3">{t('Monthly Rent')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rooms.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-hover">
                      <td className="py-2.5 px-3">{r.hostel_name}</td>
                      <td className="py-2.5 px-3 font-mono">Rm {r.room_number}</td>
                      <td className="py-2.5 px-3 font-mono">
                        <span className="text-primary">{r.vacant_seats ?? 0}</span> /{' '}
                        <span className="text-secondary">{r.pending_seats ?? 0}</span> /{' '}
                        <span>{r.allocated_seats ?? 0}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono">{currency} {Number(r.rent_monthly || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
