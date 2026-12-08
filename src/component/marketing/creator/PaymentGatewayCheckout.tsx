'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function PaymentGatewayCheckout({
  creatorId,
  paymentId,
  onSuccess,
  onClose,
}: any) {
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(creatorId && paymentId));
  const [paying, setPaying] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [paymentSuccess, setPaymentSuccess] = useState<boolean>(false);
  const [confirmedTxnId, setConfirmedTxnId] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    if (!creatorId || !paymentId) {
      return;
    }

    fetch(`/api/marketing/creator/payments?id=${paymentId}&creatorId=${creatorId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success && data.payment) {
          setPayment(data.payment);
          if (data.payment.status === 'successful' || data.payment.status === 'COMPLETED') {
            setPaymentSuccess(true);
            setConfirmedTxnId(data.payment.transaction_id || '');
            if (onSuccess) onSuccess(data.payment);
          }
        } else {
          setError(data.error || 'Invoice record not found.');
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setError('Network error fetching payment invoice.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [creatorId, paymentId, onSuccess]);

  const handlePayOnlineSslcommerz = async () => {
    if (!payment) return;
    setPaying(true);
    setError('');

    try {
      const res = await fetch('/api/payment/sslcommerz/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: Number(creatorId),
          paymentId: Number(payment.id),
          purchaseId: payment.purchase_id ? Number(payment.purchase_id) : null,
        }),
      });

      const data = await res.json();
      if (data.success && data.gatewayUrl) {
        window.location.href = data.gatewayUrl;
      } else {
        setError(data.error || 'Failed to initiate SSLCommerz payment gateway. Please try again.');
        setPaying(false);
      }
    } catch {
      setError('Network error connecting to SSLCommerz.');
      setPaying(false);
    }
  };

  if (loading) {
    return <LoadingScreen fullScreen={false} size="sm" label="Loading SSLCommerz checkout..." />;
  }

  if (paymentSuccess) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded p-4 space-y-3 text-xs">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-emerald-900">Invoice Completed</h3>
          <p className="text-emerald-700">
            This invoice has been verified and settled. Your subscription duration is active.
          </p>
        </div>

        {confirmedTxnId && (
          <div className="p-2.5 rounded bg-white border border-emerald-200 font-mono">
            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Transaction Ref</span>
            <span className="text-slate-900 font-semibold">{confirmedTxnId}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Link
            href={`/creator/${creatorId}/payments/${paymentId}`}
            className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-medium transition-colors"
          >
            View Receipt
          </Link>
          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50 font-medium cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </div>
    );
  }

  const isYearly = String(payment?.billing_interval || payment?.billing_cycle || '').toLowerCase() === 'yearly';
  const displayAmount = Number(payment?.amount || 0);
  const displayCurrency = String(payment?.currency || 'BDT').toUpperCase();
  const currencySymbols: Record<string, string> = {
    BDT: '৳',
    USD: '$',
    EUR: '€',
    GBP: '£',
    AUD: 'A$',
    CAD: 'C$',
  };
  const currencySymbol = currencySymbols[displayCurrency] || '';

  return (
    <div className="space-y-3 text-xs text-slate-800">
      {error && (
        <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Package</span>
          <div className="font-semibold text-slate-900 truncate">
            {payment?.package_name || 'Standard Package'}
          </div>
          <div className="text-[10px] text-slate-500 capitalize">{isYearly ? 'Yearly (365d)' : 'Monthly (30d)'}</div>
        </div>

        <div className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Invoice Reference</span>
          <div className="font-mono font-semibold text-slate-900">
            #{payment?.id} {payment?.purchase_id ? `(Order #${payment.purchase_id})` : ''}
          </div>
          <div className="text-[10px] text-slate-500 truncate">{payment?.creator_email || `Creator #${creatorId}`}</div>
        </div>

        <div className="p-2.5 rounded bg-slate-50 border border-slate-200 space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Total Payable</span>
          <div className="font-mono font-semibold text-slate-900 text-sm">
            {currencySymbol}{displayAmount.toLocaleString()} {displayCurrency}
          </div>
          <div className="text-[10px] text-slate-500">SSLCommerz Gateway</div>
        </div>
      </div>

      <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-900">Supported Methods</span>
          <div className="flex flex-wrap gap-1.5">
            {['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard', 'Net Banking'].map((m) => (
              <span key={m} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 text-[10px] font-medium">
                {m}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-200">
          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={handlePayOnlineSslcommerz}
            disabled={paying}
            className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50"
          >
            {paying ? 'Redirecting to SSLCommerz...' : 'Proceed to SSLCommerz →'}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-500">
        For offline bank deposit verification, share Payment ID <span className="font-mono font-semibold text-slate-800">#{payment?.id}</span> with platform support.
      </p>
    </div>
  );
}
