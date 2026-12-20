'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

interface CoursePaymentsLedgerViewProps {
  portalLabel: string;
  backHref: string;
  apiEndpoint?: string;
}

export default function CoursePaymentsLedgerView({
  portalLabel,
  backHref,
  apiEndpoint = 'learner/courses',
}: CoursePaymentsLedgerViewProps) {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'payments' | 'transactions'>('payments');
  const [payments, setPayments] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch(getApiEndpoint(apiEndpoint));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load course payment records');
        setPayments(data.payments || []);
        setTransactions(data.transactions || []);
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [getApiEndpoint, apiEndpoint]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{portalLabel}</span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{__t("Course Payments & Transactions")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Track your course fee invoices, discounts applied, and gateway transaction receipts.")}</p>
        </div>
        <Link
          href={tenantUrl(backHref)}
          className="self-start px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          {"← "}{__t("Back to Courses")}</Link>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('payments')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === 'payments'
              ? 'bg-primary text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
          }`}
        >
          Course Invoices ({payments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('transactions')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === 'transactions'
              ? 'bg-primary text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
          }`}
        >
          Payment Transactions ({transactions.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : tab === 'payments' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
          {payments.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">{__t("No course invoices recorded yet.")}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">{__t("Invoice")}</th>
                  <th className="py-2 pr-3">{__t("Course")}</th>
                  <th className="py-2 pr-3">{__t("Gross")}</th>
                  <th className="py-2 pr-3">{__t("Discount")}</th>
                  <th className="py-2 pr-3">{__t("Net Payable")}</th>
                  <th className="py-2 pr-3">{__t("Status")}</th>
                  <th className="py-2">{__t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold">{p.invoice_no}</td>
                    <td className="py-2.5 pr-3 font-medium">{p.course_title}</td>
                    <td className="py-2.5 pr-3">
                      {p.currency_code} {Number(p.gross_amount || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-primary font-medium">
                      {Number(p.discount_amount || 0) > 0
                        ? `-${p.currency_code} ${Number(p.discount_amount).toFixed(2)}${p.discount_code ? ` (${p.discount_code})` : ''}`
                        : '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {p.currency_code} {Number(p.net_amount || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 capitalize">{p.payment_status}</td>
                    <td className="py-2.5">
                      {p.payment_status !== 'paid' && p.course_slug ? (
                        <Link href={tenantUrl(`/courses/${p.course_slug}`)} className="text-primary font-semibold hover:underline">
                          {__t("Pay Now")}{" →"}</Link>
                      ) : (
                        <span className="text-slate-400">{p.payment_method || 'Settled'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
          {transactions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">{__t("No completed course transactions yet.")}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">{__t("Transaction ID")}</th>
                  <th className="py-2 pr-3">{__t("Invoice")}</th>
                  <th className="py-2 pr-3">{__t("Course")}</th>
                  <th className="py-2 pr-3">{__t("Gateway")}</th>
                  <th className="py-2 pr-3">{__t("Amount")}</th>
                  <th className="py-2">{__t("Date")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold">{t.transaction_id}</td>
                    <td className="py-2.5 pr-3 font-mono">{t.invoice_no}</td>
                    <td className="py-2.5 pr-3 font-medium">{t.course_title}</td>
                    <td className="py-2.5 pr-3 uppercase">{t.gateway_code}</td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {t.currency} {Number(t.amount || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5">{new Date(t.paid_at || t.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
