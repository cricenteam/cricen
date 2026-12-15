'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useCreator } from '../layout';
import Link from 'next/link';
import { printSubscriptionReceipt } from 'src/lib/receipts/subscription_receipt';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
function PaymentsContent() {
  const { t } = useTranslation('common');
    const { creator, payments = [], stats = {}, refetch } = useCreator();
    const searchParams = useSearchParams();
    const orderPlaced = searchParams.get('orderPlaced');
    const highlightedPaymentId = searchParams.get('paymentId');
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [actionError, setActionError] = useState<string>('');
    const handleDeleteUnpaidInvoice = async (paymentId: number) => {
        setDeletingId(paymentId);
        setActionError('');
        try {
            const res = await fetch(`/api/marketing/creator/payments?id=${paymentId}`, {
                method: 'DELETE',
            });
            const json = await res.json();
            if (json.success) {
                setConfirmDeleteId(null);
                if (refetch)
                    await refetch();
            }
            else {
                setActionError(json.error || 'Failed to delete unpaid invoice.');
            }
        }
        catch {
            setActionError('Network error while deleting invoice.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const { spentUsd, spentBdt } = payments.reduce((acc: any, p: any) => {
        if (['successful', 'completed'].includes(p.status?.toLowerCase())) {
            const amt = Number(p.amount || 0);
            const curr = (p.currency || (p.payment_method === 'BKASH' ? 'BDT' : 'USD')).toUpperCase();
            if (curr === 'BDT') {
                acc.spentBdt += amt;
            }
            else {
                acc.spentUsd += amt;
            }
        }
        return acc;
    }, { spentUsd: 0, spentBdt: 0 });
    const filtered = payments.filter((p: any) => {
        if (!searchTerm.trim())
            return true;
        const q = searchTerm.toLowerCase();
        return (p.transaction_id?.toLowerCase().includes(q) ||
            p.package_name?.toLowerCase().includes(q) ||
            p.payment_method?.toLowerCase().includes(q) ||
            p.status?.toLowerCase().includes(q));
    });
    const unpaidCount = payments.filter((p: any) => !['successful', 'completed', 'paid'].includes(String(p.status || '').toLowerCase())).length;
    return (<div className="w-full space-y-4 text-xs text-slate-800">
      <div className="bg-white border border-slate-200 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-slate-900">
            {t("Billing & Invoices")}</h1>
          <p className="text-slate-500 text-xs">
            {t("Review transaction receipts, payment statuses, and printable invoices.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/packages" className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors">
            {t("Upgrade Plan")}</Link>
        </div>
      </div>

      {orderPlaced && (<div className="p-3 rounded bg-primary/10 border border-primary/25 text-primary font-medium">
          {t("Order placed successfully. Complete your payment below to activate.")}</div>)}
      {actionError && (<div className="p-3 rounded bg-secondary/10 border border-secondary/25 text-secondary font-medium">
          {actionError}
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Total Settled")}</span>
          {spentUsd > 0 && spentBdt > 0 ? (<div className="text-sm font-semibold text-slate-900 font-mono space-y-0.5">
              <div>${spentUsd.toFixed(2)} {t("USD")}</div>
              <div className="text-xs text-slate-600 font-medium">৳{spentBdt.toLocaleString()} {t("BDT")}</div>
            </div>) : spentBdt > 0 ? (<div className="text-sm font-semibold text-slate-900 font-mono">
              ৳{spentBdt.toLocaleString()} {t("BDT")}</div>) : (<div className="text-sm font-semibold text-slate-900 font-mono">
              ${spentUsd.toFixed(2)} {t("USD")}</div>)}
          <span className="text-[10px] text-slate-500">{t("Lifetime payments")}</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Total Transactions")}</span>
          <div className="text-sm font-semibold text-slate-900 font-mono">{payments.length}</div>
          <span className="text-[10px] text-slate-500">{t("Issued records")}</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3 col-span-2 sm:col-span-1">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Pending Invoices")}</span>
          <div className="text-sm font-semibold text-slate-900 font-mono">{unpaidCount}</div>
          <span className="text-[10px] text-slate-500">{unpaidCount === 0 ? 'All settled' : 'Requires attention'}</span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Payment History ({filtered.length})
          </h2>
          <input type="text" aria-label={t("Search payment history")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full sm:w-60 bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
        </div>

        {filtered.length === 0 ? (<div className="py-8 text-center text-slate-400">
            {t("No payment invoices match your search.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[10px] uppercase font-semibold">
                  <th className="pb-2">{t("Invoice ID")}</th>
                  <th className="pb-2">{t("Package")}</th>
                  <th className="pb-2">{t("Amount")}</th>
                  <th className="pb-2">{t("Gateway")}</th>
                  <th className="pb-2">{t("Status")}</th>
                  <th className="pb-2">{t("Date")}</th>
                  <th className="pb-2 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal text-slate-700">
                {filtered.map((p: any) => {
                const isSuccessful = ['successful', 'completed', 'paid'].includes(p.status?.toLowerCase());
                const isPending = !isSuccessful;
                const gatewayLabel = ['sslcommerz', 'paystation'].includes(String(p.payment_method || '').toLowerCase())
                    ? 'PayStation Online'
                    : (p.payment_method || 'PayStation Online');
                return (<tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-mono text-slate-900 font-medium">
                        {p.transaction_id || p.id}
                      </td>
                      <td className="py-2.5 font-medium text-slate-900">
                        {p.package_name || 'Standard Tier'}
                      </td>
                      <td className="py-2.5 font-mono font-medium text-slate-900">
                        {(() => {
                        const curr = String(p.currency || 'BDT').toUpperCase();
                        const syms: Record<string, string> = { BDT: '৳', USD: '$', EUR: '€', GBP: '£', AUD: 'A$', CAD: 'C$' };
                        const sym = syms[curr] || '';
                        return `${sym}${Number(p.amount || 0).toLocaleString()} `;
                    })()}
                        <span className="text-[10px] text-slate-500">{p.currency || 'BDT'}</span>
                      </td>
                      <td className="py-2.5 text-slate-600">
                        {gatewayLabel}
                      </td>
                      <td className="py-2.5">
                        <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border uppercase ${isSuccessful
                        ? 'bg-primary/10 text-primary border-primary/25'
                        : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                          {isSuccessful ? 'paid' : 'unpaid'}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500 font-mono text-[11px]">
                        {p.payment_date || p.created_at
                        ? new Date(p.payment_date || p.created_at).toLocaleDateString()
                        : '—'}
                      </td>
                      <td className="py-2.5 text-right space-x-2.5 whitespace-nowrap">
                        {isPending && (<Link href={`/creator/${creator?.id}/payments/${p.id}/pay`} className="text-primary hover:underline font-semibold">
                            {t("Pay Now")}</Link>)}
                        <Link href={`/creator/${creator?.id}/payments/${p.id}`} className="text-slate-800 hover:text-primary hover:underline font-medium">
                          {t("View Receipt")}</Link>
                        <button type="button" onClick={() => {
                        printSubscriptionReceipt(p, creator, {
                            id: p.package_id,
                            name: p.package_name,
                            max_websites: p.max_websites,
                            max_teachers: p.max_teachers,
                            max_students: p.max_students,
                            max_storage_mb: p.max_storage_mb,
                            billing_interval: p.billing_interval,
                        }, {
                            id: p.purchase_id,
                            purchase_code: p.purchase_code,
                            period_start: p.period_start,
                            period_end: p.period_end,
                        });
                    }} className="text-primary hover:text-primary hover:underline font-medium cursor-pointer">
                          {t("Print")}</button>
                        {isPending && (confirmDeleteId === Number(p.id) ? (<span className="inline-flex items-center gap-1 ml-1">
                            <button type="button" disabled={deletingId === Number(p.id)} onClick={() => handleDeleteUnpaidInvoice(Number(p.id))} className="px-2 py-0.5 rounded bg-secondary hover:bg-secondary text-white text-[10px] font-medium cursor-pointer disabled:opacity-50">
                              {deletingId === Number(p.id) ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-1.5 py-0.5 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 text-[10px] cursor-pointer">
                              {t("Cancel")}</button>
                          </span>) : (<button type="button" onClick={() => setConfirmDeleteId(Number(p.id))} className="text-secondary hover:underline font-medium cursor-pointer">
                            {t("Delete")}</button>))}
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>
    </div>);
}
export default function CreatorPaymentsPage() {
    return (<Suspense fallback={<LoadingScreen fullScreen={false} label="Loading billing invoices..."/>}>
      <PaymentsContent />
    </Suspense>);
}
