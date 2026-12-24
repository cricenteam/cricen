'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

const EXPENSE_CATEGORIES = [
  'stationery',
  'electronics',
  'furniture',
  'sports',
  'laboratory',
  'uniform',
  'books',
  'maintenance',
  'utilities',
  'procurement',
  'other',
];

export default function InventoryExpensesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [institutionalFunds, setInstitutionalFunds] = useState<any[]>([]);
  const [balancesByCurrency, setBalancesByCurrency] = useState<Record<string, any>>({});
  const [currency, setCurrency] = useState('BDT');
  const [summary, setSummary] = useState<any>({
    expenseCount: 0,
    unpaidCount: 0,
    totalBilled: 0,
    totalPaid: 0,
    totalUnpaid: 0,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fundFilter, setFundFilter] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    category: 'procurement',
    supplier_id: '',
    item_id: '',
    quantity: '1',
    unit_cost: '',
    total_amount: '',
    gateway_account_id: '',
    fund_id: '',
    vendor_name: '',
    payment_status: 'paid',
    paid_amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
    due_date: '',
    reference_no: '',
    receipt_url: '',
    notes: '',
  });

  const [settlingExpense, setSettlingExpense] = useState<any | null>(null);
  const [settleForm, setSettleForm] = useState({
    gateway_account_id: '',
    fund_id: '',
    pay_amount: '',
    reference_no: '',
    notes: '',
  });
  const [settling, setSettling] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (fundFilter) qs.set('fund_id', fundFilter);
      if (search.trim()) qs.set('search', search.trim());

      const res = await fetch(
        `${getApiEndpoint('admin-panel/inventory/expenses')}?${qs.toString()}`
      );
      const data = await res.json();
      if (res.ok && data.success) {
        const fundList = data.funds || [];
        const instFunds = data.institutional_funds || [];
        setExpenses(data.expenses || []);
        setSuppliers(data.suppliers || []);
        setItems(data.items || []);
        setFunds(fundList);
        setInstitutionalFunds(instFunds);
        setBalancesByCurrency(data.balancesByCurrency || {});
        setCurrency(data.websiteCurrency || 'BDT');
        setSummary(
          data.summary || {
            expenseCount: 0,
            unpaidCount: 0,
            totalBilled: 0,
            totalPaid: 0,
            totalUnpaid: 0,
          }
        );

        const defaultFund =
          fundList.find((f: any) => f.gateway_code === 'cash_counter') || fundList[0];
        if (defaultFund) {
          setCreateForm((prev) => ({
            ...prev,
            gateway_account_id: prev.gateway_account_id || String(defaultFund.id),
          }));
        }
      } else {
        toast.error(data.error || t('Failed to load purchase expenses'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter, fundFilter, search, t]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const activeBalance = balancesByCurrency[currency] || {
    available: 0,
    cash_counter_balance: 0,
    online_available: 0,
    purchase_expenses: 0,
  };

  const handleQtyOrCostChange = (qtyVal: string, costVal: string) => {
    const q = Number(qtyVal || 0);
    const c = Number(costVal || 0);
    const nextTotal = q > 0 && c > 0 ? (q * c).toFixed(2) : createForm.total_amount;
    setCreateForm((prev) => ({
      ...prev,
      quantity: qtyVal,
      unit_cost: costVal,
      total_amount: nextTotal,
    }));
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.gateway_account_id) {
      toast.error(t('A Fund account must be selected for every purchase expense'));
      return;
    }
    const totalAmt = Number(createForm.total_amount || 0);
    if (totalAmt <= 0) {
      toast.error(t('Total amount must be greater than zero'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory/expenses'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: createForm.title,
          category: createForm.category,
          supplier_id: createForm.supplier_id ? Number(createForm.supplier_id) : null,
          item_id: createForm.item_id ? Number(createForm.item_id) : null,
          quantity: Number(createForm.quantity || 1),
          unit_cost: createForm.unit_cost ? Number(createForm.unit_cost) : totalAmt,
          total_amount: totalAmt,
          gateway_account_id: Number(createForm.gateway_account_id),
          fund_id: createForm.fund_id ? Number(createForm.fund_id) : null,
          vendor_name: createForm.vendor_name || null,
          payment_status: createForm.payment_status,
          paid_amount:
            createForm.payment_status === 'partially_paid'
              ? Number(createForm.paid_amount || 0)
              : createForm.payment_status === 'paid'
                ? totalAmt
                : 0,
          expense_date: createForm.expense_date || null,
          due_date: createForm.due_date || null,
          reference_no: createForm.reference_no || null,
          receipt_url: createForm.receipt_url || null,
          notes: createForm.notes || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Purchase expense recorded'));
        setCreateForm((prev) => ({
          ...prev,
          title: '',
          unit_cost: '',
          total_amount: '',
          paid_amount: '',
          reference_no: '',
          notes: '',
        }));
        setShowCreate(false);
        await loadExpenses();
      } else {
        toast.error(data.error || t('Failed to record purchase expense'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setSubmitting(false);
    }
  };

  const openSettleDue = (exp: any) => {
    const due = Math.max(0, Number(exp.total_amount || 0) - Number(exp.paid_amount || 0));
    const defaultFund =
      funds.find((f: any) => String(f.id) === String(exp.gateway_account_id)) ||
      funds.find((f: any) => f.gateway_code === 'cash_counter') ||
      funds[0];

    setSettlingExpense(exp);
    setSettleForm({
      gateway_account_id: defaultFund ? String(defaultFund.id) : '',
      fund_id: exp.fund_id ? String(exp.fund_id) : '',
      pay_amount: due.toFixed(2),
      reference_no: '',
      notes: '',
    });
  };

  const handleSettleDue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingExpense) return;
    if (!settleForm.gateway_account_id) {
      toast.error(t('Please select a Fund account'));
      return;
    }

    setSettling(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory/expenses'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: settlingExpense.id,
          action: 'pay_due',
          gateway_account_id: Number(settleForm.gateway_account_id),
          fund_id: settleForm.fund_id ? Number(settleForm.fund_id) : null,
          pay_amount: Number(settleForm.pay_amount || 0),
          reference_no: settleForm.reference_no || null,
          notes: settleForm.notes || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Due payment recorded from fund'));
        setSettlingExpense(null);
        await loadExpenses();
      } else {
        toast.error(data.error || t('Failed to pay expense due'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setSettling(false);
    }
  };

  const handleDeleteUnpaid = async (id: number) => {
    try {
      const res = await fetch(`${getApiEndpoint('admin-panel/inventory/expenses')}?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(t('Unpaid expense deleted'));
        setConfirmDeleteId(null);
        await loadExpenses();
      } else {
        toast.error(data.error || t('Cannot delete expense'));
      }
    } catch {
      toast.error(t('Network error'));
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
            {t('Purchase Expenses')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Record institutional procurement bills with mandatory Fund selection and settle dues.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            className="px-3.5 py-2 rounded-md text-xs font-semibold bg-primary text-light"
          >
            {showCreate ? t('Close Form') : `+ ${t('Record Purchase Expense')}`}
          </button>
          <Link
            href={tenantUrl('/admin-panel/inventory-transactions')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover"
          >
            {t('Expense Transactions')}
          </Link>
          <Link
            href={tenantUrl('/admin-panel/inventory-unpaid')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover"
          >
            {t('Unpaid Bills')} ({summary.unpaidCount || 0})
          </Link>
        </div>
      </div>

      {/* Balances & Expenses KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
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
            {t('Online Withdrawable')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(activeBalance.online_available || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Total Billed')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(summary.totalBilled || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Paid from Funds')}
          </p>
          <p className="mt-1 text-lg font-bold text-primary font-mono tabular-nums">
            {currency} {Number(summary.totalPaid || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Outstanding Unpaid')}
          </p>
          <p className="mt-1 text-lg font-bold text-secondary font-mono tabular-nums">
            {currency} {Number(summary.totalUnpaid || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Inline Record Expense Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateExpense}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-bold text-fg">{t('New Purchase Expense')}</h2>
              <p className="text-xs text-fg-subtle">
                {t('Selecting a Fund account is mandatory to link and deduct paid amounts cleanly.')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3 py-1 rounded-md text-xs border border-border text-fg-muted"
            >
              {t('Cancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Expense Title')} *
              </label>
              <input
                required
                value={createForm.title}
                onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                placeholder={t('e.g. Science Lab Equipment Batch')}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Category')}
              </label>
              <select
                value={createForm.category}
                onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Select Fund Account')} *
              </label>
              <select
                required
                value={createForm.gateway_account_id}
                onChange={(e) =>
                  setCreateForm({ ...createForm, gateway_account_id: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('-- Mandatory Fund --')}</option>
                {funds.map((f: any) => (
                  <option key={f.id} value={f.id}>
                    {f.account_label || f.account_name} ({f.currency}{' '}
                    {Number(f.available_balance || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Institutional Ledger Fund')}
              </label>
              <select
                value={createForm.fund_id}
                onChange={(e) => setCreateForm({ ...createForm, fund_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('Auto-Match Linked / Default Fund')}</option>
                {institutionalFunds.map((wf: any) => (
                  <option key={wf.id} value={wf.id}>
                    {wf.name} ({wf.currency} {Number(wf.balance || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Supplier / Vendor')}
              </label>
              <select
                value={createForm.supplier_id}
                onChange={(e) => setCreateForm({ ...createForm, supplier_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('None / Direct Purchase')}</option>
                {suppliers.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Linked Inventory Item (Optional)')}
              </label>
              <select
                value={createForm.item_id}
                onChange={(e) => setCreateForm({ ...createForm, item_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('None / General Purchase')}</option>
                {items.map((it: any) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.quantity_in_stock} {it.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Quantity')}
              </label>
              <input
                type="number"
                min="1"
                value={createForm.quantity}
                onChange={(e) => handleQtyOrCostChange(e.target.value, createForm.unit_cost)}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Unit Cost')} ({currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={createForm.unit_cost}
                onChange={(e) => handleQtyOrCostChange(createForm.quantity, e.target.value)}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Total Bill Amount')} ({currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={createForm.total_amount}
                onChange={(e) => setCreateForm({ ...createForm, total_amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Payment Status')}
              </label>
              <select
                value={createForm.payment_status}
                onChange={(e) =>
                  setCreateForm({ ...createForm, payment_status: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="paid">{t('Paid Now')}</option>
                <option value="partially_paid">{t('Partially Paid')}</option>
                <option value="unpaid">{t('Unpaid / Credit Bill')}</option>
              </select>
            </div>
            {createForm.payment_status === 'partially_paid' && (
              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1">
                  {t('Paid Amount Now')} *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={createForm.paid_amount}
                  onChange={(e) => setCreateForm({ ...createForm, paid_amount: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Expense Date')}
              </label>
              <input
                type="date"
                value={createForm.expense_date}
                onChange={(e) => setCreateForm({ ...createForm, expense_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Due Date (if Unpaid)')}
              </label>
              <input
                type="date"
                value={createForm.due_date}
                onChange={(e) => setCreateForm({ ...createForm, due_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Voucher / Reference No.')}
              </label>
              <input
                value={createForm.reference_no}
                onChange={(e) => setCreateForm({ ...createForm, reference_no: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Notes')}
              </label>
              <input
                value={createForm.notes}
                onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {submitting ? t('Processing...') : t('Save Purchase Expense')}
            </button>
          </div>
        </form>
      )}

      {/* Inline Pay Due Panel (No Modal) */}
      {settlingExpense && (
        <form
          onSubmit={handleSettleDue}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-bold text-fg">
                {t('Settle Purchase Due')}: {settlingExpense.title}
              </h2>
              <p className="text-xs text-fg-subtle">
                {t('Remaining Due')}: {currency}{' '}
                {Math.max(
                  0,
                  Number(settlingExpense.total_amount || 0) -
                    Number(settlingExpense.paid_amount || 0)
                ).toFixed(2)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettlingExpense(null)}
              className="px-3 py-1 rounded-md text-xs border border-border text-fg-muted"
            >
              {t('Cancel')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Pay From Fund Account')} *
              </label>
              <select
                required
                value={settleForm.gateway_account_id}
                onChange={(e) =>
                  setSettleForm({ ...settleForm, gateway_account_id: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('-- Select Fund --')}</option>
                {funds.map((f: any) => (
                  <option key={f.id} value={f.id}>
                    {f.account_label || f.account_name} ({f.currency}{' '}
                    {Number(f.available_balance || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Institutional Ledger Fund')}
              </label>
              <select
                value={createForm.fund_id}
                onChange={(e) => setCreateForm({ ...createForm, fund_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('Auto-Match Linked / Default Fund')}</option>
                {institutionalFunds.map((wf: any) => (
                  <option key={wf.id} value={wf.id}>
                    {wf.name} ({wf.currency} {Number(wf.balance || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Pay Amount')} ({currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={settleForm.pay_amount}
                onChange={(e) => setSettleForm({ ...settleForm, pay_amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Voucher / Reference')}
              </label>
              <input
                value={settleForm.reference_no}
                onChange={(e) => setSettleForm({ ...settleForm, reference_no: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Notes')}
              </label>
              <input
                value={settleForm.notes}
                onChange={(e) => setSettleForm({ ...settleForm, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={settling}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {settling ? t('Paying...') : t('Confirm Fund Payout')}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-surface border border-border rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search title, voucher, supplier, or category...')}
          className="sm:col-span-2 px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        >
          <option value="all">{t('All Statuses')}</option>
          <option value="paid">{t('Paid')}</option>
          <option value="partially_paid">{t('Partially Paid')}</option>
          <option value="unpaid">{t('Unpaid')}</option>
        </select>
        <select
          value={fundFilter}
          onChange={(e) => setFundFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        >
          <option value="">{t('All Funds')}</option>
          {funds.map((f: any) => (
            <option key={f.id} value={f.id}>
              {f.account_label || f.account_name}
            </option>
          ))}
        </select>
      </div>

      {/* Expenses Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-3">{t('Expense & Item')}</th>
                <th className="px-4 py-3">{t('Supplier')}</th>
                <th className="px-4 py-3">{t('Fund Account')}</th>
                <th className="px-4 py-3 text-right">{t('Total Bill')}</th>
                <th className="px-4 py-3 text-right">{t('Paid')}</th>
                <th className="px-4 py-3 text-right">{t('Due')}</th>
                <th className="px-4 py-3">{t('Status')}</th>
                <th className="px-4 py-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-fg-subtle">
                    {t('Loading expenses...')}
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-fg-subtle">
                    {t('No purchase expenses found.')}
                  </td>
                </tr>
              ) : (
                expenses.map((exp: any) => {
                  const totalAmt = Number(exp.total_amount || 0);
                  const paidAmt = Number(exp.paid_amount || 0);
                  const dueAmt = Math.max(0, totalAmt - paidAmt);

                  return (
                    <tr key={exp.id} className="hover:bg-surface-hover">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-fg">{exp.title}</div>
                        <div className="text-xs text-fg-subtle">
                          {exp.category?.toUpperCase()}
                          {exp.item_name ? ` • ${exp.item_name} (${exp.quantity})` : ''}
                          {exp.reference_no ? ` • Ref: ${exp.reference_no}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">
                        {exp.supplier_name || t('Direct')}
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">
                        <div>{exp.fund_label || exp.resolved_fund_name || exp.fund_name || '-'}</div>
                        {exp.fund_gateway_code && (
                          <span className="font-mono text-[10px] text-fg-subtle uppercase">
                            {exp.fund_gateway_code}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {currency} {totalAmt.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-primary">
                        {currency} {paidAmt.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-secondary">
                        {currency} {dueAmt.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                            exp.payment_status === 'paid'
                              ? 'bg-primary/10 text-primary'
                              : 'bg-secondary/10 text-secondary'
                          }`}
                        >
                          {exp.payment_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {confirmDeleteId === exp.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteUnpaid(exp.id)}
                              className="px-2 py-1 rounded text-xs font-semibold bg-secondary text-light"
                            >
                              {t('Confirm')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded text-xs border border-border text-fg-muted"
                            >
                              {t('No')}
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {dueAmt > 0 && (
                              <button
                                type="button"
                                onClick={() => openSettleDue(exp)}
                                className="px-2.5 py-1 rounded text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20"
                              >
                                {t('Pay Due')}
                              </button>
                            )}
                            {exp.payment_status === 'unpaid' && paidAmt === 0 && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(exp.id)}
                                className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-secondary hover:bg-surface-hover"
                              >
                                {t('Delete')}
                              </button>
                            )}
                          </div>
                        )}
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
