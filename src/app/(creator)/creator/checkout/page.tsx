'use client';

import { Suspense, useState, useEffect, useContext } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
import {
  PAYSTATION_CATALOG_CURRENCIES,
  getCurrencySymbol,
  getPackageMonthlyRate,
  normalizePaystationCurrency,
} from 'src/lib/paystation/currencies';
import { creatorFetch } from 'src/app/(creator)/creator/api';

function formatStorageLimit(mb: number) {
  if (!mb || mb <= 0) return '5 GB';
  if (mb >= 1024) {
    const gb = mb / 1024;
    return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(1)} GB`;
  }
  return `${mb} MB`;
}

function CheckoutContent() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const context = useContext<any>(Context) || {};
  const contextCurrency = context.currency;
  const setContextCurrency = context.setCurrency;
  const [availableCurrencies, setAvailableCurrencies] = useState<any[]>(
    PAYSTATION_CATALOG_CURRENCIES
  );

  const [creator, setCreator] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [wishlistPackages, setWishlistPackages] = useState<any[]>([]);
  const [loadingWishlist, setLoadingWishlist] = useState<boolean>(true);
  const [selectedPkgId, setSelectedPkgId] = useState<number | null>(null);
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [savedCurrency, setSavedCurrency] = useState<string>('BDT');

  const [promoInput, setPromoInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<any>(null);
  const [validatingPromo, setValidatingPromo] = useState<boolean>(false);
  const [promoMessage, setPromoMessage] = useState<string>('');
  const [promoError, setPromoError] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [merchantConfigured, setMerchantConfigured] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const status = sp.get('status') || '';
      const errMsg = sp.get('error') || sp.get('message') || '';
      if (status === 'failed') {
        setError(
          errMsg || 'Payment verification failed. Please review your order and try again.'
        );
      } else if (status === 'cancelled') {
        setError('Payment session was cancelled before completion.');
      } else if (status === 'error' && errMsg) {
        setError(errMsg);
      }
    }
  }, []);

  useEffect(() => {
    let initialCurr = contextCurrency
      ? normalizePaystationCurrency(contextCurrency, 'BDT')
      : 'BDT';
    try {
      if (typeof window !== 'undefined' && !contextCurrency) {
        const stored = localStorage.getItem('preferred_currency');
        if (stored) initialCurr = normalizePaystationCurrency(stored, 'BDT');
      }
    } catch {}
    setSavedCurrency(initialCurr);
  }, [contextCurrency]);

  useEffect(() => {
    creatorFetch('currencies')
      .then(({ data }) => {
        if (data?.success && Array.isArray(data.currencies) && data.currencies.length > 0) {
          setAvailableCurrencies(data.currencies);
          setSavedCurrency((prev) => {
            const exists = data.currencies.some(
              (c: any) => String(c.code).toUpperCase() === prev
            );
            return exists ? prev : String(data.currencies[0].code || 'BDT').toUpperCase();
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    async function initCheckout() {
      setCheckingAuth(true);
      try {
        const { data: authData } = await creatorFetch('auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'me' }),
        });
        if (authData?.success && authData.creator) {
          setCreator(authData.creator);

          try {
            const [wishRes, payMetaRes] = await Promise.all([
              creatorFetch(`wishlist?creatorId=${authData.creator.id}`),
              creatorFetch(`payments?creatorId=${authData.creator.id}`),
            ]);
            const wishData = wishRes.data;
            const payMeta = payMetaRes.data || {};
            if (typeof payMeta.merchantConfigured === 'boolean') {
              setMerchantConfigured(payMeta.merchantConfigured);
            }
            if (
              wishData?.success &&
              Array.isArray(wishData.wishlists) &&
              wishData.wishlists.length > 0
            ) {
              setWishlistPackages(wishData.wishlists);
              setSelectedPkgId(Number(wishData.wishlists[0].package_id));
            } else if (wishData?.success && wishData.wishlist) {
              setWishlistPackages([wishData.wishlist]);
              setSelectedPkgId(Number(wishData.wishlist.package_id));
            } else {
              setWishlistPackages([]);
              setSelectedPkgId(null);
            }
          } catch {
            setWishlistPackages([]);
          }
        } else {
          setCreator(null);
        }
      } catch {
        setCreator(null);
      } finally {
        setCheckingAuth(false);
        setLoadingWishlist(false);
      }
    }
    initCheckout();
  }, []);

  const handleCurrencyChange = (curr: string) => {
    const normalized = normalizePaystationCurrency(curr, 'BDT');
    setSavedCurrency(normalized);
    if (typeof setContextCurrency === 'function') {
      setContextCurrency(normalized);
    }
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('preferred_currency', normalized);
      }
    } catch {}
  };

  const activeCurrency = savedCurrency || 'BDT';
  const currencySymbol = getCurrencySymbol(activeCurrency);

  const selectedPkg =
    wishlistPackages.find((p: any) => Number(p.package_id || p.id) === selectedPkgId) ||
    (wishlistPackages.length > 0 ? wishlistPackages[0] : null);

  const isTrialPkg =
    Boolean(selectedPkg?.is_trial) ||
    (selectedPkg ? Number(selectedPkg.bdt_per_month ?? -1) === 0 : false);
  const trialDays = Number(selectedPkg?.trial_days || 14);
  const trialAlreadyUsed = Boolean(creator?.has_used_trial);
  const isYearly = !isTrialPkg && billingCycle === 'YEARLY';
  const monthlyRate = isTrialPkg ? 0 : getPackageMonthlyRate(selectedPkg, activeCurrency);
  const currencyUnconfiguredForPlan = Boolean(selectedPkg && !isTrialPkg && monthlyRate <= 0);
  const baseAmount = Number((isYearly ? monthlyRate * 12 : monthlyRate).toFixed(2));

  const discountPercentage = appliedPromo
    ? Number(appliedPromo.discount_percentage || 0)
    : 0;
  const discountAmount = appliedPromo
    ? Number(((baseAmount * discountPercentage) / 100).toFixed(2))
    : 0;
  const finalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
  const isZeroBalance = isTrialPkg || (!currencyUnconfiguredForPlan && finalAmount <= 0);

  const applyCode = async (rawCode: string) => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) {
      setPromoError('Please enter a promo code.');
      setPromoMessage('');
      return;
    }

    if (appliedPromo) {
      setPromoError('A promo code is already applied. Remove it first to apply another.');
      return;
    }

    setValidatingPromo(true);
    setPromoError('');
    setPromoMessage('');

    try {
      const { data } = await creatorFetch('promos/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          creatorId: creator?.id || null,
          packageId: selectedPkgId,
          billingCycle: billingCycle.toLowerCase(),
          currency: activeCurrency,
        }),
      });

      if (data?.success && data.promo) {
        setAppliedPromo(data.promo);
        setPromoInput(data.promo.code);
        setPromoMessage(
          data.message ||
            `${data.promo.code} applied (${data.promo.discount_percentage}% off).`
        );
        setPromoError('');
      } else {
        setPromoError(data?.error || 'Invalid or expired promo code.');
        setAppliedPromo(null);
      }
    } catch {
      setPromoError('Network error while validating promo code.');
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleApplyPromo = async () => {
    await applyCode(promoInput);
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoMessage('');
    setPromoError('');
  };

  const handleContinueToPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creator) {
      router.push(`/creator/login?redirect=${encodeURIComponent('/creator/checkout')}`);
      return;
    }
    if (!selectedPkg) {
      setError('No saved package selected.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { data } = await creatorFetch('payments/paystation/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: creator.id,
          packageId: Number(selectedPkg.package_id || selectedPkg.id),
          billingCycle: isTrialPkg ? 'trial' : billingCycle.toLowerCase(),
          currency: activeCurrency,
          promoCode: appliedPromo?.code || null,
          createOnly: !isZeroBalance,
        }),
      });

      if (typeof data?.merchantConfigured === 'boolean') {
        setMerchantConfigured(data.merchantConfigured);
      }
      if (data?.success && (data.activated || data.settled) && data.redirectUrl) {
        router.push(data.redirectUrl);
        return;
      }
      if (data?.success && data.paymentId) {
        router.push(`/creator/${creator.id}/payments/${data.paymentId}/pay`);
        return;
      } else {
        setError(data?.error || 'Failed to create invoice. Please try again.');
      }
    } catch {
      setError('Network error creating checkout invoice.');
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth || loadingWishlist) {
    return <LoadingScreen fullScreen={false} size="sm" label="Loading checkout..." />;
  }

  return (
    <div className="min-h-screen bg-bg-subtle text-fg text-xs flex flex-col">
      {/* Top Studio Bar matching CreatorNavbar */}
      <nav className="w-full glass border-b border-border px-4 sm:px-6 h-12 sticky top-0 z-30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={creator?.id ? `/creator/${creator.id}` : '/packages'}
            className="text-sm font-semibold tracking-tight text-fg hover:text-primary transition-colors"
          >
            {t('Studio')}
          </Link>
          <span className="text-fg-subtle">/</span>
          <span className="text-xs font-medium text-fg-muted">{t('Checkout')}</span>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/packages" className="magic-btn-secondary px-2.5 py-1 text-xs">
            {t('Browse Packages')}
          </Link>
          {creator?.id && (
            <Link
              href={`/creator/${creator.id}`}
              className="magic-btn-primary px-2.5 py-1 text-xs"
            >
              {t('Creator Panel')}
            </Link>
          )}
        </div>
      </nav>

      <main className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
        {!creator ? (
          <div className="magic-card p-6 max-w-md mx-auto mt-8 text-center space-y-4">
            <div className="space-y-1">
              <h1 className="text-base font-semibold tracking-tight text-fg">
                {t('Sign In to Continue')}
              </h1>
              <p className="text-xs text-fg-muted leading-relaxed">
                {t(
                  'Sign in with your creator account to review your saved plan and complete checkout.'
                )}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                href={`/creator/login?redirect=${encodeURIComponent('/creator/checkout')}`}
                className="magic-btn-primary w-full py-2 px-4 text-xs"
              >
                {t('Sign In to Creator Studio')}
                {' →'}
              </Link>
              <Link
                href="/creator/register"
                className="magic-btn-secondary w-full py-2 px-4 text-xs"
              >
                {t('Create Account')}
              </Link>
            </div>
          </div>
        ) : wishlistPackages.length === 0 ? (
          <div className="space-y-4">
            <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-base font-semibold tracking-tight text-fg">
                  {t('Plan Checkout')}
                </h1>
                <p className="text-fg-muted text-xs mt-0.5">
                  {t('Select an institutional package to start your subscription.')}
                </p>
              </div>
              <Link
                href={`/creator/${creator.id}/payments`}
                className="magic-btn-secondary px-3 py-1.5 text-xs self-start sm:self-auto"
              >
                {t('View Invoices')}
              </Link>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">
                {error}
              </div>
            )}

            <div className="magic-card p-8 text-center space-y-3">
              <h2 className="text-sm font-semibold text-fg">
                {t('No Package Selected Yet')}
              </h2>
              <p className="text-xs text-fg-muted max-w-md mx-auto leading-relaxed">
                {t(
                  'Your saved plan selection is empty. Browse our subscription packages and add a plan to your wishlist to proceed with checkout.'
                )}
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <Link href="/packages" className="magic-btn-primary px-4 py-2 text-xs">
                  {t('Browse Packages')}
                  {' →'}
                </Link>
                <Link
                  href={`/creator/${creator.id}`}
                  className="magic-btn-secondary px-4 py-2 text-xs"
                >
                  {t('Back to Panel')}
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleContinueToPay} className="space-y-4">
            {/* Page Header */}
            <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base font-semibold tracking-tight text-fg">
                    {t('Subscription Checkout')}
                  </h1>
                  <span
                    className={`text-[10px] ${
                      isZeroBalance || merchantConfigured
                        ? 'magic-pill-secondary'
                        : 'magic-pill-primary'
                    }`}
                  >
                    {isTrialPkg
                      ? `${trialDays}-Day Free Trial`
                      : isZeroBalance
                      ? 'Free Activation'
                      : merchantConfigured
                      ? 'Online Payment Ready'
                      : 'Support Assisted Settlement'}
                  </span>
                </div>
                <p className="text-fg-muted text-xs mt-0.5">
                  {t(
                    'Review your selected plan, choose billing cycle and currency, and proceed to payment.'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link href="/packages" className="magic-btn-secondary px-3 py-1.5 text-xs">
                  {t('Change Plan')}
                </Link>
                <Link
                  href={`/creator/${creator.id}/payments`}
                  className="magic-btn-secondary px-3 py-1.5 text-xs"
                >
                  {t('Past Invoices')}
                </Link>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
              {/* Left 2 Columns: Plan Details, Billing Cycle, Currency, Promo */}
              <div className="lg:col-span-2 space-y-4">
                {/* Selected Plan Card */}
                <div className="magic-card p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-border pb-2.5">
                    <h2 className="text-sm font-semibold text-fg">
                      {t('Selected Package')}
                    </h2>
                    <span className="magic-pill text-[10px]">
                      {t('1 Website Slot Included')}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {wishlistPackages.map((pkg: any) => {
                      const pkgIdNumber = Number(pkg.package_id || pkg.id);
                      const isSelected = selectedPkgId === pkgIdNumber;
                      const itemIsTrial =
                        Boolean(pkg.is_trial) || Number(pkg.bdt_per_month ?? -1) === 0;
                      const itemMonthly = itemIsTrial
                        ? 0
                        : getPackageMonthlyRate(pkg, activeCurrency);
                      const itemPrice = isYearly ? itemMonthly * 12 : itemMonthly;

                      return (
                        <label
                          key={pkgIdNumber}
                          className={`block p-3.5 rounded-lg border cursor-pointer transition-colors ${
                            isSelected
                              ? 'border-primary bg-primary-soft/30'
                              : 'border-border hover:bg-surface-hover'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              {wishlistPackages.length > 1 && (
                                <input
                                  type="radio"
                                  name="wishlistSelection"
                                  checked={isSelected}
                                  onChange={() => setSelectedPkgId(pkgIdNumber)}
                                  className="mt-0.5 cursor-pointer accent-primary"
                                />
                              )}
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-fg">
                                    {pkg.name}
                                  </span>
                                  {pkg.is_popular && (
                                    <span className="magic-pill-primary text-[10px]">
                                      {t('Popular')}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-fg-muted">
                                  {pkg.tagline ||
                                    pkg.description ||
                                    'Institutional multi-tenant SaaS workspace'}
                                </p>
                              </div>
                            </div>

                            <div className="sm:text-right font-mono shrink-0 tabular-nums">
                              <span className="text-sm font-semibold text-fg">
                                {currencySymbol}
                                {itemPrice.toLocaleString()} {activeCurrency}
                              </span>
                              <span className="block text-[10px] text-fg-muted">
                                {t('per')}{' '}
                                {isYearly ? 'year (12 months)' : 'month (30 days)'}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 mt-3 border-t border-border text-[11px]">
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                                {t('Students')}
                              </span>
                              <span className="font-mono font-medium text-fg tabular-nums">
                                {Number(pkg.max_students ?? 0).toLocaleString()} {t('Max')}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                                {t('Teachers')}
                              </span>
                              <span className="font-mono font-medium text-fg tabular-nums">
                                {Number(pkg.max_teachers ?? 0).toLocaleString()} {t('Max')}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                                {t('Staff')}
                              </span>
                              <span className="font-mono font-medium text-fg tabular-nums">
                                {Number(pkg.max_staff ?? 0).toLocaleString()} {t('Max')}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                                {t('Officers')}
                              </span>
                              <span className="font-mono font-medium text-fg tabular-nums">
                                {Number(pkg.max_officers ?? 10).toLocaleString()}{' '}
                                {t('Max')}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                                {t('Storage')}
                              </span>
                              <span className="font-mono font-medium text-fg tabular-nums">
                                {formatStorageLimit(Number(pkg.max_storage_mb ?? 5120))}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Billing Cycle & Currency */}
                <div className="magic-card p-4 space-y-4">
                  <div className="border-b border-border pb-2.5">
                    <h2 className="text-sm font-semibold text-fg">
                      {t('Billing Preferences')}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-fg-muted">
                        {t('Billing Cycle')}
                      </label>
                      {isTrialPkg ? (
                        <div className="p-2.5 rounded-lg border border-primary bg-primary-soft/30 text-fg font-semibold">
                          <span className="block text-xs">
                            {trialDays}-{t('Day Free Trial')}
                          </span>
                          <span className="block text-[10px] text-fg-muted mt-0.5 font-normal">
                            {t('One-time trial period · upgrade to a paid plan afterward')}
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setBillingCycle('MONTHLY')}
                            className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                              billingCycle === 'MONTHLY'
                                ? 'border-primary bg-primary-soft text-fg font-semibold'
                                : 'border-border bg-surface text-fg-muted hover:bg-surface-hover'
                            }`}
                          >
                            <span className="block text-xs">{t('Monthly')}</span>
                            <span className="block text-[10px] text-fg-muted mt-0.5 font-normal">
                              {t('30 Days Term')}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setBillingCycle('YEARLY')}
                            className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                              billingCycle === 'YEARLY'
                                ? 'border-primary bg-primary-soft text-fg font-semibold'
                                : 'border-border bg-surface text-fg-muted hover:bg-surface-hover'
                            }`}
                          >
                            <span className="block text-xs">{t('Yearly')}</span>
                            <span className="block text-[10px] text-fg-muted mt-0.5 font-normal">
                              {t('365 Days Term')}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-fg-muted">
                        {t('Billing Currency')}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {availableCurrencies.map((c: any) => {
                          const code = String(c.code || 'BDT').toUpperCase();
                          const active = activeCurrency === code;
                          return (
                            <button
                              key={code}
                              type="button"
                              onClick={() => handleCurrencyChange(code)}
                              className={`px-2.5 py-2 rounded-md border text-[11px] font-mono cursor-pointer transition-colors ${
                                active
                                  ? 'border-primary bg-primary text-light font-semibold'
                                  : 'border-border bg-surface text-fg hover:bg-surface-hover'
                              }`}
                            >
                              {code} ({c.symbol || getCurrencySymbol(code)})
                            </button>
                          );
                        })}
                      </div>
                      {currencyUnconfiguredForPlan && (
                        <p className="text-[11px] text-primary font-medium pt-1">
                          {t('This plan does not have a rate configured in')}{' '}
                          {activeCurrency}. {t('Please choose another currency.')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Promo Code */}
                <div className="magic-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-border pb-2.5">
                    <h2 className="text-sm font-semibold text-fg">{t('Promo Code')}</h2>
                    {appliedPromo && (
                      <span className="magic-pill-secondary text-[10px]">
                        {appliedPromo.discount_percentage}
                        {'% '}
                        {t('Discount Applied')}
                      </span>
                    )}
                  </div>

                  {!appliedPromo ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          aria-label={t('Promo code')}
                          placeholder={t('Enter promo code (optional)')}
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value);
                            setPromoError('');
                          }}
                          className="input-style flex-1 font-mono uppercase text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          disabled={validatingPromo || !promoInput.trim()}
                          className="magic-btn-primary px-3.5 py-1.5 text-xs cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {validatingPromo ? 'Checking...' : 'Apply Code'}
                        </button>
                      </div>
                      {promoError && (
                        <p className="text-[11px] font-medium text-primary">{promoError}</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-secondary-soft border border-secondary-border text-fg">
                      <div>
                        <span className="font-mono font-semibold">{appliedPromo.code}</span>
                        <span className="text-[11px] text-secondary block">
                          {appliedPromo.name} ({appliedPromo.discount_percentage}
                          {'% '}
                          {t('off')}
                          {')'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                      >
                        {t('Remove')}
                      </button>
                    </div>
                  )}

                  {promoMessage && !promoError && (
                    <p className="text-[11px] font-medium text-secondary">{promoMessage}</p>
                  )}
                </div>
              </div>

              {/* Right Column: Order Summary & Checkout Action */}
              <div className="magic-card p-4 space-y-4">
                <div className="border-b border-border pb-2.5">
                  <h2 className="text-sm font-semibold text-fg">{t('Order Summary')}</h2>
                  <p className="text-[11px] text-fg-muted">
                    {t('Invoice preview before payment')}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-bg-subtle border border-border space-y-2">
                  <div className="flex justify-between text-fg-muted">
                    <span>{t('Account')}</span>
                    <span className="font-medium text-fg truncate max-w-[160px]">
                      {creator.email}
                    </span>
                  </div>
                  <div className="flex justify-between text-fg-muted">
                    <span>{t('Package')}</span>
                    <span className="font-medium text-fg">
                      {selectedPkg?.name || 'Standard'}
                    </span>
                  </div>
                  <div className="flex justify-between text-fg-muted">
                    <span>{t('Term')}</span>
                    <span className="font-medium text-fg capitalize">
                      {isTrialPkg
                        ? `${trialDays}-Day Free Trial`
                        : isYearly
                        ? 'Yearly (365 days)'
                        : 'Monthly (30 days)'}
                    </span>
                  </div>
                  <div className="flex justify-between text-fg-muted">
                    <span>{t('Subtotal')}</span>
                    <span className="font-mono font-medium text-fg tabular-nums">
                      {currencySymbol}
                      {baseAmount.toLocaleString()} {activeCurrency}
                    </span>
                  </div>

                  {appliedPromo && discountAmount > 0 && (
                    <div className="flex justify-between text-secondary">
                      <span>Discount ({appliedPromo.discount_percentage}%)</span>
                      <span className="font-mono font-medium tabular-nums">
                        -{currencySymbol}
                        {discountAmount.toLocaleString()} {activeCurrency}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-border pt-2 flex justify-between items-baseline font-semibold text-fg">
                    <span>{t('Total Payable')}</span>
                    <span className="text-base font-mono tabular-nums">
                      {currencySymbol}
                      {finalAmount.toLocaleString()} {activeCurrency}
                    </span>
                  </div>
                </div>

                {isTrialPkg && trialAlreadyUsed ? (
                  <div className="p-3.5 rounded-lg bg-primary-soft border border-primary-border space-y-2">
                    <p className="text-[11px] font-medium text-primary leading-relaxed">
                      {t(
                        'Your one-time free trial has already been used. Please choose a paid plan to upgrade your workspace.'
                      )}
                    </p>
                    <Link
                      href="/packages"
                      className="magic-btn-primary w-full py-2 px-4 text-xs"
                    >
                      {t('Browse Paid Packages')}
                    </Link>
                  </div>
                ) : isZeroBalance ? (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="magic-btn-primary w-full py-2.5 px-4 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {loading
                        ? t('Activating...')
                        : isTrialPkg
                        ? t('Activate {{days}}-Day Free Trial →', { days: trialDays })
                        : t('Activate Free Plan Now →')}
                    </button>
                    <p className="text-[11px] text-fg-muted text-center leading-relaxed">
                      {t(
                        'Instant activation with zero payment due. Limited to one trial per creator account.'
                      )}
                    </p>
                  </div>
                ) : !merchantConfigured ? (
                  <div className="p-3.5 rounded-lg bg-primary-soft border border-primary-border space-y-2.5">
                    <div className="space-y-1">
                      <h3 className="text-xs font-semibold text-fg">
                        {t('Online Merchant Not Set Up')}
                      </h3>
                      <p className="text-[11px] text-fg-muted leading-relaxed">
                        {t(
                          'Direct online gateway checkout is currently offline. Save your invoice and contact the Support Panel so our team can assist with payment and activation.'
                        )}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="submit"
                        disabled={loading || currencyUnconfiguredForPlan}
                        className="magic-btn-primary w-full py-2 px-4 text-xs cursor-pointer disabled:opacity-50"
                      >
                        {loading
                          ? 'Creating Invoice...'
                          : 'Generate Invoice & View Support Details →'}
                      </button>
                      <Link
                        href={`/creator/${creator.id}/tickets?subject=${encodeURIComponent(
                          `Subscription Payment Inquiry - ${selectedPkg?.name || 'Package'}`
                        )}`}
                        className="magic-btn-secondary w-full py-2 px-4 text-xs"
                      >
                        {t('Contact Support Panel Directly')}
                        {' →'}
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={loading || currencyUnconfiguredForPlan}
                      className="magic-btn-primary w-full py-2.5 px-4 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {loading ? 'Preparing Checkout...' : 'Proceed to Payment →'}
                    </button>
                    <p className="text-[11px] text-fg-muted text-center leading-relaxed">
                      {t(
                        'Supports bKash, Nagad, Rocket, Visa, Mastercard, and Internet Banking.'
                      )}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

export default function CreatorCheckoutPage() {
  return (
    <Suspense
      fallback={<LoadingScreen fullScreen={false} size="sm" label="Loading checkout..." />}
    >
      <CheckoutContent />
    </Suspense>
  );
}
