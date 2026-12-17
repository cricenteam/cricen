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
export default function CreatorPurchasesPage() {
  const { t } = useTranslation('common');
    const { creatorId, activeSubscription, packages = [], stats = {}, refetch, } = useCreator();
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
    const isPlanActive = Boolean(activeSubscription && (stats?.hasActivePackage || daysRemaining > 0));
    const handleDeletePurchase = async (purchaseId: number) => {
        setDeletingPurchaseId(purchaseId);
        setDeleteError('');
        setDeleteSuccess('');
        try {
            const res = await fetch(`/api/marketing/creator/purchases?id=${purchaseId}`, {
                method: 'DELETE',
            });
            const json = await res.json();
            if (json.success) {
                setPurchasesList((prev: any[]) => prev.filter((item: any) => Number(item.id) !== Number(purchaseId)));
                setConfirmDeleteId(null);
                setDeleteSuccess(json.message || 'Unpaid purchase deleted.');
                if (refetch)
                    await refetch();
            }
            else {
                setDeleteError(json.error || 'Failed to delete unpaid purchase.');
            }
        }
        catch {
            setDeleteError('Network error while deleting purchase.');
        }
        finally {
            setDeletingPurchaseId(null);
        }
    };
    const loadPurchases = async () => {
        try {
            const res = await fetch(`/api/marketing/creator/purchases?creatorId=${creatorId}`);
            const json = await res.json();
            if (typeof json.merchantConfigured === 'boolean') {
                setMerchantConfigured(json.merchantConfigured);
            }
            if (Array.isArray(json.allowedCurrencies) && json.allowedCurrencies.length > 0) {
                setAllowedCurrencies(json.allowedCurrencies.map((c: any) => String(c).toUpperCase()));
            }
            if (json.success && Array.isArray(json.purchases)) {
                setPurchasesList(json.purchases);
            }
        }
        catch (_: any) {
        }
        finally {
            setLoadingPurchases(false);
        }
    };
    useEffect(() => {
        let isMounted = true;
        fetch(`/api/marketing/creator/purchases?creatorId=${creatorId}`)
            .then((res: any) => res.json())
            .then((json: any) => {
            if (!isMounted) return;
            if (typeof json.merchantConfigured === 'boolean') {
                setMerchantConfigured(json.merchantConfigured);
            }
            if (Array.isArray(json.allowedCurrencies) && json.allowedCurrencies.length > 0) {
                setAllowedCurrencies(json.allowedCurrencies.map((c: any) => String(c).toUpperCase()));
            }
            if (json.success && Array.isArray(json.purchases)) {
                setPurchasesList(json.purchases);
            }
        })
            .catch(() => { })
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
    const isActiveTrial = Boolean(activeSubscription?.is_trial || activeSubscription?.package_is_trial || Number(activeSubscription?.bdt_per_month ?? 0) === 0);
    const upgradeCandidates = (packages || []).filter(
        (pkg: any) => Number(pkg.id) !== Number(activeSubscription?.package_id) && !pkg.is_trial && Number(pkg.bdt_per_month ?? 0) > 0
    );
    const effectiveTargetPackage = modalMode === 'upgrade'
        ? (upgradeCandidates.find((p: any) => Number(p.id) === Number(selectedPackageId)) || upgradeCandidates[0] || activeSubscription)
        : activeSubscription;
    const monthlyRenewalRate = getPackageMonthlyRate(effectiveTargetPackage, renewalCurrency);
    const activeRenewalTotal = isYearly ? Number((monthlyRenewalRate * 12).toFixed(2)) : monthlyRenewalRate;
    const renewalRateMissing = Boolean(effectiveTargetPackage && monthlyRenewalRate <= 0);
    const handleStartRenewalPayment = async () => {
        setCreatingOrder(true);
        setRenewalError('');
        try {
            const packageId = modalMode === 'upgrade'
                ? (effectiveTargetPackage?.id || selectedPackageId)
                : (activeSubscription?.package_id || activeSubscription?.id);
            if (!packageId) {
                setRenewalError('Please select a package.');
                return;
            }
            const pkgTitle = effectiveTargetPackage?.package_name || effectiveTargetPackage?.name || 'package';
            const res = await fetch('/api/marketing/creator/purchases', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_order',
                    creatorId: Number(creatorId),
                    packageId: Number(packageId),
                    subscriptionId: activeSubscription?.id ? Number(activeSubscription.id) : null,
                    websiteId: activeSubscription?.website_id ? Number(activeSubscription.website_id) : null,
                    paymentMethod: renewalGateway,
                    billingCycle: renewalCycle,
                    currency: renewalCurrency,
                    notes: modalMode === 'upgrade'
                        ? `Package upgrade/change to ${pkgTitle}`
                        : `Subscription renewal for ${pkgTitle}`,
                }),
            });
            const json = await res.json();
            if (typeof json.merchantConfigured === 'boolean') {
                setMerchantConfigured(json.merchantConfigured);
            }
            if (Array.isArray(json.allowedCurrencies) && json.allowedCurrencies.length > 0) {
                setAllowedCurrencies(json.allowedCurrencies.map((c: any) => String(c).toUpperCase()));
            }
            if (json.success && json.activated && json.zeroBalance) {
                await handlePaymentCompleted();
            } else if (json.success && json.payment?.id) {
                setActivePaymentId(json.payment.id);
            }
            else {
                setRenewalError(json.error || 'Failed to initiate payment invoice.');
            }
        }
        catch (err: any) {
            setRenewalError('Network error initiating order.');
        }
        finally {
            setCreatingOrder(false);
        }
    };
    const handlePaymentCompleted = async () => {
        setRenewalSuccess('Subscription renewed successfully! New duration is active.');
        setActivePaymentId(null);
        if (refetch)
            await refetch();
        await loadPurchases();
        setTimeout(() => {
            setRenewalModalOpen(false);
            setRenewalSuccess('');
        }, 1500);
    };
    return (<div className="w-full space-y-4 text-xs text-slate-800">
      <div className="bg-white border border-slate-200 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-slate-900">
            {t("Purchased Package & Billing History")}</h1>
          <p className="text-slate-500 text-xs mt-0.5">
            {t("View your current active plan duration, renewal terms, and all historical purchase records.")}</p>
        </div>

        <div className="flex items-center gap-2">
          {activeSubscription && !isActiveTrial && (<button type="button" onClick={() => {
                setModalMode('renew');
                setSelectedPackageId(Number(activeSubscription.package_id));
                setRenewalModalOpen(true);
                setActivePaymentId(null);
                setRenewalError('');
                setRenewalSuccess('');
            }} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors cursor-pointer">
              {t("Renew Subscription")}</button>)}
          {activeSubscription && upgradeCandidates.length > 0 && (<button type="button" onClick={() => {
                setModalMode('upgrade');
                setSelectedPackageId(Number(upgradeCandidates[0].id));
                setRenewalModalOpen(true);
                setActivePaymentId(null);
                setRenewalError('');
                setRenewalSuccess('');
            }} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors cursor-pointer">
              {t("Change / Upgrade")}</button>)}
          <Link href="/packages" className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors">
            {t("Explore All Packages")}</Link>
        </div>
      </div>

      {renewalSuccess && (<div className="p-3 rounded bg-primary/5 border border-primary/20 text-primary font-medium">
          {renewalSuccess}
        </div>)}
      {deleteSuccess && (<div className="p-3 rounded bg-primary/5 border border-primary/20 text-primary font-medium">
          {deleteSuccess}
        </div>)}
      {deleteError && (<div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
          {deleteError}
        </div>)}

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-semibold text-slate-400">
              {t("Active Purchased Plan")}</span>
            <span className={`text-[10px] font-medium px-2 py-0.2 rounded border ${isPlanActive
            ? 'bg-primary/10 text-primary border-primary/20'
            : 'bg-secondary/10 text-secondary border-secondary/30'}`}>
              {isPlanActive ? 'Active Duration' : 'Expired / Inactive'}
            </span>
          </div>

          <div className="text-[11px] text-slate-500">
            {t("Billing Cycle")}{":"}{' '}
            <span className="font-semibold text-slate-800 capitalize">
              {activeSubscription?.billing_interval || 'monthly'}
            </span>
          </div>
        </div>

        {activeSubscription ? (<div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-semibold">{t("Package")}</span>
              <h2 className="text-lg font-semibold text-slate-900">
                {activeSubscription.package_name || 'Standard Tier'}
              </h2>
              <p className="text-slate-500 text-[11px] line-clamp-2">
                {activeSubscription.package_description || 'Website hosting & creator studio tools.'}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-semibold">{t("Websites Limit")}</span>
              <div className="text-sm font-semibold font-mono text-slate-900">
                {activeSubscription.websitesAllowed ?? activeSubscription.max_websites ?? 1}{' '}
                {(activeSubscription.websitesAllowed ?? activeSubscription.max_websites ?? 1) === 1 ? 'Website' : 'Websites'}
              </div>
              <span className="text-[10px] text-slate-500">{t("Full subdomain & edge support")}</span>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-semibold">{t("Schedule & Expiry")}</span>
              <div className="text-sm font-semibold font-mono text-slate-900">
                {daysRemaining} {t("Days Left")}</div>
              <div className="text-[10px] text-slate-500 font-mono">
                {t("Ends")}{":"}{' '}{activeSubscription.current_period_end ? new Date(activeSubscription.current_period_end).toLocaleDateString() : 'N/A'}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {!isActiveTrial && (<button type="button" onClick={() => {
                setModalMode('renew');
                setSelectedPackageId(Number(activeSubscription.package_id));
                setRenewalModalOpen(true);
                setActivePaymentId(null);
                setRenewalError('');
                setRenewalSuccess('');
            }} className="w-full py-2 px-3 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-center transition-colors cursor-pointer">
                {t("Renew Plan Duration")}</button>)}
              {upgradeCandidates.length > 0 ? (<button type="button" onClick={() => {
                    setModalMode('upgrade');
                    setSelectedPackageId(Number(upgradeCandidates[0].id));
                    setRenewalModalOpen(true);
                    setActivePaymentId(null);
                    setRenewalError('');
                    setRenewalSuccess('');
                }} className="w-full py-1.5 px-3 rounded border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-center transition-colors cursor-pointer">
                  {t("Change / Upgrade")}</button>) : (<Link href="/packages" className="w-full py-1.5 px-3 rounded border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-center transition-colors">
                  {t("Explore Packages")}</Link>)}
            </div>
          </div>) : (<div className="py-6 text-center space-y-2">
            <p className="text-slate-600 font-medium">{t("No active package subscription found.")}</p>
            <p className="text-slate-400 text-[11px]">
              {t("Select a package to activate website publishing and creator studio capabilities.")}</p>
            <div className="pt-2">
              <Link href="/packages" className="px-3 py-1.5 rounded bg-slate-900 text-white font-medium inline-block">
                {t("Browse Available Packages")}{" →"}</Link>
            </div>
          </div>)}
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Purchases & Invoices History ({purchasesList.length})
          </h3>
          <span className="text-[10px] text-slate-400">{t("All creator transactions")}</span>
        </div>

        {loadingPurchases ? (<LoadingScreen fullScreen={false} size="sm" label="Loading purchases history..."/>) : purchasesList.length === 0 ? (<div className="py-8 text-center text-slate-500">
            {t("No past purchase transactions found.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[10px] uppercase font-semibold">
                  <th className="pb-2">{t("Order Code")}</th>
                  <th className="pb-2">{t("Package")}</th>
                  <th className="pb-2">{t("Cycle")}</th>
                  <th className="pb-2">{t("Amount")}</th>
                  <th className="pb-2">{t("Gateway")}</th>
                  <th className="pb-2">{t("Status")}</th>
                  <th className="pb-2">{t("Date")}</th>
                  <th className="pb-2">{t("Transaction Ref")}</th>
                  <th className="pb-2 text-right">{t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal text-slate-700">
                {purchasesList.map((p: any) => {
                const isCompleted = p.status === 'completed' || ['successful', 'completed', 'paid'].includes(String(p.payment_status || '').toLowerCase());
                const isPending = !isCompleted;
                const displayStatus = isCompleted ? 'paid' : 'unpaid';
                const gatewayLabel = ['sslcommerz', 'paystation'].includes(String(p.payment_method || '').toLowerCase())
                    ? 'PayStation Online'
                    : (p.payment_method || 'PayStation Online');
                return (<tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-mono text-slate-900 font-medium">
                        {p.purchase_code || String(p.id)}
                      </td>
                      <td className="py-2.5 font-medium text-slate-900">
                        {p.package_name || 'Subscription Plan'}
                      </td>
                      <td className="py-2.5 capitalize text-slate-600">
                        {p.billing_cycle || 'monthly'}
                      </td>
                      <td className="py-2.5 font-mono font-medium text-slate-900">
                        {(() => {
                        const curr = String(p.payment_currency || p.currency || 'BDT').toUpperCase();
                        const syms: Record<string, string> = { BDT: '৳', USD: '$', EUR: '€', GBP: '£', AUD: 'A$', CAD: 'C$' };
                        const sym = syms[curr] || '';
                        const amt = Number(p.payment_amount ?? p.total_amount ?? 0);
                        return `${sym}${amt.toLocaleString()} ${curr}`;
                    })()}
                      </td>
                      <td className="py-2.5 text-slate-600">
                        {gatewayLabel}
                      </td>
                      <td className="py-2.5">
                        <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border uppercase ${isCompleted
                        ? 'bg-primary/10 text-primary border-primary/20'
                        : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                          {displayStatus}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500 font-mono text-[11px]">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 font-mono text-slate-500 text-[10px]">
                        {p.transaction_id || '—'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                        {isPending && p.payment_id && (<Link href={`/creator/${creatorId}/payments/${p.payment_id}/pay`} className="text-primary hover:underline font-semibold">
                            {merchantConfigured ? 'Pay Now' : 'Settle / Support'}
                          </Link>)}
                        {p.payment_id ? (<Link href={`/creator/${creatorId}/payments/${p.payment_id}`} className="text-slate-800 hover:underline font-medium">
                            {t("View Invoice")}</Link>) : null}
                        {isPending && (confirmDeleteId === Number(p.id) ? (<span className="inline-flex items-center gap-1 ml-1">
                            <button type="button" disabled={deletingPurchaseId === Number(p.id)} onClick={() => handleDeletePurchase(Number(p.id))} className="px-2 py-0.5 rounded bg-secondary hover:bg-secondary/90 text-white text-[10px] font-medium cursor-pointer disabled:opacity-50">
                              {deletingPurchaseId === Number(p.id) ? 'Deleting...' : 'Confirm'}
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

      {renewalModalOpen && (<div className="bg-white border border-slate-200 rounded p-5 space-y-4 text-xs text-slate-800 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {modalMode === 'upgrade' ? 'Upgrade or Change Package' : 'Renew Subscription Plan'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {modalMode === 'upgrade'
                    ? `Current plan: ${activeSubscription?.package_name || 'Package'} → Select a new package to switch on payment`
                    : `${activeSubscription?.package_name || 'Package'} · Extend Duration`}
              </p>
            </div>
            <button type="button" onClick={() => setRenewalModalOpen(false)} className="text-slate-400 hover:text-slate-700 font-medium cursor-pointer">
              {t("Close")}</button>
          </div>

          {renewalError && (<div className="p-2.5 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
              {renewalError}
            </div>)}

          {!activePaymentId ? (<div className="space-y-4">
              {modalMode === 'upgrade' && upgradeCandidates.length > 0 && (<div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
                    {t("Select New Package")}</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {upgradeCandidates.map((pkg: any) => {
                        const isPicked = Number(effectiveTargetPackage?.id) === Number(pkg.id);
                        const pkgRate = getPackageMonthlyRate(pkg, renewalCurrency);
                        const rate = isYearly ? Number((pkgRate * 12).toFixed(2)) : pkgRate;
                        return (<button key={pkg.id} type="button" onClick={() => setSelectedPackageId(Number(pkg.id))} className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${isPicked
                                ? 'border-slate-900 bg-slate-50 text-slate-900 font-semibold'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900">{pkg.name}</span>
                              <span className="font-mono text-xs text-slate-900">{renewalCurrencySymbol}{rate.toLocaleString()} {renewalCurrency}</span>
                            </div>
                            <span className="block text-[10px] text-slate-500 mt-0.5 truncate">
                              {pkg.max_students} {t("students ·")}{' '}{pkg.max_teachers} {t("teachers ·")}{' '}{pkg.max_staff} {t("staff")}</span>
                          </button>);
                    })}
                  </div>
                </div>)}
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
                  {t("Select Renewal Duration")}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setRenewalCycle('monthly')} className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${renewalCycle === 'monthly'
                    ? 'border-slate-900 bg-slate-50 font-semibold text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                    <span className="block text-xs font-semibold">{t("Monthly Renewal")}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{"+"}{t("30 Days Duration")}</span>
                  </button>

                  <button type="button" onClick={() => setRenewalCycle('yearly')} className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${renewalCycle === 'yearly'
                    ? 'border-slate-900 bg-slate-50 font-semibold text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                    <span className="block text-xs font-semibold">{t("Annual Renewal")}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{"+"}{t("365 Days Duration")}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
                  {t("Billing Currency & Payment Gateway")}</label>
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
                          className={`px-2.5 py-1 rounded border text-[11px] font-mono transition-colors ${
                            active
                              ? 'bg-slate-900 border-slate-900 text-white font-semibold cursor-pointer'
                              : disabled
                              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer'
                          }`}
                        >
                          {code} ({getCurrencySymbol(code)})
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" onClick={() => setRenewalGateway('paystation')} className="w-full p-3 rounded-xl border border-secondary bg-secondary/10 ring-1 ring-secondary/30 font-semibold text-slate-900 text-left cursor-pointer">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="block text-xs font-semibold text-slate-900">{t("PayStation Payment Gateway")}</span>
                        <span className="block text-[10px] text-slate-500">bKash, Nagad, Rocket, Bank Cards, &amp; International Cards ({renewalCurrency})</span>
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {renewalCurrencySymbol}{activeRenewalTotal.toLocaleString()} {renewalCurrency}</span>
                    </div>
                  </button>
                </div>
              </div>

              <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between text-slate-600">
                  <span>{modalMode === 'upgrade' ? 'New Package:' : 'Package:'}</span>
                  <span className="text-slate-900 font-sans font-medium">
                    {effectiveTargetPackage?.package_name || effectiveTargetPackage?.name}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{t("Effect on Payment")}{":"}</span>
                  <span className="text-slate-900">
                    {modalMode === 'upgrade' ? 'Change package + add term' : `+${isYearly ? '365 Days' : '30 Days'} duration`}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold text-slate-900">
                  <span>{t("Payable Total")}{":"}</span>
                  <span>
                    {renewalCurrencySymbol}{activeRenewalTotal.toLocaleString()} {renewalCurrency}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setRenewalModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                  {t("Cancel")}</button>
                <button type="button" onClick={handleStartRenewalPayment} disabled={creatingOrder || renewalRateMissing} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
                  {creatingOrder
                    ? 'Creating Invoice...'
                    : merchantConfigured
                        ? 'Proceed to Payment Gateway'
                        : 'Create Invoice & View Support Details'}
                </button>
              </div>
            </div>) : (<div className="space-y-3">
              <PaymentGatewayCheckout creatorId={creatorId} paymentId={activePaymentId} initialGateway={renewalGateway} onSuccess={handlePaymentCompleted} onClose={() => setActivePaymentId(null)} isModal={false}/>
            </div>)}
        </div>)}
    </div>);
}
