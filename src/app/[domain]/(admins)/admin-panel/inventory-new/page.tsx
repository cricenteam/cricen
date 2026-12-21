'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

const CATEGORIES = [
  'stationery',
  'electronics',
  'furniture',
  'sports',
  'laboratory',
  'uniform',
  'books',
  'other',
];

export default function InventoryNewPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [mode, setMode] = useState<'create_item' | 'stock_adjustment'>('create_item');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [items, setItems] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [recentStocks, setRecentStocks] = useState<any[]>([]);
  const [balancesByCurrency, setBalancesByCurrency] = useState<Record<string, any>>({});
  const [currency, setCurrency] = useState('BDT');

  const [createForm, setCreateForm] = useState({
    name: '',
    item_code: '',
    category: 'stationery',
    unit: 'pcs',
    unit_price: '0',
    min_stock_alert: '5',
    description: '',
    initial_stock: '0',
    supplier_id: '',
    record_expense: false,
    gateway_account_id: '',
    payment_status: 'paid',
    paid_amount: '',
    reference_no: '',
    notes: '',
  });

  const [stockForm, setStockForm] = useState({
    item_id: '',
    transaction_type: 'purchase_in',
    quantity: '1',
    unit_cost: '0',
    supplier_id: '',
    record_expense: true,
    gateway_account_id: '',
    payment_status: 'paid',
    paid_amount: '',
    expense_title: '',
    reference_no: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory'));
      const data = await res.json();
      if (res.ok && data.success) {
        const itemList = data.items || [];
        const fundList = data.funds || [];
        setItems(itemList);
        setSuppliers(data.suppliers || []);
        setFunds(fundList);
        setRecentStocks(data.recentStocks || []);
        setBalancesByCurrency(data.balancesByCurrency || {});
        setCurrency(data.websiteCurrency || 'BDT');

        const defaultFund =
          fundList.find((f: any) => f.gateway_code === 'cash_counter') || fundList[0];
        if (defaultFund) {
          setCreateForm((prev) => ({
            ...prev,
            gateway_account_id: prev.gateway_account_id || String(defaultFund.id),
          }));
          setStockForm((prev) => ({
            ...prev,
            gateway_account_id: prev.gateway_account_id || String(defaultFund.id),
          }));
        }
        if (itemList.length > 0) {
          setStockForm((prev) => ({
            ...prev,
            item_id: prev.item_id || String(itemList[0].id),
            unit_cost: prev.item_id ? prev.unit_cost : String(itemList[0].unit_price ?? 0),
          }));
        }
      } else {
        toast.error(data.error || t('Failed to load inventory setup'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeBalance = balancesByCurrency[currency] || {
    available: 0,
    cash_counter_balance: 0,
    online_available: 0,
    purchase_expenses: 0,
  };

  const createTotalAmount =
    Math.max(0, Number(createForm.initial_stock || 0)) *
    Math.max(0, Number(createForm.unit_price || 0));

  const adjustTotalAmount =
    Math.max(0, Number(stockForm.quantity || 0)) * Math.max(0, Number(stockForm.unit_cost || 0));

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const initialQty = Number(createForm.initial_stock || 0);
    if (initialQty > 0 && createForm.record_expense && !createForm.gateway_account_id) {
      toast.error(t('Please select a Fund account for the opening purchase expense'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_item',
          name: createForm.name,
          item_code: createForm.item_code || null,
          category: createForm.category,
          unit: createForm.unit,
          unit_price: Number(createForm.unit_price || 0),
          min_stock_alert: Number(createForm.min_stock_alert || 5),
          description: createForm.description || null,
          initial_stock: initialQty,
          supplier_id: createForm.supplier_id ? Number(createForm.supplier_id) : null,
          record_expense: initialQty > 0 ? createForm.record_expense : false,
          gateway_account_id: createForm.gateway_account_id
            ? Number(createForm.gateway_account_id)
            : null,
          payment_status: createForm.payment_status,
          paid_amount:
            createForm.payment_status === 'partially_paid'
              ? Number(createForm.paid_amount || 0)
              : createForm.payment_status === 'paid'
                ? createTotalAmount
                : 0,
          reference_no: createForm.reference_no || null,
          notes: createForm.notes || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Item created successfully'));
        setCreateForm((prev) => ({
          ...prev,
          name: '',
          item_code: '',
          description: '',
          initial_stock: '0',
          paid_amount: '',
          reference_no: '',
          notes: '',
        }));
        await loadData();
      } else {
        toast.error(data.error || t('Failed to create inventory item'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockForm.item_id) {
      toast.error(t('Please select an item'));
      return;
    }
    const isPurchase = stockForm.transaction_type === 'purchase_in';
    if (isPurchase && stockForm.record_expense && !stockForm.gateway_account_id) {
      toast.error(t('Please select a Fund account for this purchase expense'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'stock_adjustment',
          item_id: Number(stockForm.item_id),
          transaction_type: stockForm.transaction_type,
          quantity: Number(stockForm.quantity || 0),
          unit_cost: Number(stockForm.unit_cost || 0),
          supplier_id: stockForm.supplier_id ? Number(stockForm.supplier_id) : null,
          record_expense: isPurchase ? stockForm.record_expense : false,
          gateway_account_id: stockForm.gateway_account_id
            ? Number(stockForm.gateway_account_id)
            : null,
          payment_status: stockForm.payment_status,
          paid_amount:
            stockForm.payment_status === 'partially_paid'
              ? Number(stockForm.paid_amount || 0)
              : stockForm.payment_status === 'paid'
                ? adjustTotalAmount
                : 0,
          expense_title: stockForm.expense_title || null,
          reference_no: stockForm.reference_no || null,
          notes: stockForm.notes || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Stock recorded'));
        setStockForm((prev) => ({
          ...prev,
          quantity: '1',
          paid_amount: '',
          expense_title: '',
          reference_no: '',
          notes: '',
        }));
        await loadData();
      } else {
        toast.error(data.error || t('Failed to record stock movement'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
            {t('New Stock Purchase & Catalog Entry')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Register new institutional inventory items or purchase stock funded from an active account.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={tenantUrl('/admin-panel/inventory-list')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover"
          >
            {t('Back to Inventory List')}
          </Link>
          <Link
            href={tenantUrl('/admin-panel/inventory-expenses')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover"
          >
            {t('All Purchase Expenses')}
          </Link>
        </div>
      </div>

      {/* Live Fund Balance Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Total Balance')} ({currency})
          </p>
          <p className="mt-1 text-lg font-bold text-primary font-mono tabular-nums">
            {currency} {Number(activeBalance.available || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Cash Counter Available')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(activeBalance.cash_counter_balance || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">
            {t('Online Gateways Withdrawable')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(activeBalance.online_available || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="inline-flex rounded-lg border border-border bg-surface-muted p-1 gap-1">
        <button
          type="button"
          onClick={() => setMode('create_item')}
          className={`px-4 py-2 rounded-md text-xs font-semibold transition ${
            mode === 'create_item'
              ? 'bg-primary text-light'
              : 'text-fg-muted hover:text-fg'
          }`}
        >
          {t('Create New Catalog Item')}
        </button>
        <button
          type="button"
          onClick={() => setMode('stock_adjustment')}
          className={`px-4 py-2 rounded-md text-xs font-semibold transition ${
            mode === 'stock_adjustment'
              ? 'bg-primary text-light'
              : 'text-fg-muted hover:text-fg'
          }`}
        >
          {t('Purchase Stock / Adjust Existing')}
        </button>
      </div>

      {mode === 'create_item' ? (
        <form
          onSubmit={handleCreateItem}
          className="bg-surface border border-border rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-fg border-b border-border pb-2">
            {t('New Inventory Item Details')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Item Name')} *
              </label>
              <input
                required
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder={t('e.g. A4 Rim Paper / Lab Microscope')}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('SKU / Item Code')}
              </label>
              <input
                value={createForm.item_code}
                onChange={(e) => setCreateForm({ ...createForm, item_code: e.target.value })}
                placeholder={t('Auto-generated if empty')}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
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
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Unit')}
              </label>
              <input
                value={createForm.unit}
                onChange={(e) => setCreateForm({ ...createForm, unit: e.target.value })}
                placeholder="pcs / box / pack / kg"
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Unit Price')} ({currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={createForm.unit_price}
                onChange={(e) => setCreateForm({ ...createForm, unit_price: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Low Stock Alert Threshold')}
              </label>
              <input
                type="number"
                min="0"
                value={createForm.min_stock_alert}
                onChange={(e) =>
                  setCreateForm({ ...createForm, min_stock_alert: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Opening Stock Quantity')}
              </label>
              <input
                type="number"
                min="0"
                value={createForm.initial_stock}
                onChange={(e) => setCreateForm({ ...createForm, initial_stock: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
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
                <option value="">{t('None / Walk-in')}</option>
                {suppliers.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Description')}
              </label>
              <input
                value={createForm.description}
                onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
          </div>

          {Number(createForm.initial_stock || 0) > 0 && (
            <div className="p-4 rounded-lg border border-border bg-surface-muted space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                <input
                  type="checkbox"
                  checked={createForm.record_expense}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, record_expense: e.target.checked })
                  }
                />
                <span>
                  {t('Deduct Opening Purchase from Fund Ledger')} ({currency}{' '}
                  {createTotalAmount.toFixed(2)})
                </span>
              </label>
              {createForm.record_expense && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-fg-muted mb-1">
                      {t('Fund Account')} *
                    </label>
                    <select
                      required
                      value={createForm.gateway_account_id}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, gateway_account_id: e.target.value })
                      }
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
                      {t('Payment Status')}
                    </label>
                    <select
                      value={createForm.payment_status}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, payment_status: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
                    >
                      <option value="paid">{t('Paid')}</option>
                      <option value="partially_paid">{t('Partially Paid')}</option>
                      <option value="unpaid">{t('Unpaid')}</option>
                    </select>
                  </div>
                  {createForm.payment_status === 'partially_paid' && (
                    <div>
                      <label className="block text-xs font-semibold text-fg-muted mb-1">
                        {t('Paid Amount')}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={createTotalAmount}
                        required
                        value={createForm.paid_amount}
                        onChange={(e) =>
                          setCreateForm({ ...createForm, paid_amount: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-fg-muted mb-1">
                      {t('Reference No.')}
                    </label>
                    <input
                      value={createForm.reference_no}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, reference_no: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {submitting ? t('Saving...') : t('Create Inventory Item')}
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleStockAdjustment}
          className="bg-surface border border-border rounded-xl p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-fg border-b border-border pb-2">
            {t('Purchase Stock or Adjust Existing Item')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Select Item')} *
              </label>
              <select
                required
                value={stockForm.item_id}
                onChange={(e) => {
                  const found = items.find((it: any) => String(it.id) === e.target.value);
                  setStockForm({
                    ...stockForm,
                    item_id: e.target.value,
                    unit_cost: found ? String(found.unit_price ?? 0) : stockForm.unit_cost,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('-- Choose Inventory Item --')}</option>
                {items.map((it: any) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.quantity_in_stock} {it.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Movement Type')} *
              </label>
              <select
                value={stockForm.transaction_type}
                onChange={(e) =>
                  setStockForm({ ...stockForm, transaction_type: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="purchase_in">{t('Purchase In (+)')}</option>
                <option value="adjustment_return">{t('Adjustment Return (+)')}</option>
                <option value="issue_out">{t('Issue Out (-)')}</option>
                <option value="damage_loss">{t('Damage / Loss (-)')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Quantity')} *
              </label>
              <input
                type="number"
                min="1"
                required
                value={stockForm.quantity}
                onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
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
                value={stockForm.unit_cost}
                onChange={(e) => setStockForm({ ...stockForm, unit_cost: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Supplier / Vendor')}
              </label>
              <select
                value={stockForm.supplier_id}
                onChange={(e) => setStockForm({ ...stockForm, supplier_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('None / Walk-in')}</option>
                {suppliers.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Notes')}
              </label>
              <input
                value={stockForm.notes}
                onChange={(e) => setStockForm({ ...stockForm, notes: e.target.value })}
                placeholder={t('Department request, challan details, etc.')}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
          </div>

          {stockForm.transaction_type === 'purchase_in' && (
            <div className="p-4 rounded-lg border border-border bg-surface-muted space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                <input
                  type="checkbox"
                  checked={stockForm.record_expense}
                  onChange={(e) =>
                    setStockForm({ ...stockForm, record_expense: e.target.checked })
                  }
                />
                <span>
                  {t('Create Purchase Expense & Deduct from Selected Fund')} ({currency}{' '}
                  {adjustTotalAmount.toFixed(2)})
                </span>
              </label>

              {stockForm.record_expense && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-fg-muted mb-1">
                      {t('Select Fund Account')} *
                    </label>
                    <select
                      required
                      value={stockForm.gateway_account_id}
                      onChange={(e) =>
                        setStockForm({ ...stockForm, gateway_account_id: e.target.value })
                      }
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
                      {t('Payment Status')}
                    </label>
                    <select
                      value={stockForm.payment_status}
                      onChange={(e) =>
                        setStockForm({ ...stockForm, payment_status: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
                    >
                      <option value="paid">{t('Paid Now')}</option>
                      <option value="partially_paid">{t('Partially Paid')}</option>
                      <option value="unpaid">{t('Unpaid / Due')}</option>
                    </select>
                  </div>
                  {stockForm.payment_status === 'partially_paid' && (
                    <div>
                      <label className="block text-xs font-semibold text-fg-muted mb-1">
                        {t('Paid Amount')}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={adjustTotalAmount}
                        required
                        value={stockForm.paid_amount}
                        onChange={(e) =>
                          setStockForm({ ...stockForm, paid_amount: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-fg-muted mb-1">
                      {t('Voucher / Invoice Ref')}
                    </label>
                    <input
                      value={stockForm.reference_no}
                      onChange={(e) =>
                        setStockForm({ ...stockForm, reference_no: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {submitting ? t('Recording...') : t('Record Stock Transaction')}
            </button>
          </div>
        </form>
      )}

      {/* Recent Stock Transactions */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-bold text-fg">{t('Recent Stock Movements')}</h2>
          <span className="text-xs text-fg-subtle">{recentStocks.length} {t('entries')}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-2.5">{t('Item')}</th>
                <th className="px-4 py-2.5">{t('Type')}</th>
                <th className="px-4 py-2.5 text-right">{t('Qty')}</th>
                <th className="px-4 py-2.5 text-right">{t('Total Cost')}</th>
                <th className="px-4 py-2.5">{t('Supplier / Fund')}</th>
                <th className="px-4 py-2.5">{t('Recorded')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-fg-subtle">
                    {t('Loading movements...')}
                  </td>
                </tr>
              ) : recentStocks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-fg-subtle">
                    {t('No stock movements recorded yet.')}
                  </td>
                </tr>
              ) : (
                recentStocks.map((st: any) => (
                  <tr key={st.id} className="hover:bg-surface-hover">
                    <td className="px-4 py-2.5 font-semibold text-fg">
                      {st.item_name}
                      <div className="text-[11px] font-mono text-fg-subtle">{st.item_code}</div>
                    </td>
                    <td className="px-4 py-2.5 uppercase font-mono text-[11px]">
                      <span className="px-2 py-0.5 rounded-full bg-surface-muted border border-border text-fg-muted">
                        {st.transaction_type}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-fg">
                      {st.quantity}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-fg">
                      {currency} {Number(st.total_cost || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 text-fg-muted">
                      {st.supplier_name || st.reference_no || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-fg-subtle">
                      {st.created_at ? new Date(st.created_at).toLocaleString() : '-'}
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
