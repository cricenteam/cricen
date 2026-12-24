'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiCheckCircle,
  FiAlertCircle,
  FiX,
  FiArrowDownLeft,
  FiArrowUpRight,
  FiRepeat,
  FiSliders,
  FiList,
  FiLayers,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

type ActiveTab = 'funds' | 'routing' | 'operations' | 'ledger';

export default function FinanceFundsPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [activeTab, setActiveTab] = useState<ActiveTab>('funds');
  const [loading, setLoading] = useState(true);
  const [funds, setFunds] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [sourceAssignments, setSourceAssignments] = useState<any[]>([]);
  const [revenueSources, setRevenueSources] = useState<Array<{ key: string; label: string }>>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [fundTypes, setFundTypes] = useState<string[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Fund Create / Edit
  const [formOpen, setFormOpen] = useState(false);
  const [editingFund, setEditingFund] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    fund_type: 'general',
    balance: '0',
    currency: 'BDT',
    gateway_account_id: '',
    description: '',
    adjustment_reason: '',
    is_default: false,
    is_active: true,
  });

  // Revenue Source Routing
  const [routingMode, setRoutingMode] = useState<'unified' | 'per_source'>('unified');
  const [unifiedFundId, setUnifiedFundId] = useState('');
  const [perSourceMap, setPerSourceMap] = useState<Record<string, string>>({});
  const [savingRouting, setSavingRouting] = useState(false);

  // Operations: Record Income / Institutional Expense / Transfer
  const [opMode, setOpMode] = useState<'record_expense' | 'record_income' | 'transfer'>('record_expense');
  const [opSubmitting, setOpSubmitting] = useState(false);
  const [opForm, setOpForm] = useState({
    fund_id: '',
    to_fund_id: '',
    title: '',
    category: 'institutional_expense',
    vendor_or_payer: '',
    amount: '',
    transaction_date: new Date().toISOString().slice(0, 10),
    reference_no: '',
    receipt_url: '',
    notes: '',
  });

  // Ledger filters
  const [txFilterFund, setTxFilterFund] = useState('');
  const [txFilterType, setTxFilterType] = useState('all');
  const [txSearch, setTxSearch] = useState('');

  const loadFunds = useCallback(async () => {
    if (!domain) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (txFilterFund) qs.set('fund_id', txFilterFund);
      if (txFilterType !== 'all') qs.set('entry_type', txFilterType);
      if (txSearch.trim()) qs.set('search', txSearch.trim());

      const res = await fetch(`/api/${domain}/admin-panel/finance/funds?${qs.toString()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        const fList = data.funds || [];
        const aList = data.source_assignments || [];
        setFunds(fList);
        setAccounts(data.gateway_accounts || []);
        setSourceAssignments(aList);
        setTransactions(data.transactions || []);
        setRevenueSources(data.revenue_sources || []);
        setFundTypes(
          data.fund_types || ['general', 'tuition', 'exam', 'hostel', 'admission', 'course', 'development', 'salary', 'other']
        );
        setCurrency(data.websiteCurrency || 'BDT');

        const allFeeRow = aList.find((r: any) => r.source_key === 'all_fees');
        const defFund = fList.find((f: any) => f.is_default) || fList[0];

        if (allFeeRow) {
          setRoutingMode('unified');
          setUnifiedFundId(String(allFeeRow.fund_id));
        } else if (aList.length > 0) {
          setRoutingMode('per_source');
          const nextMap: Record<string, string> = {};
          aList.forEach((r: any) => {
            nextMap[r.source_key] = String(r.fund_id);
          });
          setPerSourceMap(nextMap);
          if (defFund) setUnifiedFundId(String(defFund.id));
        } else if (defFund) {
          setRoutingMode('unified');
          setUnifiedFundId(String(defFund.id));
        }

        if (defFund) {
          setOpForm((prev) => ({
            ...prev,
            fund_id: prev.fund_id || String(defFund.id),
            to_fund_id: prev.to_fund_id || String(fList.find((x: any) => x.id !== defFund.id)?.id || ''),
          }));
        }
      } else {
        setFeedback({ type: 'error', text: data?.error || t('Failed to load institutional funds.') });
      }
    } catch {
      setFeedback({ type: 'error', text: t('Network error loading funds.') });
    } finally {
      setLoading(false);
    }
  }, [domain, txFilterFund, txFilterType, txSearch, t]);

  useEffect(() => {
    loadFunds();
  }, [loadFunds]);

  const openCreate = () => {
    setEditingFund(null);
    setFormData({
      name: '',
      code: '',
      fund_type: 'general',
      balance: '0',
      currency,
      gateway_account_id: '',
      description: '',
      adjustment_reason: '',
      is_default: false,
      is_active: true,
    });
    setFormOpen(true);
  };

  const openEdit = (f: any) => {
    setEditingFund(f);
    setFormData({
      name: f.name || '',
      code: f.code || '',
      fund_type: f.fund_type || 'general',
      balance: String(f.balance ?? '0'),
      currency: f.currency || currency,
      gateway_account_id: f.gateway_account_id ? String(f.gateway_account_id) : '',
      description: f.description || '',
      adjustment_reason: '',
      is_default: Boolean(f.is_default),
      is_active: Boolean(f.is_active),
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/${domain}/admin-panel/finance/funds`, {
        method: editingFund ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingFund ? { ...formData, id: editingFund.id } : formData),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'error', text: data?.error || t('Failed to save fund.') });
      } else {
        setFeedback({ type: 'success', text: data.message || t('Fund saved.') });
        setFormOpen(false);
        await loadFunds();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setFeedback(null);
    const res = await fetch(`/api/${domain}/admin-panel/finance/funds?id=${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      setFeedback({ type: 'error', text: data?.error || t('Failed to delete fund.') });
    } else {
      setFeedback({ type: 'success', text: t('Fund removed.') });
      await loadFunds();
    }
  };

  const handleSaveRouting = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRouting(true);
    setFeedback(null);
    try {
      const assignments = revenueSources
        .filter((s) => s.key !== 'all_fees')
        .map((s) => ({
          source_key: s.key,
          fund_id: perSourceMap[s.key] ? Number(perSourceMap[s.key]) : null,
        }));

      const res = await fetch(`/api/${domain}/admin-panel/finance/funds`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_source_assignments',
          mode: routingMode,
          unified_fund_id: unifiedFundId ? Number(unifiedFundId) : null,
          assignments,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'error', text: data?.error || t('Failed to update revenue routing.') });
      } else {
        setFeedback({ type: 'success', text: data.message || t('Revenue routing saved.') });
        await loadFunds();
      }
    } finally {
      setSavingRouting(false);
    }
  };

  const handleOperationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOpSubmitting(true);
    setFeedback(null);
    try {
      const payload =
        opMode === 'transfer'
          ? {
              action: 'transfer',
              from_fund_id: Number(opForm.fund_id),
              to_fund_id: Number(opForm.to_fund_id),
              amount: Number(opForm.amount),
              title: opForm.title,
              reference_no: opForm.reference_no,
              notes: opForm.notes,
            }
          : {
              action: opMode,
              fund_id: Number(opForm.fund_id),
              title: opForm.title,
              category: opMode === 'record_income' ? opForm.category : opForm.category,
              vendor_or_payer: opForm.vendor_or_payer,
              amount: Number(opForm.amount),
              transaction_date: opForm.transaction_date,
              reference_no: opForm.reference_no,
              receipt_url: opForm.receipt_url,
              notes: opForm.notes,
            };

      const res = await fetch(`/api/${domain}/admin-panel/finance/funds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'error', text: data?.error || t('Operation failed.') });
      } else {
        setFeedback({ type: 'success', text: data.message || t('Ledger entry recorded.') });
        setOpForm((prev) => ({
          ...prev,
          title: '',
          vendor_or_payer: '',
          amount: '',
          reference_no: '',
          receipt_url: '',
          notes: '',
        }));
        await loadFunds();
      }
    } finally {
      setOpSubmitting(false);
    }
  };

  const totalBalance = funds.filter((f) => f.is_active).reduce((s, f) => s + Number(f.balance || 0), 0);
  const totalCollected = funds.reduce((s, f) => s + Number(f.total_transactions_collected || 0), 0);
  const totalExpenses = funds.reduce((s, f) => s + Number(f.total_expenses_paid || 0), 0);

  return (
    <div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t('Active Funds Balance')}</p>
          <p className="text-xl font-bold text-fg font-mono mt-1">{currency} {totalBalance.toFixed(2)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t('Total Fund Credits')}</p>
          <p className="text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono mt-1">{currency} {totalCollected.toFixed(2)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t('Expenses & Purchases')}</p>
          <p className="text-xl font-bold text-primary dark:text-primary-light font-mono mt-1">{currency} {totalExpenses.toFixed(2)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t('Source Rules Active')}</p>
          <p className="text-xl font-bold text-fg font-mono mt-1">{sourceAssignments.length}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 border ${
            feedback.type === 'error'
              ? 'bg-primary/10 text-primary border-primary/25'
              : 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
          }`}
        >
          {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {[
          { id: 'funds', label: 'Institutional Funds', icon: FiLayers },
          { id: 'routing', label: 'Revenue Source Mapping', icon: FiSliders },
          { id: 'operations', label: 'Income / Expense & Transfer', icon: FiRepeat },
          { id: 'ledger', label: 'Fund Ledger History', icon: FiList },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                active
                  ? 'bg-primary text-light'
                  : 'bg-surface border border-border text-fg-muted hover:text-fg hover:bg-surface-hover'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t(tab.label)}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: FUNDS & BALANCES */}
      {activeTab === 'funds' && (
        <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
            <div>
              <h1 className="text-sm font-bold text-fg">{t('Institutional Funds & Ledgers')}</h1>
              <p className="text-[11px] text-fg-subtle">
                {t('Organize tuition, exam, hostel, admission, course, and operational funds linked to your gateway/cash accounts.')}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer"
            >
              <FiPlus /> {t('Create Fund')}
            </button>
          </div>

          {formOpen && (
            <form onSubmit={handleSave} className="p-4 rounded-xl border border-primary/30 bg-bg-subtle space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-xs font-bold text-fg">
                  {editingFund ? `Edit Fund: ${editingFund.name}` : t('Create Institutional Fund')}
                </h3>
                <button type="button" onClick={() => setFormOpen(false)} className="p-1 text-fg-subtle hover:text-fg cursor-pointer">
                  <FiX />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Fund Name')} *</label>
                  <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg" />
                </div>
                {!editingFund && (
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Fund Code')} *</label>
                    <input type="text" required placeholder="e.g. EXAM_FUND" value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg font-mono" />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Fund Type')}</label>
                  <select value={formData.fund_type} onChange={(e) => setFormData({ ...formData, fund_type: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg">
                    {fundTypes.map((ft) => (
                      <option key={ft} value={ft}>{ft.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Linked Gateway / Cash Account')}</label>
                  <select value={formData.gateway_account_id} onChange={(e) => setFormData({ ...formData, gateway_account_id: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg">
                    <option value="">{t('Unlinked / Auto-Match')}</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.account_name} ({a.gateway_code} · {a.currency})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Opening / Current Balance')}</label>
                  <input type="number" step="0.01" min="0" value={formData.balance} onChange={(e) => setFormData({ ...formData, balance: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Currency')}</label>
                  <input type="text" value={formData.currency} onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg font-mono" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Description')}</label>
                  <input type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg" />
                </div>
                {editingFund && (
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Adjustment Note (if balance changed)')}</label>
                    <input type="text" value={formData.adjustment_reason} onChange={(e) => setFormData({ ...formData, adjustment_reason: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg" />
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                <div className="flex items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={formData.is_default} onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })} className="rounded accent-primary" />
                    <span>{t('Default Institutional Fund')}</span>
                  </label>
                  {editingFund && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} className="rounded accent-primary" />
                      <span>{t('Active')}</span>
                    </label>
                  )}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setFormOpen(false)} className="px-3 py-1.5 rounded-lg text-xs border border-border cursor-pointer">{t('Cancel')}</button>
                  <button type="submit" disabled={saving} className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50">
                    {saving ? t('Saving...') : editingFund ? t('Update Fund') : t('Create Fund')}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="overflow-x-auto border border-border rounded-lg">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle text-[10px] uppercase font-bold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2.5">{t('Fund / Code')}</th>
                  <th className="px-3 py-2.5">{t('Type')}</th>
                  <th className="px-3 py-2.5">{t('Linked Account')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Balance')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Credits')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Expenses Paid')}</th>
                  <th className="px-3 py-2.5">{t('Status')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr><td colSpan={8} className="px-3 py-10 text-center"><div className="loader loader-sm mx-auto" /></td></tr>
                ) : funds.length === 0 ? (
                  <tr><td colSpan={8} className="px-3 py-8 text-center text-fg-subtle">{t('No institutional funds found.')}</td></tr>
                ) : (
                  funds.map((f) => (
                    <tr key={f.id} className="hover:bg-surface-hover">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-fg flex items-center gap-1.5">
                          {f.name}
                          {f.is_default && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] uppercase font-bold bg-primary/10 text-primary border border-primary/25">
                              {t('Default')}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-fg-subtle">{f.code}</div>
                      </td>
                      <td className="px-3 py-2.5 capitalize">{f.fund_type}</td>
                      <td className="px-3 py-2.5 text-[11px]">{f.gateway_account_name || t('Auto / Unlinked')}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-fg">
                        {f.currency} {Number(f.balance || 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-secondary-dark dark:text-secondary-light">
                        {f.currency} {Number(f.total_transactions_collected || 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {f.currency} {Number(f.total_expenses_paid || 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                            f.is_active
                              ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                              : 'bg-surface-muted border-border'
                          }`}
                        >
                          {f.is_active ? t('Active') : t('Inactive')}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                        <button type="button" onClick={() => openEdit(f)} className="p-1 text-fg-muted hover:text-primary cursor-pointer" title={t('Edit')}>
                          <FiEdit2 className="text-xs" />
                        </button>
                        {!f.is_default && (
                          <button type="button" onClick={() => handleDelete(f.id)} className="p-1 text-fg-subtle hover:text-primary-dark cursor-pointer" title={t('Delete')}>
                            <FiTrash2 className="text-xs" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: REVENUE SOURCE ROUTING */}
      {activeTab === 'routing' && (
        <form onSubmit={handleSaveRouting} className="bg-surface border border-border rounded-xl p-5 space-y-4">
          <div className="border-b border-border pb-3">
            <h2 className="text-sm font-bold text-fg">{t('Revenue Source Fund Assignment')}</h2>
            <p className="text-[11px] text-fg-subtle">
              {t('Route every completed fee/payment automatically into either one shared institutional fund or separate funds per revenue source.')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label
              className={`p-3.5 rounded-lg border cursor-pointer flex items-start gap-2.5 ${
                routingMode === 'unified' ? 'border-primary bg-primary/5' : 'border-border bg-bg-subtle'
              }`}
            >
              <input
                type="radio"
                name="routingMode"
                checked={routingMode === 'unified'}
                onChange={() => setRoutingMode('unified')}
                className="mt-0.5 accent-primary"
              />
              <div>
                <div className="font-semibold text-fg">{t('One Fund for All Revenue Sources')}</div>
                <div className="text-[11px] text-fg-muted">
                  {t('All admission, academic, exam, hostel, course, and other fee settlements credit a single selected fund.')}
                </div>
              </div>
            </label>

            <label
              className={`p-3.5 rounded-lg border cursor-pointer flex items-start gap-2.5 ${
                routingMode === 'per_source' ? 'border-primary bg-primary/5' : 'border-border bg-bg-subtle'
              }`}
            >
              <input
                type="radio"
                name="routingMode"
                checked={routingMode === 'per_source'}
                onChange={() => setRoutingMode('per_source')}
                className="mt-0.5 accent-primary"
              />
              <div>
                <div className="font-semibold text-fg">{t('Separate Fund per Revenue Source')}</div>
                <div className="text-[11px] text-fg-muted">
                  {t('Assign distinct institutional funds for Admission, Education, Exam, Hostel, Course, and Manual/Donation income.')}
                </div>
              </div>
            </label>
          </div>

          {routingMode === 'unified' ? (
            <div className="max-w-md space-y-1.5">
              <label className="block text-xs font-semibold text-fg-muted">{t('Target Unified Fund')} *</label>
              <select
                value={unifiedFundId}
                onChange={(e) => setUnifiedFundId(e.target.value)}
                required
                className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg"
              >
                <option value="">{t('Select Institutional Fund...')}</option>
                {funds
                  .filter((f) => f.is_active)
                  .map((f) => (
                    <option key={f.id} value={String(f.id)}>
                      {f.name} ({f.code} · {f.currency} {Number(f.balance || 0).toFixed(2)})
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {revenueSources
                .filter((src) => src.key !== 'all_fees')
                .map((src) => (
                  <div key={src.key} className="p-3 rounded-lg border border-border bg-bg-subtle space-y-1.5">
                    <label className="block text-xs font-semibold text-fg">{t(src.label)}</label>
                    <select
                      value={perSourceMap[src.key] || ''}
                      onChange={(e) => setPerSourceMap((prev) => ({ ...prev, [src.key]: e.target.value }))}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg"
                    >
                      <option value="">{t('Fallback to Default Fund')}</option>
                      {funds
                        .filter((f) => f.is_active)
                        .map((f) => (
                          <option key={f.id} value={String(f.id)}>
                            {f.name} ({f.code} · {f.currency} {Number(f.balance || 0).toFixed(2)})
                          </option>
                        ))}
                    </select>
                  </div>
                ))}
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-border">
            <button
              type="submit"
              disabled={savingRouting}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50"
            >
              {savingRouting ? t('Saving Routing...') : t('Save Revenue Source Routing')}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: RECORD EXPENSE / INCOME / TRANSFER */}
      {activeTab === 'operations' && (
        <form onSubmit={handleOperationSubmit} className="bg-surface border border-border rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-bold text-fg">{t('Fund Ledger Operations')}</h2>
              <p className="text-[11px] text-fg-subtle">
                {t('Record institutional expenses, manual income/donations, or atomic inter-fund transfers.')}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-border bg-bg-subtle p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOpMode('record_expense');
                  setOpForm((prev) => ({ ...prev, category: 'institutional_expense' }));
                }}
                className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                  opMode === 'record_expense' ? 'bg-primary text-light' : 'text-fg-muted'
                }`}
              >
                {t('Record Expense')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpMode('record_income');
                  setOpForm((prev) => ({ ...prev, category: 'manual_income' }));
                }}
                className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                  opMode === 'record_income' ? 'bg-secondary text-light' : 'text-fg-muted'
                }`}
              >
                {t('Record Income / Donation')}
              </button>
              <button
                type="button"
                onClick={() => setOpMode('transfer')}
                className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                  opMode === 'transfer' ? 'bg-primary text-light' : 'text-fg-muted'
                }`}
              >
                {t('Fund Transfer')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-fg-muted mb-1">
                {opMode === 'transfer' ? t('Source Fund (Debit)') : opMode === 'record_income' ? t('Target Fund (Credit)') : t('Source Fund (Debit)')} *
              </label>
              <select
                required
                value={opForm.fund_id}
                onChange={(e) => setOpForm({ ...opForm, fund_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg"
              >
                <option value="">{t('Select Fund...')}</option>
                {funds
                  .filter((f) => f.is_active)
                  .map((f) => (
                    <option key={f.id} value={String(f.id)}>
                      {f.name} ({f.currency} {Number(f.balance || 0).toFixed(2)})
                    </option>
                  ))}
              </select>
            </div>

            {opMode === 'transfer' && (
              <div>
                <label className="block font-semibold text-fg-muted mb-1">{t('Destination Fund (Credit)')} *</label>
                <select
                  required
                  value={opForm.to_fund_id}
                  onChange={(e) => setOpForm({ ...opForm, to_fund_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{t('Select Destination Fund...')}</option>
                  {funds
                    .filter((f) => f.is_active && String(f.id) !== String(opForm.fund_id))
                    .map((f) => (
                      <option key={f.id} value={String(f.id)}>
                        {f.name} ({f.currency} {Number(f.balance || 0).toFixed(2)})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-fg-muted mb-1">{t('Title / Purpose')} *</label>
              <input
                type="text"
                required
                value={opForm.title}
                onChange={(e) => setOpForm({ ...opForm, title: e.target.value })}
                placeholder={opMode === 'record_income' ? 'e.g. Alumni Lab Grant' : 'e.g. Monthly Utility Bill'}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg"
              />
            </div>

            <div>
              <label className="block font-semibold text-fg-muted mb-1">{t('Amount')} ({currency}) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={opForm.amount}
                onChange={(e) => setOpForm({ ...opForm, amount: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg font-mono font-bold"
              />
            </div>

            {opMode !== 'transfer' && (
              <>
                <div>
                  <label className="block font-semibold text-fg-muted mb-1">{t('Category')}</label>
                  <select
                    value={opForm.category}
                    onChange={(e) => setOpForm({ ...opForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg"
                  >
                    {opMode === 'record_income' ? (
                      <>
                        <option value="manual_income">{t('Manual / Other Income')}</option>
                        <option value="donation">{t('Donation / Grant')}</option>
                      </>
                    ) : (
                      <>
                        <option value="institutional_expense">{t('General Institutional Expense')}</option>
                        <option value="purchase_expense">{t('Purchase / Procurement Expense')}</option>
                        <option value="salary_disbursement">{t('Salary / Honorarium Disbursement')}</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-fg-muted mb-1">
                    {opMode === 'record_income' ? t('Payer / Donor Name') : t('Vendor / Payee')}
                  </label>
                  <input
                    type="text"
                    value={opForm.vendor_or_payer}
                    onChange={(e) => setOpForm({ ...opForm, vendor_or_payer: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-fg-muted mb-1">{t('Date')}</label>
                  <input
                    type="date"
                    value={opForm.transaction_date}
                    onChange={(e) => setOpForm({ ...opForm, transaction_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg font-mono"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block font-semibold text-fg-muted mb-1">{t('Reference / Voucher No.')}</label>
              <input
                type="text"
                value={opForm.reference_no}
                onChange={(e) => setOpForm({ ...opForm, reference_no: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg font-mono"
              />
            </div>

            {opMode === 'record_expense' && (
              <div>
                <label className="block font-semibold text-fg-muted mb-1">{t('Receipt URL (Optional)')}</label>
                <input
                  type="url"
                  value={opForm.receipt_url}
                  onChange={(e) => setOpForm({ ...opForm, receipt_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg"
                />
              </div>
            )}

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block font-semibold text-fg-muted mb-1">{t('Notes')}</label>
              <input
                type="text"
                value={opForm.notes}
                onChange={(e) => setOpForm({ ...opForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-border">
            <button
              type="submit"
              disabled={opSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50"
            >
              {opSubmitting
                ? t('Recording...')
                : opMode === 'transfer'
                ? t('Execute Inter-Fund Transfer')
                : opMode === 'record_income'
                ? t('Credit Fund Income')
                : t('Debit Institutional Expense')}
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: FUND LEDGER HISTORY */}
      {activeTab === 'ledger' && (
        <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input
              type="text"
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
              placeholder={t('Search title, vendor/payer, reference...')}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-border bg-bg text-fg"
            />
            <select
              value={txFilterFund}
              onChange={(e) => setTxFilterFund(e.target.value)}
              className="px-3 py-2 rounded-lg border border-border bg-bg text-fg"
            >
              <option value="">{t('All Funds')}</option>
              {funds.map((f) => (
                <option key={f.id} value={String(f.id)}>{f.name}</option>
              ))}
            </select>
            <select
              value={txFilterType}
              onChange={(e) => setTxFilterType(e.target.value)}
              className="px-3 py-2 rounded-lg border border-border bg-bg text-fg"
            >
              <option value="all">{t('All Credits & Debits')}</option>
              <option value="credit">{t('Credits Only (+)')}</option>
              <option value="debit">{t('Debits Only (-)')}</option>
            </select>
          </div>

          <div className="overflow-x-auto border border-border rounded-lg">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle text-[10px] uppercase font-bold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2.5">{t('Date')}</th>
                  <th className="px-3 py-2.5">{t('Fund')}</th>
                  <th className="px-3 py-2.5">{t('Title & Category')}</th>
                  <th className="px-3 py-2.5">{t('Vendor / Payer')}</th>
                  <th className="px-3 py-2.5">{t('Reference / By')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Amount')}</th>
                  <th className="px-3 py-2.5 text-right">{t('Balance After')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-fg-subtle">
                      {t('No fund ledger entries recorded yet.')}
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => {
                    const isCredit = tx.entry_type === 'credit';
                    return (
                      <tr key={tx.id} className="hover:bg-surface-hover">
                        <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                          {tx.transaction_date ? String(tx.transaction_date).slice(0, 10) : '-'}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-fg">{tx.fund_name}</div>
                          <div className="text-[10px] font-mono text-fg-subtle">{tx.fund_code}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-fg flex items-center gap-1">
                            {isCredit ? (
                              <FiArrowDownLeft className="text-secondary shrink-0" />
                            ) : (
                              <FiArrowUpRight className="text-primary shrink-0" />
                            )}
                            <span>{tx.title}</span>
                          </div>
                          <div className="text-[10px] uppercase text-fg-subtle">{tx.category?.replace(/_/g, ' ')}</div>
                        </td>
                        <td className="px-3 py-2.5">{tx.vendor_or_payer || '—'}</td>
                        <td className="px-3 py-2.5 text-[11px]">
                          <div className="font-mono">{tx.reference_no || '—'}</div>
                          {tx.created_by_name && <div className="text-[10px] text-fg-subtle">{tx.created_by_name}</div>}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold whitespace-nowrap ${
                            isCredit ? 'text-secondary-dark dark:text-secondary-light' : 'text-primary'
                          }`}
                        >
                          {isCredit ? '+' : '-'} {tx.currency} {Number(tx.amount || 0).toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-fg whitespace-nowrap">
                          {tx.currency} {Number(tx.balance_after || 0).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
