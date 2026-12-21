'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerPaymentAdmissionPaidPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [circulars, setCirculars] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total_records: 0, paid_count: 0, unpaid_count: 0, total_collected: 0, total_pending: 0 });
  const [admissionFilter, setAdmissionFilter] = useState('all');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const qs = new URLSearchParams({ status: 'paid' });
      if (admissionFilter !== 'all') qs.set('admission_id', admissionFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(getApiEndpoint(`officer/admissions/fees?${qs.toString()}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load paid admission payments');
      setCirculars(data.circulars || []);
      setPayments(data.payments || []);
      setStats(data.stats || {});
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, admissionFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div className="border-b border-border pb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance")} {'•'} {t("View Payments")}</span>
        <h1 className="text-xl font-bold text-fg mt-0.5">{t("Admission Payments &mdash; Paid Invoices")}</h1>
        <p className="text-xs text-fg-subtle">
          {t("Verified admission application payments settled via online gateways or manual counter desks.")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{t("Paid Count")}</p>
          <p className="text-xl font-bold text-primary mt-1">{stats.paid_count || 0}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{t("Total Collected")}</p>
          <p className="text-xl font-bold text-primary mt-1">{Number(stats.total_collected || 0).toFixed(2)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{t("Shown Rows")}</p>
          <p className="text-xl font-bold text-fg mt-1">{payments.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search tracking no, applicant name, phone, invoice...")} className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg" />
        <select value={admissionFilter} onChange={(e) => setAdmissionFilter(e.target.value)} className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg">
          <option value="all">{t("All Admission Circulars")}</option>
          {circulars.map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
        </select>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : payments.length === 0 ? (
          <p className="py-8 text-center text-xs text-fg-subtle">{t("No settled admission payments match the selected filters.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-fg-subtle">
                <th className="py-2 pr-3">{t("Tracking / Invoice")}</th>
                <th className="py-2 pr-3">{t("Applicant")}</th>
                <th className="py-2 pr-3">{t("Circular")}</th>
                <th className="py-2 pr-3">{t("Amount")}</th>
                <th className="py-2 pr-3">{t("Collector / Gateway")}</th>
                <th className="py-2">{t("Receipt")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.map((p) => (
                <tr key={`${p.applicant_id}-${p.payment_id || 'x'}`}>
                  <td className="py-2.5 pr-3 font-mono">
                    <p className="font-semibold text-fg">{p.application_no}</p>
                    <p className="text-[11px] text-fg-subtle">{p.invoice_no}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-fg">{p.applicant_name}</p>
                    <p className="text-[11px] text-fg-subtle">{p.phone || p.email}</p>
                  </td>
                  <td className="py-2.5 pr-3">{p.circular_title}</td>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-primary">{p.currency} {Number(p.amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3 text-[11px]">{p.collected_by_name ? `${p.collected_by_name} (${p.collected_by_type})` : p.gateway_code ? String(p.gateway_code).toUpperCase() : '—'}</td>
                  <td className="py-2.5 font-mono text-[11px] text-fg-subtle">{p.counter_receipt_no || p.transaction_id || 'Settled'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

