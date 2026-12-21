'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function InventoryUnpaidPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [bills, setBills] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [balancesByCurrency, setBalancesByCurrency] = useState<Record<string, any>>({});
  const [currency, setCurrency] = useState('BDT');
  const [summary, setSummary] = useState<any>({ unpaidCount: 0, totalUnpaid: 0 });
  const [search, setSearch] = useState('');

  const [settlingBill, setSettlingBill] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({
    gateway_account_id: '',
    pay_amount: '',
    reference_no: '',
    notes: '',
  });
  const [paying, setPaying] = useState(false);

  const loadUnpaidBills = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: 'unpaid_only' });
      if (search.trim()) qs.set('search', search.trim());

      const res = await fetch(
        `${getApiEndpoint('admin-panel/inventory/expenses')}?${qs.toString()}`
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setBills(data.expenses || []);
        setFunds(data.funds || []);
        setBalancesByCurrency(data.balancesByCurrency || {});
        setCurrency(data.websiteCurrency || 'BDT');
        setSummary(data.summary || { unpaidCount: 0, totalUnpaid: 0 });
      } else {
        toast.error(data.error || t('Failed to load unpaid bills'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, search, t]);

  useEffect(() => {
    loadUnpaidBills();
  }, [loadUnpaidBills]);

  const activeBalance = balancesByCurrency[currency] || {
    available: 0,
    cash_counter_balance: 0,
    online_available: 0,
  };

  const openPayDuePanel = (bill: any) => {
    const remaining = Math.max(0, Number(bill.total_amount || 0) - Number(bill.paid_amount || 0));
    const defaultFund =
      funds.find((f: any) => String(f.id) === String(bill.gateway_account_id)) ||
      funds.find((f: any) => f.gateway_code === 'cash_counter') ||
      funds[0];

    setSettlingBill(bill);
    setPayForm({
      gateway_account_id: defaultFund ? String(defaultFund.id) : '',
      pay_amount: remaining.toFixed(2),
      reference_no: '',
      notes: '',
    });
  };

  const handlePayDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingBill) return;
    if (!payForm.gateway_account_id) {
      toast.error(t('Please select a Fund account'));
      return;
    }

    setPaying(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory/expenses'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: settlingBill.id,
          action: 'pay_due',
          gateway_account_id: Number(payForm.gateway_account_id),
          pay_amount: Number(payForm.pay_amount || 0),
          reference_no: payForm.reference_no || null,
          notes: payForm.notes || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Bill settled from selected fund'));
        setSettlingBill(null);
        await loadUnpaidBills();
      } else {
        toast.error(data.error || t('Failed to settle bill'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
            {t('Unpaid Purchase Bills')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Track unpaid & partially paid supplier invoices and pay dues directly from an active Fund.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={tenantUrl('/admin-panel/inventory-expenses')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold bg-primary text-light"
          >
            {t('All Purchase Expenses')}
          </Link>
          <Link
            href={tenantUrl('/admin-panel/inventory-transactions')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover"
          >
            {t('Expense Transactions')}
          </Link>
        </div>
      </div>

      {/* Balance & Due KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Total Available Balance')}
          </p>
          <p className="mt-1 text-lg font-bold text-primary font-mono tabular-nums">
            {currency} {Number(activeBalance.available || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Cash Counter Balance')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(activeBalance.cash_counter_balance || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Open Unpaid Bills')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg tabular-nums">{bills.length}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Total Payable Due')}
          </p>
          <p className="mt-1 text-lg font-bold text-secondary font-mono tabular-nums">
            {currency} {Number(summary.totalUnpaid || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Inline Pay Due Form */}
      {settlingBill && (
        <form
          onSubmit={handlePayDue}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-bold text-fg">
                {t('Pay Supplier Bill')}: {settlingBill.title}
              </h2>
              <p className="text-xs text-fg-subtle">
                {settlingBill.supplier_name || t('Direct Vendor')} • {t('Due')}: {currency}{' '}
                {Math.max(
                  0,
                  Number(settlingBill.total_amount || 0) - Number(settlingBill.paid_amount || 0)
                ).toFixed(2)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettlingBill(null)}
              className="px-3 py-1 rounded-md text-xs border border-border text-fg-muted"
            >
              {t('Cancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Fund Account')} *
              </label>
              <select
                required
                value={payForm.gateway_account_id}
                onChange={(e) => setPayForm({ ...payForm, gateway_account_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('-- Select Fund --')}</option>
                {funds.map((f: any) => (
                  <option key={f.id} value={f.id}>
                    {f.account_label} ({f.currency}{' '}
                    {Number(f.available_balance || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Payment Amount')} *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payForm.pay_amount}
                onChange={(e) => setPayForm({ ...payForm, pay_amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Voucher / Reference No.')}
              </label>
              <input
                value={payForm.reference_no}
                onChange={(e) => setPayForm({ ...payForm, reference_no: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Notes')}
              </label>
              <input
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={paying}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {paying ? t('Processing...') : t('Pay From Selected Fund')}
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search unpaid bill title, supplier, or invoice number...')}
          className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        />
      </div>

      {/* Unpaid Bills Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-3">{t('Bill / Title')}</th>
                <th className="px-4 py-3">{t('Supplier')}</th>
                <th className="px-4 py-3">{t('Due Date')}</th>
                <th className="px-4 py-3 text-right">{t('Billed')}</th>
                <th className="px-4 py-3 text-right">{t('Paid')}</th>
                <th className="px-4 py-3 text-right">{t('Balance Due')}</th>
                <th className="px-4 py-3">{t('Status')}</th>
                <th className="px-4 py-3 text-right">{t('Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-fg-subtle">
                    {t('Loading unpaid bills...')}
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-fg-subtle">
                    {t('No unpaid purchase bills pending.')}
                  </td>
                </tr>
              ) : (
                bills.map((bill: any) => {
                  const totalAmt = Number(bill.total_amount || 0);
                  const paidAmt = Number(bill.paid_amount || 0);
                  const dueAmt = Math.max(0, totalAmt - paidAmt);

                  return (
                    <tr key={bill.id} className="hover:bg-surface-hover">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-fg">{bill.title}</div>
                        <div className="text-xs text-fg-subtle">
                          {bill.reference_no ? `Ref: ${bill.reference_no}` : bill.category}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">
                        {bill.supplier_name || t('Direct')}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-fg-muted">
                        {bill.due_date ? new Date(bill.due_date).toLocaleDateString() : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {currency} {totalAmt.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-primary">
                        {currency} {paidAmt.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-secondary">
                        {currency} {dueAmt.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase bg-secondary/10 text-secondary">
                          {bill.payment_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openPayDuePanel(bill)}
                          className="px-3 py-1 rounded-md text-xs font-semibold bg-primary text-light hover:opacity-90"
                        >
                          {t('Pay Due')}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
