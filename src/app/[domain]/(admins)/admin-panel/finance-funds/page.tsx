'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { FiPlus, FiEdit2, FiTrash2, FiCheckCircle, FiAlertCircle, FiX } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function FinanceFundsPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [loading, setLoading] = useState(true);
  const [funds, setFunds] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [fundTypes, setFundTypes] = useState<string[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
    is_default: false,
    is_active: true,
  });

  const loadFunds = useCallback(async () => {
    if (!domain) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/${domain}/admin-panel/finance/funds`);
      const data = await res.json();
      if (res.ok && data?.success) {
        setFunds(data.funds || []);
        setAccounts(data.gateway_accounts || []);
        setFundTypes(data.fund_types || ['general', 'tuition', 'exam', 'hostel', 'admission', 'course', 'development', 'salary', 'other']);
        setCurrency(data.websiteCurrency || 'BDT');
      } else {
        setFeedback({ type: 'error', text: data?.error || 'Failed to load institutional funds.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error loading funds.' });
    } finally {
      setLoading(false);
    }
  }, [domain]);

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
        setFeedback({ type: 'error', text: data?.error || 'Failed to save fund.' });
      } else {
        setFeedback({ type: 'success', text: data.message || 'Fund saved.' });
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
      setFeedback({ type: 'error', text: data?.error || 'Failed to delete fund.' });
    } else {
      setFeedback({ type: 'success', text: 'Fund removed.' });
      await loadFunds();
    }
  };

  const totalBalance = funds.filter((f) => f.is_active).reduce((s, f) => s + Number(f.balance || 0), 0);
  const totalCollected = funds.reduce((s, f) => s + Number(f.total_transactions_collected || 0), 0);
  const totalExpenses = funds.reduce((s, f) => s + Number(f.total_expenses_paid || 0), 0);

  return (
    <div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t('Active Funds Balance')}</p>
          <p className="text-xl font-bold text-fg font-mono mt-1">{currency} {totalBalance.toFixed(2)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t('Fund Collections Tracked')}</p>
          <p className="text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono mt-1">{currency} {totalCollected.toFixed(2)}</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t('Purchase Expenses Disbursed')}</p>
          <p className="text-xl font-bold text-primary dark:text-primary-light font-mono mt-1">{currency} {totalExpenses.toFixed(2)}</p>
        </div>
      </div>

      {feedback && (
        <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 border ${feedback.type === 'error' ? 'bg-primary/10 text-primary border-primary/25' : 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'}`}>
          {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div>
            <h1 className="text-sm font-bold text-fg">{t('Institutional Funds & Ledgers')}</h1>
            <p className="text-[11px] text-fg-subtle">
              Organize tuition, exam, hostel, admission, and operational funds linked to your merchant/cash accounts.
            </p>
          </div>
          <button type="button" onClick={openCreate} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer">
            <FiPlus /> {t('Create Fund')}
          </button>
        </div>

        {formOpen && (
          <form onSubmit={handleSave} className="p-4 rounded-xl border border-primary/30 bg-bg-subtle space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-xs font-bold text-fg">{editingFund ? `Edit Fund: ${editingFund.name}` : 'Create Institutional Fund'}</h3>
              <button type="button" onClick={() => setFormOpen(false)} className="p-1 text-fg-subtle hover:text-fg cursor-pointer"><FiX /></button>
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
                  {fundTypes.map((ft) => <option key={ft} value={ft}>{ft.toUpperCase()}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Linked Gateway / Cash Account')}</label>
                <select value={formData.gateway_account_id} onChange={(e) => setFormData({ ...formData, gateway_account_id: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg">
                  <option value="">{t('Unlinked / Auto-Match')}</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.account_name} ({a.gateway_code} · {a.currency})</option>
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
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Description')}</label>
                <input type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface text-fg" />
              </div>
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
                  {saving ? 'Saving...' : editingFund ? 'Update Fund' : 'Create Fund'}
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
                <th className="px-3 py-2.5 text-right">{t('Expenses Paid')}</th>
                <th className="px-3 py-2.5">{t('Status')}</th>
                <th className="px-3 py-2.5 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={7} className="px-3 py-10 text-center"><div className="loader loader-sm mx-auto" /></td></tr>
              ) : funds.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-fg-subtle">{t('No institutional funds found.')}</td></tr>
              ) : (
                funds.map((f) => (
                  <tr key={f.id} className="hover:bg-surface-hover">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-fg flex items-center gap-1.5">
                        {f.name}
                        {f.is_default && <span className="px-1.5 py-0.5 rounded text-[9px] uppercase font-bold bg-primary/10 text-primary border border-primary/25">Default</span>}
                      </div>
                      <div className="text-[10px] font-mono text-fg-subtle">{f.code}</div>
                    </td>
                    <td className="px-3 py-2.5 capitalize">{f.fund_type}</td>
                    <td className="px-3 py-2.5 text-[11px]">{f.gateway_account_name || 'Unlinked'}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-fg">{f.currency} {Number(f.balance || 0).toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-right font-mono">{f.currency} {Number(f.total_expenses_paid || 0).toFixed(2)}</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${f.is_active ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light' : 'bg-surface-muted border-border'}`}>
                        {f.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button type="button" onClick={() => openEdit(f)} className="p-1 text-fg-muted hover:text-primary cursor-pointer"><FiEdit2 className="text-xs" /></button>
                      {!f.is_default && (
                        <button type="button" onClick={() => handleDelete(f.id)} className="p-1 text-fg-subtle hover:text-primary-dark cursor-pointer"><FiTrash2 className="text-xs" /></button>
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
