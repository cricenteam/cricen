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
import { getAddonPackageRate } from 'src/lib/packages/packageSnapshot';
import { formatPackageLimitCount, formatPackageStorage, isUnlimitedLimit } from 'src/lib/packages/formatPackage';
import { creatorFetch } from 'src/app/(creator)/creator/api';

function formatStorageLimit(mb: number) {
  if (!mb || mb <= 0) return '5 GB';
  if (mb >= 1024) {
    const gb = mb / 1024;
    return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(1)} GB`;
  }
  return `${mb} MB`;
}

function formatAddonLabel(addon: any) {
  const qty = Number(addon?.quantity || 0);
  if (addon?.addon_type === 'sms') return `${qty.toLocaleString()} SMS Credits`;
  if (addon?.addon_type === 'mail') return `${qty.toLocaleString()} Email Credits`;
  if (addon?.addon_type === 'storage_mb') return `+${formatStorageLimit(qty)} Storage`;
  if (addon?.addon_type === 'students') return `+${qty.toLocaleString()} Student Seats`;
  return `${qty}`;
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
  const [includePackage, setIncludePackage] = useState<boolean>(true);
  const [selectedPkgId, setSelectedPkgId] = useState<number | null>(null);
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [savedCurrency, setSavedCurrency] = useState<string>('BDT');

  const [addonsCatalog, setAddonsCatalog] = useState<any[]>([]);
  const [creatorSubscriptions, setCreatorSubscriptions] = useState<any[]>([]);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState<number | null>(null);
  const [creatorWebsites, setCreatorWebsites] = useState<any[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState<number | null>(null);
  const [addonQuantities, setAddonQuantities] = useState<Record<number, number>>({});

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
      const modeParam = sp.get('mode') || '';
      const wsParam = sp.get('websiteId');
      const subParam = sp.get('subscriptionId');
      if (subParam && Number(subParam) > 0) {
        setSelectedSubscriptionId(Number(subParam));
      }
      if (wsParam && Number(wsParam) > 0) {
        setSelectedWebsiteId(Number(wsParam));
      }
      if (modeParam === 'addon') {
        setIncludePackage(false);
      }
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
            const [wishRes, payMetaRes, addonRes] = await Promise.all([
              creatorFetch(`wishlist?creatorId=${authData.creator.id}`),
              creatorFetch(`payments?creatorId=${authData.creator.id}`),
              creatorFetch('addons'),
            ]);
            const wishData = wishRes.data;
            const payMeta = payMetaRes.data || {};
            const addonData = addonRes.data || {};
            if (typeof payMeta.merchantConfigured === 'boolean') {
              setMerchantConfigured(payMeta.merchantConfigured);
            }
            if (Array.isArray(addonData.addons)) {
              setAddonsCatalog(addonData.addons);
            }
            if (Array.isArray(addonData.subscriptions)) {
              setCreatorSubscriptions(addonData.subscriptions);
              if (addonData.subscriptions.length > 0) {
                setSelectedSubscriptionId((prev) => {
                  const chosen = prev
                    ? addonData.subscriptions.find((s: any) => Number(s.id) === prev)
                    : addonData.subscriptions[0];
                  if (chosen?.website_id) {
                    setSelectedWebsiteId((wPrev) => wPrev || Number(chosen.website_id));
                  }
                  return chosen ? Number(chosen.id) : Number(addonData.subscriptions[0].id);
                });
              }
            }
            if (Array.isArray(addonData.websites)) {
              setCreatorWebsites(addonData.websites);
              if (addonData.websites.length > 0) {
                setSelectedWebsiteId((prev) => prev || Number(addonData.websites[0].id));
              }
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
              setIncludePackage(false);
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
    includePackage && wishlistPackages.length > 0
      ? wishlistPackages.find((p: any) => Number(p.package_id || p.id) === selectedPkgId) ||
        wishlistPackages[0]
      : null;

  const selectedAddons = addonsCatalog
    .filter((a: any) => (addonQuantities[Number(a.id)] || 0) > 0)
    .map((a: any) => {
      const qty = addonQuantities[Number(a.id)] || 0;
      const unitPrice = Number(getAddonPackageRate(a, activeCurrency).toFixed(2));
      return {
        addon: a,
        addonPackageId: Number(a.id),
        quantity: qty,
        unitPrice,
        subtotal: Number((unitPrice * qty).toFixed(2)),
      };
    });

  const hasPackageSelected = Boolean(selectedPkg);
  const hasAddonsSelected = selectedAddons.length > 0;
  const purchaseModeLabel =
    hasPackageSelected && hasAddonsSelected
      ? 'Bundle (Plan + Add-Ons)'
      : hasPackageSelected
      ? 'Base Package'
      : hasAddonsSelected
      ? 'Standalone Add-Ons'
      : 'No Items Selected';

  const isTrialPkg =
    Boolean(selectedPkg) &&
    !hasAddonsSelected &&
    (Boolean(selectedPkg?.is_trial) || Number(selectedPkg?.bdt_per_month ?? -1) === 0);
  const trialDays = Number(selectedPkg?.trial_days || 14);
  const trialAlreadyUsed = Boolean(creator?.has_used_trial);
  const isYearly = Boolean(selectedPkg) && !isTrialPkg && billingCycle === 'YEARLY';
  const monthlyRate = selectedPkg && !isTrialPkg ? getPackageMonthlyRate(selectedPkg, activeCurrency) : 0;
  const currencyUnconfiguredForAddons = selectedAddons.some((item) => item.unitPrice <= 0);
  const currencyUnconfiguredForPlan =
    Boolean(selectedPkg && !isTrialPkg && monthlyRate <= 0) || currencyUnconfiguredForAddons;
  const packageSubtotal = selectedPkg ? Number((isYearly ? monthlyRate * 12 : monthlyRate).toFixed(2)) : 0;
  const addonsSubtotal = Number(selectedAddons.reduce((acc, item) => acc + item.subtotal, 0).toFixed(2));
  const baseAmount = Number((packageSubtotal + addonsSubtotal).toFixed(2));

  const discountPercentage = appliedPromo ? Number(appliedPromo.discount_percentage || 0) : 0;
  const discountAmount = appliedPromo ? Number(((baseAmount * discountPercentage) / 100).toFixed(2)) : 0;
  const finalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
  const isZeroBalance =
    hasPackageSelected && !hasAddonsSelected && (isTrialPkg || (!currencyUnconfiguredForPlan && finalAmount <= 0));

  const needsWebsiteForAddon = hasAddonsSelected && !hasPackageSelected;

  const updateAddonQty = (addonId: number, delta: number) => {
    setAddonQuantities((prev) => {
      const nextVal = Math.max(0, Math.min(50, (prev[addonId] || 0) + delta));
      const copy = { ...prev };
      if (nextVal === 0) delete copy[addonId];
      else copy[addonId] = nextVal;
      return copy;
    });
  };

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
          packageId: selectedPkg ? Number(selectedPkg.package_id || selectedPkg.id) : null,
          billingCycle: billingCycle.toLowerCase(),
          currency: activeCurrency,
        }),
      });

      if (data?.success && data.promo) {
        setAppliedPromo(data.promo);
        setPromoInput(data.promo.code);
        setPromoMessage(
          data.message || `${data.promo.code} applied (${data.promo.discount_percentage}% off).`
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
    if (!hasPackageSelected && !hasAddonsSelected) {
      setError('Select a subscription package or at least one add-on pack to checkout.');
      return;
    }
    if (needsWebsiteForAddon && !selectedSubscriptionId) {
      setError('Please select a target subscription to credit your standalone add-on pack.');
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
          packageId: selectedPkg ? Number(selectedPkg.package_id || selectedPkg.id) : null,
          subscriptionId: selectedSubscriptionId || null,
          websiteId: selectedWebsiteId || null,
          addonItems: selectedAddons.map((a) => ({
            addonPackageId: a.addonPackageId,
            quantity: a.quantity,
          })),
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
            <Link href={`/creator/${creator.id}`} className="magic-btn-primary px-2.5 py-1 text-xs">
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
                {t('Sign in with your creator account to review your plan, add-ons, and complete checkout.')}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                href={`/creator/login?redirect=${encodeURIComponent('/creator/checkout')}`}
                className="magic-btn-primary w-full py-2 px-4 text-xs"
              >
                {t('Sign In to Creator Studio')} {' →'}
              </Link>
              <Link href="/creator/register" className="magic-btn-secondary w-full py-2 px-4 text-xs">
                {t('Create Account')}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleContinueToPay} className="space-y-4">
            <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base font-semibold tracking-tight text-fg">
                    {t('Unified Subscription & Add-On Checkout')}
                  </h1>
                  <span
                    className={`text-[10px] ${
                      isZeroBalance || merchantConfigured ? 'magic-pill-secondary' : 'magic-pill-primary'
                    }`}
                  >
                    {purchaseModeLabel}
                  </span>
                </div>
                <p className="text-fg-muted text-xs mt-0.5">
                  {t('Purchase a base package, standalone add-on credits for an active website, or both together in one transaction.')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link href="/packages" className="magic-btn-secondary px-3 py-1.5 text-xs">
                  {t('Browse Plans')}
                </Link>
                <Link href={`/creator/${creator.id}/payments`} className="magic-btn-secondary px-3 py-1.5 text-xs">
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
              <div className="lg:col-span-2 space-y-4">
                {/* Base Package Section */}
                <div className="magic-card p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-border pb-2.5 gap-2 flex-wrap">
                    <div>
                      <h2 className="text-sm font-semibold text-fg">{t('1. Base Subscription Package')}</h2>
                      <p className="text-[11px] text-fg-muted">
                        {wishlistPackages.length > 0
                          ? t('Toggle off if you want to purchase add-ons only.')
                          : t('No plan saved in wishlist — select add-ons below or pick a plan.')}
                      </p>
                    </div>
                    {wishlistPackages.length > 0 && (
                      <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-fg">
                        <input
                          type="checkbox"
                          checked={includePackage}
                          onChange={(e) => setIncludePackage(e.target.checked)}
                          className="accent-primary cursor-pointer"
                        />
                        <span>{t('Include Plan')}</span>
                      </label>
                    )}
                  </div>

                  {wishlistPackages.length === 0 ? (
                    <div className="p-4 rounded-lg bg-bg-subtle border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-[11px] text-fg-muted">
                        {t('No base package in wishlist. You can still purchase standalone add-on credits for an existing website below.')}
                      </p>
                      <Link href="/packages" className="magic-btn-secondary px-3 py-1.5 text-xs shrink-0">
                        {t('Select Plan')}
                      </Link>
                    </div>
                  ) : !includePackage ? (
                    <div className="p-3 rounded-lg bg-bg-subtle border border-border text-[11px] text-fg-muted">
                      {t('Base package excluded — checking out add-ons only.')}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {wishlistPackages.map((pkg: any) => {
                        const pkgIdNumber = Number(pkg.package_id || pkg.id);
                        const isSelected = selectedPkgId === pkgIdNumber;
                        const itemIsTrial = Boolean(pkg.is_trial) || Number(pkg.bdt_per_month ?? -1) === 0;
                        const itemMonthly = itemIsTrial ? 0 : getPackageMonthlyRate(pkg, activeCurrency);
                        const itemPrice = billingCycle === 'YEARLY' && !itemIsTrial ? itemMonthly * 12 : itemMonthly;

                        return (
                          <label
                            key={pkgIdNumber}
                            className={`block p-3.5 rounded-lg border cursor-pointer transition-colors ${
                              isSelected ? 'border-primary bg-primary-soft/30' : 'border-border hover:bg-surface-hover'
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
                                    <span className="text-sm font-semibold text-fg">{pkg.name}</span>
                                    {pkg.is_popular && <span className="magic-pill-primary text-[10px]">{t('Popular')}</span>}
                                  </div>
                                  <p className="text-[11px] text-fg-muted">
                                    {pkg.tagline || pkg.description || 'Institutional multi-tenant SaaS workspace'}
                                  </p>
                                </div>
                              </div>

                              <div className="sm:text-right font-mono shrink-0 tabular-nums">
                                <span className="text-sm font-semibold text-fg">
                                  {currencySymbol}
                                  {itemPrice.toLocaleString()} {activeCurrency}
                                </span>
                                <span className="block text-[10px] text-fg-muted">
                                  {itemIsTrial ? `${trialDays} days` : isYearly ? 'per year (12 months)' : 'per month (30 days)'}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 mt-3 border-t border-border text-[11px]">
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('SMS Credits')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {pkg.is_sms_allowed === false
                                    ? t('Not Included')
                                    : `${formatPackageLimitCount(pkg.sms_credits_per_month ?? pkg.monthly_sms_limit ?? 200, 'SMS')} / mo`}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('Email Credits')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {`${formatPackageLimitCount(pkg.email_credits_per_month ?? pkg.monthly_mail_limit ?? 1000, 'Emails')} / mo`}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('Students')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {formatPackageLimitCount(pkg.max_students)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('Teachers')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {formatPackageLimitCount(pkg.max_teachers)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('Admins / Staff')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {formatPackageLimitCount(pkg.max_admins)} / {formatPackageLimitCount(pkg.max_officers ?? 10)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('Storage')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {formatPackageStorage(pkg.max_storage_mb ?? 5120)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('Courses')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {pkg.is_course_allowed ? formatPackageLimitCount(pkg.max_courses ?? 0, 'Courses') : t('Disabled')}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">{t('Websites')}</span>
                                <span className="font-mono font-medium text-fg tabular-nums">
                                  {isUnlimitedLimit(pkg.max_websites ?? 1) ? t('Unlimited') : Number(pkg.max_websites ?? 1)}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-2.5 text-[10px]">
                              <span className="magic-pill">
                                {pkg.is_available_custom_domain ? '✓ Custom Domain' : '✕ Custom Domain'}
                              </span>
                              <span className="magic-pill">
                                {pkg.is_payment_gateway_allowed !== false ? '✓ Payment Gateways' : '✕ Payment Gateways'}
                              </span>
                              <span className="magic-pill">
                                {pkg.is_course_allowed ? '✓ Course / LMS' : '✕ Course / LMS'}
                              </span>
                              <span className="magic-pill">
                                {pkg.is_sms_allowed !== false ? '✓ SMS Alerts' : '✕ SMS Alerts'}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Add-On Packs Section */}
                <div className="magic-card p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-border pb-2.5 gap-2 flex-wrap">
                    <div>
                      <h2 className="text-sm font-semibold text-fg">{t('2. Add-On Packs (Optional or Standalone)')}</h2>
                      <p className="text-[11px] text-fg-muted">
                        {t('Boost SMS credits, email credits, storage capacity, or extra student seats.')}
                      </p>
                    </div>
                    {hasAddonsSelected && (
                      <span className="magic-pill-secondary text-[10px] tabular-nums">
                        {selectedAddons.reduce((s, x) => s + x.quantity, 0)} {t('Pack(s) Selected')}
                      </span>
                    )}
                  </div>

                  {creatorSubscriptions.length > 0 && (
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-fg-muted">
                        {t('Select Subscription')} {needsWebsiteForAddon ? '*' : '(Optional for Bundle)'}
                      </label>
                      <select
                        value={selectedSubscriptionId || ''}
                        onChange={(e) => {
                          const nextSubId = e.target.value ? Number(e.target.value) : null;
                          setSelectedSubscriptionId(nextSubId);
                          const matchedSub = creatorSubscriptions.find((s: any) => Number(s.id) === nextSubId);
                          setSelectedWebsiteId(matchedSub?.website_id ? Number(matchedSub.website_id) : null);
                        }}
                        className="input-style w-full text-xs"
                      >
                        {!needsWebsiteForAddon && <option value="">{t('Apply to new / current plan order')}</option>}
                        {creatorSubscriptions.map((sub: any) => (
                          <option key={sub.id} value={sub.id}>
                            #{sub.id} ({sub.subscription_ref}) — {sub.package_name || 'Plan'}
                            {sub.website_name ? ` [${sub.website_name}]` : ' [Unlinked]'}
                            {` (${sub.status})`} — Add-on SMS: {Number(sub.addon_sms_balance || 0).toLocaleString()} | Mail:{' '}
                            {Number(sub.addon_mail_balance || 0).toLocaleString()}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {addonsCatalog.length === 0 ? (
                    <div className="p-4 rounded-lg bg-bg-subtle border border-border text-[11px] text-fg-muted">
                      {t('No add-on packs are currently active.')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {addonsCatalog.map((addon: any) => {
                        const qty = addonQuantities[Number(addon.id)] || 0;
                        const unitRate = getAddonPackageRate(addon, activeCurrency);
                        return (
                          <div
                            key={addon.id}
                            className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 transition-colors ${
                              qty > 0 ? 'border-primary bg-primary-soft/20' : 'border-border bg-surface'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-semibold text-fg">{addon.name}</p>
                                <p className="text-[11px] text-fg-muted">{formatAddonLabel(addon)}</p>
                                {addon.validity_days && (
                                  <span className="text-[10px] text-fg-subtle">
                                    {t('Validity')}: {addon.validity_days} {t('days')}
                                  </span>
                                )}
                              </div>
                              <div className="text-right font-mono tabular-nums shrink-0">
                                <span className="text-xs font-semibold text-fg">
                                  {currencySymbol}
                                  {unitRate.toLocaleString()}
                                </span>
                                <span className="block text-[10px] text-fg-muted">{activeCurrency}</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-border">
                              <span className="text-[10px] uppercase font-semibold text-fg-subtle">{addon.addon_type}</span>
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => updateAddonQty(Number(addon.id), -1)}
                                  disabled={qty === 0}
                                  className="magic-btn-secondary px-2 py-0.5 text-xs cursor-pointer disabled:opacity-40"
                                >
                                  -
                                </button>
                                <span className="w-6 text-center font-mono font-semibold text-fg tabular-nums">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => updateAddonQty(Number(addon.id), 1)}
                                  className="magic-btn-primary px-2 py-0.5 text-xs cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {needsWebsiteForAddon && creatorSubscriptions.length === 0 && (
                    <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-[11px] text-primary">
                      {t('You need an active subscription before buying standalone add-ons. Include a base package above first.')}
                    </div>
                  )}
                </div>

                {/* Billing Cycle & Currency */}
                <div className="magic-card p-4 space-y-4">
                  <div className="border-b border-border pb-2.5">
                    <h2 className="text-sm font-semibold text-fg">{t('3. Billing Preferences')}</h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {hasPackageSelected && (
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium text-fg-muted">{t('Billing Cycle')}</label>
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
                              <span className="block text-[10px] text-fg-muted mt-0.5 font-normal">{t('30 Days Term')}</span>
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
                              <span className="block text-[10px] text-fg-muted mt-0.5 font-normal">{t('365 Days Term')}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-fg-muted">{t('Billing Currency')}</label>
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
                          {t('This plan does not have a rate configured in')} {activeCurrency}. {t('Please choose another currency.')}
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
                        {appliedPromo.discount_percentage}% {t('Discount Applied')}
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
                      {promoError && <p className="text-[11px] font-medium text-primary">{promoError}</p>}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-secondary-soft border border-secondary-border text-fg">
                      <div>
                        <span className="font-mono font-semibold">{appliedPromo.code}</span>
                        <span className="text-[11px] text-secondary block">
                          {appliedPromo.name} ({appliedPromo.discount_percentage}% {t('off')})
                        </span>
                      </div>
                      <button type="button" onClick={handleRemovePromo} className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer">
                        {t('Remove')}
                      </button>
                    </div>
                  )}

                  {promoMessage && !promoError && <p className="text-[11px] font-medium text-secondary">{promoMessage}</p>}
                </div>
              </div>

              {/* Order Summary */}
              <div className="magic-card p-4 space-y-4">
                <div className="border-b border-border pb-2.5">
                  <h2 className="text-sm font-semibold text-fg">{t('Order Summary')}</h2>
                  <p className="text-[11px] text-fg-muted">{t('Invoice preview before payment')}</p>
                </div>

                <div className="p-3 rounded-lg bg-bg-subtle border border-border space-y-2">
                  <div className="flex justify-between text-fg-muted">
                    <span>{t('Account')}</span>
                    <span className="font-medium text-fg truncate max-w-[160px]">{creator.email}</span>
                  </div>
                  <div className="flex justify-between text-fg-muted">
                    <span>{t('Order Type')}</span>
                    <span className="font-medium text-fg">{purchaseModeLabel}</span>
                  </div>
                  {selectedPkg && (
                    <div className="flex justify-between text-fg-muted">
                      <span>{selectedPkg.name} ({isTrialPkg ? `${trialDays}d` : isYearly ? '1y' : '1m'})</span>
                      <span className="font-mono font-medium text-fg tabular-nums">
                        {currencySymbol}{packageSubtotal.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {selectedAddons.map((item) => (
                    <div key={item.addonPackageId} className="flex justify-between text-fg-muted gap-2">
                      <span className="truncate">{item.quantity}x {item.addon.name}</span>
                      <span className="font-mono font-medium text-fg tabular-nums shrink-0">
                        {currencySymbol}{item.subtotal.toLocaleString()}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between text-fg-muted border-t border-border pt-2">
                    <span>{t('Subtotal')}</span>
                    <span className="font-mono font-medium text-fg tabular-nums">
                      {currencySymbol}{baseAmount.toLocaleString()} {activeCurrency}
                    </span>
                  </div>

                  {appliedPromo && discountAmount > 0 && (
                    <div className="flex justify-between text-secondary">
                      <span>Discount ({appliedPromo.discount_percentage}%)</span>
                      <span className="font-mono font-medium tabular-nums">
                        -{currencySymbol}{discountAmount.toLocaleString()} {activeCurrency}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-border pt-2 flex justify-between items-baseline font-semibold text-fg">
                    <span>{t('Total Payable')}</span>
                    <span className="text-base font-mono tabular-nums">
                      {currencySymbol}{finalAmount.toLocaleString()} {activeCurrency}
                    </span>
                  </div>
                </div>

                {!hasPackageSelected && !hasAddonsSelected ? (
                  <p className="text-[11px] text-fg-muted text-center">{t('Choose a package or at least one add-on pack.')}</p>
                ) : isTrialPkg && trialAlreadyUsed ? (
                  <div className="p-3.5 rounded-lg bg-primary-soft border border-primary-border space-y-2">
                    <p className="text-[11px] font-medium text-primary leading-relaxed">
                      {t('Your one-time free trial has already been used. Please choose a paid plan to upgrade your workspace.')}
                    </p>
                    <Link href="/packages" className="magic-btn-primary w-full py-2 px-4 text-xs">
                      {t('Browse Paid Packages')}
                    </Link>
                  </div>
                ) : isZeroBalance ? (
                  <button type="submit" disabled={loading} className="magic-btn-primary w-full py-2.5 px-4 text-xs cursor-pointer disabled:opacity-50">
                    {loading ? t('Activating...') : isTrialPkg ? t('Activate {{days}}-Day Free Trial →', { days: trialDays }) : t('Activate Free Plan Now →')}
                  </button>
                ) : !merchantConfigured ? (
                  <div className="p-3.5 rounded-lg bg-primary-soft border border-primary-border space-y-2.5">
                    <div className="space-y-1">
                      <h3 className="text-xs font-semibold text-fg">{t('Online Merchant Not Set Up')}</h3>
                      <p className="text-[11px] text-fg-muted leading-relaxed">
                        {t('Direct online gateway checkout is currently offline. Save your invoice and contact the Support Panel so our team can assist with payment and activation.')}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        type="submit"
                        disabled={loading || currencyUnconfiguredForPlan || (needsWebsiteForAddon && !selectedWebsiteId)}
                        className="magic-btn-primary w-full py-2 px-4 text-xs cursor-pointer disabled:opacity-50"
                      >
                        {loading ? 'Creating Invoice...' : 'Generate Invoice & View Support Details →'}
                      </button>
                      <Link
                        href={`/creator/${creator.id}/tickets?subject=${encodeURIComponent(`Checkout Inquiry - ${purchaseModeLabel}`)}`}
                        className="magic-btn-secondary w-full py-2 px-4 text-xs"
                      >
                        {t('Contact Support Panel Directly')} {' →'}
                      </Link>
                    </div>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={loading || currencyUnconfiguredForPlan || (needsWebsiteForAddon && !selectedWebsiteId)}
                    className="magic-btn-primary w-full py-2.5 px-4 text-xs cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Preparing Checkout...' : 'Proceed to Payment →'}
                  </button>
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
