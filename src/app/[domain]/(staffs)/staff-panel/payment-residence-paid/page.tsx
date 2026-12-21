'use client';
import React, { useCallback, useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function PaymentResidencePaidPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({});
  const [currency, setCurrency] = useState('BDT');
  const [halls, setHalls] = useState<any[]>([]);
  const [hallFilter, setHallFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const loadHalls = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('staff-panel/residence/halls'));
      const json = await res.json();
      if (res.ok && json.success) setHalls(json.payload?.halls || []);
    } catch {}
  }, [getApiEndpoint]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('status', 'paid');
      if (hallFilter) params.set('hall_id', hallFilter);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      const res = await fetch(getApiEndpoint(`staff-panel/residence/fees?${params.toString()}`));
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to load paid residence fees.');
      setCurrency(json.currency || 'BDT');
      setPayments(json.payload?.payments || []);
      setMetrics(json.payload?.metrics || {});
    } catch (err: any) {
      toast.error(err.message || 'Failed to load paid residence fees.');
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

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-fg tracking-tight">{t("Paid Residence Fees")}</h1>
          <p className="text-xs text-fg-subtle">{t("Verified seat rent & hall fee receipts settled via online gateways or desk collection.")}</p>
        </div>
        <button onClick={loadPayments} disabled={loading} className="px-3 py-1.5 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted text-xs font-medium cursor-pointer self-start sm:self-auto">
          {t("Refresh")}</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-lg p-3.5">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Collected Revenue")}</p>
          <div className="text-lg font-bold font-mono text-primary dark:text-primary-light mt-1">{currency} {Number(metrics.total_collected ?? 0).toLocaleString()}</div>
        </div>
        <div className="bg-surface border border-border rounded-lg p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Paid Invoices")}</p>
          <div className="text-lg font-bold font-mono text-fg mt-1">{metrics.paid_count ?? payments.length}</div>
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
          <div className="text-center py-12 text-xs text-fg-subtle">{t("No settled residence fee payments found.")}</div>
        ) : (
          <div className="overflow-x-auto border border-border rounded">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2.5">{t("Invoice & Period")}</th>
                  <th className="px-3 py-2.5">{t("Resident Student")}</th>
                  <th className="px-3 py-2.5">{t("Hall / Seat")}</th>
                  <th className="px-3 py-2.5">{t("Amount Paid")}</th>
                  <th className="px-3 py-2.5">{t("Channel / Collector")}</th>
                  <th className="px-3 py-2.5">{t("Status")}</th>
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
                    <td className="px-3 py-2.5 font-mono text-primary dark:text-primary-light font-semibold">
                      {p.currency || currency} {Number(p.paid_amount || p.amount || 0).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-fg-subtle">
                      <div>{p.payment_method || p.collection_channel || 'online'}</div>
                      {p.collected_by_name && <div className="text-[10px]">{t("By")}{":"}{' '}{p.collected_by_name}</div>}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border bg-primary/10 text-primary border-primary/30">
                        {t("Paid")}</span>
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
