'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCreator } from '../layout';
import PaymentGatewayCheckout from 'src/component/marketing/creator/PaymentGatewayCheckout';
import LoadingScreen from 'src/component/common/LoadingScreen';
export default function CreatorPurchasesPage() {
    const { creatorId, activeSubscription, stats = {}, refetch, } = useCreator();
    const [purchasesList, setPurchasesList] = useState<any>([]);
    const [loadingPurchases, setLoadingPurchases] = useState<any>(true);
    const [renewalModalOpen, setRenewalModalOpen] = useState<any>(false);
    const [renewalCycle, setRenewalCycle] = useState<any>('monthly');
    const [renewalGateway, setRenewalGateway] = useState<any>('sslcommerz');
    const [creatingOrder, setCreatingOrder] = useState<any>(false);
    const [activePaymentId, setActivePaymentId] = useState<any>(null);
    const [renewalError, setRenewalError] = useState<any>('');
    const [renewalSuccess, setRenewalSuccess] = useState<any>('');
    const daysRemaining = stats?.daysRemaining || 0;
    const isPlanActive = Boolean(activeSubscription && (stats?.hasActivePackage || daysRemaining > 0));
    const loadPurchases = async () => {
        try {
            const res = await fetch(`/api/marketing/creator/purchases?creatorId=${creatorId}`);
            const json = await res.json();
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
            if (isMounted && json.success && Array.isArray(json.purchases)) {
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
    const [renewalCurrency, setRenewalCurrency] = useState<string>(() => {
        try {
            return (typeof window !== 'undefined' ? localStorage.getItem('preferred_currency') : null) || 'BDT';
        }
        catch {
            return 'BDT';
        }
    });
    const isYearly = renewalCycle === 'yearly';
    const currKey = `${renewalCurrency.toLowerCase()}_per_month`;
    const activePkgMonthly = Number(activeSubscription?.[currKey] ?? activeSubscription?.bdt_per_month ?? activeSubscription?.price ?? 0);
    const activeRenewalTotal = isYearly ? activePkgMonthly * 12 : activePkgMonthly;
    const pkgBdtPrice = isYearly
        ? Number(activeSubscription?.bdt_per_month || 0) * 12
        : Number(activeSubscription?.bdt_per_month || 0);
    const pkgUsdPrice = isYearly
        ? Number(activeSubscription?.usd_per_month ?? activeSubscription?.price ?? 0) * 12
        : Number(activeSubscription?.usd_per_month ?? activeSubscription?.price ?? 0);
    const handleStartRenewalPayment = async () => {
        setCreatingOrder(true);
        setRenewalError('');
        try {
            const packageId = activeSubscription?.package_id || activeSubscription?.id;
            if (!packageId) {
                setRenewalError('No purchased package found to renew.');
                return;
            }
            const res = await fetch('/api/marketing/creator/purchases', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_order',
                    creatorId: Number(creatorId),
                    packageId: Number(packageId),
                    paymentMethod: renewalGateway,
                    billingCycle: renewalCycle,
                    currency: renewalCurrency,
                    notes: `Subscription renewal for ${activeSubscription?.package_name || 'package'}`,
                }),
            });
            const json = await res.json();
            if (json.success && json.payment?.id) {
                setActivePaymentId(json.payment.id);
            }
            else {
                setRenewalError(json.error || 'Failed to initiate renewal invoice.');
            }
        }
        catch (err: any) {
            setRenewalError('Network error initiating renewal order.');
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
            Purchased Package & Billing History
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            View your current active plan duration, renewal terms, and all historical purchase records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeSubscription && (<button type="button" onClick={() => {
                setRenewalModalOpen(true);
                setActivePaymentId(null);
                setRenewalError('');
                setRenewalSuccess('');
            }} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors cursor-pointer">
              Renew Subscription
            </button>)}
          <Link href="/packages" className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors">
            Explore All Packages
          </Link>
        </div>
      </div>

      {renewalSuccess && (<div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
          {renewalSuccess}
        </div>)}

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-semibold text-slate-400">
              Active Purchased Plan
            </span>
            <span className={`text-[10px] font-medium px-2 py-0.2 rounded border ${isPlanActive
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
              {isPlanActive ? 'Active Duration' : 'Expired / Inactive'}
            </span>
          </div>

          <div className="text-[11px] text-slate-500">
            Billing Cycle:{' '}
            <span className="font-semibold text-slate-800 capitalize">
              {activeSubscription?.billing_interval || 'monthly'}
            </span>
          </div>
        </div>

        {activeSubscription ? (<div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-semibold">Package</span>
              <h2 className="text-lg font-semibold text-slate-900">
                {activeSubscription.package_name || 'Standard Tier'}
              </h2>
              <p className="text-slate-500 text-[11px] line-clamp-2">
                {activeSubscription.package_description || 'Website hosting & creator studio tools.'}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-semibold">Websites Limit</span>
              <div className="text-sm font-semibold font-mono text-slate-900">
                {activeSubscription.websitesAllowed ?? activeSubscription.max_websites ?? 1}{' '}
                {(activeSubscription.websitesAllowed ?? activeSubscription.max_websites ?? 1) === 1 ? 'Website' : 'Websites'}
              </div>
              <span className="text-[10px] text-slate-500">Full subdomain & edge support</span>
            </div>

            <div className="space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-semibold">Schedule & Expiry</span>
              <div className="text-sm font-semibold font-mono text-slate-900">
                {daysRemaining} Days Left
              </div>
              <div className="text-[10px] text-slate-500 font-mono">
                Ends: {activeSubscription.current_period_end ? new Date(activeSubscription.current_period_end).toLocaleDateString() : 'N/A'}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => {
                setRenewalModalOpen(true);
                setActivePaymentId(null);
                setRenewalError('');
                setRenewalSuccess('');
            }} className="w-full py-2 px-3 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-center transition-colors cursor-pointer">
                Renew Plan Duration
              </button>
              <Link href="/packages" className="w-full py-1.5 px-3 rounded border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-center transition-colors">
                Change / Upgrade
              </Link>
            </div>
          </div>) : (<div className="py-6 text-center space-y-2">
            <p className="text-slate-600 font-medium">No active package subscription found.</p>
            <p className="text-slate-400 text-[11px]">
              Select a package to activate website publishing and creator studio capabilities.
            </p>
            <div className="pt-2">
              <Link href="/packages" className="px-3 py-1.5 rounded bg-slate-900 text-white font-medium inline-block">
                Browse Available Packages &rarr;
              </Link>
            </div>
          </div>)}
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Purchases & Invoices History ({purchasesList.length})
          </h3>
          <span className="text-[10px] text-slate-400">All creator transactions</span>
        </div>

        {loadingPurchases ? (<LoadingScreen fullScreen={false} size="sm" label="Loading purchases history..."/>) : purchasesList.length === 0 ? (<div className="py-8 text-center text-slate-500">
            No past purchase transactions found.
          </div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[10px] uppercase font-semibold">
                  <th className="pb-2">Order Code</th>
                  <th className="pb-2">Package</th>
                  <th className="pb-2">Cycle</th>
                  <th className="pb-2">Amount</th>
                  <th className="pb-2">Gateway</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Transaction Ref</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal text-slate-700">
                {purchasesList.map((p: any) => {
                const isCompleted = p.status === 'completed' || p.payment_status === 'successful';
                const isPending = p.status === 'pending';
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
                        {p.payment_method || 'SSLCommerz'}
                      </td>
                      <td className="py-2.5">
                        <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border ${isCompleted
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : isPending
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500 font-mono text-[11px]">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 font-mono text-slate-500 text-[10px]">
                        {p.transaction_id || '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        {p.payment_id ? (<Link href={`/creator/${creatorId}/payments/${p.payment_id}`} className="text-slate-800 hover:underline font-medium">
                            View Invoice
                          </Link>) : (<span className="text-slate-400">—</span>)}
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
                Renew Subscription Plan
              </h3>
              <p className="text-[11px] text-slate-500">
                {activeSubscription?.package_name || 'Package'} &middot; Extend Duration
              </p>
            </div>
            <button type="button" onClick={() => setRenewalModalOpen(false)} className="text-slate-400 hover:text-slate-700 font-medium cursor-pointer">
              Close
            </button>
          </div>

          {renewalError && (<div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {renewalError}
            </div>)}

          {!activePaymentId ? (<div className="space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
                  Select Renewal Duration
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setRenewalCycle('monthly')} className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${renewalCycle === 'monthly'
                    ? 'border-slate-900 bg-slate-50 font-semibold text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                    <span className="block text-xs font-semibold">Monthly Renewal</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">+30 Days Duration</span>
                  </button>

                  <button type="button" onClick={() => setRenewalCycle('yearly')} className={`p-2.5 rounded border text-left cursor-pointer transition-colors ${renewalCycle === 'yearly'
                    ? 'border-slate-900 bg-slate-50 font-semibold text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                    <span className="block text-xs font-semibold">Annual Renewal</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">+365 Days Duration</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1.5">
                  Billing Currency &amp; Payment Gateway
                </label>
                <div className="mb-2 flex items-center gap-2">
                  {(['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'] as const).map((curr) => (
                    <button key={curr} type="button" onClick={() => setRenewalCurrency(curr)} className={`px-2.5 py-1 rounded border text-[11px] font-mono font-semibold cursor-pointer ${renewalCurrency === curr
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
                      {curr}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <button type="button" onClick={() => setRenewalGateway('sslcommerz')} className="p-3 rounded-xl border border-secondary bg-secondary/10 ring-1 ring-secondary/30 font-semibold text-slate-900 text-left cursor-pointer">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="block text-xs font-bold text-secondary">SSLCommerz Payment Gateway</span>
                        <span className="block text-[10px] text-slate-500">bKash, Nagad, Rocket, Bank Cards, &amp; Net Banking</span>
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {renewalCurrency} {activeRenewalTotal.toLocaleString()}
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between text-slate-600">
                  <span>Package:</span>
                  <span className="text-slate-900 font-sans font-medium">{activeSubscription?.package_name}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Extension:</span>
                  <span className="text-slate-900">{isYearly ? '365 Days' : '30 Days'}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold text-slate-900">
                  <span>Payable Total:</span>
                  <span>
                    {renewalCurrency} {activeRenewalTotal.toLocaleString()} (৳{pkgBdtPrice.toLocaleString()} BDT / ${pkgUsdPrice.toFixed(2)} USD)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setRenewalModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                  Cancel
                </button>
                <button type="button" onClick={handleStartRenewalPayment} disabled={creatingOrder} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
                  {creatingOrder ? 'Initiating Gateway...' : 'Proceed to Payment Gateway'}
                </button>
              </div>
            </div>) : (<div className="space-y-3">
              <PaymentGatewayCheckout creatorId={creatorId} paymentId={activePaymentId} initialGateway={renewalGateway} onSuccess={handlePaymentCompleted} onClose={() => setActivePaymentId(null)} isModal={false}/>
            </div>)}
        </div>)}
    </div>);
}
