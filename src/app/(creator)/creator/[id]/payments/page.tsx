'use client';
import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useCreator } from '../layout';
import Link from 'next/link';
import { printSubscriptionReceipt } from 'src/lib/receipts/subscription_receipt';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

function PaymentsContent() {
  const { t } = useTranslation('common');
  const { creator, payments = [], refetch } = useCreator();
  const searchParams = useSearchParams();
  const orderPlaced = searchParams.get('orderPlaced');
  const highlightedPaymentId = searchParams.get('paymentId');
  const [searchTerm, setSearchTerm] = useState<any>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string>('');

  const handleDeleteUnpaidInvoice = async (paymentId: number) => {
    setDeletingId(paymentId);
    setActionError('');
    try {
      const res = await fetch(`/api/creator/payments?id=${paymentId}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        setConfirmDeleteId(null);
        if (refetch) await refetch();
      } else {
        setActionError(json.error || 'Failed to delete unpaid invoice.');
      }
    } catch {
      setActionError('Network error while deleting invoice.');
    } finally {
      setDeletingId(null);
    }
  };

  const { spentUsd, spentBdt } = payments.reduce(
    (acc: any, p: any) => {
      if (['successful', 'completed', 'paid'].includes(p.status?.toLowerCase())) {
        const amt = Number(p.amount || 0);
        const curr = (p.currency || (p.payment_method === 'BKASH' ? 'BDT' : 'USD')).toUpperCase();
        if (curr === 'BDT') {
          acc.spentBdt += amt;
        } else {
          acc.spentUsd += amt;
        }
      }
      return acc;
    },
    { spentUsd: 0, spentBdt: 0 }
  );

  const filtered = payments.filter((p: any) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      p.transaction_id?.toLowerCase().includes(q) ||
      p.package_name?.toLowerCase().includes(q) ||
      p.payment_method?.toLowerCase().includes(q) ||
      p.status?.toLowerCase().includes(q)
    );
  });

  const unpaidCount = payments.filter(
    (p: any) => !['successful', 'completed', 'paid'].includes(String(p.status || '').toLowerCase())
  ).length;

  return (
    <div className="w-full space-y-5 text-xs text-fg">
      <div className="magic-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 magic-grid-bg">
        <div className="space-y-1">
          <span className="magic-pill magic-pill-primary uppercase tracking-wider text-[10px]">
            {t("Creator Billing")}
          </span>
          <h1 className="text-lg font-bold tracking-tight text-fg">
            {t("Billing & Invoices")}
          </h1>
          <p className="text-fg-muted text-xs">
            {t("Review transaction receipts, payment statuses, and printable invoices.")}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link href="/packages" className="magic-btn-primary text-xs">
            {t("Upgrade Plan")}
          </Link>
        </div>
      </div>

      {orderPlaced && (
        <div className="p-3.5 rounded-xl bg-secondary-soft border border-secondary-border text-secondary font-medium">
          {t("Order placed successfully. Complete your payment below to activate.")}
        </div>
      )}
      {actionError && (
        <div className="p-3.5 rounded-xl bg-primary-soft border border-primary-border text-primary font-medium">
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="magic-card p-4 space-y-1">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block">
            {t("Total Settled")}
          </span>
          {spentUsd > 0 && spentBdt > 0 ? (
            <div className="text-base font-bold text-fg font-mono tabular-nums space-y-0.5">
              <div>${spentUsd.toFixed(2)} {t("USD")}</div>
              <div className="text-xs text-fg-muted font-medium">৳{spentBdt.toLocaleString()} {t("BDT")}</div>
            </div>
          ) : spentBdt > 0 ? (
            <div className="text-base font-bold text-fg font-mono tabular-nums">
              ৳{spentBdt.toLocaleString()} {t("BDT")}
            </div>
          ) : (
            <div className="text-base font-bold text-fg font-mono tabular-nums">
              ${spentUsd.toFixed(2)} {t("USD")}
            </div>
          )}
          <span className="text-[11px] text-fg-muted block">{t("Lifetime payments")}</span>
        </div>

        <div className="magic-card p-4 space-y-1">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block">
            {t("Total Transactions")}
          </span>
          <div className="text-base font-bold text-fg font-mono tabular-nums">{payments.length}</div>
          <span className="text-[11px] text-fg-muted block">{t("Issued records")}</span>
        </div>

        <div className="magic-card p-4 space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block">
            {t("Pending Invoices")}
          </span>
          <div className="text-base font-bold text-fg font-mono tabular-nums">{unpaidCount}</div>
          <span className="text-[11px] text-fg-muted block">
            {unpaidCount === 0 ? 'All settled' : 'Requires attention'}
          </span>
        </div>
      </div>

      <div className="magic-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
          <h2 className="text-sm font-semibold tracking-tight text-fg tabular-nums">
            Payment History ({filtered.length})
          </h2>
          <input
            type="text"
            aria-label={t("Search payment history")}
            placeholder="Search invoice, package, status..."
            value={searchTerm}
            onChange={(e: any) => setSearchTerm(e.target.value)}
            className="input-style sm:w-64 !py-1.5 !text-xs"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center text-fg-subtle">
            {t("No payment invoices match your search.")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-fg-subtle text-[10px] uppercase tracking-wider font-semibold">
                  <th className="pb-2.5 pr-3">{t("Invoice ID")}</th>
                  <th className="pb-2.5 pr-3">{t("Package")}</th>
                  <th className="pb-2.5 pr-3">{t("Amount")}</th>
                  <th className="pb-2.5 pr-3">{t("Gateway")}</th>
                  <th className="pb-2.5 pr-3">{t("Status")}</th>
                  <th className="pb-2.5 pr-3">{t("Date")}</th>
                  <th className="pb-2.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal text-fg-muted">
                {filtered.map((p: any) => {
                  const isSuccessful = ['successful', 'completed', 'paid'].includes(p.status?.toLowerCase());
                  const isPending = !isSuccessful;
                  const isHighlighted = highlightedPaymentId && String(highlightedPaymentId) === String(p.id);
                  const gatewayLabel = ['sslcommerz', 'paystation'].includes(String(p.payment_method || '').toLowerCase())
                    ? 'PayStation Online'
                    : p.payment_method || 'PayStation Online';

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors hover:bg-surface-hover ${isHighlighted ? 'bg-primary-soft/50' : ''}`}
                    >
                      <td className="py-3 pr-3 font-mono tabular-nums text-fg font-medium">
                        {p.transaction_id || p.id}
                      </td>
                      <td className="py-3 pr-3 font-medium text-fg">
                        {p.package_name || 'Standard Tier'}
                      </td>
                      <td className="py-3 pr-3 font-mono tabular-nums font-medium text-fg">
                        {(() => {
                          const curr = String(p.currency || 'BDT').toUpperCase();
                          const syms: Record<string, string> = { BDT: '৳', USD: '$', EUR: '€', GBP: '£', AUD: 'A$', CAD: 'C$' };
                          const sym = syms[curr] || '';
                          return `${sym}${Number(p.amount || 0).toLocaleString()} `;
                        })()}
                        <span className="text-[10px] text-fg-subtle">{p.currency || 'BDT'}</span>
                      </td>
                      <td className="py-3 pr-3 text-fg-muted">
                        {gatewayLabel}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`magic-pill !text-[10px] !py-0.5 uppercase ${
                            isSuccessful ? 'magic-pill-secondary' : 'magic-pill-primary'
                          }`}
                        >
                          {isSuccessful ? 'paid' : 'unpaid'}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-fg-subtle font-mono tabular-nums text-[11px]">
                        {p.payment_date || p.created_at
                          ? new Date(p.payment_date || p.created_at).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="py-3 text-right space-x-2.5 whitespace-nowrap">
                        {isPending && (
                          <Link
                            href={`/creator/${creator?.id}/payments/${p.id}/pay`}
                            className="text-primary hover:underline font-semibold"
                          >
                            {t("Pay Now")}
                          </Link>
                        )}
                        <Link
                          href={`/creator/${creator?.id}/payments/${p.id}`}
                          className="text-fg hover:text-primary hover:underline font-medium"
                        >
                          {t("View Receipt")}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            printSubscriptionReceipt(
                              p,
                              creator,
                              {
                                id: p.package_id,
                                name: p.package_name,
                                max_websites: p.max_websites,
                                max_teachers: p.max_teachers,
                                max_students: p.max_students,
                                max_storage_mb: p.max_storage_mb,
                                billing_interval: p.billing_interval,
                              },
                              {
                                id: p.purchase_id,
                                purchase_code: p.purchase_code,
                                period_start: p.period_start,
                                period_end: p.period_end,
                              }
                            );
                          }}
                          className="text-secondary hover:underline font-medium cursor-pointer"
                        >
                          {t("Print")}
                        </button>
                        {isPending &&
                          (confirmDeleteId === Number(p.id) ? (
                            <span className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                disabled={deletingId === Number(p.id)}
                                onClick={() => handleDeleteUnpaidInvoice(Number(p.id))}
                                className="px-2 py-0.5 rounded bg-primary hover:bg-primary-dark text-light text-[10px] font-medium cursor-pointer disabled:opacity-50"
                              >
                                {deletingId === Number(p.id) ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-0.5 rounded border border-border text-fg-muted hover:bg-surface-hover text-[10px] cursor-pointer"
                              >
                                {t("Cancel")}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(Number(p.id))}
                              className="text-primary hover:underline font-medium cursor-pointer"
                            >
                              {t("Delete")}
                            </button>
                          ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CreatorPaymentsPage() {
  return (
    <Suspense fallback={<LoadingScreen fullScreen={false} label="Loading billing invoices..." />}>
      <PaymentsContent />
    </Suspense>
  );
}
