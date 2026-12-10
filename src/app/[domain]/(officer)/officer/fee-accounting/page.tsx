'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

export default function OfficerFeeAccountingPage() {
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
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">Finance &bull; Fee Adjustments</span>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">Fee Heads, Structures &amp; Wallets</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Configure institutional fee heads, chart structures, student wallet balances, and refund requests.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">Fee Heads</p>
          <p className="text-xl font-bold text-primary mt-1">{feeHeads.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">Active Structures</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{structures.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">Student Wallets ({walletSummary.total_wallets})</p>
          <p className="text-xl font-bold text-secondary mt-1">{Number(walletSummary.total_wallet_balance || 0).toFixed(2)}</p>
        </div>
      </div>

      <form onSubmit={handleCreateHead} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Add Fee Head Account</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input type="text" placeholder="Fee Head Name *" value={headForm.name} onChange={(e) => setHeadForm({ ...headForm, name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          <input type="text" placeholder="Account Code" value={headForm.code} onChange={(e) => setHeadForm({ ...headForm, code: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white font-mono" />
          <select value={headForm.category} onChange={(e) => setHeadForm({ ...headForm, category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
            <option value="academic">Academic</option>
            <option value="admission">Admission</option>
            <option value="exam">Exam</option>
            <option value="hostel">Hostel</option>
            <option value="library">Library</option>
            <option value="other">Other</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer">
            Create Head
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {feeHeads.map((h) => (
                <tr key={h.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{h.name}</td>
                  <td className="py-2.5 pr-3 font-mono">{h.code || 'â€”'}</td>
                  <td className="py-2.5 pr-3 capitalize">{h.category}</td>
                  <td className="py-2.5">{h.is_active ? 'Active' : 'Inactive'}</td>
                </tr>
              ))}
              {feeHeads.length === 0 && (
                <tr><td colSpan={4} className="py-6 text-center text-slate-500">No fee heads configured yet. Refund requests queued: {refunds.length}.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

