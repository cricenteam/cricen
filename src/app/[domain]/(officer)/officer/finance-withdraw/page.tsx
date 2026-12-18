'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerFinanceWithdrawPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [balancesByCurrency, setBalancesByCurrency] = useState<Record<string, any>>({});
  const [form, setForm] = useState({
    gateway_account_id: '',
    amount: '',
    payout_method: 'bank_transfer',
    bank_name: '',
    account_title: '',
    account_number: '',
    routing_or_branch: '',
    receipt_notes: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('finance/withdraws'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load balances');
      setAccounts(data.accounts || []);
      setBalancesByCurrency(data.balancesByCurrency || {});
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedAccount = accounts.find((a) => String(a.id) === String(form.gateway_account_id));

  const handleSelectAccount = (id: string) => {
    const acc = accounts.find((a) => String(a.id) === id);
    const pd = acc?.payout_details || {};
    setForm((prev) => ({
      ...prev,
      gateway_account_id: id,
      bank_name: pd.bank_name || prev.bank_name,
      account_title: pd.account_title || acc?.account_name || prev.account_title,
      account_number: pd.account_number || acc?.account_number || prev.account_number,
      routing_or_branch: pd.routing_or_branch || prev.routing_or_branch,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.gateway_account_id || Number(form.amount) <= 0) {
      toast.error('Select a gateway account and enter a positive withdrawal amount.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('finance/withdraws'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gateway_account_id: Number(form.gateway_account_id),
          amount: Number(form.amount),
          payout_method: form.payout_method,
          payout_details: {
            bank_name: form.bank_name,
            account_title: form.account_title,
            account_number: form.account_number,
            routing_or_branch: form.routing_or_branch,
          },
          receipt_notes: form.receipt_notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Withdrawal request failed');
      toast.success(data.message || 'Withdrawal requested.');
      setForm((prev) => ({ ...prev, amount: '', receipt_notes: '' }));
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance")} {'•'} {t("Balance & Withdraws")}</span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{t("Balance Withdraw")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Review settled balances across configured gateway accounts and submit institutional balance withdrawal requests.")}</p>
        </div>
        <Link href={tenantUrl('/officer/finance-withdraw-transactions')} className="self-start px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200">
          {t("Withdraw Transactions")}{" →"}</Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {Object.entries(balancesByCurrency).map(([curr, bal]: [string, any]) => (
          <React.Fragment key={curr}>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-[11px] uppercase font-semibold text-slate-400">Available ({curr})</p>
              <p className="text-xl font-bold text-primary mt-1 font-mono">{curr} {Number(bal.available || 0).toFixed(2)}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-[11px] uppercase font-semibold text-slate-400">Pending Withdraws ({curr})</p>
              <p className="text-xl font-bold text-secondary mt-1 font-mono">{curr} {Number(bal.pending || 0).toFixed(2)}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-[11px] uppercase font-semibold text-slate-400">Total Withdrawn ({curr})</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white mt-1 font-mono">{curr} {Number(bal.withdrawn || 0).toFixed(2)}</p>
            </div>
          </React.Fragment>
        ))}
        {Object.keys(balancesByCurrency).length === 0 && !loading && (
          <div className="sm:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 text-xs text-slate-500 text-center">
            {t("No payment gateway accounts configured yet. Add a gateway under View Payments → Payment Gateways.")}</div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Submit Withdrawal Request")}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Source Gateway Account")}{" *"}</label>
            <select value={form.gateway_account_id} onChange={(e) => handleSelectAccount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required>
              <option value="">{t("Select Account")}</option>
              {accounts.map((a) => (<option key={a.id} value={a.id}>{a.account_name} ({a.gateway_code} {'•'} {t("Avail")}{":"}{' '}{a.currency} {Number(a.available_balance || 0).toFixed(2)})</option>))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Withdrawal Amount")}{' '}{selectedAccount ? `(${selectedAccount.currency})` : ''} *</label>
            <input type="number" min="1" step="0.01" max={selectedAccount ? Number(selectedAccount.available_balance || 0) : undefined} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Payout Destination Method")}{" *"}</label>
            <select value={form.payout_method} onChange={(e) => setForm({ ...form, payout_method: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
              <option value="bank_transfer">Bank Transfer (NPSB / BEFTN / RTGS)</option>
              <option value="mfs_settlement">MFS Settlement (bKash / Nagad Merchant)</option>
              <option value="wire_transfer">{t("International Wire / Stripe Payout")}</option>
            </select>
          </div>
          <input type="text" placeholder={t("Bank / MFS Provider Name")} value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
          <input type="text" placeholder={t("Account Title / Beneficiary *")} value={form.account_title} onChange={(e) => setForm({ ...form, account_title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          <input type="text" placeholder={t("Account / Wallet No *")} value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          <input type="text" placeholder={t("Branch / Routing / SWIFT (optional)")} value={form.routing_or_branch} onChange={(e) => setForm({ ...form, routing_or_branch: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
          <input type="text" placeholder={t("Notes / Reference (optional)")} value={form.receipt_notes} onChange={(e) => setForm({ ...form, receipt_notes: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
        </div>

        <button type="submit" disabled={submitting || !selectedAccount || Number(selectedAccount.available_balance || 0) <= 0} className="px-5 py-2.5 min-w-[160px] flex items-center justify-center rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
          {submitting ? <div className="loader loader-sm loader-white" /> : 'Request Balance Withdraw'}
        </button>
      </form>
    </div>
  );
}

