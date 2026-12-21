'use client';

import { use, useState, useEffect } from 'react';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
import {
  PAYSTATION_CATALOG_CURRENCIES,
  getCurrencySymbol,
  getPackageMonthlyRate,
  normalizePaystationCurrency,
} from 'src/lib/paystation/currencies';
import { getAddonPackageRate } from 'src/lib/packages/packageSnapshot';

export default function CreatorPaymentPayPage({ params }: any) {
  const { t } = useTranslation('common');
  const resolvedParams = params && typeof params.then === 'function' ? use(params) : params;
  const creatorId = resolvedParams?.id;
  const paymentId = resolvedParams?.paymentId;

  const [payment, setPayment] = useState<any>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<string>('BDT');
  const [allowedCurrencies, setAllowedCurrencies] = useState<string[]>(
    PAYSTATION_CATALOG_CURRENCIES.map((c) => c.code)
  );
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
      fetch(`/api/creator/payments?id=${paymentId}&creatorId=${creatorId}`)
        .then((res) => res.json())
        .then((data) => {
          if (!isMounted) return;
          if (typeof data.merchantConfigured === 'boolean') {
            setMerchantConfigured(data.merchantConfigured);
          }
          if (Array.isArray(data.allowedCurrencies) && data.allowedCurrencies.length > 0) {
            setAllowedCurrencies(data.allowedCurrencies.map((c: any) => String(c).toUpperCase()));
          }
          if (data.success && data.payment) {
            setPayment(data.payment);
            setSelectedCurrency(normalizePaystationCurrency(data.payment.currency, 'BDT'));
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
      const res = await fetch('/api/creator/payments/paystation/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentId: payment.id,
          creatorId: payment.creator_id,
          currency: selectedCurrency,
        }),
      });

      const data = await res.json();
      if (typeof data.merchantConfigured === 'boolean') {
        setMerchantConfigured(data.merchantConfigured);
      }
      if (data.success && (data.activated || data.settled) && data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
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
      <div className="w-full space-y-4 text-xs text-fg">
        <div className="magic-card p-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold tracking-tight text-fg">{t("Invoice Checkout")}</h1>
            <p className="text-fg-muted text-xs mt-0.5">{t("Unable to load invoice record.")}</p>
          </div>
          <Link href={`/creator/${creatorId}/payments`} className="magic-btn-secondary text-xs">
            {"← "}{t("Back to Invoices")}
          </Link>
        </div>

        <div className="p-4 rounded-xl bg-primary-soft border border-primary-border text-primary font-medium">
          {error || 'Invoice record not found.'}
        </div>
      </div>
    );
  }

  const isAlreadyPaid = ['successful', 'completed', 'paid'].includes(String(payment.status || '').toLowerCase());
  const isTrialOrder = Boolean(payment.is_trial) || String(payment.billing_cycle || '').toLowerCase() === 'trial';
  const storedCurrency = normalizePaystationCurrency(payment.currency, 'BDT');
  const invoiceItems: any[] = Array.isArray(payment.items) ? payment.items : [];
  const addonItemsList = invoiceItems.filter((it) => it?.item_type === 'addon');
  const supportsMultiCurrencySwitch = !isAlreadyPaid && !isTrialOrder && (Boolean(payment.package_id) || addonItemsList.length > 0);
  const currency = supportsMultiCurrencySwitch ? selectedCurrency : storedCurrency;
  const symbol = getCurrencySymbol(currency);

  let baseAmount = Number(payment.base_amount || payment.amount || 0);
  let discountAmount = Number(payment.discount_amount || 0);
  let totalAmount = Number(payment.amount || 0);
  let currencyRateMissing = false;

  if (supportsMultiCurrencySwitch && currency !== storedCurrency) {
    let newPkgBase = 0;
    if (payment.package_id) {
      const monthlyRate = getPackageMonthlyRate(payment, currency);
      if (monthlyRate <= 0) {
        currencyRateMissing = true;
      } else {
        const isYearly = String(payment.billing_interval || payment.billing_cycle || '').toLowerCase() === 'yearly';
        newPkgBase = Number((isYearly ? monthlyRate * 12 : monthlyRate).toFixed(2));
      }
    }
    let newAddonsBase = 0;
    for (const aItem of addonItemsList) {
      const unit = getAddonPackageRate(aItem, currency);
      if (unit <= 0) {
        currencyRateMissing = true;
      } else {
        newAddonsBase += Number((unit * Math.max(1, Number(aItem.quantity || 1))).toFixed(2));
      }
    }
    if (!currencyRateMissing) {
      baseAmount = Number((newPkgBase + newAddonsBase).toFixed(2));
      const origBase = Number(payment.base_amount || 0);
      const origDisc = Number(payment.discount_amount || 0);
      const discRatio = origBase > 0 && origDisc > 0 ? Math.min(1, origDisc / origBase) : 0;
      discountAmount = Number((baseAmount * discRatio).toFixed(2));
      totalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
    }
  }

  return (
    <div className="w-full space-y-5 text-xs text-fg">
      {/* Header Bar */}
      <div className="magic-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 magic-grid-bg">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold tracking-tight text-fg tabular-nums">
              {t("Settle Invoice #")}{payment.invoice_no || payment.id}
            </h1>
            <span
              className={`magic-pill !text-[10px] !py-0.5 uppercase ${
                isAlreadyPaid ? 'magic-pill-secondary' : 'magic-pill-primary'
              }`}
            >
              {payment.status || 'unpaid'}
            </span>
          </div>
          <p className="text-fg-muted text-xs mt-0.5">
            {t("Complete your subscription payment securely online or review your invoice details.")}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link href={`/creator/${creatorId}/payments/${paymentId}`} className="magic-btn-secondary text-xs">
            {t("View Invoice")}
          </Link>
          <Link href={`/creator/${creatorId}/payments`} className="magic-btn-secondary text-xs">
            {t("All Invoices")}
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-primary-soft border border-primary-border text-primary font-medium">
          {error}
        </div>
      )}

      {/* Invoice Summary Metric Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="magic-card p-3.5">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block mb-1">{t("Total Payable")}</span>
          <div className="text-sm font-bold text-fg font-mono tabular-nums">
            {symbol}{totalAmount.toLocaleString()} {currency}
          </div>
          <span className="text-[10px] text-fg-muted tabular-nums">{t("Invoice #")}{payment.id}</span>
        </div>

        <div className="magic-card p-3.5">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block mb-1">{t("Package Plan")}</span>
          <div className="text-sm font-bold text-fg truncate">
            {payment.package_name || 'SaaS Subscription'}
          </div>
          <span className="text-[10px] text-fg-muted">{t("Included tier")}</span>
        </div>

        <div className="magic-card p-3.5">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block mb-1">{t("Billing Cycle")}</span>
          <div className="text-sm font-bold text-fg capitalize">
            {payment.billing_interval || payment.billing_cycle || 'Monthly'}
          </div>
          <span className="text-[10px] text-fg-muted">{t("Renewal term")}</span>
        </div>

        <div className="magic-card p-3.5">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block mb-1">{t("Transaction Ref")}</span>
          <div className="text-sm font-bold text-fg font-mono tabular-nums truncate">
            {payment.transaction_id || `PAY-${payment.id}`}
          </div>
          <span className="text-[10px] text-fg-muted">{t("Gateway reference")}</span>
        </div>
      </div>

      {/* Main Payment Card & Sidebar Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 magic-card p-5 space-y-4">
          <div className="border-b border-border pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-fg">{t("Online Payment Gateway")}</h2>
              <p className="text-[11px] text-fg-muted">
                {t("Instant automated verification and subscription activation after payment.")}
              </p>
            </div>
            <span className="magic-pill font-mono text-[10px] self-start sm:self-auto">
              {t("Online Pay")}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard', 'Net Banking'].map((method) => (
              <span key={method} className="magic-pill !text-[11px] !text-fg">
                {method}
              </span>
            ))}
          </div>

          {supportsMultiCurrencySwitch && allowedCurrencies.length > 1 && (
            <div className="p-3.5 rounded-xl bg-surface-muted border border-border space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-fg">{t("Pay With Currency")}</span>
                <span className="text-[10px] font-mono tabular-nums text-fg-muted">{currency} ({symbol})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allowedCurrencies.map((code) => {
                  const active = currency === code;
                  const pkgMissing = Boolean(payment.package_id) && getPackageMonthlyRate(payment, code) <= 0;
                  const addonMissing = addonItemsList.some((aItem) => getAddonPackageRate(aItem, code) <= 0);
                  const disabled = code !== storedCurrency && (pkgMissing || addonMissing);
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={disabled || initiating}
                      onClick={() => {
                        setError('');
                        setSelectedCurrency(code);
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-mono tabular-nums transition-colors ${
                        active
                          ? 'bg-primary border-primary text-light font-semibold cursor-pointer'
                          : disabled
                          ? 'bg-surface-muted border-border text-fg-subtle opacity-60 cursor-not-allowed'
                          : 'bg-surface border-border text-fg hover:bg-surface-hover cursor-pointer'
                      }`}
                    >
                      {code} ({getCurrencySymbol(code)})
                    </button>
                  );
                })}
              </div>
              {currencyRateMissing && (
                <p className="text-[11px] text-primary font-medium">
                  {t("This plan has no rate configured in")} {currency}. {t("Please choose another currency.")}
                </p>
              )}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-surface-muted border border-border space-y-1.5">
            {Array.isArray(payment.items) && payment.items.length > 0 && (
              <div className="space-y-1 border-b border-border pb-2 mb-2">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-fg-subtle block">
                  {t("Order Items")}
                </span>
                {payment.items.map((item: any, idx: number) => (
                  <div key={item.id || idx} className="flex justify-between text-[11px] text-fg">
                    <span>
                      {item.name || (item.item_type === 'addon' ? 'Add-On Pack' : 'Package')}{' '}
                      {Number(item.quantity || 1) > 1 ? `×${item.quantity}` : ''}
                    </span>
                    <span className="font-mono tabular-nums text-fg-muted">
                      {getCurrencySymbol(storedCurrency)}
                      {Number(item.subtotal ?? item.unit_price ?? 0).toLocaleString()} {storedCurrency}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-between text-fg-muted">
              <span>{t("Subtotal")}</span>
              <span className="font-mono tabular-nums text-fg font-medium">
                {symbol}{baseAmount.toLocaleString()} {currency}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-secondary">
                <span>{t("Promo Discount")}</span>
                <span className="font-mono tabular-nums font-medium">
                  -{symbol}{discountAmount.toLocaleString()} {currency}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 font-semibold text-fg">
              <span>{t("Total Payable")}</span>
              <span className="font-mono tabular-nums text-primary">
                {symbol}{totalAmount.toLocaleString()} {currency}
              </span>
            </div>
          </div>

          {isAlreadyPaid ? (
            <div className="p-4 rounded-xl bg-secondary-soft border border-secondary-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-secondary">{t("Invoice Paid & Verified")}</p>
                <p className="text-[11px] text-fg-muted">
                  {t("This invoice has already been settled and your subscription is active.")}
                </p>
              </div>
              <Link
                href={`/creator/${creatorId}/payments/${paymentId}`}
                className="px-3.5 py-2 rounded-md bg-secondary hover:bg-secondary-dark text-light font-medium text-center transition-colors shrink-0"
              >
                {t("View Official Receipt")}{" →"}
              </Link>
            </div>
          ) : totalAmount <= 0 ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-fg-muted">
                {t("Zero-balance invoice. Activate immediately without online gateway payment.")}
              </p>
              <button
                type="button"
                onClick={handlePayPaystation}
                disabled={initiating}
                className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50 shrink-0"
              >
                {initiating ? t('Activating...') : t('Activate Free Plan Now →')}
              </button>
            </div>
          ) : !merchantConfigured ? (
            <div className="p-4 rounded-xl bg-primary-soft border border-primary-border space-y-3">
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-fg">
                  {t("Merchant Gateway Not Configured — Contact Support Panel")}
                </h3>
                <p className="text-[11px] text-fg-muted leading-relaxed">
                  {t("Online payment merchant processing is not active on this server yet. Please contact the Support Panel and share Invoice Ref")}{' '}
                  <strong className="font-mono tabular-nums text-fg">#{payment.invoice_no || payment.id}</strong> {"("}{t("Payment ID")}{' '}
                  <strong className="font-mono tabular-nums text-fg">#{payment.id}</strong>) so our team can assist you with payment verification and activation.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-primary-border">
                <span className="text-[11px] font-mono tabular-nums text-fg-muted">
                  {t("Amount Due")}{":"}{' '}{symbol}{totalAmount.toLocaleString()} {currency}
                </span>
                <Link
                  href={`/creator/${creatorId}/tickets?subject=${encodeURIComponent(`Payment Settlement Request - Invoice #${payment.invoice_no || payment.id}`)}`}
                  className="magic-btn-primary text-xs shrink-0"
                >
                  {t("Open Support Ticket")}{" →"}
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-fg-muted">
                {t("You will be redirected to the payment page to authorize your payment and return automatically.")}
              </p>
              <button
                type="button"
                onClick={handlePayPaystation}
                disabled={initiating || currencyRateMissing}
                className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50 shrink-0 tabular-nums"
              >
                {initiating ? 'Connecting to Payment Gateway...' : `Pay ${symbol}${totalAmount.toLocaleString()} ${currency} Online →`}
              </button>
            </div>
          )}
        </div>

        <div className="magic-card p-5 space-y-3">
          <div className="border-b border-border pb-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-fg">{t("Account & Settlement Info")}</h2>
            <p className="text-[11px] text-fg-muted">{t("Billing account and manual verification details.")}</p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-lg bg-surface-muted border border-border space-y-0.5">
              <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t("Billed To")}</span>
              <div className="font-medium text-fg">{payment.creator_name || `Creator #${creatorId}`}</div>
              <div className="text-[11px] text-fg-muted truncate">{payment.creator_email || '—'}</div>
            </div>

            <div className="p-3 rounded-lg bg-surface-muted border border-border space-y-1.5">
              <div className="flex justify-between text-fg-muted">
                <span>{t("Payment ID")}{":"}</span>
                <span className="font-mono tabular-nums font-semibold text-fg">#{payment.id}</span>
              </div>
              {payment.purchase_id && (
                <div className="flex justify-between text-fg-muted">
                  <span>{t("Order ID")}{":"}</span>
                  <span className="font-mono tabular-nums text-fg">#{payment.purchase_id}</span>
                </div>
              )}
              <div className="flex justify-between text-fg-muted">
                <span>{t("Method")}{":"}</span>
                <span className="font-mono uppercase text-fg">
                  {String(payment.payment_method || '').toLowerCase() === 'paystation' ? 'PayStation Online' : (payment.payment_method || 'PayStation Online')}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-fg-muted leading-relaxed pt-1">
              {t("For direct bank transfer or manual developer settlement, share Payment ID")}{' '}
              <strong className="font-mono tabular-nums text-fg">#{payment.id}</strong> {t("with platform support.")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
