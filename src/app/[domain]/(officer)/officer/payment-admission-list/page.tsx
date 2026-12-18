'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerPaymentAdmissionListPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [circulars, setCirculars] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total_records: 0, paid_count: 0, unpaid_count: 0, total_collected: 0, total_pending: 0 });
  const [admissionFilter, setAdmissionFilter] = useState('all');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const qs = new URLSearchParams({ status: 'all' });
      if (admissionFilter !== 'all') qs.set('admission_id', admissionFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(getApiEndpoint(`admissions/fees?${qs.toString()}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load admission payments');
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

  const handleCollect = async (applicantId: number) => {
    setBusyId(applicantId);
    try {
      const res = await fetch(getApiEndpoint('admissions/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'collect_payment', applicant_id: applicantId, payment_method: 'cash' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Collection failed');
      toast.success(`Collected at counter (${data.receipt_no})`);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance")} {'•'} {t("View Payments")}</span>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{t("Admission Payments &mdash; All Invoices")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Review admission applicant payments, gateway receipts, and collect unpaid form fees at the counter.")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Total Records")}</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{stats.total_records || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Paid Count")}</p>
          <p className="text-xl font-bold text-primary mt-1">{stats.paid_count || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Total Collected")}</p>
          <p className="text-xl font-bold text-primary mt-1">{Number(stats.total_collected || 0).toFixed(2)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Pending Dues")}</p>
          <p className="text-xl font-bold text-secondary mt-1">{Number(stats.total_pending || 0).toFixed(2)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search tracking no, applicant name, phone, invoice...")} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white" />
        <select value={admissionFilter} onChange={(e) => setAdmissionFilter(e.target.value)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white">
          <option value="all">{t("All Admission Circulars")}</option>
          {circulars.map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : payments.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{t("No admission payment records match the selected filters.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{t("Tracking / Invoice")}</th>
                <th className="py-2 pr-3">{t("Applicant")}</th>
                <th className="py-2 pr-3">{t("Circular")}</th>
                <th className="py-2 pr-3">{t("Amount")}</th>
                <th className="py-2 pr-3">{t("Status")}</th>
                <th className="py-2 pr-3">{t("Collector / Method")}</th>
                <th className="py-2">{t("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => {
                const isPaid = p.payment_status === 'paid';
                return (
                  <tr key={`${p.applicant_id}-${p.payment_id || 'x'}`}>
                    <td className="py-2.5 pr-3 font-mono">
                      <p className="font-semibold text-slate-900 dark:text-white">{p.application_no}</p>
                      <p className="text-[11px] text-slate-500">{p.invoice_no}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{p.applicant_name}</p>
                      <p className="text-[11px] text-slate-500">{p.phone || p.email}</p>
                    </td>
                    <td className="py-2.5 pr-3">{p.circular_title}</td>
                    <td className="py-2.5 pr-3 font-mono font-semibold">{p.currency} {Number(p.amount || 0).toFixed(2)}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${isPaid ? 'bg-primary/15 text-primary' : 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'}`}>{p.payment_status}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px]">{p.collected_by_name ? `${p.collected_by_name} (${p.collected_by_type})` : p.gateway_code ? String(p.gateway_code).toUpperCase() : '—'}</td>
                    <td className="py-2.5">
                      {!isPaid ? (
                        <button type="button" disabled={busyId === p.applicant_id} onClick={() => handleCollect(p.applicant_id)} className="px-3 py-1.5 min-w-[92px] flex items-center justify-center rounded bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer">
                          {busyId === p.applicant_id ? <div className="loader loader-sm loader-white" /> : 'Collect Cash'}
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-400">{p.counter_receipt_no || p.transaction_id || 'Settled'}</span>
                      )}
                    </td>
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

