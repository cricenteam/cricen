'use client';
import React, { useCallback, useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function ResidenceFeesWorkstation({
  mode = 'all',
  title = 'Residence Fee & Payment Registry',
  subtitle = 'Manage monthly dormitory bills, online receipts, counter payments, and waivers.',
}: {
  mode?: 'generate' | 'all' | 'paid' | 'unpaid';
  title?: string;
  subtitle?: string;
}) {
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({});
  const [currency, setCurrency] = useState('BDT');
  const [halls, setHalls] = useState<any[]>([]);
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });

  const [statusFilter, setStatusFilter] = useState(
    mode === 'paid' ? 'paid' : mode === 'unpaid' ? 'unpaid' : 'all'
  );
  const [hallFilter, setHallFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Generate invoice modal state
  const [genOpen, setGenOpen] = useState(false);
  const [genHallId, setGenHallId] = useState('');
  const [genMonth, setGenMonth] = useState(() =>
    new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })
  );
  const [genDueDate, setGenDueDate] = useState('');
  const [genTitle, setGenTitle] = useState('');
  const [genSubmitting, setGenSubmitting] = useState(false);

  // Counter collect modal state
  const [collectTarget, setCollectTarget] = useState<any>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState('cash');
  const [collectNotes, setCollectNotes] = useState('');
  const [collectSubmitting, setCollectSubmitting] = useState(false);

  const loadHalls = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/halls'));
      const json = await res.json();
      if (res.ok && json.success) {
        setHalls(json.payload?.halls || []);
      }
    } catch {}
  }, [getApiEndpoint]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (hallFilter) params.set('hall_id', hallFilter);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      const res = await fetch(getApiEndpoint(`/staff/panel/residence/fees?${params.toString()}`));
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to load residence fee invoices.');
      }
      setCurrency(json.currency || 'BDT');
      setPayments(json.payload?.payments || []);
      setMetrics(json.payload?.metrics || {});
      if (json.permissions || json.payload?.permissions) {
        setPermissions(json.permissions || json.payload.permissions);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load residence fee invoices.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter, hallFilter, searchTerm]);

  useEffect(() => {
    loadHalls();
  }, [loadHalls]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          hall_id: genHallId || null,
          month_name: genMonth,
          due_date: genDueDate || null,
          title: genTitle || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to generate bills.');
      toast.success(json.message);
      setGenOpen(false);
      loadPayments();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setGenSubmitting(false);
    }
  };

  const openCollectModal = (inv: any) => {
    setCollectTarget(inv);
    setCollectAmount(String(inv.net_due ?? Math.max(0, Number(inv.amount) + Number(inv.fine_amount || 0) - Number(inv.paid_amount || 0))));
    setCollectMethod('cash');
    setCollectNotes('');
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setCollectSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'collect',
          invoice_id: collectTarget.id,
          paid_amount: parseFloat(collectAmount),
          payment_method: collectMethod,
          notes: collectNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to record payment.');
      toast.success(json.message);
      setCollectTarget(null);
      loadPayments();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCollectSubmitting(false);
    }
  };

  const handleWaive = async (inv: any) => {
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'waive', invoice_id: inv.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to waive invoice.');
      toast.success(json.message);
      loadPayments();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDeleteInvoice = async (inv: any) => {
    try {
      const res = await fetch(getApiEndpoint(`/staff/panel/residence/fees?id=${inv.id}`), {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to delete invoice.');
      toast.success(json.message);
      loadPayments();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">{title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadPayments}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
          >
            Refresh
          </button>
          {permissions.canCreate && (
            <button
              onClick={() => setGenOpen(true)}
              className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer shadow-2xs"
            >
              + Generate Monthly Bills
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Total Invoices</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">{metrics.total_invoices ?? 0}</span>
            <span className="text-[10px] text-slate-500">{currency} {Number(metrics.total_billed ?? 0).toLocaleString()}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">Collected</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-bold font-mono text-primary dark:text-primary-light">{currency} {Number(metrics.total_collected ?? 0).toLocaleString()}</span>
            <span className="text-[10px] text-primary dark:text-primary-light">{metrics.paid_count ?? 0} paid</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">Outstanding Due</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-bold font-mono text-secondary dark:text-secondary-light">{currency} {Number(metrics.total_due ?? 0).toLocaleString()}</span>
            <span className="text-[10px] text-secondary dark:text-secondary-light">{metrics.unpaid_count ?? 0} unpaid</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Waived</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-bold font-mono text-slate-700 dark:text-slate-300">{metrics.waived_count ?? 0}</span>
            <span className="text-[10px] text-slate-500">Exempted bills</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search student, reg no, invoice no..."
            className="w-full sm:max-w-xs text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
          />

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={hallFilter}
              onChange={(e) => setHallFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="">All Halls</option>
              {halls.map((h: any) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="unpaid">Unpaid &amp; Partial</option>
              <option value="paid">Paid</option>
              <option value="waived">Waived</option>
            </select>
          </div>
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : payments.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            No hall fee invoices found. Use &ldquo;+ Generate Monthly Bills&rdquo; to bill active residents.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Invoice &amp; Period</th>
                  <th className="px-3 py-2.5">Resident Student</th>
                  <th className="px-3 py-2.5">Hall / Seat</th>
                  <th className="px-3 py-2.5">Billed / Paid</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">{p.invoice_no}</div>
                      <div className="text-[10px] text-slate-400">{p.month_name || p.title}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{p.student_name}</div>
                      <div className="text-[10px] font-mono text-slate-400">Reg: {p.registration_no}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div>{p.hall_name || '—'}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {p.room_number ? `Rm ${p.room_number}` : ''} {p.seat_number ? `• ${p.seat_number}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      <div>{p.currency || currency} {(Number(p.amount) + Number(p.fine_amount || 0)).toFixed(2)}</div>
                      <div className="text-[10px] text-primary dark:text-primary-light">Paid: {Number(p.paid_amount || 0).toFixed(2)}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                          p.payment_status === 'paid'
                            ? 'bg-primary/10 text-primary border-primary/30 dark:bg-primary/20 dark:text-primary-light'
                            : p.payment_status === 'waived'
                              ? 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                              : 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/20 dark:text-secondary-light'
                        }`}
                      >
                        {p.payment_status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                      {permissions.canEdit && p.payment_status !== 'paid' && p.payment_status !== 'waived' && (
                        <>
                          <button
                            onClick={() => openCollectModal(p)}
                            className="px-2 py-1 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer"
                          >
                            Collect
                          </button>
                          <button
                            onClick={() => handleWaive(p)}
                            className="px-2 py-1 rounded text-[10px] font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Waive
                          </button>
                        </>
                      )}
                      {permissions.canDelete && p.payment_status !== 'paid' && (
                        <button
                          onClick={() => handleDeleteInvoice(p)}
                          className="px-2 py-1 rounded text-[10px] font-medium border border-secondary/30 text-secondary dark:text-secondary-light hover:bg-secondary/10 cursor-pointer"
                        >
                          Delete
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

      {genOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Generate Monthly Residential Bills</h3>
              <button onClick={() => setGenOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleGenerate} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Target Hall (optional)</label>
                <select
                  value={genHallId}
                  onChange={(e) => setGenHallId(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">All Active Residence Halls</option>
                  {halls.map((h: any) => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Billing Month *</label>
                <input
                  type="text"
                  required
                  value={genMonth}
                  onChange={(e) => setGenMonth(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Due Date (optional)</label>
                <input
                  type="date"
                  value={genDueDate}
                  onChange={(e) => setGenDueDate(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Custom Invoice Title (optional)</label>
                <input
                  type="text"
                  value={genTitle}
                  onChange={(e) => setGenTitle(e.target.value)}
                  placeholder="Auto-generated if left blank"
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setGenOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">Cancel</button>
                <button type="submit" disabled={genSubmitting} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer">
                  {genSubmitting ? 'Generating...' : 'Generate Invoices'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {collectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Collect Residential Fee</h3>
              <button onClick={() => setCollectTarget(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Invoice <strong className="font-mono text-slate-900 dark:text-white">{collectTarget.invoice_no}</strong> for{' '}
              <strong>{collectTarget.student_name}</strong>
            </div>
            <form onSubmit={handleCollect} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Amount ({currency}) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Method</label>
                <select
                  value={collectMethod}
                  onChange={(e) => setCollectMethod(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="cash">Cash Counter</option>
                  <option value="bank_transfer">Bank Deposit</option>
                  <option value="mobile_banking">Mobile Banking Counter</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Receipt / Remarks</label>
                <input
                  type="text"
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setCollectTarget(null)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">Cancel</button>
                <button type="submit" disabled={collectSubmitting} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer">
                  {collectSubmitting ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
