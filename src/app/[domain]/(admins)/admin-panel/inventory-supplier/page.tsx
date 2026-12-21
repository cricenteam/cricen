'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

const SUPPLIER_CATEGORIES = [
  'general',
  'stationery',
  'electronics',
  'furniture',
  'books',
  'laboratory',
  'maintenance',
  'catering',
  'other',
];

export default function InventorySupplierPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [summary, setSummary] = useState<any>({
    totalSuppliers: 0,
    activeSuppliers: 0,
    totalBilled: 0,
    totalDue: 0,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [form, setForm] = useState({
    name: '',
    company_name: '',
    phone: '',
    email: '',
    address: '',
    category: 'general',
    tax_id: '',
    notes: '',
    is_active: true,
  });

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);

      const res = await fetch(`${getApiEndpoint('admin-panel/inventory/suppliers')}?${qs.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setSuppliers(data.suppliers || []);
        setCurrency(data.websiteCurrency || 'BDT');
        setSummary(
          data.summary || { totalSuppliers: 0, activeSuppliers: 0, totalBilled: 0, totalDue: 0 }
        );
      } else {
        toast.error(data.error || t('Failed to load suppliers'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, search, statusFilter, t]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      name: '',
      company_name: '',
      phone: '',
      email: '',
      address: '',
      category: 'general',
      tax_id: '',
      notes: '',
      is_active: true,
    });
  };

  const openEdit = (sup: any) => {
    setEditingId(sup.id);
    setForm({
      name: sup.name || '',
      company_name: sup.company_name || '',
      phone: sup.phone || '',
      email: sup.email || '',
      address: sup.address || '',
      category: sup.category || 'general',
      tax_id: sup.tax_id || '',
      notes: sup.notes || '',
      is_active: sup.is_active !== false,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/inventory/suppliers'), {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(editingId ? t('Supplier updated') : t('Supplier added'));
        resetForm();
        setShowForm(false);
        await loadSuppliers();
      } else {
        toast.error(data.error || t('Failed to save supplier'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`${getApiEndpoint('admin-panel/inventory/suppliers')}?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(t('Supplier deleted'));
        setConfirmDeleteId(null);
        await loadSuppliers();
      } else {
        toast.error(data.error || t('Failed to delete supplier'));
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
            {t('Suppliers & Vendors')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Manage campus procurement vendors, tax contacts, billed totals, and payable dues.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (showForm && !editingId) {
                setShowForm(false);
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
            className="px-3.5 py-2 rounded-md text-xs font-semibold bg-primary text-light"
          >
            {showForm && !editingId ? t('Close Form') : `+ ${t('Add Supplier')}`}
          </button>
          <Link
            href={tenantUrl('/admin-panel/inventory-expenses')}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface text-fg hover:bg-surface-hover"
          >
            {t('Purchase Expenses')}
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{t('Total Vendors')}</p>
          <p className="mt-1 text-lg font-bold text-fg tabular-nums">{summary.totalSuppliers}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{t('Active Vendors')}</p>
          <p className="mt-1 text-lg font-bold text-primary tabular-nums">{summary.activeSuppliers}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{t('Total Billed')}</p>
          <p className="mt-1 text-lg font-bold text-fg font-mono tabular-nums">
            {currency} {Number(summary.totalBilled || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{t('Payable Due')}</p>
          <p className="mt-1 text-lg font-bold text-secondary font-mono tabular-nums">
            {currency} {Number(summary.totalDue || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Inline Create/Edit Supplier Panel */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-bold text-fg">
              {editingId ? t('Update Supplier Profile') : t('Register New Supplier')}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-3 py-1 rounded-md text-xs font-semibold border border-border text-fg-muted"
            >
              {t('Cancel')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Supplier / Contact Name')} *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Company / Store Name')}
              </label>
              <input
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Category')}
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                {SUPPLIER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">{t('Phone')}</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">{t('Email')}</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Tax / BIN / TIN ID')}
              </label>
              <input
                value={form.tax_id}
                onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-fg-muted mb-1">{t('Address')}</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">{t('Notes')}</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg-muted cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              <span>{t('Active Vendor')}</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {saving ? t('Saving...') : editingId ? t('Update Supplier') : t('Create Supplier')}
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter */}
      <div className="bg-surface border border-border rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search supplier name, company, phone, or email...')}
          className="sm:col-span-2 px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        >
          <option value="all">{t('All Statuses')}</option>
          <option value="active">{t('Active Only')}</option>
          <option value="inactive">{t('Inactive Only')}</option>
        </select>
      </div>

      {/* Supplier Directory Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-3">{t('Supplier')}</th>
                <th className="px-4 py-3">{t('Contact')}</th>
                <th className="px-4 py-3">{t('Category')}</th>
                <th className="px-4 py-3 text-right">{t('Bills')}</th>
                <th className="px-4 py-3 text-right">{t('Billed')}</th>
                <th className="px-4 py-3 text-right">{t('Paid')}</th>
                <th className="px-4 py-3 text-right">{t('Due')}</th>
                <th className="px-4 py-3">{t('Status')}</th>
                <th className="px-4 py-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-fg-subtle">
                    {t('Loading suppliers...')}
                  </td>
                </tr>
              ) : suppliers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-fg-subtle">
                    {t('No suppliers found.')}
                  </td>
                </tr>
              ) : (
                suppliers.map((sup: any) => (
                  <tr key={sup.id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-fg">{sup.name}</div>
                      {sup.company_name && (
                        <div className="text-xs text-fg-subtle">{sup.company_name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      {sup.phone && <div className="font-mono">{sup.phone}</div>}
                      {sup.email && <div>{sup.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[11px] border border-border bg-surface-muted uppercase text-fg-muted">
                        {sup.category || 'general'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {sup.expense_count || 0}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {currency} {Number(sup.total_billed || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-primary">
                      {currency} {Number(sup.total_paid || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-secondary">
                      {currency} {Number(sup.total_due || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          sup.is_active
                            ? 'bg-primary/10 text-primary'
                            : 'bg-surface-muted text-fg-subtle'
                        }`}
                      >
                        {sup.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {confirmDeleteId === sup.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(sup.id)}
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
                            onClick={() => openEdit(sup)}
                            className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-fg hover:bg-surface-hover"
                          >
                            {t('Edit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(sup.id)}
                            className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-secondary hover:bg-surface-hover"
                          >
                            {t('Delete')}
                          </button>
                        </div>
                      )}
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
