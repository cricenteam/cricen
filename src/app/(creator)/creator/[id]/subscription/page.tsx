'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useCreator } from '../layout';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
function SubscriptionContent() {
    const { creatorId, creator, subscriptions = [], activeSubscription, activeSubscriptions = [], packages = [], websites = [], stats = {}, refetch, } = useCreator();
    const displaySubscriptions = subscriptions.length > 0
        ? subscriptions
        : activeSubscriptions.length > 0
            ? activeSubscriptions
            : activeSubscription
                ? [activeSubscription]
                : [];
    const searchParams = useSearchParams();
    const targetWebsiteId = searchParams.get('websiteId');
    const [selectedWebsiteForSettings, setSelectedWebsiteForSettings] = useState<any>(null);
    const [siteSettings, setSiteSettings] = useState<any>(null);
    const [loadingSettings, setLoadingSettings] = useState<any>(false);
    const [savingSettings, setSavingSettings] = useState<any>(false);
    const [settingsMsg, setSettingsMsg] = useState<any>('');
    const [settingsErr, setSettingsErr] = useState<any>('');
    const [renewingSubId, setRenewingSubId] = useState<any>(null);
    const [upgradeSub, setUpgradeSub] = useState<any>(null);
    const [upgradeTargetId, setUpgradeTargetId] = useState<number | null>(null);
    const [upgradeCycle, setUpgradeCycle] = useState<'monthly' | 'yearly'>('monthly');
    const [upgrading, setUpgrading] = useState<boolean>(false);
    const [renewMsg, setRenewMsg] = useState<any>('');
    const [renewErr, setRenewErr] = useState<any>('');
    const handleStartUpgrade = async () => {
        if (!upgradeSub || !upgradeTargetId)
            return;
        setUpgrading(true);
        setRenewErr('');
        try {
            const targetPkg = (packages || []).find((p: any) => Number(p.id) === Number(upgradeTargetId));
            const res = await fetch('/api/marketing/creator/purchases', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_order',
                    creatorId: Number(creatorId),
                    packageId: Number(upgradeTargetId),
                    subscriptionId: upgradeSub?.id ? Number(upgradeSub.id) : null,
                    websiteId: upgradeSub?.website_id ? Number(upgradeSub.website_id) : null,
                    paymentMethod: 'paystation',
                    billingCycle: upgradeCycle,
                    currency: 'BDT',
                    notes: `Package upgrade/change to ${targetPkg?.name || `Package #${upgradeTargetId}`}`,
                }),
            });
            const data = await res.json();
            if (data.success && data.payment?.id) {
                window.location.href = `/creator/${creatorId}/payments/${data.payment.id}/pay`;
                return;
            }
            setRenewErr(data.error || 'Failed to initiate package change invoice.');
        }
        catch {
            setRenewErr('Network error while creating upgrade invoice.');
        }
        finally {
            setUpgrading(false);
        }
    };
    const handleRenew = async (sub: any) => {
        setRenewingSubId(sub.id);
        setRenewMsg('');
        setRenewErr('');
        try {
            const res = await fetch('/api/marketing/creator/purchases', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_order',
                    creatorId: Number(creatorId),
                    packageId: Number(sub.package_id),
                    subscriptionId: sub?.id ? Number(sub.id) : null,
                    websiteId: sub?.website_id ? Number(sub.website_id) : null,
                    paymentMethod: 'paystation',
                    billingCycle: sub.billing_interval || sub.billing_cycle || 'monthly',
                    currency: 'BDT',
                    notes: `Subscription renewal for ${sub.package_name || 'package'}`,
                }),
            });
            const data = await res.json();
            if (data.success && data.payment?.id) {
                window.location.href = `/creator/${creatorId}/payments/${data.payment.id}/pay`;
                return;
            }
            else {
                setRenewErr(data.error || 'Failed to initiate renewal invoice.');
            }
        }
        catch {
            setRenewErr('Network error while creating renewal invoice.');
        }
        finally {
            setRenewingSubId(null);
        }
    };
    useEffect(() => {
        if (targetWebsiteId && websites.length > 0) {
            const matched = websites.find((w: any) => String(w.id) === String(targetWebsiteId));
            if (matched) {
                setTimeout(() => {
                    setSelectedWebsiteForSettings(matched);
                    setLoadingSettings(true);
                    fetch(`/api/marketing/creator/website-settings?websiteId=${matched.id}`)
                        .then((r: any) => r.json())
                        .then((data: any) => {
                        if (data.success && data.settings) {
                            setSiteSettings(data.settings);
                        }
                        else {
                            setSiteSettings({
                                site_title: matched.name || '',
                                tagline: matched.tagline || '',
                                contact_email: matched.contact_email || creator?.email || '',
                                contact_phone: matched.contact_phone || creator?.phone || '',
                                primary_color: matched.primary_color || '#2563eb',
                                secondary_color: matched.secondary_color || '#1e40af',
                                currency: matched.currency || 'BDT',
                            });
                        }
                    })
                        .catch(() => setSettingsErr('Failed to load website settings.'))
                        .finally(() => setLoadingSettings(false));
                }, 0);
            }
        }
    }, [targetWebsiteId, websites, creator]);
    const daysRemaining = stats?.daysRemaining ?? (activeSubscription?.current_period_end ? 30 : 0);
    const maxWebsites = stats?.maxWebsites || activeSubscription?.websitesAllowed || activeSubscription?.max_websites || 1;
    const isSubActive = Boolean(activeSubscription && stats?.hasActivePackage);
    const handleOpenSettings = async (website: any) => {
        setSelectedWebsiteForSettings(website);
        setLoadingSettings(true);
        setSettingsMsg('');
        setSettingsErr('');
        try {
            const res = await fetch(`/api/marketing/creator/website-settings?websiteId=${website.id}`);
            const data = await res.json();
            if (data.success && data.settings) {
                setSiteSettings(data.settings);
            }
            else {
                setSiteSettings({
                    site_title: website.name || '',
                    tagline: website.tagline || '',
                    contact_email: website.contact_email || creator?.email || '',
                    contact_phone: website.contact_phone || creator?.phone || '',
                    primary_color: website.primary_color || '#2563eb',
                    secondary_color: website.secondary_color || '#1e40af',
                    currency: website.currency || 'BDT',
                });
            }
        }
        catch {
            setSettingsErr('Failed to load website settings.');
        }
        finally {
            setLoadingSettings(false);
        }
    };
    const handleSaveSettings = async (e: any) => {
        e.preventDefault();
        if (!selectedWebsiteForSettings)
            return;
        setSavingSettings(true);
        setSettingsMsg('');
        setSettingsErr('');
        try {
            const res = await fetch('/api/marketing/creator/website-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    websiteId: selectedWebsiteForSettings.id,
                    ...siteSettings,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setSettingsMsg('Website settings saved successfully.');
                if (refetch)
                    await refetch();
                setTimeout(() => {
                    setSelectedWebsiteForSettings(null);
                    setSettingsMsg('');
                }, 1000);
            }
            else {
                setSettingsErr(data.error || 'Failed to save settings.');
            }
        }
        catch {
            setSettingsErr('Network error saving settings.');
        }
        finally {
            setSavingSettings(false);
        }
    };
    return (<div className="w-full space-y-4 text-xs text-slate-800">
      <div className="bg-white border border-slate-200 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <h1 className="text-base font-semibold text-slate-900">
              Subscription & Website Ecosystem
            </h1>
            <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border ${isSubActive
            ? 'bg-primary/10 text-primary border-primary/20'
            : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
              {isSubActive ? 'Active Plan' : 'Inactive'}
            </span>
          </div>
          <p className="text-slate-500 text-xs">
            Review active tier terms, website limits, branding settings, and staff module permissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/creator/${creatorId}/purchases`} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors">
            Upgrade / Renew Plan
          </Link>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Purchased Subscriptions & Plans ({displaySubscriptions.length})
          </h2>
          <span className="text-[11px] text-slate-500">
            {stats.activeSubscriptionsCount || (activeSubscription ? 1 : 0)} Active Tier(s)
          </span>
        </div>

        {renewMsg && (<div className="p-3 rounded border bg-primary/5 border-primary/20 text-primary text-xs font-medium">
            {renewMsg}
          </div>)}
        {renewErr && (<div className="p-3 rounded border bg-secondary/10 border-secondary/30 text-secondary text-xs font-medium">
            {renewErr}
          </div>)}

        {displaySubscriptions.length === 0 ? (<div className="bg-white border border-slate-200 rounded p-6 text-center space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">No Purchased Subscriptions Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              You do not currently have any purchased subscription plans. Purchase a package to activate website hosting and campus capabilities.
            </p>
            <div className="pt-2">
              <Link href="/packages" className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium inline-block transition-colors">
                Explore Subscription Packages &rarr;
              </Link>
            </div>
          </div>) : (<div className="grid grid-cols-1 gap-3.5">
            {displaySubscriptions.map((sub: any) => {
                const isActive = sub.is_active || ['active', 'completed'].includes(String(sub.status || '').toLowerCase());
                const websitesAllowed = Number(sub.websitesAllowed ?? sub.max_websites ?? 1);
                const websitesUsed = Number(sub.websitesUsed ?? sub.websites_count ?? 0);
                const websitesRemaining = Math.max(0, websitesAllowed - websitesUsed);
                const canCreate = isActive && websitesRemaining > 0;
                const subWebsites = sub.provisioned_websites || websites.filter((w: any) => String(w.subscription_id) === String(sub.id));
                return (<div key={sub.id} className={`bg-white border rounded-lg p-4 transition-all shadow-sm ${isActive ? 'border-slate-300 ring-1 ring-slate-100' : 'border-slate-200 bg-slate-50/50'}`}>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{sub.package_name}</h3>
                        <span className={`text-[9px] font-semibold px-2 py-0.5 rounded border uppercase tracking-wider ${isActive
                        ? 'bg-primary/10 text-primary border-primary/20'
                        : sub.status === 'past_due'
                            ? 'bg-secondary/10 text-secondary border-secondary/30'
                            : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                          {sub.status || 'Active'}
                        </span>
                        <span className="text-[10px] text-slate-500 capitalize bg-slate-100 px-2 py-0.5 rounded font-mono">
                          {sub.billing_interval || sub.billing_cycle || 'monthly'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {sub.package_tagline || sub.package_description || 'Full Educational SaaS Multi-Tenant Platform'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button type="button" disabled={renewingSubId === sub.id} onClick={() => handleRenew(sub)} className="px-2.5 py-1 rounded border border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 font-medium text-xs transition-colors cursor-pointer inline-flex items-center gap-1 disabled:opacity-50">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
                        </svg>
                        {renewingSubId === sub.id ? 'Renewing...' : 'Renew Package'}
                      </button>
                      {(packages || []).some((p: any) => Number(p.id) !== Number(sub.package_id)) && (<button type="button" onClick={() => {
                        const candidates = (packages || []).filter((p: any) => Number(p.id) !== Number(sub.package_id));
                        setUpgradeSub(sub);
                        setUpgradeTargetId(candidates[0]?.id ? Number(candidates[0].id) : null);
                        setUpgradeCycle((sub.billing_interval || sub.billing_cycle || 'monthly').toLowerCase() === 'yearly' ? 'yearly' : 'monthly');
                        setRenewErr('');
                    }} className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium text-xs transition-colors cursor-pointer">
                          Change / Upgrade
                        </button>)}
                      {sub.payment_id && (<Link href={`/creator/${creatorId}/payments/${sub.payment_id}`} className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium text-xs transition-colors">
                          View Receipt
                        </Link>)}
                      {canCreate && (<Link href={`/creator/${creatorId}/workspace/new?subscriptionId=${sub.id}`} className="px-3 py-1 rounded bg-primary hover:bg-primary/90 text-white font-medium text-xs transition-colors inline-flex items-center gap-1">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/>
                          </svg>
                          Create Website
                        </Link>)}
                      {!canCreate && isActive && (<span className="px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-500 text-[11px] font-medium">
                          Websites Limit Full ({websitesUsed}/{websitesAllowed})
                        </span>)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 py-3 border-b border-slate-100">
                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">Websites Quota</span>
                      <div className="text-xs font-semibold text-slate-900 font-mono">
                        {websitesUsed} / {websitesAllowed}
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {websitesRemaining} slot(s) free
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">Teachers Limit</span>
                      <div className="text-xs font-semibold text-slate-900 font-mono">
                        {Number(sub.max_teachers ?? 0).toLocaleString()} Max
                      </div>
                      <span className="text-[10px] text-slate-500">Faculty accounts</span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">Staff Limit</span>
                      <div className="text-xs font-semibold text-slate-900 font-mono">
                        {Number(sub.max_staff ?? 0).toLocaleString()} Max
                      </div>
                      <span className="text-[10px] text-slate-500">Administrative staff</span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">Students Limit</span>
                      <div className="text-xs font-semibold text-slate-900 font-mono">
                        {Number(sub.max_students ?? 0).toLocaleString()} Max
                      </div>
                      <span className="text-[10px] text-slate-500">Enrolled capacity</span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">Cloud Storage</span>
                      <div className="text-xs font-semibold text-slate-900 font-mono">
                        {Number(sub.max_storage_mb ?? 0) >= 1024
                            ? (Number(sub.max_storage_mb) % 1024 === 0
                                ? `${Number(sub.max_storage_mb) / 1024} GB`
                                : `${(Number(sub.max_storage_mb) / 1024).toFixed(1)} GB`)
                            : `${Number(sub.max_storage_mb ?? 0)} MB`}
                      </div>
                      <span className="text-[10px] text-slate-500">Document storage</span>
                    </div>

                    <div className="space-y-0.5 col-span-2 sm:col-span-1">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">Subscription Period</span>
                      <div className="text-xs font-semibold text-slate-900 font-mono">
                        {sub.daysRemaining !== undefined ? `${sub.daysRemaining} Days Left` : 'Active'}
                      </div>
                      <span className="text-[10px] text-slate-500">
                        Ends: {sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString() : 'Continuous'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-b border-slate-100 pb-3">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1.5">
                          Connected Home Modules ({Array.isArray(sub.home_modules) ? sub.home_modules.length : 0})
                        </span>
                        {Array.isArray(sub.home_modules) && sub.home_modules.length > 0 ? (<div className="flex flex-wrap gap-1.5">
                            {sub.home_modules.map((hm: any) => (<span key={hm.id || hm.slug} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary/5 border border-primary/20 text-primary text-[11px] font-medium">
                                <span>{hm.name}</span>
                                <span className="text-[10px] text-primary/70 font-mono">{hm.path}</span>
                              </span>))}
                          </div>) : (<p className="text-[11px] text-slate-400 italic">No home modules connected to this package.</p>)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1.5">
                          Control Modules ({Array.isArray(sub.control_modules) ? sub.control_modules.length : 0})
                        </span>
                        {Array.isArray(sub.control_modules) && sub.control_modules.length > 0 ? (<div className="flex flex-wrap gap-1.5">
                            {sub.control_modules.map((cm: any) => (<span key={cm.id || cm.slug} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium">
                                <span>{cm.name}</span>
                              </span>))}
                          </div>) : (<p className="text-[11px] text-slate-400 italic">No control modules attached.</p>)}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-semibold text-slate-700">
                        Websites Attached to this Plan ({subWebsites.length})
                      </span>
                      {canCreate && (<Link href={`/creator/${creatorId}/workspace/new?subscriptionId=${sub.id}`} className="text-[11px] text-primary hover:underline font-medium">
                          + Provision new website for this plan
                        </Link>)}
                    </div>

                    {subWebsites.length === 0 ? (<p className="text-[11px] text-slate-400 italic">
                        No websites created under this subscription package yet.
                      </p>) : (<div className="flex flex-wrap gap-2 pt-0.5">
                        {subWebsites.map((w: any) => (<div key={w.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-xs">
                            <span className="font-semibold text-slate-800">{w.name}</span>
                            <span className="text-slate-400 font-mono text-[10px]">({w.subdomain})</span>
                            <Link href={`/creator/${creatorId}/workspace/${w.subdomain || w.slug}`} className="text-primary hover:underline font-medium text-[10px] ml-1">
                              Workspace &rarr;
                            </Link>
                          </div>))}
                      </div>)}
                  </div>
                </div>);
            })}
          </div>)}
        {upgradeSub && (<div className="bg-white rounded border border-slate-200 p-4 space-y-3 text-xs shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Change or Upgrade Package
                </h3>
                <p className="text-[11px] text-slate-500">
                  Current plan: {upgradeSub.package_name}. Select another package below to switch after payment.
                </p>
              </div>
              <button type="button" onClick={() => setUpgradeSub(null)} className="text-slate-400 hover:text-slate-700 font-medium cursor-pointer">
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(packages || []).filter((p: any) => Number(p.id) !== Number(upgradeSub.package_id)).map((pkg: any) => {
                    const isPicked = Number(upgradeTargetId) === Number(pkg.id);
                    const rate = upgradeCycle === 'yearly' ? Number(pkg.bdt_per_month || 0) * 12 : Number(pkg.bdt_per_month || 0);
                    return (<button key={pkg.id} type="button" onClick={() => setUpgradeTargetId(Number(pkg.id))} className={`p-3 rounded border text-left cursor-pointer transition-colors ${isPicked
                            ? 'border-slate-900 bg-slate-50 font-semibold text-slate-900'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{pkg.name}</span>
                      <span className="font-mono font-semibold text-slate-900">৳{rate.toLocaleString()} BDT</span>
                    </div>
                    <span className="block text-[10px] text-slate-500 mt-1">
                      {pkg.max_students} students · {pkg.max_teachers} teachers · {pkg.max_staff} staff
                    </span>
                  </button>);
                })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="inline-flex rounded border border-slate-200 p-0.5 bg-slate-50">
                <button type="button" onClick={() => setUpgradeCycle('monthly')} className={`px-3 py-1 rounded text-[11px] font-medium cursor-pointer ${upgradeCycle === 'monthly' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
                  Monthly (30d)
                </button>
                <button type="button" onClick={() => setUpgradeCycle('yearly')} className={`px-3 py-1 rounded text-[11px] font-medium cursor-pointer ${upgradeCycle === 'yearly' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
                  Yearly (365d)
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setUpgradeSub(null)} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer">
                  Cancel
                </button>
                <button type="button" disabled={upgrading || !upgradeTargetId} onClick={handleStartUpgrade} className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
                  {upgrading ? 'Creating Invoice...' : 'Proceed to Payment →'}
                </button>
              </div>
            </div>
          </div>)}
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Provisioned Websites ({websites.length})</h2>
            <p className="text-[11px] text-slate-500">
              Configure branding and manage staff module permissions for websites in your subscription.
            </p>
          </div>
          <Link href={`/creator/${creatorId}/workspace/new`} className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-medium text-xs">
            New Website
          </Link>
        </div>

        {websites.length === 0 ? (<div className="py-6 text-center text-slate-400 text-xs">
            No websites provisioned under this subscription yet.
          </div>) : (<div className="divide-y divide-slate-100">
            {websites.map((w: any) => {
                const rawSub = (w.subdomain || '').toLowerCase();
                const cleanSub = rawSub.includes('.') ? rawSub.split('.')[0] : rawSub;
                return (<div key={w.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 text-xs">{w.name}</span>
                      <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border ${w.is_published
                        ? 'bg-primary/10 text-primary border-primary/20'
                        : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                        {w.is_published ? 'Live' : 'Draft'}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {w.subdomain}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleOpenSettings(w)} className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer">
                      Website Settings
                    </button>
                    <Link href={`/creator/${creatorId}/workspace/${w.subdomain || w.slug}?tab=staffs`} className="px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                      Staff &amp; Permissions
                    </Link>
                    <a href={`/sites/${cleanSub}`} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 font-medium">
                      Live
                    </a>
                  </div>
                </div>);
            })}
          </div>)}
      </div>

      {selectedWebsiteForSettings && (<div className="bg-white rounded border border-slate-200 p-5 space-y-4 text-xs shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Website Settings: {selectedWebsiteForSettings.name}
            </h3>
            <button type="button" onClick={() => setSelectedWebsiteForSettings(null)} className="text-slate-400 hover:text-slate-700 font-medium cursor-pointer">
              Close
            </button>
          </div>

          {settingsErr && (<div className="p-2.5 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
              {settingsErr}
            </div>)}
          {settingsMsg && (<div className="p-2.5 rounded bg-primary/5 border border-primary/20 text-primary font-medium">
              {settingsMsg}
            </div>)}

          {loadingSettings ? (<LoadingScreen fullScreen={false} size="sm" label="Loading settings..."/>) : (<form onSubmit={handleSaveSettings} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Site Title</label>
                <input type="text" required value={siteSettings?.site_title || ''} onChange={(e: any) => setSiteSettings({ ...siteSettings, site_title: e.target.value })} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">Tagline</label>
                <input type="text" value={siteSettings?.tagline || ''} onChange={(e: any) => setSiteSettings({ ...siteSettings, tagline: e.target.value })} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Contact Email</label>
                  <input type="email" value={siteSettings?.contact_email || ''} onChange={(e: any) => setSiteSettings({ ...siteSettings, contact_email: e.target.value })} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Contact Phone</label>
                  <input type="text" value={siteSettings?.contact_phone || ''} onChange={(e: any) => setSiteSettings({ ...siteSettings, contact_phone: e.target.value })} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Primary Color</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={siteSettings?.primary_color || '#2563eb'} onChange={(e: any) => setSiteSettings({ ...siteSettings, primary_color: e.target.value })} className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer"/>
                    <span className="font-mono text-[11px]">{siteSettings?.primary_color}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Secondary Color</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={siteSettings?.secondary_color || '#0ea5e9'} onChange={(e: any) => setSiteSettings({ ...siteSettings, secondary_color: e.target.value })} className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer"/>
                    <span className="font-mono text-[11px]">{siteSettings?.secondary_color}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button type="button" onClick={() => setSelectedWebsiteForSettings(null)} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={savingSettings} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
                  {savingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>)}
        </div>)}

    </div>);
}
export default function CreatorSubscriptionPage() {
    return (<Suspense fallback={<LoadingScreen fullScreen={false} label="Loading subscription details..."/>}>
      <SubscriptionContent />
    </Suspense>);
}
