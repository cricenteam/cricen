'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function OfficerResidentialPage() {
  const { website, getApiEndpoint } = useTenantWebsite();
  const currency = website?.currency_symbol || (website?.currency ? `${website.currency} ` : 'BDT ');
  const [loading, setLoading] = useState(true);
  const [canEditHall, setCanEditHall] = useState(false);
  const [activeTab, setActiveTab] = useState<'seats' | 'allocations' | 'applications' | 'fees'>('seats');
  const [halls, setHalls] = useState<any[]>([]);
  const [seats, setSeats] = useState<any[]>([]);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [reportKpi, setReportKpi] = useState<any>({});
  const [selectedHall, setSelectedHall] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feePayments, setFeePayments] = useState<any[]>([]);
  const [feeMetrics, setFeeMetrics] = useState<any>({});
  const [feeLoading, setFeeLoading] = useState(false);
  const [feeStatusFilter, setFeeStatusFilter] = useState('all');
  const [feeSearch, setFeeSearch] = useState('');
  const [genOpen, setGenOpen] = useState(false);
  const [genHallId, setGenHallId] = useState('');
  const [genMonth, setGenMonth] = useState(() => new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }));
  const [genDueDate, setGenDueDate] = useState('');
  const [genTitle, setGenTitle] = useState('');
  const [genSubmitting, setGenSubmitting] = useState(false);
  const [collectTarget, setCollectTarget] = useState<any>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState('cash');
  const [collectNotes, setCollectNotes] = useState('');
  const [collectSubmitting, setCollectSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const seatParams = new URLSearchParams();
      if (selectedHall) seatParams.set('hall_id', selectedHall);
      if (statusFilter !== 'all') seatParams.set('status', statusFilter);

      const allocParams = new URLSearchParams();
      if (selectedHall) allocParams.set('hall_id', selectedHall);

      const [repRes, hallsRes, seatsRes, allocRes, appRes, meRes] = await Promise.all([
        fetch(getApiEndpoint('/staff/panel/residence/reports')).then((r) => r.json()),
        fetch(getApiEndpoint('/staff/panel/residence/halls')).then((r) => r.json()),
        fetch(getApiEndpoint(`/staff/panel/residence/seats?${seatParams.toString()}`)).then((r) => r.json()),
        fetch(getApiEndpoint(`/staff/panel/residence/allocations?${allocParams.toString()}`)).then((r) => r.json()),
        fetch(getApiEndpoint('/staff/panel/residence/applications')).then((r) => r.json()),
        fetch(getApiEndpoint('officer/me')).then((r) => r.json()).catch(() => ({})),
      ]);

      const perms = meRes?.permissions || meRes?.payload?.permissions || {};
      const allowedEdit = ['hostel', 'residence', 'hall', 'management-hall', 'management_hall', 'all'].some((k) => Boolean(perms[k]?.can_edit || perms[k]?.can_create));
      setCanEditHall(allowedEdit);

      if (!repRes.success && repRes.error) {
        setError(repRes.error);
      } else {
        setReportKpi(repRes.payload?.kpi || {});
      }
      if (hallsRes.success) setHalls(hallsRes.payload?.halls || []);
      if (seatsRes.success) setSeats(seatsRes.payload?.seats || []);
      if (allocRes.success) setAllocations(allocRes.payload?.allocations || []);
      if (appRes.success) setApplications(appRes.payload?.applications || []);
    } catch {
      setError('Network error while loading hall administration data.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedHall, statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadHallFees = useCallback(async () => {
    setFeeLoading(true);
    try {
      const p = new URLSearchParams();
      if (feeStatusFilter !== 'all') p.set('status', feeStatusFilter);
      if (selectedHall) p.set('hall_id', selectedHall);
      if (feeSearch.trim()) p.set('search', feeSearch.trim());
      const res = await fetch(getApiEndpoint(`/staff/panel/residence/fees?${p.toString()}`));
      const json = await res.json();
      if (res.ok && json.success) {
        setFeePayments(json.payload?.payments || []);
        setFeeMetrics(json.payload?.metrics || {});
      }
    } catch {}
    finally { setFeeLoading(false); }
  }, [getApiEndpoint, feeStatusFilter, selectedHall, feeSearch]);

  useEffect(() => {
    if (activeTab === 'fees') loadHallFees();
  }, [activeTab, loadHallFees]);

  const handleGenerateHallBills = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate', hall_id: genHallId || null, month_name: genMonth, due_date: genDueDate || null, title: genTitle || undefined }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to generate bills.');
      toast.success(json.message);
      setGenOpen(false);
      loadHallFees();
    } catch (err: any) { toast.error(err.message); }
    finally { setGenSubmitting(false); }
  };

  const handleCollectHallFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setCollectSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'collect', invoice_id: collectTarget.id, paid_amount: parseFloat(collectAmount), payment_method: collectMethod, notes: collectNotes }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to record payment.');
      toast.success(json.message);
      setCollectTarget(null);
      loadHallFees();
    } catch (err: any) { toast.error(err.message); }
    finally { setCollectSubmitting(false); }
  };

  const filteredSeats = useMemo(() => {
    if (!searchTerm.trim()) return seats;
    const t = searchTerm.toLowerCase();
    return seats.filter(
      (s: any) =>
        s.seat_number?.toLowerCase().includes(t) ||
        s.room_number?.toLowerCase().includes(t) ||
        s.hall_name?.toLowerCase().includes(t) ||
        s.student_name?.toLowerCase().includes(t) ||
        s.registration_no?.toLowerCase().includes(t)
    );
  }, [seats, searchTerm]);

  const handleVacate = async (allocationId: number) => {
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: allocationId, action: 'vacate' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to vacate seat.');
      toast.success(json.message);
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleToggleMaintenance = async (seat: any) => {
    const nextStatus = seat.status === 'maintenance' ? 'available' : 'maintenance';
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/seats'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: seat.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update seat status.');
      toast.success(json.message);
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleReviewApplication = async (appId: number, status: 'approved' | 'rejected') => {
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/applications'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: appId, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to review application.');
      toast.success(json.message);
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (loading && !halls.length && !error) {
    return <TenantLoader fullScreen={false} />;
  }

  return (
    <div className="w-full space-y-4">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Residential &amp; Hall Management Desk
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live Hall Provost workstation for room seats, student allocations, pending requests, and residence dues.
          </p>
        </div>
        <button
          onClick={loadAll}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer self-start sm:self-auto min-w-[96px] flex items-center justify-center"
        >
          {loading ? <div className="loader loader-sm" /> : 'Refresh Data'}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Hall Rooms</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{reportKpi.total_rooms ?? 0}</span>
            <span className="text-[10px] text-slate-500">{reportKpi.total_halls ?? 0} Halls</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Allocated Seats</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary font-mono">{reportKpi.occupied_seats ?? 0}</span>
            <span className="text-[10px] text-primary">Occupied</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Vacant Seats</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary-dark dark:text-primary-light font-mono">{reportKpi.vacant_seats ?? 0}</span>
            <span className="text-[10px] text-primary-dark dark:text-primary-light">Available</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Maintenance Holds</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary font-mono">{reportKpi.maintenance_seats ?? 0}</span>
            <span className="text-[10px] text-secondary">Hold / Repair</span>
          </div>
        </div>
      </div>

      <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-medium space-x-6 overflow-x-auto">
        {[
          { key: 'seats', label: `Seats Roster (${seats.length})` },
          { key: 'allocations', label: `Active Allocations (${allocations.length})` },
          { key: 'applications', label: `Applications (${applications.filter((a: any) => a.status === 'pending').length} pending)` },
          { key: 'fees', label: 'Hall Fees & Collection' },
        ].map((t: any) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`pb-2.5 border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === t.key
                ? 'border-primary text-primary font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'fees' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Hall Fee Billing &amp; Officer Collection</h2>
              <p className="text-xs text-slate-500">Collected: {currency}{Number(feeMetrics.total_collected ?? 0).toLocaleString()} &bull; Due: {currency}{Number(feeMetrics.total_due ?? 0).toLocaleString()}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={loadHallFees} disabled={feeLoading} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">Refresh</button>
              <button onClick={() => setGenOpen(!genOpen)} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer">{genOpen ? 'Close Generator' : '+ Generate Bills'}</button>
            </div>
          </div>

          {genOpen && (
            <form onSubmit={handleGenerateHallBills} className="p-3.5 rounded border border-primary/30 bg-slate-50 dark:bg-slate-800/40 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select value={genHallId} onChange={(e) => setGenHallId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                <option value="">All Residence Halls</option>
                {halls.map((h: any) => (<option key={h.id} value={h.id}>{h.name}</option>))}
              </select>
              <input type="text" required value={genMonth} onChange={(e) => setGenMonth(e.target.value)} placeholder="Month" className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input type="date" value={genDueDate} onChange={(e) => setGenDueDate(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <div className="flex gap-2">
                <input type="text" value={genTitle} onChange={(e) => setGenTitle(e.target.value)} placeholder="Title (optional)" className="flex-1 text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                <button type="submit" disabled={genSubmitting} className="px-3 py-1.5 rounded bg-primary text-white text-xs font-semibold cursor-pointer">{genSubmitting ? '...' : 'Generate'}</button>
              </div>
            </form>
          )}

          {collectTarget && (
            <form onSubmit={handleCollectHallFee} className="p-3.5 rounded border border-secondary/30 bg-slate-50 dark:bg-slate-800/40 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
              <div>
                <span className="block text-[10px] text-slate-500">Collecting: {collectTarget.invoice_no} ({collectTarget.student_name})</span>
                <input type="number" step="0.01" required value={collectAmount} onChange={(e) => setCollectAmount(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <select value={collectMethod} onChange={(e) => setCollectMethod(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                <option value="cash">Cash Counter</option>
                <option value="bank_transfer">Bank Deposit</option>
                <option value="mobile_banking">Mobile Banking</option>
              </select>
              <input type="text" value={collectNotes} onChange={(e) => setCollectNotes(e.target.value)} placeholder="Receipt / notes" className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <div className="flex gap-2">
                <button type="button" onClick={() => setCollectTarget(null)} className="px-3 py-1.5 rounded border border-slate-300 text-xs cursor-pointer">Cancel</button>
                <button type="submit" disabled={collectSubmitting} className="px-3 py-1.5 rounded bg-primary text-white text-xs font-semibold cursor-pointer">{collectSubmitting ? '...' : 'Collect'}</button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap gap-2">
            <input type="text" value={feeSearch} onChange={(e) => setFeeSearch(e.target.value)} placeholder="Search student or invoice..." className="text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            <select value={feeStatusFilter} onChange={(e) => setFeeStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="all">All Status</option>
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
              <option value="waived">Waived</option>
            </select>
          </div>

          {feeLoading ? <TenantLoader fullScreen={false} size="sm" /> : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Invoice</th>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Hall</th>
                    <th className="px-3 py-2">Amount / Paid</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {feePayments.map((p: any) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-mono">{p.invoice_no}<div className="text-[10px] text-slate-400">{p.month_name}</div></td>
                      <td className="px-3 py-2">{p.student_name}<div className="text-[10px] text-slate-400 font-mono">{p.registration_no}</div></td>
                      <td className="px-3 py-2">{p.hall_name || '—'}</td>
                      <td className="px-3 py-2 font-mono">{currency}{Number(p.amount).toFixed(2)} / {Number(p.paid_amount || 0).toFixed(2)}</td>
                      <td className="px-3 py-2 uppercase text-[10px] font-semibold">{p.payment_status}</td>
                      <td className="px-3 py-2 text-right">
                        {p.payment_status !== 'paid' && p.payment_status !== 'waived' && (
                          <button onClick={() => { setCollectTarget(p); setCollectAmount(String(p.net_due ?? Math.max(0, Number(p.amount) - Number(p.paid_amount || 0)))); }} className="px-2 py-1 rounded bg-primary text-white text-[10px] font-semibold cursor-pointer">Collect</button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {feePayments.length === 0 && (<tr><td colSpan={6} className="px-3 py-6 text-center text-slate-400">No hall invoices found.</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search room, seat, hall, or student..."
              className="w-full sm:max-w-sm text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="flex items-center gap-2">
              <select
                value={selectedHall}
                onChange={(e) => setSelectedHall(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="">All Halls</option>
                {halls.map((h: any) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
              {activeTab === 'seats' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="all">All Seats</option>
                  <option value="allocated">Allocated</option>
                  <option value="available">Available</option>
                  <option value="reserved">Reserved</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              )}
            </div>
          </div>

          {activeTab === 'seats' && (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Room / Seat</th>
                    <th className="px-3 py-2">Hall</th>
                    <th className="px-3 py-2">Resident Student</th>
                    <th className="px-3 py-2">Allocation Date</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSeats.length === 0 ? (
                    <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-400">No seats match filter.</td></tr>
                  ) : (
                    filteredSeats.map((s: any) => (
                      <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-mono text-slate-900 dark:text-slate-200">
                          Rm {s.room_number} - {s.seat_number}
                        </td>
                        <td className="px-3 py-2">{s.hall_name}</td>
                        <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                          {s.student_name ? `${s.student_name} (${s.registration_no})` : s.status === 'maintenance' ? 'Maintenance Hold' : 'Vacant'}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                          {s.allocated_date ? new Date(s.allocated_date).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium uppercase border ${
                              s.status === 'allocated'
                                ? 'bg-primary/10 text-primary border-primary/20'
                                : s.status === 'available'
                                  ? 'bg-primary/5 text-primary-dark dark:text-primary-light border-primary/20'
                                  : 'bg-secondary/10 text-secondary border-secondary/20'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                          {canEditHall && (s.status === 'allocated' && s.allocation_id ? (
                            <button
                              onClick={() => handleVacate(s.allocation_id)}
                              className="px-2 py-0.5 rounded text-[10px] font-medium border border-secondary/30 text-secondary hover:bg-secondary/10 cursor-pointer"
                            >
                              Vacate
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleMaintenance(s)}
                              className="px-2 py-0.5 rounded text-[10px] font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {s.status === 'maintenance' ? 'Mark Available' : 'Hold Repair'}
                            </button>
                          ))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'allocations' && (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Hall &amp; Seat</th>
                    <th className="px-3 py-2">Allocated Since</th>
                    <th className="px-3 py-2">Monthly Rent</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allocations.length === 0 ? (
                    <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-400">No active allocations.</td></tr>
                  ) : (
                    allocations.map((a: any) => (
                      <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900 dark:text-white">{a.student_name}</div>
                          <div className="text-[10px] font-mono text-slate-400">Reg: {a.registration_no}</div>
                        </td>
                        <td className="px-3 py-2">{a.hall_name} • Rm {a.room_number} • {a.seat_number}</td>
                        <td className="px-3 py-2 font-mono">{a.allocated_date ? new Date(a.allocated_date).toLocaleDateString('en-GB') : '—'}</td>
                        <td className="px-3 py-2 font-mono">{currency}{Number(a.fee_monthly || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right">
                          {canEditHall && (
                            <button
                              onClick={() => handleVacate(a.id)}
                              className="px-2 py-0.5 rounded text-[10px] font-medium border border-secondary/30 text-secondary hover:bg-secondary/10 cursor-pointer"
                            >
                              Vacate Seat
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'applications' && (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Preferred Hall</th>
                    <th className="px-3 py-2">Reason</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {applications.length === 0 ? (
                    <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-400">No applications recorded.</td></tr>
                  ) : (
                    applications.map((app: any) => (
                      <tr key={app.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900 dark:text-white">{app.student_name}</div>
                          <div className="text-[10px] font-mono text-slate-400">Reg: {app.registration_no}</div>
                        </td>
                        <td className="px-3 py-2">{app.preferred_hall_name || 'Any Hall'}</td>
                        <td className="px-3 py-2 max-w-xs truncate">{app.reason || '—'}</td>
                        <td className="px-3 py-2 capitalize">{app.status}</td>
                        <td className="px-3 py-2 text-right space-x-1">
                          {canEditHall && app.status === 'pending' && (
                            <>
                              <button
                                onClick={() => handleReviewApplication(app.id, 'approved')}
                                className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReviewApplication(app.id, 'rejected')}
                                className="px-2 py-0.5 rounded text-[10px] border border-secondary/30 text-secondary hover:bg-secondary/10 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
