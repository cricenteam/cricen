'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  FiRepeat as ArrowLeftRight,
  FiPlus as Plus,
  FiSearch as Search,
  FiRefreshCw as RefreshCw,
  FiCheckCircle as CheckCircle2,
  FiXCircle as XCircle,
  FiArrowUpRight as ArrowUpRight,
  FiArrowDownLeft as ArrowDownLeft,
  FiDollarSign as Wallet,
  FiSliders as Scale,
  FiX as X
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

interface CashflowRecord {
  id: number;
  title: string;
  flow_type: 'inflow' | 'outflow';
  amount: number | string;
  currency: string;
  category: string;
  reference_type?: string | null;
  reference_id?: number | null;
  notes?: string | null;
  created_at: string;
}

interface CompanyBalance {
  currency: string;
  available_balance: number | string;
  total_inflow?: number | string;
  total_outflow?: number | string;
  updated_at?: string;
}

interface CashflowStats {
  totalInflow: number;
  totalOutflow: number;
  netCashflow: number;
  totalTransactions: number;
  currency: string;
}

const FINANCE_TABS = [
  { label: 'Shareholders', href: '/developer/shareholders' },
  { label: 'Investments', href: '/developer/investments' },
  { label: 'Expenses', href: '/developer/expenses' },
  { label: 'Accounting', href: '/developer/monthly-accounting' },
  { label: 'Withdrawals', href: '/developer/withdraws' },
  { label: 'Cashflow', href: '/developer/cashflow' }
];

export default function CashflowPage() {
  const { t } = useTranslation('common');
  const [records, setRecords] = useState<CashflowRecord[]>([]);
  const [balances, setBalances] = useState<CompanyBalance[]>([]);
  const [stats, setStats] = useState<CashflowStats>({
    totalInflow: 0,
    totalOutflow: 0,
    netCashflow: 0,
    totalTransactions: 0,
    currency: 'BDT'
  });
  const [loading, setLoading] = useState(true);
  const [reconciling, setReconciling] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [flowFilter, setFlowFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [currencyFilter, setCurrencyFilter] = useState('BDT');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showCreatePanel, setShowCreatePanel] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState('');
  const [flowType, setFlowType] = useState<'inflow' | 'outflow'>('inflow');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('BDT');
  const [category, setCategory] = useState('operations');
  const [notes, setNotes] = useState('');

  const fetchCashflow = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (flowFilter !== 'all') params.set('flow_type', flowFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (currencyFilter !== 'all') params.set('currency', currencyFilter);

      const res = await fetch(`/api/developer/cashflow?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setRecords(data.records || []);
        setBalances(data.balances || []);
        if (data.stats) setStats(data.stats);
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to fetch cashflow ledger.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error loading cashflow ledger.' });
    } finally {
      setLoading(false);
    }
  }, [flowFilter, categoryFilter, currencyFilter]);

  useEffect(() => {
    fetchCashflow();
  }, [fetchCashflow]);

  const handleReconcile = async () => {
    setReconciling(true);
    setMessage(null);
    try {
      const res = await fetch('/api/developer/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reconcile' })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Company treasury balances reconciled successfully.' });
        fetchCashflow();
      } else {
        setMessage({ type: 'error', text: data.error || 'Reconciliation failed.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Error reconciling balances.' });
    } finally {
      setReconciling(false);
    }
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const parsedAmount = Number(amount);
    if (!title.trim() || !parsedAmount || parsedAmount <= 0) {
      setMessage({ type: 'error', text: 'Title and a positive amount are required.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/developer/cashflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          flow_type: flowType,
          amount: parsedAmount,
          currency,
          category,
          notes: notes.trim() || null
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Cashflow entry recorded.' });
        setShowCreatePanel(false);
        setTitle('');
        setAmount('');
        setNotes('');
        fetchCashflow();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to record entry.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Error recording cashflow entry.' });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRecords = records.filter((rec) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      rec.title.toLowerCase().includes(q) ||
      rec.category.toLowerCase().includes(q) ||
      rec.flow_type.toLowerCase().includes(q) ||
      (rec.notes && rec.notes.toLowerCase().includes(q))
    );
  });

  const activeBalance =
    balances.find((b) => b.currency === (currencyFilter === 'all' ? 'BDT' : currencyFilter)) ||
    balances[0];

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 magic-card p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-surface-muted border border-border text-fg">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight">
              {t("Treasury & Cashflow Ledger")}</h1>
            <p className="text-xs font-normal text-fg-muted">
              {t("Unified inflow/outflow ledger tracking package sales, investments, expenses, and withdrawals.")}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReconcile}
            disabled={reconciling}
            className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
          >
            <Scale className={`w-3.5 h-3.5 ${reconciling ? 'animate-spin' : ''}`} />
            {reconciling ? 'Reconciling...' : 'Reconcile Balance'}
          </button>
          <button
            type="button"
            onClick={fetchCashflow}
            disabled={loading}
            className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t("Refresh")}</button>
          <button
            type="button"
            onClick={() => setShowCreatePanel(!showCreatePanel)}
            className="magic-btn-primary px-3.5 py-1.5 text-xs cursor-pointer"
          >
            {showCreatePanel ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showCreatePanel ? 'Close Form' : 'Record Entry'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {FINANCE_TABS.map((tab) => {
          const isActive = tab.href === '/developer/cashflow';
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-primary text-light'
                  : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {message && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-lg border text-xs font-normal ${
            message.type === 'success'
              ? 'bg-secondary-soft border-secondary-border text-secondary'
              : 'bg-primary-soft border-primary-border text-primary'
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-fg-muted hover:text-fg cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{t("Available Balance")}</span>
            <Wallet className="w-3.5 h-3.5" />
          </div>
          <div className="text-lg font-semibold text-fg tabular-nums">
            {activeBalance?.currency || stats.currency || 'BDT'}{' '}
            {Number(activeBalance?.available_balance || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle">
            {t("Current treasury liquidity")}</p>
        </div>

        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{t("Total Inflow")}</span>
            <ArrowDownLeft className="w-3.5 h-3.5 text-secondary" />
          </div>
          <div className="text-lg font-semibold text-secondary tabular-nums">
            {stats.currency || 'BDT'} {Number(stats.totalInflow || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle">
            {t("Package sales & capital injections")}</p>
        </div>

        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{t("Total Outflow")}</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-primary" />
          </div>
          <div className="text-lg font-semibold text-primary tabular-nums">
            {stats.currency || 'BDT'} {Number(stats.totalOutflow || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle">
            {t("Salaries, expenses & withdrawals")}</p>
        </div>

        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{t("Net Cashflow")}</span>
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </div>
          <div
            className={`text-lg font-semibold tabular-nums ${
              Number(stats.netCashflow || 0) >= 0
                ? 'text-secondary'
                : 'text-primary'
            }`}
          >
            {stats.currency || 'BDT'} {Number(stats.netCashflow || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle tabular-nums">
            {stats.totalTransactions} {t("recorded movements")}</p>
        </div>
      </div>

      {showCreatePanel && (
        <form
          onSubmit={handleCreateEntry}
          className="magic-card p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">
                {t("Record Manual Cashflow Entry")}</h2>
              <p className="text-xs font-normal text-fg-muted">
                {t("Add a direct adjustment or off-system cash inflow/outflow to the ledger.")}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreatePanel(false)}
              className="text-fg-subtle hover:text-fg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {t("Entry Title")}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="input-style text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {t("Flow Type")}</label>
              <select
                value={flowType}
                onChange={(e) => setFlowType(e.target.value as 'inflow' | 'outflow')}
                className="input-style text-xs"
              >
                <option value="inflow">Inflow (Credit)</option>
                <option value="outflow">Outflow (Debit)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {t("Amount")}</label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input-style text-xs font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {t("Currency")}</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="input-style text-xs"
              >
                <option value="BDT">{t("BDT")}</option>
                <option value="USD">{t("USD")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {t("Category")}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-style text-xs"
              >
                <option value="operations">{t("Operations")}</option>
                <option value="package_sale">{t("Package Sale")}</option>
                <option value="investment">{t("Investment")}</option>
                <option value="expense">{t("Expense")}</option>
                <option value="salary">{t("Salary")}</option>
                <option value="withdrawal">{t("Withdrawal")}</option>
                <option value="adjustment">{t("Adjustment")}</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {t("Notes")}</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-style text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setShowCreatePanel(false)}
              className="magic-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              {t("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting}
              className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Record Entry'}
            </button>
          </div>
        </form>
      )}

      <div className="magic-card p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2">
            <label
              htmlFor="cashflowSearch"
              className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1"
            >
              {t("Search Transactions")}</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="cashflowSearch"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-style pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cashflowFlowFilter"
              className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1"
            >
              {t("Flow Type")}</label>
            <select
              id="cashflowFlowFilter"
              value={flowFilter}
              onChange={(e) => setFlowFilter(e.target.value)}
              className="input-style py-1.5 text-xs"
            >
              <option value="all">{t("All Flows")}</option>
              <option value="inflow">{t("Inflow Only")}</option>
              <option value="outflow">{t("Outflow Only")}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="cashflowCategoryFilter"
              className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1"
            >
              {t("Category")}</label>
            <select
              id="cashflowCategoryFilter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-style py-1.5 text-xs"
            >
              <option value="all">{t("All Categories")}</option>
              <option value="package_sale">{t("Package Sale")}</option>
              <option value="investment">{t("Investment")}</option>
              <option value="expense">{t("Expense")}</option>
              <option value="salary">{t("Salary")}</option>
              <option value="withdrawal">{t("Withdrawal")}</option>
              <option value="dividend">{t("Dividend")}</option>
              <option value="operations">{t("Operations")}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="cashflowCurrencyFilter"
              className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1"
            >
              {t("Currency")}</label>
            <select
              id="cashflowCurrencyFilter"
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="input-style py-1.5 text-xs"
            >
              <option value="BDT">{t("BDT")}</option>
              <option value="USD">{t("USD")}</option>
              <option value="all">{t("All Currencies")}</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                <th className="py-2.5 px-3">{t("Date")}</th>
                <th className="py-2.5 px-3">{t("Description")}</th>
                <th className="py-2.5 px-3">{t("Category")}</th>
                <th className="py-2.5 px-3">{t("Type")}</th>
                <th className="py-2.5 px-3 text-right">{t("Amount")}</th>
                <th className="py-2.5 px-3">{t("Notes")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted font-normal">
                    {t("Loading cashflow transactions...")}</td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted font-normal">
                    {t("No cashflow transactions match your filters.")}</td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const isInflow = rec.flow_type === 'inflow';
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 px-3 font-normal text-fg-muted whitespace-nowrap tabular-nums">
                        {new Date(rec.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-fg">
                        {rec.title}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="magic-pill text-[11px] capitalize">
                          {rec.category.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-[11px] capitalize ${
                            isInflow
                              ? 'magic-pill-secondary'
                              : 'magic-pill-primary'
                          }`}
                        >
                          {isInflow ? (
                            <ArrowDownLeft className="w-3 h-3" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3" />
                          )}
                          {rec.flow_type}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                          isInflow
                            ? 'text-secondary'
                            : 'text-primary'
                        }`}
                      >
                        {isInflow ? '+' : '-'} {rec.currency}{' '}
                        {Number(rec.amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-normal text-fg-muted max-w-xs truncate">
                        {rec.notes || '-'}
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
