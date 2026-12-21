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

export default function InventoryListPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [balancesByCurrency, setBalancesByCurrency] = useState<Record<string, any>>({});
  const [currency, setCurrency] = useState('BDT');
  const [summary, setSummary] = useState<any>({
    totalItems: 0,
    totalUnits: 0,
    lowStockCount: 0,
    inventoryValue: 0,
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockState, setStockState] = useState('all');

  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const [adjustItem, setAdjustItem] = useState<any | null>(null);
  const [adjustForm, setAdjustForm] = useState({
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
  const [adjustSaving, setAdjustSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (categoryFilter !== 'all') qs.set('category', categoryFilter);
      if (stockState !== 'all') qs.set('stock_state', stockState);
      const res = await fetch(`${getApiEndpoint('admin-panel/inventory')}?${qs.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setItems(data.items || []);
        setSuppliers(data.suppliers || []);
        const fundList = data.funds || [];
        setFunds(fundList);
        setBalancesByCurrency(data.balancesByCurrency || {});
        setCurrency(data.websiteCurrency || 'BDT');
        setSummary(
          data.summary || { totalItems: 0, totalUnits: 0, lowStockCount: 0, inventoryValue: 0 }
        );
        if (fundList.length > 0) {
          const defaultFund =
            fundList.find((f: any) => f.gateway_code === 'cash_counter') || fundList[0];
          setAdjustForm((prev) => ({
            ...prev,
            gateway_account_id: prev.gateway_account_id || String(defaultFund.id),
          }));
        }
      } else {
        toast.error(data.error || t('Failed to load inventory'));
      }
    } catch {
      toast.error(t('Network error while loading inventory'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, search, categoryFilter, stockState, t]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const activeBalance = balancesByCurrency[currency] || {
    available: 0,
    cash_counter_balance: 0,
    online_available: 0,
    purchase_expenses: 0,
  };

  const openEditPanel = (item: any) => {
    setAdjustItem(null);
    setConfirmDeleteId(null);
    setEditingItem({
      id: item.id,
      name: item.name || '',
      item_code: item.item_code || '',
      category: item.category || 'other',
      unit: item.unit || 'pcs',
      unit_price: String(item.unit_price ?? 0),
      min_stock_alert: String(item.min_stock_alert ?? 5),
      description: item.description || '',
    });
  };

  const saveEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setEditSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingItem.id,
          name: editingItem.name,
          item_code: editingItem.item_code,
          category: editingItem.category,
          unit: editingItem.unit,
          unit_price: Number(editingItem.unit_price || 0),
          min_stock_alert: Number(editingItem.min_stock_alert || 5),
          description: editingItem.description,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(t('Inventory item updated'));
        setEditingItem(null);
        await loadInventory();
      } else {
        toast.error(data.error || t('Failed to update item'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setEditSaving(false);
    }
  };

  const openAdjustPanel = (item: any) => {
    setEditingItem(null);
    setConfirmDeleteId(null);
    const defaultFund = funds.find((f: any) => f.gateway_code === 'cash_counter') || funds[0];
    setAdjustItem(item);
    setAdjustForm({
      transaction_type: 'purchase_in',
      quantity: '1',
      unit_cost: String(item.unit_price ?? 0),
      supplier_id: '',
      record_expense: true,
      gateway_account_id: defaultFund ? String(defaultFund.id) : '',
      payment_status: 'paid',
      paid_amount: '',
      expense_title: `Stock Purchase - ${item.name}`,
      reference_no: '',
      notes: '',
    });
  };

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    const isPurchase = adjustForm.transaction_type === 'purchase_in';
    if (isPurchase && adjustForm.record_expense && !adjustForm.gateway_account_id) {
      toast.error(t('Please select a Fund account for this purchase expense'));
      return;
    }

    setAdjustSaving(true);
    try {
      const qty = Number(adjustForm.quantity || 0);
      const cost = Number(adjustForm.unit_cost || 0);
      const totalAmt = qty * cost;
      const res = await fetch(getApiEndpoint('admin-panel/inventory'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'stock_adjustment',
          item_id: adjustItem.id,
          transaction_type: adjustForm.transaction_type,
          quantity: qty,
          unit_cost: cost,
          supplier_id: adjustForm.supplier_id ? Number(adjustForm.supplier_id) : null,
          record_expense: isPurchase ? adjustForm.record_expense : false,
          gateway_account_id: adjustForm.gateway_account_id
            ? Number(adjustForm.gateway_account_id)
            : null,
          payment_status: adjustForm.payment_status,
          paid_amount:
            adjustForm.payment_status === 'partially_paid'
              ? Number(adjustForm.paid_amount || 0)
              : adjustForm.payment_status === 'paid'
                ? totalAmt
                : 0,
          expense_title: adjustForm.expense_title || `Stock Purchase - ${adjustItem.name}`,
          reference_no: adjustForm.reference_no || null,
          notes: adjustForm.notes || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Stock updated'));
        setAdjustItem(null);
        await loadInventory();
      } else {
        toast.error(data.error || t('Failed to update stock'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setAdjustSaving(false);
    }
  };

  const handleDeleteItem = async (id: number) => {
    try {
      const res = await fetch(`${getApiEndpoint('admin-panel/inventory')}?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(t('Item deleted'));
        setConfirmDeleteId(null);
        await loadInventory();
      } else {
        toast.error(data.error || t('Failed to delete item'));
      }
    } catch {
      toast.error(t('Network error'));
    }
  };

  const previewExpenseTotal =
    Math.max(0, Number(adjustForm.quantity || 0)) * Math.max(0, Number(adjustForm.unit_cost || 0));

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
            {t('Inventory & Purchases Catalog')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Manage institutional stock items, valuations, quick restocking, and fund-linked purchases.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={tenantUrl('/admin-panel/inventory-new')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold bg-primary text-light hover:opacity-90 transition"
          >
            + {t('Add Item / Purchase Stock')}
          </Link>
          <Link
            href={tenantUrl('/admin-panel/inventory-expenses')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover transition"
          >
            {t('Purchase Expenses')}
          </Link>
          <Link
            href={tenantUrl('/admin-panel/inventory-supplier')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover transition"
          >
            {t('Suppliers')}
          </Link>
        </div>
      </div>

      {/* Finance & Stock KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">
            {t('Total Available Balance')}
          </p>
          <p className="mt-1 text-lg font-bold text-primary font-mono tabular-nums">
            {currency} {Number(activeBalance.available || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">
            {t('Cash Counter Fund')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(activeBalance.cash_counter_balance || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">
            {t('Total SKUs')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg tabular-nums">{summary.totalItems}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">
            {t('Total Stock Units')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg tabular-nums">{summary.totalUnits}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">
            {t('Low Stock Alerts')}
          </p>
          <p className="mt-1 text-lg font-bold text-secondary tabular-nums">
            {summary.lowStockCount}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">
            {t('Inventory Value')}
          </p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(summary.inventoryValue || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Inline Edit Panel (No Popup Modal) */}
      {editingItem && (
        <form
          onSubmit={saveEditItem}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-bold text-fg">
                {t('Edit Inventory Item')}: {editingItem.name}
              </h2>
              <p className="text-xs text-fg-subtle">{t('Update catalog metadata and alert thresholds.')}</p>
            </div>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border text-fg-muted hover:bg-surface-hover"
            >
              {t('Cancel')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Item Name')} *
              </label>
              <input
                required
                value={editingItem.name}
                onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('SKU / Item Code')}
              </label>
              <input
                value={editingItem.item_code}
                onChange={(e) => setEditingItem({ ...editingItem, item_code: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Category')}
              </label>
              <select
                value={editingItem.category}
                onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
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
                value={editingItem.unit}
                onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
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
                value={editingItem.unit_price}
                onChange={(e) => setEditingItem({ ...editingItem, unit_price: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Low Stock Alert Qty')}
              </label>
              <input
                type="number"
                min="0"
                value={editingItem.min_stock_alert}
                onChange={(e) =>
                  setEditingItem({ ...editingItem, min_stock_alert: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-fg-muted mb-1">
              {t('Description')}
            </label>
            <input
              value={editingItem.description}
              onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={editSaving}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {editSaving ? t('Saving...') : t('Save Changes')}
            </button>
          </div>
        </form>
      )}

      {/* Inline Stock Adjustment & Purchase Expense Panel */}
      {adjustItem && (
        <form
          onSubmit={submitAdjustment}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-bold text-fg">
                {t('Stock Adjustment / Purchase')}: {adjustItem.name} ({t('Current')}:{' '}
                {adjustItem.quantity_in_stock} {adjustItem.unit})
              </h2>
              <p className="text-xs text-fg-subtle">
                {t('Record incoming purchase with mandatory Fund selection, or issue/adjust stock.')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdjustItem(null)}
              className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border text-fg-muted hover:bg-surface-hover"
            >
              {t('Close')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Transaction Type')} *
              </label>
              <select
                value={adjustForm.transaction_type}
                onChange={(e) =>
                  setAdjustForm({ ...adjustForm, transaction_type: e.target.value })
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
                value={adjustForm.quantity}
                onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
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
                value={adjustForm.unit_cost}
                onChange={(e) => setAdjustForm({ ...adjustForm, unit_cost: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Supplier / Vendor')}
              </label>
              <select
                value={adjustForm.supplier_id}
                onChange={(e) => setAdjustForm({ ...adjustForm, supplier_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('None / Walk-in')}</option>
                {suppliers.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.company_name ? ` (${s.company_name})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {adjustForm.transaction_type === 'purchase_in' && (
            <div className="p-4 rounded-lg border border-border bg-surface-muted space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
                <input
                  type="checkbox"
                  checked={adjustForm.record_expense}
                  onChange={(e) =>
                    setAdjustForm({ ...adjustForm, record_expense: e.target.checked })
                  }
                />
                <span>
                  {t('Record as Finance Purchase Expense')} ({currency}{' '}
                  {previewExpenseTotal.toFixed(2)})
                </span>
              </label>

              {adjustForm.record_expense && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-fg-muted mb-1">
                      {t('Select Fund Account')} *
                    </label>
                    <select
                      required
                      value={adjustForm.gateway_account_id}
                      onChange={(e) =>
                        setAdjustForm({ ...adjustForm, gateway_account_id: e.target.value })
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
                      value={adjustForm.payment_status}
                      onChange={(e) =>
                        setAdjustForm({ ...adjustForm, payment_status: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
                    >
                      <option value="paid">{t('Paid Now')}</option>
                      <option value="partially_paid">{t('Partially Paid')}</option>
                      <option value="unpaid">{t('Unpaid / Credit Bill')}</option>
                    </select>
                  </div>
                  {adjustForm.payment_status === 'partially_paid' && (
                    <div>
                      <label className="block text-xs font-semibold text-fg-muted mb-1">
                        {t('Paid Amount')} ({currency})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={previewExpenseTotal}
                        required
                        value={adjustForm.paid_amount}
                        onChange={(e) =>
                          setAdjustForm({ ...adjustForm, paid_amount: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-fg-muted mb-1">
                      {t('Reference / Invoice No.')}
                    </label>
                    <input
                      value={adjustForm.reference_no}
                      onChange={(e) =>
                        setAdjustForm({ ...adjustForm, reference_no: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              placeholder={t('Notes or reason...')}
              value={adjustForm.notes}
              onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
              className="flex-1 px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
            />
            <button
              type="submit"
              disabled={adjustSaving}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {adjustSaving ? t('Submitting...') : t('Confirm Stock Transaction')}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-surface border border-border rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search item name, SKU, or category...')}
          className="md:col-span-2 px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        >
          <option value="all">{t('All Categories')}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.toUpperCase()}
            </option>
          ))}
        </select>
        <select
          value={stockState}
          onChange={(e) => setStockState(e.target.value)}
          className="px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        >
          <option value="all">{t('All Stock Levels')}</option>
          <option value="low">{t('Low / Out of Stock')}</option>
          <option value="in_stock">{t('In Stock')}</option>
          <option value="out">{t('Zero Stock Only')}</option>
        </select>
      </div>

      {/* Items Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-3">{t('Item & SKU')}</th>
                <th className="px-4 py-3">{t('Category')}</th>
                <th className="px-4 py-3 text-right">{t('Unit Price')}</th>
                <th className="px-4 py-3 text-right">{t('In Stock')}</th>
                <th className="px-4 py-3 text-right">{t('Alert Level')}</th>
                <th className="px-4 py-3 text-right">{t('Valuation')}</th>
                <th className="px-4 py-3">{t('Status')}</th>
                <th className="px-4 py-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-fg-subtle">
                    {t('Loading inventory...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-fg-subtle">
                    {t('No inventory items found matching your filters.')}
                  </td>
                </tr>
              ) : (
                items.map((item: any) => {
                  const qty = Number(item.quantity_in_stock || 0);
                  const minAlert = Number(item.min_stock_alert || 5);
                  const isLow = qty <= minAlert;
                  const valuation = qty * Number(item.unit_price || 0);

                  return (
                    <tr key={item.id} className="hover:bg-surface-hover transition">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-fg">{item.name}</div>
                        <div className="text-xs font-mono text-fg-subtle">
                          {item.item_code || `ITM-${item.id}`}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium border border-border bg-surface-muted text-fg-muted uppercase">
                          {item.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-fg">
                        {currency} {Number(item.unit_price || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-fg">
                        {qty} <span className="text-xs font-normal text-fg-subtle">{item.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-fg-subtle">
                        {minAlert}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-fg">
                        {currency} {valuation.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            qty === 0
                              ? 'bg-secondary/15 text-secondary'
                              : isLow
                                ? 'bg-secondary/10 text-secondary'
                                : 'bg-primary/10 text-primary'
                          }`}
                        >
                          {qty === 0 ? t('Out of Stock') : isLow ? t('Low Stock') : t('Healthy')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {confirmDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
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
                            <button
                              type="button"
                              onClick={() => openAdjustPanel(item)}
                              className="px-2.5 py-1 rounded text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20"
                            >
                              {t('Stock / Buy')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditPanel(item)}
                              className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-fg hover:bg-surface-hover"
                            >
                              {t('Edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-secondary hover:bg-surface-hover"
                            >
                              {t('Delete')}
                            </button>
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
