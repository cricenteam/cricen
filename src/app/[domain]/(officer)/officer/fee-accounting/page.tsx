'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerFeeAccountingPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [feeHeads, setFeeHeads] = useState<any[]>([]);
  const [structures, setStructures] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [walletSummary, setWalletSummary] = useState<any>({ total_wallets: 0, total_wallet_balance: 0 });
  const [headForm, setHeadForm] = useState({ name: '', code: '', category: 'academic', is_taxable: false });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('staff/panel/fee-accounting'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load fee accounting data');
      setFeeHeads(data.fee_heads || []);
      setStructures(data.fee_structures || []);
      setRefunds(data.refund_requests || []);
      setWalletSummary(data.wallet_summary || { total_wallets: 0, total_wallet_balance: 0 });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateHead = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(getApiEndpoint('staff/panel/fee-accounting'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_head', ...headForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create fee head');
      toast.success(data.message || 'Fee head created.');
      setHeadForm({ name: '', code: '', category: 'academic', is_taxable: false });
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance")} {'•'} {t("Fee Adjustments")}</span>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{t("Fee Heads, Structures & Wallets")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Configure institutional fee heads, chart structures, student wallet balances, and refund requests.")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Fee Heads")}</p>
          <p className="text-xl font-bold text-primary mt-1">{feeHeads.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Active Structures")}</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{structures.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">Student Wallets ({walletSummary.total_wallets})</p>
          <p className="text-xl font-bold text-secondary mt-1">{Number(walletSummary.total_wallet_balance || 0).toFixed(2)}</p>
        </div>
      </div>

      <form onSubmit={handleCreateHead} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Add Fee Head Account")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input type="text" placeholder={t("Fee Head Name *")} value={headForm.name} onChange={(e) => setHeadForm({ ...headForm, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          <input type="text" placeholder={t("Account Code")} value={headForm.code} onChange={(e) => setHeadForm({ ...headForm, code: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white font-mono" />
          <select value={headForm.category} onChange={(e) => setHeadForm({ ...headForm, category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
            <option value="academic">{t("Academic")}</option>
            <option value="admission">{t("Admission")}</option>
            <option value="exam">{t("Exam")}</option>
            <option value="hostel">{t("Hostel")}</option>
            <option value="library">{t("Library")}</option>
            <option value="other">{t("Other")}</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer">
            {t("Create Head")}</button>
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{t("Name")}</th>
                <th className="py-2 pr-3">{t("Code")}</th>
                <th className="py-2 pr-3">{t("Category")}</th>
                <th className="py-2">{t("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {feeHeads.map((h) => (
                <tr key={h.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{h.name}</td>
                  <td className="py-2.5 pr-3 font-mono">{h.code || '—'}</td>
                  <td className="py-2.5 pr-3 capitalize">{h.category}</td>
                  <td className="py-2.5">{h.is_active ? 'Active' : 'Inactive'}</td>
                </tr>
              ))}
              {feeHeads.length === 0 && (
                <tr><td colSpan={4} className="py-6 text-center text-slate-500">{t("No fee heads configured yet. Refund requests queued")}{":"}{' '}{refunds.length}.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

