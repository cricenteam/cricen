'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  FiCalendar as CalendarRange,
  FiSearch as Search,
  FiRefreshCw as RefreshCw,
  FiCheckCircle as CheckCircle2,
  FiXCircle as XCircle,
  FiTrendingUp as TrendingUp,
  FiTrendingDown as TrendingDown,
  FiPieChart as PieChart,
  FiSend as Send,
  FiX as X,
  FiArrowUpRight as ArrowUpRight,
  FiDollarSign as Coins
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

interface MonthSummary {
  month: string;
  total_sales: number;
  sales_count: number;
  total_expenses: number;
  salary_expenses: number;
  custom_expenses: number;
  external_investments: number;
  reinvested_dividends: number;
  net_operating_profit: number;
  distributable_remaining: number;
  dividends_paid: number;
}

interface ShareholderAllocation {
  id?: number;
  shareholder_id?: number;
  name: string;
  email: string | null;
  share_percentage: number;
  invested_amount?: number;
  total_invested?: number;
  allocated_profit?: number;
  share_of_month_profit?: number;
  paid_or_reinvested?: number;
  settled_this_month?: number;
  remaining_allocation?: number;
  remaining_entitlement?: number;
}

interface AccountingSale {
  id: number;
  package_name?: string;
  creator_email?: string;
  amount: number | string;
  currency: string;
  payment_method?: string;
  status: string;
  created_at: string;
}

interface AccountingInvestment {
  id: number;
  shareholder_name?: string;
  amount: number | string;
  currency: string;
  investment_type?: string;
  created_at: string;
}

interface AccountingExpense {
  id: number;
  title: string;
  category: string;
  amount: number | string;
  currency: string;
  status: string;
  expense_date?: string;
  created_at?: string;
}

interface AccountingDividend {
  id: number;
  shareholder_name?: string;
  period?: string;
  amount: number | string;
  currency: string;
  action: string;
  method?: string;
  created_at: string;
}

const FINANCE_TABS = [
  { label: 'Shareholders', href: '/developer/shareholders' },
  { label: 'Investments', href: '/developer/investments' },
  { label: 'Expenses', href: '/developer/expenses' },
  { label: 'Accounting', href: '/developer/monthly-accounting' },
  { label: 'Withdrawals', href: '/developer/withdraws' },
  { label: 'Cashflow', href: '/developer/cashflow' }
];

export default function MonthlyAccountingPage() {
  const { t: __t } = useTranslation('common');
  const currentMonthDefault = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthDefault);
  const [summary, setSummary] = useState<MonthSummary | null>(null);
  const [monthlyHistory, setMonthlyHistory] = useState<MonthSummary[]>([]);
  const [allocations, setAllocations] = useState<ShareholderAllocation[]>([]);
  const [sales, setSales] = useState<AccountingSale[]>([]);
  const [investments, setInvestments] = useState<AccountingInvestment[]>([]);
  const [expenses, setExpenses] = useState<AccountingExpense[]>([]);
  const [dividends, setDividends] = useState<AccountingDividend[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<
    'allocations' | 'history' | 'sales' | 'expenses' | 'investments' | 'dividends'
  >('allocations');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [distributingShareholder, setDistributingShareholder] =
    useState<ShareholderAllocation | null>(null);
  const [distributeAmount, setDistributeAmount] = useState('');
  const [distributeAction, setDistributeAction] = useState<'payout' | 'reinvest'>('payout');
  const [distributeMethod, setDistributeMethod] = useState('bank_transfer');
  const [distributeNotes, setDistributeNotes] = useState('');
  const [submittingDistribute, setSubmittingDistribute] = useState(false);

  const fetchAccounting = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/developer/monthly-accounting?month=${encodeURIComponent(selectedMonth)}`
      );
      const data = await res.json();
      if (data.success) {
        setSummary(data.currentMonthSummary || null);
        setMonthlyHistory(data.monthlySummaries || []);
        setAllocations(data.shareholderProfitAllocations || []);
        setSales(data.details?.sales || []);
        setInvestments(data.details?.investments || []);
        setExpenses(data.details?.expenses || []);
        setDividends(data.details?.dividends || []);
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to load monthly accounting.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error fetching monthly accounting.' });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    fetchAccounting();
  }, [fetchAccounting]);

  const openDistributePanel = (alloc: ShareholderAllocation) => {
    setDistributingShareholder(alloc);
    const rem = alloc.remaining_allocation ?? alloc.remaining_entitlement ?? 0;
    setDistributeAmount(String(Math.max(0, Math.round(Number(rem)))));
    setDistributeAction('payout');
    setDistributeMethod('bank_transfer');
    setDistributeNotes('');
  };

  const handleDistributeProfit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!distributingShareholder) return;
    setMessage(null);
    const parsedAmount = Number(distributeAmount);
    if (!parsedAmount || parsedAmount <= 0) {
      setMessage({ type: 'error', text: 'Distribution amount must be positive.' });
      return;
    }

    setSubmittingDistribute(true);
    try {
      const res = await fetch('/api/developer/dividends/distribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shareholder_id: distributingShareholder.shareholder_id ?? distributingShareholder.id,
          period: selectedMonth,
          amount: parsedAmount,
          action: distributeAction,
          currency: 'BDT',
          method: distributeAction === 'reinvest' ? 'equity_reinvestment' : distributeMethod,
          notes: distributeNotes.trim() || null
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({
          type: 'success',
          text:
            distributeAction === 'reinvest'
              ? 'Profit reinvested into shareholder equity and shares recalculated.'
              : 'Profit payout recorded successfully.'
        });
        setDistributingShareholder(null);
        fetchAccounting();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to distribute profit.' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Error processing profit distribution.' });
    } finally {
      setSubmittingDistribute(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredAllocations = allocations.filter(
    (a) =>
      !q ||
      a.name.toLowerCase().includes(q) ||
      (a.email && a.email.toLowerCase().includes(q))
  );
  const filteredHistory = monthlyHistory.filter((h) => !q || h.month.toLowerCase().includes(q));
  const filteredSales = sales.filter(
    (s) =>
      !q ||
      (s.package_name && s.package_name.toLowerCase().includes(q)) ||
      (s.creator_email && s.creator_email.toLowerCase().includes(q)) ||
      String(s.status || '').toLowerCase().includes(q)
  );
  const filteredExpenses = expenses.filter(
    (ex: any) =>
      !q ||
      String(ex.title || ex.expense_title || '').toLowerCase().includes(q) ||
      String(ex.category || ex.expense_category || '').toLowerCase().includes(q) ||
      String(ex.status || '').toLowerCase().includes(q)
  );
  const filteredInvestments = investments.filter(
    (inv) =>
      !q ||
      (inv.shareholder_name && inv.shareholder_name.toLowerCase().includes(q)) ||
      (inv.investment_type && inv.investment_type.toLowerCase().includes(q))
  );
  const filteredDividends = dividends.filter(
    (div: any) =>
      !q ||
      (div.shareholder_name && div.shareholder_name.toLowerCase().includes(q)) ||
      String(div.action || div.withdraw_type || '').toLowerCase().includes(q)
  );

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 magic-card p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-surface-muted border border-border text-fg">
            <CalendarRange className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight">
              {__t("Monthly Financial Statements & Profit Allocation")}</h1>
            <p className="text-xs font-normal text-fg-muted">
              {__t("Track monthly sales, salaries, custom expenses, investments, and shareholder profit sharing.")}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <label
              htmlFor="accountingMonthPicker"
              className="text-[11px] font-medium text-fg-muted uppercase tracking-wider"
            >
              {__t("Month")}</label>
            <input
              id="accountingMonthPicker"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="input-style w-auto py-1.5 text-xs tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={fetchAccounting}
            disabled={loading}
            className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {__t("Refresh")}</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {FINANCE_TABS.map((tab) => {
          const isActive = tab.href === '/developer/monthly-accounting';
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{__t("Package Sales")}</span>
            <TrendingUp className="w-3.5 h-3.5 text-secondary" />
          </div>
          <div className="text-lg font-semibold text-secondary tabular-nums">
            {__t("BDT")}{' '}{Number(summary?.total_sales || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle tabular-nums">
            {summary?.sales_count || 0} {__t("completed orders")}</p>
        </div>

        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{__t("Total Expenses")}</span>
            <TrendingDown className="w-3.5 h-3.5 text-primary" />
          </div>
          <div className="text-lg font-semibold text-primary tabular-nums">
            {__t("BDT")}{' '}{Number(summary?.total_expenses || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle tabular-nums">
            {__t("Salary")}{":"}{' '}{Number(summary?.salary_expenses || 0).toLocaleString()} {"| "}{__t("Custom")}{":"}{' '}
            {Number(summary?.custom_expenses || 0).toLocaleString()}
          </p>
        </div>

        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{__t("External Investments")}</span>
            <Coins className="w-3.5 h-3.5" />
          </div>
          <div className="text-lg font-semibold text-fg tabular-nums">
            {__t("BDT")}{' '}{Number(summary?.external_investments || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle tabular-nums">
            {__t("Reinvested: BDT")}{' '}{Number(summary?.reinvested_dividends || 0).toLocaleString()}
          </p>
        </div>

        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{__t("Net Operating Profit")}</span>
            <PieChart className="w-3.5 h-3.5" />
          </div>
          <div
            className={`text-lg font-semibold tabular-nums ${
              Number(summary?.net_operating_profit || 0) >= 0
                ? 'text-secondary'
                : 'text-primary'
            }`}
          >
            {__t("BDT")}{' '}{Number(summary?.net_operating_profit || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle">
            {__t("Sales minus operating expenses")}</p>
        </div>

        <div className="magic-card p-4 space-y-1">
          <div className="flex items-center justify-between text-fg-muted">
            <span className="text-xs font-normal">{__t("Distributable Remaining")}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </div>
          <div className="text-lg font-semibold text-fg tabular-nums">
            {__t("BDT")}{' '}{Number(summary?.distributable_remaining || 0).toLocaleString()}
          </div>
          <p className="text-[11px] font-normal text-fg-subtle tabular-nums">
            {__t("Distributed: BDT")}{' '}{Number(summary?.dividends_paid || 0).toLocaleString()}
          </p>
        </div>
      </div>

      {distributingShareholder && (
        <form
          onSubmit={handleDistributeProfit}
          className="magic-card p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">
                {__t("Distribute Profit for")}{' '}{distributingShareholder.name} ({selectedMonth})
              </h2>
              <p className="text-xs font-normal text-fg-muted tabular-nums">
                {__t("Equity Share")}{":"}{' '}{Number(distributingShareholder.share_percentage).toFixed(2)}{"% | "}{__t("Remaining Pool: BDT")}{' '}
                {Number(distributingShareholder.remaining_allocation ?? distributingShareholder.remaining_entitlement ?? 0).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDistributingShareholder(null)}
              className="text-fg-subtle hover:text-fg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {__t("Distribution Mode")}</label>
              <select
                value={distributeAction}
                onChange={(e) => setDistributeAction(e.target.value as 'payout' | 'reinvest')}
                className="input-style text-xs"
              >
                <option value="payout">Cash Payout (Outflow)</option>
                <option value="reinvest">Reinvest into Equity (Adjust Shares)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                Amount (BDT)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={distributeAmount}
                onChange={(e) => setDistributeAmount(e.target.value)}
                className="input-style text-xs font-mono tabular-nums"
              />
            </div>

            {distributeAction === 'payout' && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                  {__t("Payout Method")}</label>
                <select
                  value={distributeMethod}
                  onChange={(e) => setDistributeMethod(e.target.value)}
                  className="input-style text-xs"
                >
                  <option value="bank_transfer">{__t("Bank Transfer")}</option>
                  <option value="bkash">{__t("bKash")}</option>
                  <option value="nagad">{__t("Nagad")}</option>
                  <option value="cash">{__t("Cash")}</option>
                </select>
              </div>
            )}

            <div className={distributeAction === 'reinvest' ? 'sm:col-span-2' : ''}>
              <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                {__t("Notes")}</label>
              <input
                type="text"
                value={distributeNotes}
                onChange={(e) => setDistributeNotes(e.target.value)}
                className="input-style text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setDistributingShareholder(null)}
              className="magic-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              {__t("Cancel")}</button>
            <button
              type="submit"
              disabled={submittingDistribute}
              className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50"
            >
              {submittingDistribute
                ? 'Processing...'
                : distributeAction === 'reinvest'
                ? 'Reinvest into Capital'
                : 'Confirm Payout'}
            </button>
          </div>
        </form>
      )}

      <div className="magic-card p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="w-full lg:max-w-md">
            <label
              htmlFor="accountingSearch"
              className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1"
            >
              {__t("Search Financial Records")}</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="accountingSearch"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-style pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'allocations', label: `Profit Share (${filteredAllocations.length})` },
                { id: 'history', label: `Monthly History (${filteredHistory.length})` },
                { id: 'sales', label: `Sales (${filteredSales.length})` },
                { id: 'expenses', label: `Expenses (${filteredExpenses.length})` },
                { id: 'investments', label: `Investments (${filteredInvestments.length})` },
                { id: 'dividends', label: `Distributions (${filteredDividends.length})` }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer tabular-nums ${
                  activeTab === t.id
                    ? 'bg-primary text-light'
                    : 'border border-border text-fg-muted hover:text-fg hover:bg-surface-hover'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border-t border-border pt-2">
          {activeTab === 'allocations' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Shareholder")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Share")}{" %"}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Capital Invested")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Allocated Profit")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Paid / Reinvested")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Remaining")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-fg-muted font-normal">
                      {__t("Calculating profit allocations...")}</td>
                  </tr>
                ) : filteredAllocations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-fg-muted font-normal">
                      {__t("No shareholder allocations found.")}</td>
                  </tr>
                ) : (
                  filteredAllocations.map((alloc, idx) => (
                    <tr
                      key={`alloc-${alloc.shareholder_id ?? alloc.id ?? idx}`}
                      className="hover:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-fg">
                          {alloc.name}
                        </div>
                        <div className="text-[11px] font-normal text-fg-muted">
                          {alloc.email || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium text-fg tabular-nums">
                        {Number(alloc.share_percentage || 0).toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-normal text-fg-muted tabular-nums">
                        {__t("BDT")}{' '}{Number(alloc.invested_amount ?? alloc.total_invested ?? 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-secondary tabular-nums">
                        {__t("BDT")}{' '}{Number(alloc.allocated_profit ?? alloc.share_of_month_profit ?? 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-normal text-fg-muted tabular-nums">
                        {__t("BDT")}{' '}{Number(alloc.paid_or_reinvested ?? alloc.settled_this_month ?? 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-fg tabular-nums">
                        {__t("BDT")}{' '}{Number(alloc.remaining_allocation ?? alloc.remaining_entitlement ?? 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => openDistributePanel(alloc)}
                          className="magic-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          {__t("Distribute")}</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'history' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Month")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Sales")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Expenses")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Investments")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Net Profit")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Dividends Paid")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Open")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-fg-muted font-normal">
                      {__t("No monthly summaries available.")}</td>
                  </tr>
                ) : (
                  filteredHistory.map((m, idx) => (
                    <tr
                      key={`hist-${m.month ?? idx}`}
                      className="hover:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 px-3 font-medium text-fg tabular-nums">
                        {m.month}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-normal text-secondary tabular-nums">
                        {__t("BDT")}{' '}{Number(m.total_sales || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-normal text-primary tabular-nums">
                        {__t("BDT")}{' '}{Number(m.total_expenses || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-normal text-fg-muted tabular-nums">
                        {__t("BDT")}{' '}{Number(m.external_investments || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-fg tabular-nums">
                        {__t("BDT")}{' '}{Number(m.net_operating_profit || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-normal text-fg-muted tabular-nums">
                        {__t("BDT")}{' '}{Number(m.dividends_paid || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedMonth(m.month)}
                          className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                        >
                          {__t("Select")}</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'sales' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Date")}</th>
                  <th className="py-2.5 px-3">{__t("Package")}</th>
                  <th className="py-2.5 px-3">{__t("Creator")}</th>
                  <th className="py-2.5 px-3">{__t("Method")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Amount")}</th>
                  <th className="py-2.5 px-3">{__t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-fg-muted font-normal">
                      {__t("No package sales recorded for")}{' '}{selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((s: any, idx) => (
                    <tr
                      key={`sale-${s.id ?? idx}`}
                      className="hover:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 px-3 font-normal text-fg-muted tabular-nums">
                        {new Date(s.created_at || s.settled_at || Date.now()).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-fg">
                        {s.package_name || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-normal text-fg-muted">
                        {s.creator_email || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-normal text-fg-muted uppercase">
                        {s.payment_method || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-secondary tabular-nums">
                        {s.currency || 'BDT'} {Number(s.amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="magic-pill-secondary text-[11px] capitalize">
                          {s.status || 'completed'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'expenses' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Date")}</th>
                  <th className="py-2.5 px-3">{__t("Title")}</th>
                  <th className="py-2.5 px-3">{__t("Category")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Amount")}</th>
                  <th className="py-2.5 px-3">{__t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-fg-muted font-normal">
                      {__t("No expenses recorded for")}{' '}{selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((ex: any, idx) => (
                    <tr
                      key={`exp-${ex.id ?? idx}`}
                      className="hover:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 px-3 font-normal text-fg-muted tabular-nums">
                        {ex.expense_date || ex.transaction_date || ex.created_at
                          ? new Date(ex.expense_date || ex.transaction_date || ex.created_at || '').toLocaleDateString()
                          : '-'}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-fg">
                        {ex.title || ex.expense_title || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-normal text-fg-muted capitalize">
                        {ex.category || ex.expense_category || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-primary tabular-nums">
                        {ex.currency || 'BDT'} {Number(ex.amount || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="magic-pill text-[11px] capitalize">
                          {ex.status || 'recorded'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'investments' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Date")}</th>
                  <th className="py-2.5 px-3">{__t("Shareholder")}</th>
                  <th className="py-2.5 px-3">{__t("Type")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredInvestments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-fg-muted font-normal">
                      {__t("No capital investments recorded for")}{' '}{selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  filteredInvestments.map((inv: any, idx) => (
                    <tr
                      key={`inv-${inv.id ?? idx}`}
                      className="hover:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 px-3 font-normal text-fg-muted tabular-nums">
                        {new Date(inv.investment_date || inv.created_at || Date.now()).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-fg">
                        {inv.shareholder_name || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-normal text-fg-muted capitalize">
                        {(inv.investment_type || 'capital_injection').replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-secondary tabular-nums">
                        {inv.currency || 'BDT'} {Number(inv.amount ?? inv.investment_amount ?? 0).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'dividends' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Date")}</th>
                  <th className="py-2.5 px-3">{__t("Shareholder")}</th>
                  <th className="py-2.5 px-3">{__t("Action")}</th>
                  <th className="py-2.5 px-3">{__t("Method")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredDividends.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-fg-muted font-normal">
                      {__t("No profit distributions recorded for")}{' '}{selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  filteredDividends.map((div: any, idx) => (
                    <tr
                      key={`div-${div.id ?? idx}`}
                      className="hover:bg-surface-hover transition-colors"
                    >
                      <td className="py-2.5 px-3 font-normal text-fg-muted tabular-nums">
                        {new Date(div.created_at || Date.now()).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-fg">
                        {div.shareholder_name || '-'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="magic-pill text-[11px] capitalize">
                          {div.action || div.withdraw_type || 'dividend'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-normal text-fg-muted capitalize">
                        {(div.method || '-').replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-fg tabular-nums">
                        {div.currency || 'BDT'} {Number(div.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
