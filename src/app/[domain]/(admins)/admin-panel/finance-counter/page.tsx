'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function AdminFinanceCounterPage() {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [gatewayAccountId, setGatewayAccountId] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [actor, setActor] = useState<any>(null);
  const [dues, setDues] = useState<any[]>([]);
  const [recentCollections, setRecentCollections] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [balancesByCurrency, setBalancesByCurrency] = useState<Record<string, any>>({});
  const [websiteCurrency, setWebsiteCurrency] = useState('BDT');
  const [lastReceipt, setLastReceipt] = useState<any>(null);

  const loadCounter = useCallback(async (qParam = search, catParam = categoryFilter) => {
    try {
      setLoading(true);
      const qs = new URLSearchParams();
      if (qParam.trim()) qs.set('q', qParam.trim());
      if (catParam !== 'all') qs.set('category', catParam);
      const res = await fetch(getApiEndpoint(`admin-panel/finance/counter?${qs.toString()}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load counter desk');
      setActor(data.actor || null);
      setDues(data.dues || []);
      setRecentCollections(data.recentCollections || []);
      const accs = data.accounts || [];
      setAccounts(accs);
      setBalancesByCurrency(data.balancesByCurrency || {});
      setWebsiteCurrency(data.websiteCurrency || 'BDT');
      const defCounter = accs.find((a: any) => a.gateway_code === 'cash_counter') || accs[0];
      if (defCounter) {
        setGatewayAccountId((prev) => prev || String(defCounter.id));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, search, categoryFilter]);

  useEffect(() => {
    loadCounter('', 'all');
  }, [getApiEndpoint]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadCounter(search, categoryFilter);
  };

  const handleCollect = async (due: any) => {
    const key = `${due.category}-${due.id}`;
    setCollectingId(key);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/finance/counter'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: due.category,
          invoice_id: due.payment_id || due.id,
          applicant_id: due.applicant_id || undefined,
          gateway_account_id: gatewayAccountId ? Number(gatewayAccountId) : undefined,
          payment_method: paymentMethod,
          reference_no: referenceNo.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Counter collection failed');
      toast.success(`Collected ${data.currency} ${Number(data.amount).toFixed(2)} (${data.receipt_no})`);
      setLastReceipt(data);
      setReferenceNo('');
      setNotes('');
      await loadCounter(search, categoryFilter);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCollectingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{__t("Finance &bull; Manual Counter Collection")}</span>
          <h1 className="text-xl font-bold text-fg mt-0.5">{__t("Counter Payment Desk")}</h1>
          <p className="text-xs text-fg-subtle">
            {__t("Search pending Education, Exam, Admission, Residence, Course, and Other dues and record verified counter payments with collector tracking.")}</p>
        </div>
        {actor && (
          <div className="px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-xs">
            {__t("Collector")}{":"}{' '}<strong className="text-primary">{actor.name}</strong> ({actor.type})
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-primary/30 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{__t("Total Balance")} ({websiteCurrency})</p>
          <p className="text-lg font-bold text-primary mt-1 font-mono tabular-nums">
            {websiteCurrency} {Number(balancesByCurrency[websiteCurrency]?.available || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{__t("Cash Counter Balance")}</p>
          <p className="text-lg font-bold text-fg mt-1 font-mono tabular-nums">
            {websiteCurrency} {Number(balancesByCurrency[websiteCurrency]?.cash_counter_balance || 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle">{__t("Online Withdrawable Balance")}</p>
          <p className="text-lg font-bold text-fg mt-1 font-mono tabular-nums">
            {websiteCurrency} {Number(balancesByCurrency[websiteCurrency]?.online_available || 0).toFixed(2)}
          </p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="bg-surface border border-border rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={__t("Search Student ID, Roll, Applicant No, Learner Email, Invoice No...")} className="sm:col-span-2 px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg" />
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs text-fg">
            <option value="all">{__t("All Fee Categories")}</option>
            <option value="education_fees">{__t("Education Fees")}</option>
            <option value="exam_fees">{__t("Exam Fees")}</option>
            <option value="admission_fees">{__t("Admission Fees")}</option>
            <option value="residential_fees">{__t("Residence Fees")}</option>
            <option value="course_fees">{__t("Course Fees")}</option>
            <option value="other_fees">{__t("Other Fees")}</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold cursor-pointer">
            {__t("Search Pending Dues")}</button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-border">
          <select value={gatewayAccountId} onChange={(e) => setGatewayAccountId(e.target.value)} className="px-3 py-2 rounded-lg border border-border bg-surface text-xs text-fg">
            <option value="">{__t("Auto Cash Counter Fund")}</option>
            {accounts.map((acc: any) => (
              <option key={acc.id} value={acc.id}>
                {acc.account_name} ({acc.gateway_code} • {acc.currency} {Number(acc.available_balance || 0).toFixed(2)})
              </option>
            ))}
          </select>
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="px-3 py-2 rounded-lg border border-border bg-surface text-xs text-fg">
            <option value="cash">{__t("Counter Cash")}</option>
            <option value="bank_deposit">{__t("Bank Deposit Slip")}</option>
            <option value="manual_mfs">Manual MFS Verification (bKash/Nagad)</option>
            <option value="cheque">{__t("Cheque / Pay Order")}</option>
          </select>
          <input type="text" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder={__t("Slip / Reference No (optional)")} className="px-3 py-2 rounded-lg border border-border bg-surface text-xs text-fg" />
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={__t("Counter remark (optional)")} className="px-3 py-2 rounded-lg border border-border bg-surface text-xs text-fg" />
        </div>
      </form>

      {lastReceipt && (
        <div className="p-4 rounded-xl bg-primary/10 border border-primary/30 text-xs space-y-1">
          <p className="font-bold text-primary">
            {__t("Payment Settled: Receipt #")}{lastReceipt.receipt_no} {__t("&bull")}{";"}{' '}{lastReceipt.currency} {Number(lastReceipt.amount || 0).toFixed(2)}
          </p>
          <p className="text-fg-muted text-fg">
            {__t("Invoice")}{":"}{' '}<span className="font-mono">{lastReceipt.invoice_ref}</span> {__t("&bull; Transaction")}{":"}{' '}
            <span className="font-mono">{lastReceipt.transaction_id}</span> {__t("&bull; Recorded by")}{' '}{lastReceipt.collected_by?.name} ({lastReceipt.collected_by?.type})
          </p>
        </div>
      )}

      {search.trim() !== '' && (
        <div className="bg-surface border border-border rounded-xl p-4 overflow-x-auto space-y-3">
          <h2 className="text-sm font-bold text-fg">Matching Unpaid Dues ({dues.length})</h2>
          {loading ? (
            <div className="py-8 flex justify-center"><div className="loader loader-md" /></div>
          ) : dues.length === 0 ? (
            <p className="py-6 text-center text-xs text-fg-subtle">{__t("No pending dues match your search.")}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-fg-subtle">
                  <th className="py-2 pr-3">{__t("Category")}</th>
                  <th className="py-2 pr-3">{__t("Invoice")}</th>
                  <th className="py-2 pr-3">{__t("Payer")}</th>
                  <th className="py-2 pr-3">{__t("Description")}</th>
                  <th className="py-2 pr-3">{__t("Net Due")}</th>
                  <th className="py-2">{__t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {dues.map((d) => {
                  const rowKey = `${d.category}-${d.id}`;
                  return (
                    <tr key={rowKey}>
                      <td className="py-2.5 pr-3 font-semibold text-primary">{d.category_label}</td>
                      <td className="py-2.5 pr-3 font-mono">{d.invoice_no}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-fg">{d.payer_name}</p>
                        <p className="text-[11px] text-fg-subtle">{d.registration_no || d.payer_phone || d.payer_email || ''}</p>
                      </td>
                      <td className="py-2.5 pr-3">{d.title}</td>
                      <td className="py-2.5 pr-3 font-mono font-bold">{d.currency || 'BDT'} {Number(d.net_due || 0).toFixed(2)}</td>
                      <td className="py-2.5">
                        <button type="button" disabled={collectingId === rowKey} onClick={() => handleCollect(d)} className="px-3 py-1.5 min-w-[100px] flex items-center justify-center rounded bg-primary hover:bg-primary-dark disabled:opacity-50 text-light text-xs font-semibold cursor-pointer">
                          {collectingId === rowKey ? <div className="loader loader-sm loader-white" /> : 'Collect Now'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-4 overflow-x-auto space-y-3">
        <h2 className="text-sm font-bold text-fg">{__t("Recent Counter Collections Audit Log")}</h2>
        {loading && !search ? (
          <div className="py-8 flex justify-center"><div className="loader loader-md" /></div>
        ) : recentCollections.length === 0 ? (
          <p className="py-6 text-center text-xs text-fg-subtle">{__t("No counter settlements recorded yet.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-fg-subtle">
                <th className="py-2 pr-3">{__t("Receipt / Txn")}</th>
                <th className="py-2 pr-3">{__t("Purpose / Invoice")}</th>
                <th className="py-2 pr-3">{__t("Payer")}</th>
                <th className="py-2 pr-3">{__t("Amount")}</th>
                <th className="py-2 pr-3">{__t("Collected By")}</th>
                <th className="py-2">{__t("Date")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recentCollections.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-3 font-mono">
                    <p className="font-semibold">{t.counter_receipt_no || '—'}</p>
                    <p className="text-[10px] text-fg-subtle">{t.transaction_id}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold capitalize">{String(t.purpose || '').replace(/_/g, ' ')}</p>
                    <p className="text-[11px] font-mono text-fg-subtle">{t.invoice_ref}</p>
                  </td>
                  <td className="py-2.5 pr-3">{t.payer_name}</td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{t.currency} {Number(t.amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3">
                    <span className="font-semibold">{t.collected_by_name || 'Admin'}</span>
                    <span className="block text-[10px] uppercase text-fg-subtle">{t.collected_by_type || 'admin'} {__t("&bull")}{";"}{' '}{t.collection_channel || t.gateway_code}</span>
                  </td>
                  <td className="py-2.5">{new Date(t.paid_at || t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
