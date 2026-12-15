'use client';
import Link from 'next/link';
import { useCreator } from './layout';
import useTranslation from 'next-translate/useTranslation';

function getGreetingPrefix() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
}

function formatStorage(mb: number) {
    if (!mb || mb <= 0) return '0 MB';
    if (mb >= 1024) {
        const gb = mb / 1024;
        return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(1)} GB`;
    }
    return `${mb} MB`;
}

function formatDate(iso?: string | null) {
    if (!iso) return '—';
    try {
        return new Date(iso).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    }
    catch {
        return '—';
    }
}

export default function CreatorDashboardPage() {
  const { t: __t } = useTranslation('common');
    const {
        creator,
        creatorId,
        activeSubscription,
        activeSubscriptions = [],
        subscriptions = [],
        websites = [],
        payments = [],
        tickets = [],
        updates = [],
        stats = {},
    } = useCreator();

    const greeting = getGreetingPrefix();
    const displayName = creator?.name || 'Creator';
    const isVerified = Boolean(creator?.email_verified ?? creator?.is_verified);
    const twoFactorEnabled = Boolean(creator?.two_factor_enabled);
    const locationParts = [creator?.city, creator?.country].filter(Boolean);
    const locationLabel = locationParts.length > 0 ? locationParts.join(', ') : (creator?.address || 'Not provided');

    const resolvedSubscriptions = activeSubscriptions.length > 0
        ? activeSubscriptions
        : activeSubscription
            ? [activeSubscription]
            : [];
    const primarySub = activeSubscription || resolvedSubscriptions[0] || subscriptions[0] || null;
    const hasActivePackage = Boolean(
        stats?.hasActivePackage ||
        (primarySub && (primarySub.is_active ?? ['active', 'completed'].includes(String(primarySub.status || '').toLowerCase())))
    );
    const daysRemaining = stats?.daysRemaining ?? (primarySub?.daysRemaining ?? 0);
    const maxWebsites = stats?.maxWebsites ?? (hasActivePackage ? (primarySub?.websitesAllowed ?? primarySub?.max_websites ?? 1) : 0);

    const publishedWebsitesCount = websites.filter((w: any) => w.is_published || (w.status === 'active' && !w.is_maintenance_mode)).length;
    const pendingPaymentsCount = payments.filter((p: any) => ['unpaid', 'pending', 'due'].includes(String(p.status || '').toLowerCase())).length;
    const openTicketsCount = tickets.filter((t: any) => !['closed', 'resolved'].includes(String(t.status || '').toLowerCase())).length;
    const unreadUpdatesCount = stats?.unreadUpdatesCount ?? updates.filter((u: any) => !u.is_read).length;

    const { settledBdt, settledUsd, settledCount } = payments.reduce((acc: any, p: any) => {
        if (['successful', 'completed', 'paid'].includes(String(p.status || '').toLowerCase())) {
            const amt = Number(p.amount || 0);
            const curr = String(p.currency || 'BDT').toUpperCase();
            if (curr === 'BDT') acc.settledBdt += amt;
            else acc.settledUsd += amt;
            acc.settledCount += 1;
        }
        return acc;
    }, { settledBdt: 0, settledUsd: 0, settledCount: 0 });

    const effectiveCreatorId = creatorId || creator?.id;

    return (<div className="w-full space-y-4 text-xs text-slate-800">
      {/* Greeting & Creator Account Information */}
      <div className="bg-white border border-slate-200 rounded p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                {greeting}
              </span>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${isVerified
            ? 'bg-primary/10 text-primary border-primary/20'
            : 'bg-secondary/10 text-secondary border-secondary/30'}`}>
                {isVerified ? 'Verified Creator' : 'Verification Pending'}
              </span>
              {twoFactorEnabled && (<span className="text-[10px] font-medium px-2 py-0.5 rounded border bg-slate-100 text-slate-700 border-slate-200">
                  {__t("2FA Protected")}</span>)}
            </div>
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900">
              {__t("Welcome back")}{","}{' '}{displayName}
            </h1>
            <p className="text-slate-500 text-xs">
              {__t("Here is an overview of your creator account, workspace capacity, active subscription, and connected websites.")}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Link href={hasActivePackage ? `/creator/${effectiveCreatorId}/workspace/new` : '/packages'} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors">
              {hasActivePackage ? 'Create Website' : 'Select Package'}
            </Link>
            <Link href={`/creator/${effectiveCreatorId}/profile`} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium transition-colors">
              {__t("Account Profile")}</Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded bg-slate-50 border border-slate-200/80 space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Email Address")}</span>
            <p className="font-medium text-slate-900 truncate">{creator?.email || '—'}</p>
            <span className="text-[10px] text-slate-500">{__t("Creator ID #")}{effectiveCreatorId || '—'}</span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200/80 space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Phone Number")}</span>
            <p className="font-medium text-slate-900 font-mono">{creator?.phone || 'Not provided'}</p>
            <span className="text-[10px] text-slate-500">{__t("Primary contact")}</span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200/80 space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Location")}</span>
            <p className="font-medium text-slate-900 truncate">{locationLabel}</p>
            <span className="text-[10px] text-slate-500">{__t("Registered region")}</span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200/80 space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Account Activity")}</span>
            <p className="font-medium text-slate-900 font-mono">
              {creator?.last_login_at ? formatDate(creator.last_login_at) : 'Active Session'}
            </p>
            <span className="text-[10px] text-slate-500">
              {__t("Member since")}{' '}{formatDate(creator?.created_at)}
            </span>
          </div>
        </div>
      </div>

      {/* Workspace Info Summary */}
      <div className="bg-white border border-slate-200 rounded p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{__t("Workspace Summary")}</h2>
            <p className="text-[11px] text-slate-500">{__t("Live capacity, billing health, and workspace status.")}</p>
          </div>
          <Link href={`/creator/${effectiveCreatorId}/workspace`} className="text-xs font-medium text-slate-700 hover:text-slate-900 underline">
            {__t("Open Workspace")}{" →"}</Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{__t("Websites Used")}</span>
            <div className="text-base font-semibold text-slate-900 font-mono">
              {websites.length} / {maxWebsites}
            </div>
            <span className="text-[10px] text-slate-500">
              {publishedWebsitesCount} {__t("live &middot")}{";"}{' '}{Math.max(0, websites.length - publishedWebsitesCount)} {__t("draft or maintenance")}</span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{__t("Active Plan Time")}</span>
            <div className="text-base font-semibold text-slate-900 font-mono">
              {hasActivePackage ? `${daysRemaining} Days Left` : 'No Active Plan'}
            </div>
            <span className="text-[10px] text-slate-500 truncate block">
              {primarySub?.package_name || 'Choose a subscription tier'}
            </span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{__t("Billing & Payments")}</span>
            {settledBdt > 0 ? (<div className="text-base font-semibold text-slate-900 font-mono">
                ৳{settledBdt.toLocaleString()} {__t("BDT")}</div>) : settledUsd > 0 ? (<div className="text-base font-semibold text-slate-900 font-mono">
                ${settledUsd.toFixed(2)} {__t("USD")}</div>) : (<div className="text-base font-semibold text-slate-900 font-mono">
                {settledCount} {__t("Settled")}</div>)}
            <span className="text-[10px] text-slate-500">
              {pendingPaymentsCount > 0 ? `${pendingPaymentsCount} pending invoice(s)` : 'All invoices settled'}
            </span>
          </div>

          <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{__t("Support & Alerts")}</span>
            <div className="text-base font-semibold text-slate-900 font-mono">
              {openTicketsCount} {__t("Open Tickets")}</div>
            <span className="text-[10px] text-slate-500">
              {unreadUpdatesCount} unread release update(s)
            </span>
          </div>
        </div>
      </div>

      {/* Subscription Info */}
      <div className="bg-white border border-slate-200 rounded p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{__t("Subscription Info")}</h2>
            <p className="text-[11px] text-slate-500">{__t("Current plan entitlements, billing interval, and renewal window.")}</p>
          </div>
          <Link href={`/creator/${effectiveCreatorId}/subscription`} className="text-xs font-medium text-slate-700 hover:text-slate-900 underline">
            {__t("Manage Subscription")}{" →"}</Link>
        </div>

        {primarySub ? (<div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded p-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{primarySub.package_name || 'Subscription Plan'}</span>
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded border uppercase ${hasActivePackage
                ? 'bg-primary/10 text-primary border-primary/25'
                : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                    {primarySub.status || (hasActivePackage ? 'Active' : 'Inactive')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {primarySub.package_tagline || primarySub.package_description || 'Institutional SaaS Hosting & Management'}
                </p>
              </div>

              <div className="text-left sm:text-right font-mono text-[11px] text-slate-600 space-y-0.5">
                <div className="capitalize font-sans font-semibold text-slate-900">
                  {__t("Cycle")}{":"}{' '}{primarySub.billing_interval || primarySub.billing_cycle || 'monthly'}
                </div>
                <div>
                  {__t("Valid")}{":"}{' '}{formatDate(primarySub.current_period_start)} &rarr; {formatDate(primarySub.current_period_end)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-2.5 rounded border border-slate-200 bg-white">
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Students Quota")}</span>
                <span className="text-sm font-semibold font-mono text-slate-900">
                  {Number(primarySub.max_students ?? 0).toLocaleString()} {__t("Max")}</span>
              </div>
              <div className="p-2.5 rounded border border-slate-200 bg-white">
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Teachers Quota")}</span>
                <span className="text-sm font-semibold font-mono text-slate-900">
                  {Number(primarySub.max_teachers ?? 0).toLocaleString()} {__t("Max")}</span>
              </div>
              <div className="p-2.5 rounded border border-slate-200 bg-white">
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Staff Quota")}</span>
                <span className="text-sm font-semibold font-mono text-slate-900">
                  {Number(primarySub.max_staff ?? 0).toLocaleString()} {__t("Max")}</span>
              </div>
              <div className="p-2.5 rounded border border-slate-200 bg-white">
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">{__t("Storage Limit")}</span>
                <span className="text-sm font-semibold font-mono text-slate-900">
                  {formatStorage(Number(primarySub.max_storage_mb ?? 5120))}
                </span>
              </div>
            </div>
          </div>) : (<div className="p-5 rounded bg-slate-50 border border-slate-200/80 text-center space-y-2">
            <p className="text-slate-700 font-medium">{__t("You do not have an active subscription plan yet.")}</p>
            <p className="text-[11px] text-slate-500">
              {__t("Subscribe to a package to unlock institutional website provisioning, student/teacher panels, and online billing.")}</p>
            <div className="pt-1">
              <Link href="/packages" className="inline-block px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors">
                {__t("Browse Packages")}{" →"}</Link>
            </div>
          </div>)}
      </div>

      {/* Websites Info */}
      <div className="bg-white border border-slate-200 rounded p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Websites Info ({websites.length})</h2>
            <p className="text-[11px] text-slate-500">{__t("Connected educational campuses, domains, themes, and publishing state.")}</p>
          </div>
          <Link href={`/creator/${effectiveCreatorId}/workspace`} className="text-xs font-medium text-slate-700 hover:text-slate-900 underline">
            {__t("Manage Websites")}{" →"}</Link>
        </div>

        {websites.length === 0 ? (<div className="p-5 rounded bg-slate-50 border border-slate-200/80 text-center space-y-2">
            <p className="text-slate-700 font-medium">{__t("No websites created in your workspace yet.")}</p>
            <p className="text-[11px] text-slate-500">
              {hasActivePackage
                ? 'Your subscription slot is ready. Provision your website to configure domains, staff, and academic hierarchy.'
                : 'Purchase a subscription plan first to provision and launch your campus website.'}
            </p>
            <div className="pt-1">
              <Link href={hasActivePackage ? `/creator/${effectiveCreatorId}/workspace/new` : '/packages'} className="inline-block px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium transition-colors">
                {hasActivePackage ? 'Provision Website' : 'Explore Packages'} &rarr;
              </Link>
            </div>
          </div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[10px] uppercase font-semibold">
                  <th className="pb-2 pr-3">{__t("Website")}</th>
                  <th className="pb-2 pr-3">{__t("Subdomain / Domain")}</th>
                  <th className="pb-2 pr-3">{__t("Type")}</th>
                  <th className="pb-2 pr-3">{__t("Theme & Currency")}</th>
                  <th className="pb-2 pr-3">{__t("Status")}</th>
                  <th className="pb-2 text-right">{__t("Links")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {websites.map((w: any) => {
                const subKey = String(w.subdomain || w.slug || '').split('.')[0];
                const isLive = Boolean(w.is_published || (w.status === 'active' && !w.is_maintenance_mode));
                return (<tr key={w.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        <div>{w.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {__t("Storage")}{":"}{' '}{formatStorage(Number(w.storage_used_mb || 0))}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">
                        <div className="text-slate-800">{w.subdomain || w.slug}</div>
                        {w.custom_domain && (<div className="text-[10px] text-slate-500">{__t("Custom")}{":"}{' '}{w.custom_domain}</div>)}
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-slate-600">
                        {w.institution_type || 'School'}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        <span className="capitalize">{w.theme || 'default'}</span> {__t("&middot")}{";"}{' '}<span className="font-mono">{w.currency || 'BDT'}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${isLive
                        ? 'bg-primary/10 text-primary border-primary/20'
                        : w.is_maintenance_mode
                            ? 'bg-secondary/10 text-secondary border-secondary/30'
                            : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                          {isLive ? 'Live' : w.is_maintenance_mode ? 'Maintenance' : (w.status || 'Draft')}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                        <Link href={`/creator/${effectiveCreatorId}/workspace/${subKey}`} className="text-slate-800 hover:underline font-medium">
                          {__t("Manage")}</Link>
                        {subKey && (<a href={`/sites/${subKey}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">
                            {__t("Visit Site")}</a>)}
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>
    </div>);
}
