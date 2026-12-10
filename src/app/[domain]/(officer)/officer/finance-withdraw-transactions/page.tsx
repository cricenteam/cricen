'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

export default function OfficerFinanceWithdrawTransactionsPage() {
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [withdraws, setWithdraws] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [tab, setTab] = useState<'withdraws' | 'ledger'>('withdraws');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [refDraft, setRefDraft] = useState<Record<number, string>>({});

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(getApiEndpoint(`finance/withdraws?${qs.toString()}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load withdraw transactions');
      setWithdraws(data.withdraws || []);
      setLedger(data.ledger || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAction = async (id: number, action: 'approve' | 'mark_processed' | 'reject') => {
    setBusyId(id);
    try {
      const res = await fetch(getApiEndpoint('finance/withdraws'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, transaction_reference: refDraft[id] || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update withdrawal');
      toast.success(data.message || 'Updated.');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">Finance &bull; Balance &amp; Withdraws</span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">Withdraw Transactions &amp; Payout Ledger</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Approve, settle with bank transfer references, or reject withdrawal requests with automatic balance reconciliation.
          </p>
        </div>
        <Link href={tenantUrl('/officer/finance-withdraw')} className="self-start px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold">
          + Request Withdraw
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('withdraws')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${tab === 'withdraws' ? 'bg-primary text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'}`}>
            Withdraw Requests ({withdraws.length})
          </button>
          <button type="button" onClick={() => setTab('ledger')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${tab === 'ledger' ? 'bg-primary text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'}`}>
            Gateway Balance Ledger ({ledger.length})
          </button>
        </div>

        {tab === 'withdraws' && (
          <div className="flex flex-wrap gap-2">
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search withdraw no, ref, requester..." className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white">
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="processed">Processed</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : tab === 'withdraws' ? (
          withdraws.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No withdrawal requests recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">Withdraw No</th>
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 pr-3">Destination</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Requested By</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Settlement Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {withdraws.map((w) => {
                  const pd = w.payout_details || {};
                  const canAct = w.status === 'pending' || w.status === 'approved';
                  return (
                    <tr key={w.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-900 dark:text-white">{w.withdraw_no}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold">{w.account_name}</p>
                        <p className="text-[10px] uppercase text-slate-400">{w.gateway_code}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-[11px]">
                        <p>{pd.account_title || w.payout_method}</p>
                        <p className="text-slate-500">{pd.bank_name ? `${pd.bank_name} â€¢ ` : ''}{pd.account_number || 'â€”'}</p>
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold">{w.currency} {Number(w.amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 pr-3 text-[11px]">
                        <p className="font-semibold">{w.requested_by_name}</p>
                        <p className="text-slate-400 uppercase">{w.requested_by_type}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${w.status === 'processed' ? 'bg-primary/15 text-primary' : w.status === 'rejected' ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                          {w.status}
                        </span>
                      </td>
                      <td className="py-2.5">
                        {canAct ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input type="text" placeholder="Bank Ref" value={refDraft[w.id] || ''} onChange={(e) => setRefDraft((prev) => ({ ...prev, [w.id]: e.target.value }))} className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] text-slate-900 dark:text-white" />
                            {w.status === 'pending' && (
                              <button type="button" disabled={busyId === w.id} onClick={() => handleAction(w.id, 'approve')} className="px-2 py-1 rounded bg-slate-800 dark:bg-slate-700 text-white text-[11px] font-semibold cursor-pointer">
                                Approve
                              </button>
                            )}
                            <button type="button" disabled={busyId === w.id} onClick={() => handleAction(w.id, 'mark_processed')} className="px-2 py-1 rounded bg-primary hover:bg-primary-dark text-white text-[11px] font-semibold cursor-pointer">
                              {busyId === w.id ? <div className="loader loader-sm loader-white" /> : 'Process'}
                            </button>
                            <button type="button" disabled={busyId === w.id} onClick={() => handleAction(w.id, 'reject')} className="px-2 py-1 rounded bg-secondary hover:bg-secondary-dark text-white text-[11px] font-semibold cursor-pointer">
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-400">{w.transaction_reference || w.processed_by_name || 'Closed'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : ledger.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No gateway balance ledger movements recorded yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">Account</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2 pr-3">Balance After</th>
                <th className="py-2 pr-3">Description</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ledger.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 pr-3 font-semibold">{l.account_name || 'Account'}</td>
                  <td className="py-2.5 pr-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${l.entry_type === 'credit' ? 'bg-primary/15 text-primary' : 'bg-secondary/15 text-secondary'}`}>{l.entry_type}</span>
                  </td>
                  <td className="py-2.5 pr-3">{l.category}</td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{l.currency} {Number(l.amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3 font-mono">{l.currency} {Number(l.balance_after || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3">{l.description}</td>
                  <td className="py-2.5">{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

