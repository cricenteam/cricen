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
  const [availableCurrencies, setAvailableCurrencies] = useState<any[]>(PAYSTATION_CATALOG_CURRENCIES);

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
        setError(errMsg || 'Payment verification failed. Please review your order and try again.');
      } else if (status === 'cancelled') {
        setError('Payment session was cancelled before completion.');
      } else if (status === 'error' && errMsg) {
        setError(errMsg);
      }
    }
  }, []);

  useEffect(() => {
    let initialCurr = contextCurrency ? normalizePaystationCurrency(contextCurrency, 'BDT') : 'BDT';
    try {
      if (typeof window !== 'undefined' && !contextCurrency) {
        const stored = localStorage.getItem('preferred_currency');
        if (stored) initialCurr = normalizePaystationCurrency(stored, 'BDT');
      }
    } catch {}
    setSavedCurrency(initialCurr);
  }, [contextCurrency]);

  useEffect(() => {
    fetch('/api/marketing/currencies')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.currencies) && data.currencies.length > 0) {
          setAvailableCurrencies(data.currencies);
          setSavedCurrency((prev) => {
            const exists = data.currencies.some((c: any) => String(c.code).toUpperCase() === prev);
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
        const authRes = await fetch('/api/marketing/creator/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'me' }),
        });
        const authData = await authRes.json();
        if (authData.success && authData.creator) {
          setCreator(authData.creator);

          try {
            const [wishRes, payMetaRes] = await Promise.all([
              fetch(`/api/marketing/creator/wishlist?creatorId=${authData.creator.id}`),
              fetch(`/api/marketing/creator/payments?creatorId=${authData.creator.id}`),
            ]);
            const wishData = await wishRes.json();
            const payMeta = await payMetaRes.json().catch(() => ({}));
            if (typeof payMeta.merchantConfigured === 'boolean') {
              setMerchantConfigured(payMeta.merchantConfigured);
            }
            if (wishData.success && Array.isArray(wishData.wishlists) && wishData.wishlists.length > 0) {
              setWishlistPackages(wishData.wishlists);
              setSelectedPkgId(Number(wishData.wishlists[0].package_id));
            } else if (wishData.success && wishData.wishlist) {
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

  const isTrialPkg = Boolean(selectedPkg?.is_trial) || (selectedPkg ? Number(selectedPkg.bdt_per_month ?? -1) === 0 : false);
  const trialDays = Number(selectedPkg?.trial_days || 14);
  const trialAlreadyUsed = Boolean(creator?.has_used_trial);
  const isYearly = !isTrialPkg && billingCycle === 'YEARLY';
  const monthlyRate = isTrialPkg ? 0 : getPackageMonthlyRate(selectedPkg, activeCurrency);
  const currencyUnconfiguredForPlan = Boolean(selectedPkg && !isTrialPkg && monthlyRate <= 0);
  const baseAmount = Number((isYearly ? monthlyRate * 12 : monthlyRate).toFixed(2));

  const discountPercentage = appliedPromo ? Number(appliedPromo.discount_percentage || 0) : 0;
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
      const res = await fetch('/api/marketing/creator/promos/validate', {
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

      const data = await res.json();
      if (data.success && data.promo) {
        setAppliedPromo(data.promo);
        setPromoInput(data.promo.code);
        setPromoMessage(data.message || `${data.promo.code} applied (${data.promo.discount_percentage}% off).`);
        setPromoError('');
      } else {
        setPromoError(data.error || 'Invalid or expired promo code.');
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
      const res = await fetch('/api/payment/paystation/initiate', {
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

      const data = await res.json();
      if (typeof data.merchantConfigured === 'boolean') {
        setMerchantConfigured(data.merchantConfigured);
      }
      if (data.success && (data.activated || data.settled) && data.redirectUrl) {
        router.push(data.redirectUrl);
        return;
      }
      if (data.success && data.paymentId) {
        router.push(`/creator/${creator.id}/payments/${data.paymentId}/pay`);
        return;
      } else {
        setError(data.error || 'Failed to create invoice. Please try again.');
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
    <div className="min-h-screen bg-slate-50 text-slate-800 text-xs flex flex-col">
      {/* Top Studio Bar matching CreatorNavbar */}
      <nav className="w-full bg-white border-b border-slate-200 px-4 sm:px-6 h-12 sticky top-0 z-30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={creator?.id ? `/creator/${creator.id}` : '/packages'}
            className="text-sm font-semibold text-slate-900"
          >
            {t("Studio")}</Link>
          <span className="text-slate-300">/</span>
          <span className="text-xs font-medium text-slate-600">{t("Checkout")}</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/packages"
            className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
          >
            {t("Browse Packages")}</Link>
          {creator?.id && (
            <Link
              href={`/creator/${creator.id}`}
              className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors"
            >
              {t("Creator Panel")}</Link>
          )}
        </div>
      </nav>

      <main className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
        {!creator ? (
          <div className="bg-white border border-slate-200 rounded p-6 max-w-md mx-auto mt-8 text-center space-y-4">
            <div className="space-y-1">
              <h1 className="text-base font-semibold text-slate-900">{t("Sign In to Continue")}</h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                {t("Sign in with your creator account to review your saved plan and complete checkout.")}</p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                href={`/creator/login?redirect=${encodeURIComponent('/creator/checkout')}`}
                className="w-full py-2 px-4 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-center transition-colors"
              >
                {t("Sign In to Creator Studio")}{" →"}</Link>
              <Link
                href="/creator/register"
                className="w-full py-2 px-4 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium text-center transition-colors"
              >
                {t("Create Account")}</Link>
            </div>
          </div>
        ) : wishlistPackages.length === 0 ? (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-base font-semibold text-slate-900">{t("Plan Checkout")}</h1>
                <p className="text-slate-500 text-xs mt-0.5">
                  {t("Select an institutional package to start your subscription.")}</p>
              </div>
              <Link
                href={`/creator/${creator.id}/payments`}
                className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium self-start sm:self-auto"
              >
                {t("View Invoices")}</Link>
            </div>

            {error && (
              <div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
                {error}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded p-8 text-center space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">{t("No Package Selected Yet")}</h2>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                {t("Your saved plan selection is empty. Browse our subscription packages and add a plan to your wishlist to proceed with checkout.")}</p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <Link
                  href="/packages"
                  className="px-4 py-2 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors"
                >
                  {t("Browse Packages")}{" →"}</Link>
                <Link
                  href={`/creator/${creator.id}`}
                  className="px-4 py-2 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
                >
                  {t("Back to Panel")}</Link>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleContinueToPay} className="space-y-4">
            {/* Page Header */}
            <div className="bg-white border border-slate-200 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-semibold text-slate-900">
                    {t("Subscription Checkout")}</h1>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                      isZeroBalance || merchantConfigured
                        ? 'bg-primary/10 border-primary/20 text-primary'
                        : 'bg-secondary/10 border-secondary/30 text-secondary'
                    }`}
                  >
                    {isTrialPkg ? `${trialDays}-Day Free Trial` : isZeroBalance ? 'Free Activation' : merchantConfigured ? 'Online Payment Ready' : 'Support Assisted Settlement'}
                  </span>
                </div>
                <p className="text-slate-500 text-xs mt-0.5">
                  {t("Review your selected plan, choose billing cycle and currency, and proceed to payment.")}</p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/packages"
                  className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
                >
                  {t("Change Plan")}</Link>
                <Link
                  href={`/creator/${creator.id}/payments`}
                  className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors"
                >
                  {t("Past Invoices")}</Link>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
              {/* Left 2 Columns: Plan Details, Billing Cycle, Currency, Promo */}
              <div className="lg:col-span-2 space-y-4">
                {/* Selected Plan Card */}
                <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h2 className="text-sm font-semibold text-slate-900">{t("Selected Package")}</h2>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                      {t("1 Website Slot Included")}</span>
                  </div>

                  <div className="space-y-2.5">
                    {wishlistPackages.map((pkg: any) => {
                      const pkgIdNumber = Number(pkg.package_id || pkg.id);
                      const isSelected = selectedPkgId === pkgIdNumber;
                      const itemIsTrial = Boolean(pkg.is_trial) || Number(pkg.bdt_per_month ?? -1) === 0;
                      const itemMonthly = itemIsTrial ? 0 : getPackageMonthlyRate(pkg, activeCurrency);
                      const itemPrice = isYearly ? itemMonthly * 12 : itemMonthly;

                      return (
                        <label
                          key={pkgIdNumber}
                          className={`block p-3.5 rounded border cursor-pointer transition-colors ${
                            isSelected
                              ? 'border-slate-900 bg-slate-50'
                              : 'border-slate-200 hover:bg-slate-50/70'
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
                                  className="mt-0.5 cursor-pointer"
                                />
                              )}
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-slate-900">
                                    {pkg.name}
                                  </span>
                                  {pkg.is_popular && (
                                    <span className="px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20 text-primary text-[10px] font-medium">
                                      {t("Popular")}</span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {pkg.tagline || pkg.description || 'Institutional multi-tenant SaaS workspace'}
                                </p>
                              </div>
                            </div>

                            <div className="sm:text-right font-mono shrink-0">
                              <span className="text-sm font-semibold text-slate-900">
                                {currencySymbol}{itemPrice.toLocaleString()} {activeCurrency}
                              </span>
                              <span className="block text-[10px] text-slate-500">
                                {t("per")}{' '}{isYearly ? 'year (12 months)' : 'month (30 days)'}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 mt-3 border-t border-slate-200/80 text-[11px]">
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Students")}</span>
                              <span className="font-mono font-medium text-slate-800">
                                {Number(pkg.max_students ?? 0).toLocaleString()} {t("Max")}</span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Teachers")}</span>
                              <span className="font-mono font-medium text-slate-800">
                                {Number(pkg.max_teachers ?? 0).toLocaleString()} {t("Max")}</span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Staff")}</span>
                              <span className="font-mono font-medium text-slate-800">
                                {Number(pkg.max_staff ?? 0).toLocaleString()} {t("Max")}</span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Officers")}</span>
                              <span className="font-mono font-medium text-slate-800">
                                {Number(pkg.max_officers ?? 10).toLocaleString()} {t("Max")}</span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Storage")}</span>
                              <span className="font-mono font-medium text-slate-800">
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
                <div className="bg-white border border-slate-200 rounded p-4 space-y-4">
                  <div className="border-b border-slate-100 pb-2">
                    <h2 className="text-sm font-semibold text-slate-900">{t("Billing Preferences")}</h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-700">
                        {t("Billing Cycle")}</label>
                      {isTrialPkg ? (
                        <div className="p-2.5 rounded border border-slate-900 bg-slate-50 text-slate-900 font-semibold">
                          <span className="block text-xs">{trialDays}-{t("Day Free Trial")}</span>
                          <span className="block text-[10px] text-slate-500 mt-0.5 font-normal">
                            {t("One-time trial period · upgrade to a paid plan afterward")}
                          </span>
                        </div>
                      ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setBillingCycle('MONTHLY')}
                          className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                            billingCycle === 'MONTHLY'
                              ? 'border-slate-900 bg-slate-50 text-slate-900 font-semibold'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span className="block text-xs">{t("Monthly")}</span>
                          <span className="block text-[10px] text-slate-500 mt-0.5 font-normal">{t("30 Days Term")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBillingCycle('YEARLY')}
                          className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${
                            billingCycle === 'YEARLY'
                              ? 'border-slate-900 bg-slate-50 text-slate-900 font-semibold'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span className="block text-xs">{t("Yearly")}</span>
                          <span className="block text-[10px] text-slate-500 mt-0.5 font-normal">{t("365 Days Term")}</span>
                        </button>
                      </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-700">
                        {t("Billing Currency")}</label>
                      <div className="flex flex-wrap gap-1.5">
                        {availableCurrencies.map((c: any) => {
                          const code = String(c.code || 'BDT').toUpperCase();
                          const active = activeCurrency === code;
                          return (
                            <button
                              key={code}
                              type="button"
                              onClick={() => handleCurrencyChange(code)}
                              className={`px-2.5 py-2 rounded border text-[11px] font-mono cursor-pointer transition-colors ${
                                active
                                  ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {code} ({c.symbol || getCurrencySymbol(code)})
                            </button>
                          );
                        })}
                      </div>
                      {currencyUnconfiguredForPlan && (
                        <p className="text-[11px] text-secondary font-medium pt-1">
                          {t("This plan does not have a rate configured in")} {activeCurrency}. {t("Please choose another currency.")}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Promo Code */}
                <div className="bg-white border border-slate-200 rounded p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h2 className="text-sm font-semibold text-slate-900">{t("Promo Code")}</h2>
                    {appliedPromo && (
                      <span className="px-2 py-0.5 rounded bg-primary/10 border border-primary/20 text-primary text-[10px] font-medium">
                        {appliedPromo.discount_percentage}{"% "}{t("Discount Applied")}</span>
                    )}
                  </div>

                  {!appliedPromo ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          aria-label={t("Promo code")}
                          placeholder={t("Enter promo code (optional)")}
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value);
                            setPromoError('');
                          }}
                          className="flex-1 bg-white border border-slate-300 rounded px-3 py-1.5 text-xs font-mono uppercase text-slate-900 focus:outline-none focus:border-slate-800"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          disabled={validatingPromo || !promoInput.trim()}
                          className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {validatingPromo ? 'Checking...' : 'Apply Code'}
                        </button>
                      </div>
                      {promoError && (
                        <p className="text-[11px] font-medium text-secondary">{promoError}</p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 rounded bg-primary/5 border border-primary/20 text-slate-900">
                      <div>
                        <span className="font-mono font-semibold">{appliedPromo.code}</span>
                        <span className="text-[11px] text-primary block">
                          {appliedPromo.name} ({appliedPromo.discount_percentage}{"% "}{t("off")}{")"}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="px-2.5 py-1 rounded border border-primary/30 bg-white text-primary hover:bg-secondary/10 hover:text-secondary hover:border-secondary/30 text-[11px] font-medium cursor-pointer transition-colors"
                      >
                        {t("Remove")}</button>
                    </div>
                  )}

                  {promoMessage && !promoError && (
                    <p className="text-[11px] font-medium text-primary">{promoMessage}</p>
                  )}
                </div>
              </div>

              {/* Right Column: Order Summary & Checkout Action */}
              <div className="bg-white border border-slate-200 rounded p-4 space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="text-sm font-semibold text-slate-900">{t("Order Summary")}</h2>
                  <p className="text-[11px] text-slate-500">{t("Invoice preview before payment")}</p>
                </div>

                <div className="p-3 rounded bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex justify-between text-slate-600">
                    <span>{t("Account")}</span>
                    <span className="font-medium text-slate-900 truncate max-w-[160px]">
                      {creator.email}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{t("Package")}</span>
                    <span className="font-medium text-slate-900">{selectedPkg?.name || 'Standard'}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{t("Term")}</span>
                    <span className="font-medium text-slate-900 capitalize">
                      {isTrialPkg ? `${trialDays}-Day Free Trial` : isYearly ? 'Yearly (365 days)' : 'Monthly (30 days)'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{t("Subtotal")}</span>
                    <span className="font-mono font-medium text-slate-900">
                      {currencySymbol}{baseAmount.toLocaleString()} {activeCurrency}
                    </span>
                  </div>

                  {appliedPromo && discountAmount > 0 && (
                    <div className="flex justify-between text-primary">
                      <span>Discount ({appliedPromo.discount_percentage}%)</span>
                      <span className="font-mono font-medium">
                        -{currencySymbol}{discountAmount.toLocaleString()} {activeCurrency}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-slate-200 pt-2 flex justify-between items-baseline font-semibold text-slate-900">
                    <span>{t("Total Payable")}</span>
                    <span className="text-base font-mono">
                      {currencySymbol}{finalAmount.toLocaleString()} {activeCurrency}
                    </span>
                  </div>
                </div>

                {isTrialPkg && trialAlreadyUsed ? (
                  <div className="p-3.5 rounded bg-secondary/10 border border-secondary/30 space-y-2">
                    <p className="text-[11px] font-medium text-secondary leading-relaxed">
                      {t("Your one-time free trial has already been used. Please choose a paid plan to upgrade your workspace.")}
                    </p>
                    <Link
                      href="/packages"
                      className="block w-full py-2 px-4 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs text-center transition-colors"
                    >
                      {t("Browse Paid Packages")}
                    </Link>
                  </div>
                ) : isZeroBalance ? (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded bg-primary hover:bg-primary/90 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {loading ? t('Activating...') : isTrialPkg ? t('Activate {{days}}-Day Free Trial →', { days: trialDays }) : t('Activate Free Plan Now →')}
                    </button>
                    <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                      {t("Instant activation with zero payment due. Limited to one trial per creator account.")}
                    </p>
                  </div>
                ) : !merchantConfigured ? (
                  <div className="p-3.5 rounded bg-secondary/5 border border-secondary/30 space-y-2.5">
                    <div className="space-y-1">
                      <h3 className="text-xs font-semibold text-slate-900">
                        {t("Online Merchant Not Set Up")}</h3>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {t("Direct online gateway checkout is currently offline. Save your invoice and contact the Support Panel so our team can assist with payment and activation.")}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="submit"
                        disabled={loading || currencyUnconfiguredForPlan}
                        className="w-full py-2 px-4 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {loading ? 'Creating Invoice...' : 'Generate Invoice & View Support Details →'}
                      </button>
                      <Link
                        href={`/creator/${creator.id}/tickets?subject=${encodeURIComponent(`Subscription Payment Inquiry - ${selectedPkg?.name || 'Package'}`)}`}
                        className="w-full py-2 px-4 rounded border border-primary text-primary hover:bg-primary/5 font-medium text-xs text-center transition-colors"
                      >
                        {t("Contact Support Panel Directly")}{" →"}</Link>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={loading || currencyUnconfiguredForPlan}
                      className="w-full py-2.5 px-4 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {loading ? 'Preparing Checkout...' : 'Proceed to Payment →'}
                    </button>
                    <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                      {t("Supports bKash, Nagad, Rocket, Visa, Mastercard, and Internet Banking.")}</p>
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
    <Suspense fallback={<LoadingScreen fullScreen={false} size="sm" label="Loading checkout..." />}>
      <CheckoutContent />
    </Suspense>
  );
}
