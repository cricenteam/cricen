'use client';

import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function AdminCourseTransactionsPage() {
  const { t: __t } = useTranslation('common');
  const pathname = usePathname();
  const basePanel = pathname?.includes('/officer') ? '/officer' : '/admin-panel';
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [gatewayFilter, setGatewayFilter] = useState('');
  const [search, setSearch] = useState('');

  const loadTransactions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('admin-panel/courses'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load transactions');
      setCourses(data.courses || []);
      setTransactions(data.transactions || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const gateways = useMemo(() => {
    return Array.from(new Set(transactions.map((t) => String(t.gateway_code || '').toLowerCase()).filter(Boolean)));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (courseFilter && String(t.course_id) !== courseFilter) return false;
      if (gatewayFilter && String(t.gateway_code || '').toLowerCase() !== gatewayFilter) return false;
      if (!q) return true;
      return (
        String(t.transaction_id || '').toLowerCase().includes(q) ||
        String(t.invoice_no || '').toLowerCase().includes(q) ||
        String(t.learner_name || '').toLowerCase().includes(q) ||
        String(t.learner_email || '').toLowerCase().includes(q) ||
        String(t.course_title || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, courseFilter, gatewayFilter, search]);

  const settledSummary = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const t of filtered) {
      if (t.status === 'completed') {
        const curr = String(t.currency || 'BDT').toUpperCase();
        totals[curr] = (totals[curr] || 0) + Number(t.amount || 0);
      }
    }
    return Object.entries(totals)
      .map(([curr, amt]) => `${curr} ${amt.toFixed(2)}`)
      .join(' • ') || '0.00';
  }, [filtered]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold text-fg">{__t("Course Payment Transactions")}</h1>
          <p className="text-xs text-fg-subtle">
            {__t("Verified gateway and cash desk settlement ledger for all course enrollments.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadTransactions}
            disabled={loading}
            className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs font-semibold text-fg-muted text-fg cursor-pointer disabled:opacity-50"
          >
            {__t("Refresh")}</button>
          <Link
            href={tenantUrl(`${basePanel}/course-payments`)}
            className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs font-semibold"
          >
            {__t("Payments")}</Link>
          <Link
            href={tenantUrl(`${basePanel}/fees-courses`)}
            className="px-3.5 py-2 rounded-lg bg-primary text-light text-xs font-semibold"
          >
            {__t("Course Fee Adjust")}</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{__t("Matching Transactions")}</p>
          <p className="text-xl font-bold text-fg mt-1">{filtered.length}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{__t("Total Completed Amount")}</p>
          <p className="text-xl font-bold text-primary mt-1">{settledSummary}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={__t("Search Txn ID, invoice, learner...")}
          className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg"
        />
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg"
        >
          <option value="">{__t("All Courses")}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <select
          value={gatewayFilter}
          onChange={(e) => setGatewayFilter(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg"
        >
          <option value="">{__t("All Gateways / Methods")}</option>
          {gateways.map((g) => (
            <option key={g} value={g}>
              {g.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center">
            <div className="loader loader-md" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-xs text-fg-subtle">{__t("No course transactions found.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-fg-subtle">
                <th className="py-2 pr-3">{__t("Transaction ID")}</th>
                <th className="py-2 pr-3">{__t("Invoice")}</th>
                <th className="py-2 pr-3">{__t("Course")}</th>
                <th className="py-2 pr-3">{__t("Learner")}</th>
                <th className="py-2 pr-3">{__t("Gateway")}</th>
                <th className="py-2 pr-3">{__t("Amount")}</th>
                <th className="py-2 pr-3">{__t("Status")}</th>
                <th className="py-2">{__t("Paid At")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-3 font-mono font-bold">{t.transaction_id}</td>
                  <td className="py-2.5 pr-3 font-mono">{t.invoice_no || '—'}</td>
                  <td className="py-2.5 pr-3 font-medium">{t.course_title}</td>
                  <td className="py-2.5 pr-3">
                    {t.learner_name} <span className="text-fg-subtle">({t.learner_email})</span>
                  </td>
                  <td className="py-2.5 pr-3 uppercase font-semibold">{t.gateway_code}</td>
                  <td className="py-2.5 pr-3 font-semibold">
                    {t.currency} {Number(t.amount || 0).toFixed(2)}
                  </td>
                  <td className="py-2.5 pr-3 capitalize">{t.status}</td>
                  <td className="py-2.5">{new Date(t.paid_at || t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
