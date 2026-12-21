'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCreator } from '../layout';
import PaymentGatewayCheckout from 'src/component/marketing/creator/PaymentGatewayCheckout';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
import {
  PAYSTATION_CATALOG_CURRENCIES,
  getCurrencySymbol,
  getPackageMonthlyRate,
  normalizePaystationCurrency,
} from 'src/lib/paystation/currencies';
import { creatorFetch } from 'src/app/(creator)/creator/api';

export default function CreatorPurchasesPage() {
  const { t } = useTranslation('common');
  const { creatorId, activeSubscription, packages = [], stats = {}, refetch } = useCreator();
  const [purchasesList, setPurchasesList] = useState<any>([]);
  const [loadingPurchases, setLoadingPurchases] = useState<any>(true);
  const [renewalModalOpen, setRenewalModalOpen] = useState<any>(false);
  const [modalMode, setModalMode] = useState<'renew' | 'upgrade'>('renew');
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [renewalCycle, setRenewalCycle] = useState<any>('monthly');
  const [renewalGateway, setRenewalGateway] = useState<any>('paystation');
  const [creatingOrder, setCreatingOrder] = useState<any>(false);
  const [activePaymentId, setActivePaymentId] = useState<any>(null);
  const [renewalError, setRenewalError] = useState<any>('');
  const [renewalSuccess, setRenewalSuccess] = useState<any>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingPurchaseId, setDeletingPurchaseId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string>('');
  const [deleteSuccess, setDeleteSuccess] = useState<string>('');
  const [merchantConfigured, setMerchantConfigured] = useState<boolean>(true);
  const [renewalCurrency, setRenewalCurrency] = useState<string>('BDT');
  const [allowedCurrencies, setAllowedCurrencies] = useState<string[]>(
    PAYSTATION_CATALOG_CURRENCIES.map((c) => c.code)
  );
  const daysRemaining = stats?.daysRemaining || 0;
  const isPlanActive = Boolean(
    activeSubscription && (stats?.hasActivePackage || daysRemaining > 0)
  );

  const handleDeletePurchase = async (purchaseId: number) => {
    setDeletingPurchaseId(purchaseId);
    setDeleteError('');
    setDeleteSuccess('');
    try {
      const { data: json } = await creatorFetch(`purchases?id=${purchaseId}`, {
        method: 'DELETE',
      });
      if (json?.success) {
        setPurchasesList((prev: any[]) =>
          prev.filter((item: any) => Number(item.id) !== Number(purchaseId))
        );
        setConfirmDeleteId(null);
        setDeleteSuccess(json.message || 'Unpaid purchase deleted.');
        if (refetch) await refetch();
      } else {
        setDeleteError(json?.error || 'Failed to delete unpaid purchase.');
      }
    } catch {
      setDeleteError('Network error while deleting purchase.');
    } finally {
      setDeletingPurchaseId(null);
    }
  };

  const loadPurchases = async () => {
    try {
      const { data: json } = await creatorFetch(`purchases?creatorId=${creatorId}`);
      if (typeof json?.merchantConfigured === 'boolean') {
        setMerchantConfigured(json.merchantConfigured);
      }
      if (Array.isArray(json?.allowedCurrencies) && json.allowedCurrencies.length > 0) {
        setAllowedCurrencies(
          json.allowedCurrencies.map((c: any) => String(c).toUpperCase())
        );
      }
      if (json?.success && Array.isArray(json.purchases)) {
        setPurchasesList(json.purchases);
      }
    } catch (_: any) {
    } finally {
      setLoadingPurchases(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    creatorFetch(`purchases?creatorId=${creatorId}`)
      .then(({ data: json }) => {
        if (!isMounted || !json) return;
        if (typeof json.merchantConfigured === 'boolean') {
          setMerchantConfigured(json.merchantConfigured);
        }
        if (Array.isArray(json.allowedCurrencies) && json.allowedCurrencies.length > 0) {
          setAllowedCurrencies(
            json.allowedCurrencies.map((c: any) => String(c).toUpperCase())
          );
        }
        if (json.success && Array.isArray(json.purchases)) {
          setPurchasesList(json.purchases);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) {
          setLoadingPurchases(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [creatorId]);

  const renewalCurrencySymbol = getCurrencySymbol(renewalCurrency);
  const isYearly = renewalCycle === 'yearly';
  const isActiveTrial = Boolean(
    activeSubscription?.is_trial ||
      activeSubscription?.package_is_trial ||
      Number(activeSubscription?.bdt_per_month ?? 0) === 0
  );
  const upgradeCandidates = (packages || []).filter(
    (pkg: any) =>
      Number(pkg.id) !== Number(activeSubscription?.package_id) &&
      !pkg.is_trial &&
      Number(pkg.bdt_per_month ?? 0) > 0
  );
  const effectiveTargetPackage =
    modalMode === 'upgrade'
      ? upgradeCandidates.find((p: any) => Number(p.id) === Number(selectedPackageId)) ||
        upgradeCandidates[0] ||
        activeSubscription
      : activeSubscription;
  const monthlyRenewalRate = getPackageMonthlyRate(effectiveTargetPackage, renewalCurrency);
  const activeRenewalTotal = isYearly
    ? Number((monthlyRenewalRate * 12).toFixed(2))
    : monthlyRenewalRate;
  const renewalRateMissing = Boolean(effectiveTargetPackage && monthlyRenewalRate <= 0);

  const handleStartRenewalPayment = async () => {
    setCreatingOrder(true);
    setRenewalError('');
    try {
      const packageId =
        modalMode === 'upgrade'
          ? effectiveTargetPackage?.id || selectedPackageId
          : activeSubscription?.package_id || activeSubscription?.id;
      if (!packageId) {
        setRenewalError('Please select a package.');
        return;
      }
      const pkgTitle =
        effectiveTargetPackage?.package_name || effectiveTargetPackage?.name || 'package';
      const { data: json } = await creatorFetch('purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_order',
          creatorId: Number(creatorId),
          packageId: Number(packageId),
          subscriptionId: activeSubscription?.id ? Number(activeSubscription.id) : null,
          websiteId: activeSubscription?.website_id
            ? Number(activeSubscription.website_id)
            : null,
          paymentMethod: renewalGateway,
          billingCycle: renewalCycle,
          currency: renewalCurrency,
          notes:
            modalMode === 'upgrade'
              ? `Package upgrade/change to ${pkgTitle}`
              : `Subscription renewal for ${pkgTitle}`,
        }),
      });
      if (typeof json?.merchantConfigured === 'boolean') {
        setMerchantConfigured(json.merchantConfigured);
      }
      if (Array.isArray(json?.allowedCurrencies) && json.allowedCurrencies.length > 0) {
        setAllowedCurrencies(
          json.allowedCurrencies.map((c: any) => String(c).toUpperCase())
        );
      }
      if (json?.success && json.activated && json.zeroBalance) {
        await handlePaymentCompleted();
      } else if (json?.success && json.payment?.id) {
        setActivePaymentId(json.payment.id);
      } else {
        setRenewalError(json?.error || 'Failed to initiate payment invoice.');
      }
    } catch (err: any) {
      setRenewalError('Network error initiating order.');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handlePaymentCompleted = async () => {
    setRenewalSuccess('Subscription renewed successfully! New duration is active.');
    setActivePaymentId(null);
    if (refetch) await refetch();
    await loadPurchases();
    setTimeout(() => {
      setRenewalModalOpen(false);
      setRenewalSuccess('');
    }, 1500);
  };

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">
            {t('Purchased Package & Billing History')}
          </h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {t(
              'View your current active plan duration, renewal terms, and all historical purchase records.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeSubscription && !isActiveTrial && (
            <button
              type="button"
              onClick={() => {
                setModalMode('renew');
                setSelectedPackageId(Number(activeSubscription.package_id));
                setRenewalModalOpen(true);
                setActivePaymentId(null);
                setRenewalError('');
                setRenewalSuccess('');
              }}
              className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer"
            >
              {t('Renew Subscription')}
            </button>
          )}
          {activeSubscription && upgradeCandidates.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setModalMode('upgrade');
                setSelectedPackageId(Number(upgradeCandidates[0].id));
                setRenewalModalOpen(true);
                setActivePaymentId(null);
                setRenewalError('');
                setRenewalSuccess('');
              }}
              className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
            >
              {t('Change / Upgrade')}
            </button>
          )}
          <Link href="/packages" className="magic-btn-secondary px-3 py-1.5 text-xs">
            {t('Explore All Packages')}
          </Link>
        </div>
      </div>

      {renewalSuccess && (
        <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium">
          {renewalSuccess}
        </div>
      )}
      {deleteSuccess && (
        <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium">
          {deleteSuccess}
        </div>
      )}
      {deleteError && (
        <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">
          {deleteError}
        </div>
      )}

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle">
              {t('Active Purchased Plan')}
            </span>
            <span
              className={`text-[10px] ${
                isPlanActive ? 'magic-pill-secondary' : 'magic-pill-primary'
              }`}
            >
              {isPlanActive ? 'Active Duration' : 'Expired / Inactive'}
            </span>
          </div>

          <div className="text-[11px] text-fg-muted">
            {t('Billing Cycle')}
            {': '}
            <span className="font-semibold text-fg capitalize">
              {activeSubscription?.billing_interval || 'monthly'}
            </span>
          </div>
        </div>

        {activeSubscription ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            <div className="space-y-1">
              <span className="text-fg-subtle text-[10px] uppercase font-semibold">
                {t('Package')}
              </span>
              <h2 className="text-lg font-semibold text-fg">
                {activeSubscription.package_name || 'Standard Tier'}
              </h2>
              <p className="text-fg-muted text-[11px] line-clamp-2">
                {activeSubscription.package_description ||
                  'Website hosting & creator studio tools.'}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-fg-subtle text-[10px] uppercase font-semibold">
                {t('Websites Limit')}
              </span>
              <div className="text-sm font-semibold font-mono text-fg tabular-nums">
                {activeSubscription.websitesAllowed ?? activeSubscription.max_websites ?? 1}{' '}
                {(activeSubscription.websitesAllowed ?? activeSubscription.max_websites ?? 1) === 1
                  ? 'Website'
                  : 'Websites'}
              </div>
              <span className="text-[10px] text-fg-muted">
                {t('Full subdomain & edge support')}
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-fg-subtle text-[10px] uppercase font-semibold">
                {t('Schedule & Expiry')}
              </span>
              <div className="text-sm font-semibold font-mono text-fg tabular-nums">
                {daysRemaining} {t('Days Left')}
              </div>
              <div className="text-[10px] text-fg-muted font-mono tabular-nums">
                {t('Ends')}
                {': '}
                {activeSubscription.current_period_end
                  ? new Date(activeSubscription.current_period_end).toLocaleDateString()
                  : 'N/A'}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {!isActiveTrial && (
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('renew');
                    setSelectedPackageId(Number(activeSubscription.package_id));
                    setRenewalModalOpen(true);
                    setActivePaymentId(null);
                    setRenewalError('');
                    setRenewalSuccess('');
                  }}
                  className="magic-btn-primary w-full py-2 px-3 text-xs cursor-pointer"
                >
                  {t('Renew Plan Duration')}
                </button>
              )}
              {upgradeCandidates.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setModalMode('upgrade');
                    setSelectedPackageId(Number(upgradeCandidates[0].id));
                    setRenewalModalOpen(true);
                    setActivePaymentId(null);
                    setRenewalError('');
                    setRenewalSuccess('');
                  }}
                  className="magic-btn-secondary w-full py-1.5 px-3 text-xs cursor-pointer"
                >
                  {t('Change / Upgrade')}
                </button>
              ) : (
                <Link href="/packages" className="magic-btn-secondary w-full py-1.5 px-3 text-xs">
                  {t('Explore Packages')}
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="py-6 text-center space-y-2">
            <p className="text-fg font-medium">
              {t('No active package subscription found.')}
            </p>
            <p className="text-fg-muted text-[11px]">
              {t(
                'Select a package to activate website publishing and creator studio capabilities.'
              )}
            </p>
            <div className="pt-2">
              <Link href="/packages" className="magic-btn-primary px-3 py-1.5 text-xs">
                {t('Browse Available Packages')}
                {' →'}
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="magic-card p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <h3 className="text-sm font-semibold text-fg">
            Purchases & Invoices History ({purchasesList.length})
          </h3>
          <span className="text-[10px] text-fg-subtle">{t('All creator transactions')}</span>
        </div>

        {loadingPurchases ? (
          <LoadingScreen
            fullScreen={false}
            size="sm"
            label="Loading purchases history..."
          />
        ) : purchasesList.length === 0 ? (
          <div className="py-8 text-center text-fg-muted">
            {t('No past purchase transactions found.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                  <th className="pb-2">{t('Order Code')}</th>
                  <th className="pb-2">{t('Package')}</th>
                  <th className="pb-2">{t('Cycle')}</th>
                  <th className="pb-2">{t('Amount')}</th>
                  <th className="pb-2">{t('Gateway')}</th>
                  <th className="pb-2">{t('Status')}</th>
                  <th className="pb-2">{t('Date')}</th>
                  <th className="pb-2">{t('Transaction Ref')}</th>
                  <th className="pb-2 text-right">{t('Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal text-fg-muted">
                {purchasesList.map((p: any) => {
                  const isCompleted =
                    p.status === 'completed' ||
                    ['successful', 'completed', 'paid'].includes(
                      String(p.payment_status || '').toLowerCase()
                    );
                  const isPending = !isCompleted;
                  const displayStatus = isCompleted ? 'paid' : 'unpaid';
                  const gatewayLabel = ['sslcommerz', 'paystation'].includes(
                    String(p.payment_method || '').toLowerCase()
                  )
                    ? 'PayStation Online'
                    : p.payment_method || 'PayStation Online';
                  return (
                    <tr key={p.id} className="hover:bg-surface-hover transition-colors">
                      <td className="py-2.5 font-mono text-fg font-medium tabular-nums">
                        {p.purchase_code || String(p.id)}
                      </td>
                      <td className="py-2.5 font-medium text-fg">
                        {p.package_name || 'Subscription Plan'}
                      </td>
                      <td className="py-2.5 capitalize text-fg-muted">
                        {p.billing_cycle || 'monthly'}
                      </td>
                      <td className="py-2.5 font-mono font-medium text-fg tabular-nums">
                        {(() => {
                          const curr = String(
                            p.payment_currency || p.currency || 'BDT'
                          ).toUpperCase();
                          const syms: Record<string, string> = {
                            BDT: '৳',
                            USD: '$',
                            EUR: '€',
                            GBP: '£',
                            AUD: 'A$',
                            CAD: 'C$',
                          };
                          const sym = syms[curr] || '';
                          const amt = Number(p.payment_amount ?? p.total_amount ?? 0);
                          return `${sym}${amt.toLocaleString()} ${curr}`;
                        })()}
                      </td>
                      <td className="py-2.5 text-fg-muted">{gatewayLabel}</td>
                      <td className="py-2.5">
                        <span
                          className={`text-[10px] uppercase ${
                            isCompleted ? 'magic-pill-secondary' : 'magic-pill-primary'
                          }`}
                        >
                          {displayStatus}
                        </span>
                      </td>
                      <td className="py-2.5 text-fg-muted font-mono text-[11px] tabular-nums">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 font-mono text-fg-subtle text-[10px]">
                        {p.transaction_id || '—'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                        {isPending && p.payment_id && (
                          <Link
                            href={`/creator/${creatorId}/payments/${p.payment_id}/pay`}
                            className="text-primary hover:underline font-semibold"
                          >
                            {merchantConfigured ? 'Pay Now' : 'Settle / Support'}
                          </Link>
                        )}
                        {p.payment_id ? (
                          <Link
                            href={`/creator/${creatorId}/payments/${p.payment_id}`}
                            className="text-fg hover:text-primary hover:underline font-medium"
                          >
                            {t('View Invoice')}
                          </Link>
                        ) : null}
                        {isPending &&
                          (confirmDeleteId === Number(p.id) ? (
                            <span className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                disabled={deletingPurchaseId === Number(p.id)}
                                onClick={() => handleDeletePurchase(Number(p.id))}
                                className="magic-btn-primary px-2 py-0.5 text-[10px] cursor-pointer disabled:opacity-50"
                              >
                                {deletingPurchaseId === Number(p.id)
                                  ? 'Deleting...'
                                  : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="magic-btn-secondary px-1.5 py-0.5 text-[10px] cursor-pointer"
                              >
                                {t('Cancel')}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(Number(p.id))}
                              className="text-primary hover:underline font-medium cursor-pointer"
                            >
                              {t('Delete')}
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

      {renewalModalOpen && (
        <div className="magic-card p-5 space-y-4 text-xs text-fg shadow-md">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <div>
              <h3 className="text-sm font-semibold text-fg">
                {modalMode === 'upgrade'
                  ? 'Upgrade or Change Package'
                  : 'Renew Subscription Plan'}
              </h3>
              <p className="text-[11px] text-fg-muted">
                {modalMode === 'upgrade'
                  ? `Current plan: ${
                      activeSubscription?.package_name || 'Package'
                    } → Select a new package to switch on payment`
                  : `${activeSubscription?.package_name || 'Package'} · Extend Duration`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRenewalModalOpen(false)}
              className="text-fg-muted hover:text-fg font-medium cursor-pointer"
            >
              {t('Close')}
            </button>
          </div>

          {renewalError && (
            <div className="p-2.5 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">
              {renewalError}
            </div>
          )}

          {!activePaymentId ? (
            <div className="space-y-4">
              {modalMode === 'upgrade' && upgradeCandidates.length > 0 && (
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1.5">
                    {t('Select New Package')}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {upgradeCandidates.map((pkg: any) => {
                      const isPicked =
                        Number(effectiveTargetPackage?.id) === Number(pkg.id);
                      const pkgRate = getPackageMonthlyRate(pkg, renewalCurrency);
                      const rate = isYearly
                        ? Number((pkgRate * 12).toFixed(2))
                        : pkgRate;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setSelectedPackageId(Number(pkg.id))}
                          className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                            isPicked
                              ? 'border-primary bg-primary-soft text-fg font-semibold'
                              : 'border-border bg-surface text-fg-muted hover:bg-surface-hover'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-fg">
                              {pkg.name}
                            </span>
                            <span className="font-mono text-xs text-fg tabular-nums">
                              {renewalCurrencySymbol}
                              {rate.toLocaleString()} {renewalCurrency}
                            </span>
                          </div>
                          <span className="block text-[10px] text-fg-muted mt-0.5 truncate">
                            {pkg.max_students} {t('students ·')} {pkg.max_teachers}{' '}
                            {t('teachers ·')} {pkg.max_admins} {t('admin')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1.5">
                  {t('Select Renewal Duration')}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRenewalCycle('monthly')}
                    className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                      renewalCycle === 'monthly'
                        ? 'border-primary bg-primary-soft font-semibold text-fg'
                        : 'border-border bg-surface text-fg-muted hover:bg-surface-hover'
                    }`}
                  >
                    <span className="block text-xs font-semibold">
                      {t('Monthly Renewal')}
                    </span>
                    <span className="block text-[10px] text-fg-muted mt-0.5">
                      {'+'}
                      {t('30 Days Duration')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRenewalCycle('yearly')}
                    className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                      renewalCycle === 'yearly'
                        ? 'border-primary bg-primary-soft font-semibold text-fg'
                        : 'border-border bg-surface text-fg-muted hover:bg-surface-hover'
                    }`}
                  >
                    <span className="block text-xs font-semibold">
                      {t('Annual Renewal')}
                    </span>
                    <span className="block text-[10px] text-fg-muted mt-0.5">
                      {'+'}
                      {t('365 Days Duration')}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1.5">
                  {t('Billing Currency & Payment Gateway')}
                </label>
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {allowedCurrencies.map((code) => {
                      const active = normalizePaystationCurrency(renewalCurrency) === code;
                      const rate = getPackageMonthlyRate(effectiveTargetPackage, code);
                      const disabled = rate <= 0;
                      return (
                        <button
                          key={code}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setRenewalError('');
                            setRenewalCurrency(code);
                          }}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-mono transition-colors ${
                            active
                              ? 'bg-primary border-primary text-light font-semibold cursor-pointer'
                              : disabled
                              ? 'bg-surface-muted border-border text-fg-subtle cursor-not-allowed'
                              : 'bg-surface border-border text-fg hover:bg-surface-hover cursor-pointer'
                          }`}
                        >
                          {code} ({getCurrencySymbol(code)})
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRenewalGateway('paystation')}
                    className="w-full p-3 rounded-xl border border-secondary-border bg-secondary-soft font-semibold text-fg text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="block text-xs font-semibold text-fg">
                          {t('PayStation Payment Gateway')}
                        </span>
                        <span className="block text-[10px] text-fg-muted">
                          bKash, Nagad, Rocket, Bank Cards, &amp; International Cards (
                          {renewalCurrency})
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-fg tabular-nums">
                        {renewalCurrencySymbol}
                        {activeRenewalTotal.toLocaleString()} {renewalCurrency}
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-bg-subtle border border-border space-y-1 font-mono text-[11px]">
                <div className="flex justify-between text-fg-muted">
                  <span>{modalMode === 'upgrade' ? 'New Package:' : 'Package:'}</span>
                  <span className="text-fg font-sans font-medium">
                    {effectiveTargetPackage?.package_name || effectiveTargetPackage?.name}
                  </span>
                </div>
                <div className="flex justify-between text-fg-muted">
                  <span>{t('Effect on Payment')}:</span>
                  <span className="text-fg">
                    {modalMode === 'upgrade'
                      ? 'Change package + add term'
                      : `+${isYearly ? '365 Days' : '30 Days'} duration`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-1 font-semibold text-fg tabular-nums">
                  <span>{t('Payable Total')}:</span>
                  <span>
                    {renewalCurrencySymbol}
                    {activeRenewalTotal.toLocaleString()} {renewalCurrency}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setRenewalModalOpen(false)}
                  className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleStartRenewalPayment}
                  disabled={creatingOrder || renewalRateMissing}
                  className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                >
                  {creatingOrder
                    ? 'Creating Invoice...'
                    : merchantConfigured
                    ? 'Proceed to Payment Gateway'
                    : 'Create Invoice & View Support Details'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <PaymentGatewayCheckout
                creatorId={creatorId}
                paymentId={activePaymentId}
                initialGateway={renewalGateway}
                onSuccess={handlePaymentCompleted}
                onClose={() => setActivePaymentId(null)}
                isModal={false}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
