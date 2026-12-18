'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerPaymentOtherPaidPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [fees, setFees] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total_records: 0, paid_count: 0, unpaid_count: 0, total_collected: 0, total_pending: 0 });
  const [feeFilter, setFeeFilter] = useState('all');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const qs = new URLSearchParams({ status: 'paid' });
      if (feeFilter !== 'all') qs.set('fee_id', feeFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(getApiEndpoint(`fees/others?${qs.toString()}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load paid other fees');
      setFees(data.fees || []);
      setPayments(data.payments || []);
      setStats(data.stats || {});
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, feeFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance")} {'•'} {t("View Payments")}</span>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{t("Other Fee Payments &mdash; Paid Invoices")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Verified receipts for settled miscellaneous, library, document, and transport fees.")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Paid Count")}</p>
          <p className="text-xl font-bold text-primary mt-1">{stats.paid_count || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Collected")}</p>
          <p className="text-xl font-bold text-primary mt-1">{Number(stats.total_collected || 0).toFixed(2)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Filtered Rows")}</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{payments.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search invoice no, student, payer, phone...")} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white" />
        <select value={feeFilter} onChange={(e) => setFeeFilter(e.target.value)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white">
          <option value="all">{t("All Fee Rules")}</option>
          {fees.map((f) => (<option key={f.id} value={f.id}>{f.title}</option>))}
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : payments.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{t("No settled other-fee receipts found.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{t("Invoice")}</th>
                <th className="py-2 pr-3">{t("Payer / Student")}</th>
                <th className="py-2 pr-3">{t("Fee Title")}</th>
                <th className="py-2 pr-3">{t("Paid Amount")}</th>
                <th className="py-2 pr-3">{t("Collector / Method")}</th>
                <th className="py-2">{t("Receipt")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => {
                const total = Number(p.amount || 0) + Number(p.fine_amount || 0);
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-white">{p.invoice_no}</td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{p.display_name}</p>
                      <p className="text-[11px] text-slate-500">{p.registration_no || p.display_phone || p.display_email || ''}</p>
                    </td>
                    <td className="py-2.5 pr-3">{p.title}</td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-primary">{p.currency} {total.toFixed(2)}</td>
                    <td className="py-2.5 pr-3 text-[11px]">{p.collected_by_name ? `${p.collected_by_name} (${p.collected_by_type})` : p.gateway_code || p.payment_method || '—'}</td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-500">{p.counter_receipt_no || p.transaction_id || 'Settled'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

