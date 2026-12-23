'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiPlus, FiX, FiCheckCircle, FiUsers } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsAllocationsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [vacantSeats, setVacantSeats] = useState<any[]>([]);
  const [eligibleStudents, setEligibleStudents] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [currency, setCurrency] = useState('BDT');
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });

  const [statusFilter, setStatusFilter] = useState('active');
  const [searchTerm, setSearchTerm] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [allocForm, setAllocForm] = useState({
    seat_id: '',
    student_id: '',
    allocated_date: new Date().toISOString().split('T')[0],
    fee_monthly: '',
    remarks: '',
  });

  const [unallocTarget, setUnallocTarget] = useState<any>(null);
  const [unallocReason, setUnallocReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (searchTerm.trim()) qs.set('search', searchTerm.trim());
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/allocations?${qs.toString()}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load allocations.');
      const p = data.payload || data;
      setAllocations(p.allocations || []);
      setVacantSeats(p.vacantSeats || []);
      setEligibleStudents(p.eligibleStudents || []);
      setStats(p.stats || {});
      setCurrency(data.currency || p.currency || 'BDT');
      if (data.permissions || p.permissions) setPermissions(data.permissions || p.permissions);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load allocations.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter, searchTerm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/allocations'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(allocForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Allocation failed.');
      toast.success(data.message || 'Seat allocated.');
      setFormOpen(false);
      setAllocForm({ seat_id: '', student_id: '', allocated_date: new Date().toISOString().split('T')[0], fee_monthly: '', remarks: '' });
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAdmission = async (id: number) => {
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id, action: 'confirm_admission' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to confirm allocation.');
      toast.success(data.message || 'Seat moved to ALLOCATED.');
      await loadData();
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
      const res = await fetch(getApiEndpoint('admin-panel/hostels/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          id: unallocTarget.id,
          action: 'unallocate',
          vacate_reason: unallocReason || 'Vacated by Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Unallocation failed.');
      toast.success(data.message || 'Student unallocated; seat returned to vacant.');
      setUnallocTarget(null);
      setUnallocReason('');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiUsers className="text-primary" /> {t('Hostel Seat Allocations')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Allocating a vacant seat reserves it as PENDING until the hostel admission fee is paid, then transitions to ALLOCATED.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
          </button>
          {permissions.canCreate && (
            <button type="button" onClick={() => setFormOpen((p) => !p)} className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
              <FiPlus className="w-3.5 h-3.5" /> {t('Allocate Vacant Seat')}
            </button>
          )}
        </div>
      </div>

      {/* Inline Allocate Form */}
      {formOpen && (
        <form onSubmit={handleAllocate} className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">{t('Assign Vacant Seat to Student')}</h2>
            <button type="button" onClick={() => setFormOpen(false)} className="text-fg-muted cursor-pointer"><FiX /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <select required value={allocForm.seat_id} onChange={(e) => setAllocForm((p) => ({ ...p, seat_id: e.target.value }))} className="input-style py-1.5 text-xs">
              <option value="">{t('Select Vacant Seat')} ({vacantSeats.length})</option>
              {vacantSeats.map((s) => (
                <option key={s.id} value={s.id}>{s.hostel_name} — Rm {s.room_number} ({s.seat_number})</option>
              ))}
            </select>
            <select required value={allocForm.student_id} onChange={(e) => setAllocForm((p) => ({ ...p, student_id: e.target.value }))} className="input-style py-1.5 text-xs">
              <option value="">{t('Select Student')} ({eligibleStudents.length})</option>
              {eligibleStudents.map((stu) => (
                <option key={stu.id} value={stu.id}>{stu.name} ({stu.registration_no || stu.roll_no || stu.id})</option>
              ))}
            </select>
            <input type="date" value={allocForm.allocated_date} onChange={(e) => setAllocForm((p) => ({ ...p, allocated_date: e.target.value }))} className="input-style py-1.5 text-xs" />
            <input type="number" min={0} step="0.01" value={allocForm.fee_monthly} onChange={(e) => setAllocForm((p) => ({ ...p, fee_monthly: e.target.value }))} placeholder={t('Monthly Fee Override')} className="input-style py-1.5 text-xs" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">{t('Cancel')}</button>
            <button type="submit" disabled={saving} className="magic-btn-primary text-xs py-1.5 px-4 cursor-pointer">{saving ? t('Allocating...') : t('Allocate Seat')}</button>
          </div>
        </form>
      )}

      {/* Inline Unallocate Form */}
      {unallocTarget && (
        <form onSubmit={handleUnallocate} className="magic-card border-secondary-border bg-secondary-soft p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-secondary">
              {t('Unallocate')}: {unallocTarget.student_name} ({unallocTarget.seat_number})
            </h2>
            <button type="button" onClick={() => setUnallocTarget(null)} className="text-fg-muted cursor-pointer"><FiX /></button>
          </div>
          <input value={unallocReason} onChange={(e) => setUnallocReason(e.target.value)} placeholder={t('Reason for unallocation')} className="input-style py-1.5 text-xs bg-surface" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUnallocTarget(null)} className="magic-btn-secondary text-xs py-1 px-3 cursor-pointer">{t('Cancel')}</button>
            <button type="submit" disabled={saving} className="px-3 py-1 rounded bg-secondary text-light text-xs font-medium cursor-pointer">
              {saving ? t('Updating...') : t('Confirm Unallocation')}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="magic-card p-3 flex flex-wrap items-center gap-2.5">
        <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={t('Search student, seat, hostel...')} className="input-style py-1.5 text-xs flex-1 min-w-[200px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style py-1.5 text-xs w-auto">
          <option value="active">{t('Active (Pending & Allocated)')}</option>
          <option value="pending">{t('Pending Admission Payment')}</option>
          <option value="allocated">{t('Allocated Only')}</option>
          <option value="vacated">{t('Vacated')}</option>
          <option value="all">{t('All Records')} ({stats.total ?? allocations.length})</option>
        </select>
      </div>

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
                <th className="py-2.5 px-3">{t('Admission Fee')}</th>
                <th className="py-2.5 px-3">{t('Monthly Fee')}</th>
                <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {allocations.map((a) => (
                <tr key={a.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-fg">{a.student_name}</div>
                    <div className="text-[11px] text-fg-muted font-mono">{a.registration_no || '—'}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="text-fg">{a.hostel_name}</div>
                    <div className="text-[11px] text-fg-muted font-mono">Rm {a.room_number} &bull; {a.seat_number}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={`text-[10px] font-semibold uppercase ${a.status === 'allocated' ? 'magic-pill-primary' : a.status === 'pending' ? 'magic-pill-secondary' : 'magic-pill'}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    {a.admission_fee_paid ? (
                      <span className="text-primary font-medium inline-flex items-center gap-1"><FiCheckCircle className="w-3 h-3" /> {t('Paid')}</span>
                    ) : (
                      <span className="text-secondary font-medium">{a.admission_invoice_no || t('Unpaid')}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono">{currency} {Number(a.fee_monthly || 0).toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    {permissions.canEdit && a.status === 'pending' && (
                      <button type="button" onClick={() => handleConfirmAdmission(a.id)} className="magic-btn-primary py-1 px-2.5 text-[11px] cursor-pointer">
                        {t('Confirm Allocated')}
                      </button>
                    )}
                    {permissions.canEdit && ['pending', 'allocated'].includes(a.status) && (
                      <button type="button" onClick={() => setUnallocTarget(a)} className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer">
                        {t('Unallocate')}
                      </button>
                    )}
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
