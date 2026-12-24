'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function InventoryTransactionsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [balancesByCurrency, setBalancesByCurrency] = useState<Record<string, any>>({});
  const [currency, setCurrency] = useState('BDT');
  const [summary, setSummary] = useState<any>({ totalPaid: 0, totalUnpaid: 0 });

  const [fundFilter, setFundFilter] = useState('');
  const [search, setSearch] = useState('');

  const loadLedger = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (fundFilter) qs.set('fund_id', fundFilter);
      if (search.trim()) qs.set('search', search.trim());

      const res = await fetch(
        `${getApiEndpoint('admin-panel/inventory/expenses')}?${qs.toString()}`
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setTransactions(data.transactions || []);
        setFunds(data.funds || []);
        setBalancesByCurrency(data.balancesByCurrency || {});
        setCurrency(data.websiteCurrency || 'BDT');
        setSummary(data.summary || { totalPaid: 0, totalUnpaid: 0 });
      } else {
        toast.error(data.error || t('Failed to load expense transactions'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, fundFilter, search, t]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const activeBalance = balancesByCurrency[currency] || {
    available: 0,
    cash_counter_balance: 0,
    online_available: 0,
    purchase_expenses: 0,
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
            {t('Purchase Expense Fund Transactions')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Audit every fund deduction made for purchases, stock arrivals, and vendor bill settlements.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={tenantUrl('/admin-panel/inventory-expenses')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold bg-primary text-light"
          >
            {t('Manage Purchase Expenses')}
          </Link>
          <Link
            href={tenantUrl('/admin-panel/finance-withdraw')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover"
          >
            {t('Finance Withdraws')}
          </Link>
        </div>
      </div>

      {/* Balance & Expenditure Strip */}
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
            {t('Online Withdrawable Balance')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(activeBalance.online_available || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Total Expense Payouts')}
          </p>
          <p className="mt-1 text-lg font-bold text-secondary font-mono tabular-nums">
            {currency} {Number(summary.totalPaid || activeBalance.purchase_expenses || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-surface border border-border rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search expense title, supplier, or voucher reference...')}
          className="sm:col-span-2 px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        />
        <select
          value={fundFilter}
          onChange={(e) => setFundFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        >
          <option value="">{t('All Fund Accounts')}</option>
          {funds.map((f: any) => (
            <option key={f.id} value={f.id}>
              {f.account_label || f.account_name} ({f.currency} {Number(f.available_balance || 0).toFixed(2)})
            </option>
          ))}
        </select>
      </div>

      {/* Transactions Ledger Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-3">{t('Date')}</th>
                <th className="px-4 py-3">{t('Purchase Expense & Vendor')}</th>
                <th className="px-4 py-3">{t('Fund Account')}</th>
                <th className="px-4 py-3">{t('Reference')}</th>
                <th className="px-4 py-3 text-right">{t('Amount Deducted')}</th>
                <th className="px-4 py-3 text-right">{t('Fund Balance After')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-fg-subtle">
                    {t('Loading ledger transactions...')}
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-fg-subtle">
                    {t('No fund payout transactions recorded yet.')}
                  </td>
                </tr>
              ) : (
                transactions.map((tx: any) => (
                  <tr key={tx.id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3 text-xs text-fg-muted font-mono">
                      {tx.created_at ? new Date(tx.created_at).toLocaleString() : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-fg">{tx.expense_title || tx.description || tx.notes || '-'}</div>
                      <div className="text-xs text-fg-subtle">
                        {tx.supplier_name ? `${t('Vendor')}: ${tx.supplier_name}` : t('Direct Purchase')}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      <div className="font-medium text-fg">{tx.fund_label || tx.fund_name || '-'}</div>
                      <span className="font-mono text-[10px] uppercase text-fg-subtle">
                        {tx.fund_gateway_code || tx.gateway_code || ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-fg-muted">
                      {tx.reference_no || tx.expense_no || '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-secondary">
                      - {tx.currency || currency} {Math.abs(Number(tx.amount || 0)).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-fg">
                      {tx.currency || currency} {Number(tx.balance_after || 0).toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
