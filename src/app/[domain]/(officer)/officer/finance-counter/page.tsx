'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerFinanceCounterPage() {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [actor, setActor] = useState<any>(null);
  const [dues, setDues] = useState<any[]>([]);
  const [recentCollections, setRecentCollections] = useState<any[]>([]);
  const [lastReceipt, setLastReceipt] = useState<any>(null);

  const loadCounter = useCallback(async (qParam = search, catParam = categoryFilter) => {
    try {
      setLoading(true);
      const qs = new URLSearchParams();
      if (qParam.trim()) qs.set('q', qParam.trim());
      if (catParam !== 'all') qs.set('category', catParam);
      const res = await fetch(getApiEndpoint(`finance/counter?${qs.toString()}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load counter desk');
      setActor(data.actor || null);
      setDues(data.dues || []);
      setRecentCollections(data.recentCollections || []);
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
      const res = await fetch(getApiEndpoint('finance/counter'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: due.category,
          invoice_id: due.payment_id || due.id,
          applicant_id: due.applicant_id || undefined,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{__t("Finance &bull; Manual Counter Collection")}</span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{__t("Counter Payment Desk")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Search pending Education, Exam, Admission, Residence, Course, and Other dues and record verified counter payments with collector tracking.")}</p>
        </div>
        {actor && (
          <div className="px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-xs">
            {__t("Collector")}{":"}{' '}<strong className="text-primary">{actor.name}</strong> ({actor.type})
          </div>
        )}
      </div>

      <form onSubmit={handleSearch} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={__t("Search Student ID, Roll, Applicant No, Learner Email, Invoice No...")} className="sm:col-span-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
            <option value="all">{__t("All Fee Categories")}</option>
            <option value="education_fees">{__t("Education Fees")}</option>
            <option value="exam_fees">{__t("Exam Fees")}</option>
            <option value="admission_fees">{__t("Admission Fees")}</option>
            <option value="residential_fees">{__t("Residence Fees")}</option>
            <option value="course_fees">{__t("Course Fees")}</option>
            <option value="other_fees">{__t("Other Fees")}</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer">
            {__t("Search Pending Dues")}</button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
            <option value="cash">{__t("Counter Cash")}</option>
            <option value="bank_deposit">{__t("Bank Deposit Slip")}</option>
            <option value="manual_mfs">Manual MFS Verification (bKash/Nagad)</option>
            <option value="cheque">{__t("Cheque / Pay Order")}</option>
          </select>
          <input type="text" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder={__t("Slip / Reference No (optional)")} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={__t("Counter remark (optional)")} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
        </div>
      </form>

      {lastReceipt && (
        <div className="p-4 rounded-xl bg-primary/10 border border-primary/30 text-xs space-y-1">
          <p className="font-bold text-primary">
            {__t("Payment Settled: Receipt #")}{lastReceipt.receipt_no} {__t("&bull")}{";"}{' '}{lastReceipt.currency} {Number(lastReceipt.amount || 0).toFixed(2)}
          </p>
          <p className="text-slate-700 dark:text-slate-200">
            {__t("Invoice")}{":"}{' '}<span className="font-mono">{lastReceipt.invoice_ref}</span> {__t("&bull; Transaction")}{":"}{' '}
            <span className="font-mono">{lastReceipt.transaction_id}</span> {__t("&bull; Recorded by")}{' '}{lastReceipt.collected_by?.name} ({lastReceipt.collected_by?.type})
          </p>
        </div>
      )}

      {search.trim() !== '' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Matching Unpaid Dues ({dues.length})</h2>
          {loading ? (
            <div className="py-8 flex justify-center"><div className="loader loader-md" /></div>
          ) : dues.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">{__t("No pending dues match your search.")}</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">{__t("Category")}</th>
                  <th className="py-2 pr-3">{__t("Invoice")}</th>
                  <th className="py-2 pr-3">{__t("Payer")}</th>
                  <th className="py-2 pr-3">{__t("Description")}</th>
                  <th className="py-2 pr-3">{__t("Net Due")}</th>
                  <th className="py-2">{__t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dues.map((d) => {
                  const rowKey = `${d.category}-${d.id}`;
                  return (
                    <tr key={rowKey}>
                      <td className="py-2.5 pr-3 font-semibold text-primary">{d.category_label}</td>
                      <td className="py-2.5 pr-3 font-mono">{d.invoice_no}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{d.payer_name}</p>
                        <p className="text-[11px] text-slate-500">{d.registration_no || d.payer_phone || d.payer_email || ''}</p>
                      </td>
                      <td className="py-2.5 pr-3">{d.title}</td>
                      <td className="py-2.5 pr-3 font-mono font-bold">{d.currency || 'BDT'} {Number(d.net_due || 0).toFixed(2)}</td>
                      <td className="py-2.5">
                        <button type="button" disabled={collectingId === rowKey} onClick={() => handleCollect(d)} className="px-3 py-1.5 min-w-[100px] flex items-center justify-center rounded bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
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

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{__t("Recent Counter Collections Audit Log")}</h2>
        {loading && !search ? (
          <div className="py-8 flex justify-center"><div className="loader loader-md" /></div>
        ) : recentCollections.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">{__t("No counter settlements recorded yet.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{__t("Receipt / Txn")}</th>
                <th className="py-2 pr-3">{__t("Purpose / Invoice")}</th>
                <th className="py-2 pr-3">{__t("Payer")}</th>
                <th className="py-2 pr-3">{__t("Amount")}</th>
                <th className="py-2 pr-3">{__t("Collected By")}</th>
                <th className="py-2">{__t("Date")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentCollections.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-3 font-mono">
                    <p className="font-semibold">{t.counter_receipt_no || 'â€”'}</p>
                    <p className="text-[10px] text-slate-400">{t.transaction_id}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold capitalize">{String(t.purpose || '').replace(/_/g, ' ')}</p>
                    <p className="text-[11px] font-mono text-slate-500">{t.invoice_ref}</p>
                  </td>
                  <td className="py-2.5 pr-3">{t.payer_name}</td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{t.currency} {Number(t.amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3">
                    <span className="font-semibold">{t.collected_by_name || 'Staff'}</span>
                    <span className="block text-[10px] uppercase text-slate-400">{t.collected_by_type || 'staff'} {__t("&bull")}{";"}{' '}{t.collection_channel || t.gateway_code}</span>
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

