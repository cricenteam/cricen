'use client';
import React, { useCallback, useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function PaymentResidenceUnpaidPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({});
  const [currency, setCurrency] = useState('BDT');
  const [halls, setHalls] = useState<any[]>([]);
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });
  const [hallFilter, setHallFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [collectTarget, setCollectTarget] = useState<any>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState('cash');
  const [collectNotes, setCollectNotes] = useState('');
  const [collectSubmitting, setCollectSubmitting] = useState(false);

  const loadHalls = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('admin-panel/residence/halls'));
      const json = await res.json();
      if (res.ok && json.success) setHalls(json.payload?.halls || []);
    } catch {}
  }, [getApiEndpoint]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('status', 'unpaid');
      if (hallFilter) params.set('hall_id', hallFilter);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      const res = await fetch(getApiEndpoint(`admin-panel/residence/fees?${params.toString()}`));
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load unpaid residence dues.');
      setCurrency(json.currency || 'BDT');
      setPayments(json.payload?.payments || []);
      setMetrics(json.payload?.metrics || {});
      if (json.permissions || json.payload?.permissions) {
        setPermissions(json.permissions || json.payload.permissions);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load unpaid residence dues.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, hallFilter, searchTerm]);

  useEffect(() => {
    loadHalls();
  }, [loadHalls]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const openCollectPanel = (inv: any) => {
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
      const res = await fetch(getApiEndpoint('admin-panel/residence/fees'), {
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
      const res = await fetch(getApiEndpoint('admin-panel/residence/fees'), {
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

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-fg tracking-tight">{t("Unpaid Residence Dues")}</h1>
          <p className="text-xs text-fg-subtle">{t("Pending & partially paid hall fee invoices awaiting counter collection or online clearance.")}</p>
        </div>
        <button onClick={loadPayments} disabled={loading} className="px-3 py-1.5 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted text-xs font-medium cursor-pointer self-start sm:self-auto">
          {t("Refresh")}</button>
      </div>

      {collectTarget && (
        <div className="bg-surface border border-secondary/30 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div>
              <h3 className="text-sm font-semibold text-fg">{t("Collect Residential Due")}</h3>
              <p className="text-xs text-fg-subtle">{t("Invoice")}{' '}<strong className="font-mono text-fg">{collectTarget.invoice_no}</strong> {t("&bull")}{";"}{' '}{collectTarget.student_name}</p>
            </div>
            <button onClick={() => setCollectTarget(null)} className="text-xs font-medium text-fg-subtle hover:text-fg cursor-pointer">{t("Close")}</button>
          </div>
          <form onSubmit={handleCollect} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Amount ({currency}) *</label>
              <input type="number" step="0.01" min="0" required value={collectAmount} onChange={(e) => setCollectAmount(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg font-mono" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t("Method")}</label>
              <select value={collectMethod} onChange={(e) => setCollectMethod(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg">
                <option value="cash">{t("Cash Counter")}</option>
                <option value="bank_transfer">{t("Bank Deposit")}</option>
                <option value="mobile_banking">{t("Mobile Banking Counter")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t("Receipt / Remarks")}</label>
              <input type="text" value={collectNotes} onChange={(e) => setCollectNotes(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg" />
            </div>
            <div className="sm:col-span-3 flex justify-end gap-2 pt-2 border-t border-border">
              <button type="button" onClick={() => setCollectTarget(null)} className="px-3 py-1.5 rounded border border-border text-xs cursor-pointer">{t("Cancel")}</button>
              <button type="submit" disabled={collectSubmitting} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-light text-xs font-semibold cursor-pointer inline-flex items-center justify-center min-w-[130px]">
                {collectSubmitting ? <div className="loader loader-sm loader-white" /> : 'Confirm Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-lg p-3.5">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Outstanding Due")}</p>
          <div className="text-lg font-bold font-mono text-secondary dark:text-secondary-light mt-1">{currency} {Number(metrics.total_due ?? 0).toLocaleString()}</div>
        </div>
        <div className="bg-surface border border-border rounded-lg p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Unpaid Invoices")}</p>
          <div className="text-lg font-bold font-mono text-fg mt-1">{metrics.unpaid_count ?? payments.length}</div>
        </div>
        <div className="bg-surface border border-border rounded-lg p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Filtered Rows")}</p>
          <div className="text-lg font-bold font-mono text-fg-muted mt-1">{payments.length}</div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-lg p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={t("Search student, reg no, invoice no...")} className="w-full sm:max-w-xs text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg outline-none focus:border-primary" />
          <select value={hallFilter} onChange={(e) => setHallFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg cursor-pointer">
            <option value="">{t("All Halls")}</option>
            {halls.map((h: any) => (<option key={h.id} value={h.id}>{h.name}</option>))}
          </select>
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : payments.length === 0 ? (
          <div className="text-center py-12 text-xs text-fg-subtle">{t("No pending or unpaid residence dues found.")}</div>
        ) : (
          <div className="overflow-x-auto border border-border rounded">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2.5">{t("Invoice & Period")}</th>
                  <th className="px-3 py-2.5">{t("Resident Student")}</th>
                  <th className="px-3 py-2.5">{t("Hall / Seat")}</th>
                  <th className="px-3 py-2.5">{t("Net Due")}</th>
                  <th className="px-3 py-2.5">{t("Status")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-semibold text-fg">{p.invoice_no}</div>
                      <div className="text-[10px] text-fg-subtle">{p.month_name || p.title}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-fg">{p.student_name}</div>
                      <div className="text-[10px] font-mono text-fg-subtle">{t("Reg")}{":"}{' '}{p.registration_no}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div>{p.hall_name || '—'}</div>
                      <div className="text-[10px] font-mono text-fg-subtle">{p.room_number ? `Rm ${p.room_number}` : ''} {p.seat_number ? `• ${p.seat_number}` : ''}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-secondary font-semibold">
                      {p.currency || currency} {Number(p.net_due ?? Math.max(0, Number(p.amount) + Number(p.fine_amount || 0) - Number(p.paid_amount || 0))).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/20 dark:text-secondary-light">
                        {p.payment_status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                      {permissions.canEdit && (
                        <>
                          <button onClick={() => openCollectPanel(p)} className="px-2 py-1 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer">{t("Collect")}</button>
                          <button onClick={() => handleWaive(p)} className="px-2 py-1 rounded text-[10px] font-medium border border-border hover:bg-surface-muted hover:bg-surface-hover cursor-pointer">{t("Waive")}</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
