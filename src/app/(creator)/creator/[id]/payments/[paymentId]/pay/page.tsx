'use client';

import { use, useState, useEffect } from 'react';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function CreatorPaymentPayPage({ params }: any) {
  const resolvedParams = params && typeof params.then === 'function' ? use(params) : params;
  const creatorId = resolvedParams?.id;
  const paymentId = resolvedParams?.paymentId;

  const [payment, setPayment] = useState<any>(null);
  const [merchantConfigured, setMerchantConfigured] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [initiating, setInitiating] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const st = sp.get('status') || '';
      const errParam = sp.get('error') || sp.get('message') || '';
      if (st === 'failed') {
        setError(errParam || 'Payment was not completed. Your purchase remains unpaid and you can retry below.');
      } else if (st === 'cancelled') {
        setError('Payment session was cancelled before completion. Your purchase remains unpaid and you can retry anytime.');
      }
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (creatorId && paymentId) {
      fetch(`/api/marketing/creator/payments?id=${paymentId}&creatorId=${creatorId}`)
        .then((res) => res.json())
        .then((data) => {
          if (!isMounted) return;
          if (typeof data.merchantConfigured === 'boolean') {
            setMerchantConfigured(data.merchantConfigured);
          }
          if (data.success && data.payment) {
            setPayment(data.payment);
          } else {
            setError(data.error || 'Invoice not found.');
          }
        })
        .catch(() => {
          if (!isMounted) return;
          setError('Failed to load invoice details.');
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    } else {
      setTimeout(() => setLoading(false), 0);
    }
    return () => {
      isMounted = false;
    };
  }, [creatorId, paymentId]);

  const handlePayPaystation = async () => {
    if (!payment) return;
    setInitiating(true);
    setError('');

    try {
      const res = await fetch('/api/payment/paystation/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentId: payment.id,
          creatorId: payment.creator_id,
        }),
      });

      const data = await res.json();
      if (typeof data.merchantConfigured === 'boolean') {
        setMerchantConfigured(data.merchantConfigured);
      }
      if (data.success && data.gatewayUrl) {
        window.location.href = data.gatewayUrl;
        return;
      } else {
        setError(data.error || 'Failed to initiate online payment session.');
      }
    } catch {
      setError('Network error connecting to payment gateway.');
    } finally {
      setInitiating(false);
    }
  };

  if (loading) {
    return <LoadingScreen fullScreen={false} size="sm" label="Loading payment checkout..." />;
  }

  if (!payment) {
    return (
      <div className="w-full space-y-4 text-xs text-slate-800">
        <div className="bg-white border border-slate-200 rounded p-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Invoice Checkout</h1>
            <p className="text-slate-500 text-xs mt-0.5">Unable to load invoice record.</p>
          </div>
          <Link
            href={`/creator/${creatorId}/payments`}
            className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
          >
            &larr; Back to Invoices
          </Link>
        </div>

        <div className="p-4 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
          {error || 'Invoice record not found.'}
        </div>
      </div>
    );
  }

  const isAlreadyPaid = ['successful', 'completed', 'paid'].includes(String(payment.status || '').toLowerCase());
  const isFailedOrCancelled = ['failed', 'cancelled'].includes(String(payment.status || '').toLowerCase());
  const currency = String(payment.currency || 'BDT').toUpperCase();
  const currencySymbols: Record<string, string> = {
    BDT: '৳',
    USD: '$',
    EUR: '€',
    GBP: '£',
    AUD: 'A$',
    CAD: 'C$',
  };
  const symbol = currencySymbols[currency] || '';
  const totalAmount = Number(payment.amount || 0);
  const baseAmount = Number(payment.base_amount || totalAmount);
  const discountAmount = Number(payment.discount_amount || 0);

  return (
    <div className="w-full space-y-4 text-xs text-slate-800">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900">
              Settle Invoice #{payment.invoice_no || payment.id}
            </h1>
            <span
              className={`text-[9px] font-medium px-1.5 py-0.2 rounded border uppercase ${
                isAlreadyPaid
                  ? 'bg-primary/10 text-primary border-primary/20'
                  : isFailedOrCancelled
                  ? 'bg-secondary/10 text-secondary border-secondary/30'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {payment.status || 'unpaid'}
            </span>
          </div>
          <p className="text-slate-500 text-xs mt-0.5">
            Complete your subscription payment securely online or review your invoice details.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/creator/${creatorId}/payments/${paymentId}`}
            className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
          >
            View Invoice
          </Link>
          <Link
            href={`/creator/${creatorId}/payments`}
            className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
          >
            All Invoices
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
          {error}
        </div>
      )}

      {/* Invoice Summary Metric Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">Total Payable</span>
          <div className="text-sm font-semibold text-slate-900 font-mono">
            {symbol}{totalAmount.toLocaleString()} {currency}
          </div>
          <span className="text-[10px] text-slate-500">Invoice #{payment.id}</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">Package Plan</span>
          <div className="text-sm font-semibold text-slate-900 truncate">
            {payment.package_name || 'SaaS Subscription'}
          </div>
          <span className="text-[10px] text-slate-500">Included tier</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">Billing Cycle</span>
          <div className="text-sm font-semibold text-slate-900 capitalize">
            {payment.billing_interval || payment.billing_cycle || 'Monthly'}
          </div>
          <span className="text-[10px] text-slate-500">Renewal term</span>
        </div>

        <div className="bg-white border border-slate-200 rounded p-3">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">Transaction Ref</span>
          <div className="text-sm font-semibold text-slate-900 font-mono truncate">
            {payment.transaction_id || `PAY-${payment.id}`}
          </div>
          <span className="text-[10px] text-slate-500">Gateway reference</span>
        </div>
      </div>

      {/* Main Payment Card & Sidebar Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded p-4 space-y-4">
          <div className="border-b border-slate-100 pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Online Payment Gateway</h2>
              <p className="text-[11px] text-slate-500">
                Instant automated verification and subscription activation after payment.
              </p>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-mono font-medium self-start sm:self-auto">
              Online Pay
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard', 'Net Banking'].map((method) => (
              <span
                key={method}
                className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-medium"
              >
                {method}
              </span>
            ))}
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200/80 space-y-1.5">
            <div className="flex justify-between text-slate-600">
              <span>Package Subtotal</span>
              <span className="font-mono text-slate-900 font-medium">
                {symbol}{baseAmount.toLocaleString()} {currency}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-primary">
                <span>Promo Discount</span>
                <span className="font-mono font-medium">
                  -{symbol}{discountAmount.toLocaleString()} {currency}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900">
              <span>Total Payable</span>
              <span className="font-mono">
                {symbol}{totalAmount.toLocaleString()} {currency}
              </span>
            </div>
          </div>

          {isAlreadyPaid ? (
            <div className="p-4 rounded bg-primary/5 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-primary">Invoice Paid &amp; Verified</p>
                <p className="text-[11px] text-slate-600">
                  This invoice has already been settled and your subscription is active.
                </p>
              </div>
              <Link
                href={`/creator/${creatorId}/payments/${paymentId}`}
                className="px-3 py-1.5 rounded bg-primary hover:bg-primary/90 text-white font-medium text-center transition-colors shrink-0"
              >
                View Official Receipt &rarr;
              </Link>
            </div>
          ) : !merchantConfigured ? (
            <div className="p-4 rounded bg-secondary/5 border border-secondary/30 space-y-3">
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-slate-900">
                  Merchant Gateway Not Configured — Contact Support Panel
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Online payment merchant processing is not active on this server yet. Please contact the Support Panel and share Invoice Ref <strong className="font-mono text-slate-900">#{payment.invoice_no || payment.id}</strong> (Payment ID <strong className="font-mono text-slate-900">#{payment.id}</strong>) so our team can assist you with payment verification and activation.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-secondary/20">
                <span className="text-[11px] font-mono text-slate-600">
                  Amount Due: {symbol}{totalAmount.toLocaleString()} {currency}
                </span>
                <Link
                  href={`/creator/${creatorId}/tickets?subject=${encodeURIComponent(`Payment Settlement Request - Invoice #${payment.invoice_no || payment.id}`)}`}
                  className="px-4 py-2 rounded bg-primary hover:bg-primary/90 text-white font-medium text-xs transition-colors shrink-0"
                >
                  Open Support Ticket &rarr;
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-500">
                You will be redirected to the payment page to authorize your payment and return automatically.
              </p>
              <button
                type="button"
                onClick={handlePayPaystation}
                disabled={initiating}
                className="px-4 py-2 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {initiating ? 'Connecting to Payment Gateway...' : 'Pay Online Now →'}
              </button>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">Account &amp; Settlement Info</h2>
            <p className="text-[11px] text-slate-500">Billing account and manual verification details.</p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded bg-slate-50 border border-slate-200/80 space-y-0.5">
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Billed To</span>
              <div className="font-medium text-slate-900">{payment.creator_name || `Creator #${creatorId}`}</div>
              <div className="text-[11px] text-slate-500 truncate">{payment.creator_email || '—'}</div>
            </div>

            <div className="p-2.5 rounded bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="flex justify-between text-slate-600">
                <span>Payment ID:</span>
                <span className="font-mono font-semibold text-slate-900">#{payment.id}</span>
              </div>
              {payment.purchase_id && (
                <div className="flex justify-between text-slate-600">
                  <span>Order ID:</span>
                  <span className="font-mono text-slate-800">#{payment.purchase_id}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Method:</span>
                <span className="font-mono uppercase text-slate-800">
                  {['sslcommerz', 'paystation'].includes(String(payment.payment_method || '').toLowerCase()) ? 'PayStation Online' : (payment.payment_method || 'PayStation Online')}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
              For direct bank transfer or manual developer settlement, share Payment ID <strong className="font-mono text-slate-800">#{payment.id}</strong> with platform support.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
