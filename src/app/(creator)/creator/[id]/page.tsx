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
  } catch {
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
  const locationLabel =
    locationParts.length > 0 ? locationParts.join(', ') : creator?.address || 'Not provided';

  const resolvedSubscriptions =
    activeSubscriptions.length > 0
      ? activeSubscriptions
      : activeSubscription
      ? [activeSubscription]
      : [];
  const primarySub = activeSubscription || resolvedSubscriptions[0] || subscriptions[0] || null;
  const hasActivePackage = Boolean(
    stats?.hasActivePackage ||
      (primarySub &&
        (primarySub.is_active ??
          ['active', 'completed'].includes(String(primarySub.status || '').toLowerCase())))
  );
  const daysRemaining = stats?.daysRemaining ?? primarySub?.daysRemaining ?? 0;
  const maxWebsites =
    stats?.maxWebsites ??
    (hasActivePackage ? primarySub?.websitesAllowed ?? primarySub?.max_websites ?? 1 : 0);

  const publishedWebsitesCount = websites.filter(
    (w: any) => w.is_published || (w.status === 'active' && !w.is_maintenance_mode)
  ).length;
  const pendingPaymentsCount = payments.filter((p: any) =>
    ['unpaid', 'pending', 'due'].includes(String(p.status || '').toLowerCase())
  ).length;
  const openTicketsCount = tickets.filter(
    (t: any) => !['closed', 'resolved'].includes(String(t.status || '').toLowerCase())
  ).length;
  const unreadUpdatesCount =
    stats?.unreadUpdatesCount ?? updates.filter((u: any) => !u.is_read).length;

  const { settledBdt, settledUsd, settledCount } = payments.reduce(
    (acc: any, p: any) => {
      if (['successful', 'completed', 'paid'].includes(String(p.status || '').toLowerCase())) {
        const amt = Number(p.amount || 0);
        const curr = String(p.currency || 'BDT').toUpperCase();
        if (curr === 'BDT') acc.settledBdt += amt;
        else acc.settledUsd += amt;
        acc.settledCount += 1;
      }
      return acc;
    },
    { settledBdt: 0, settledUsd: 0, settledCount: 0 }
  );

  const effectiveCreatorId = creatorId || creator?.id;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      {/* Greeting & Creator Account Information */}
      <div className="magic-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-fg-muted uppercase tracking-wider">
                {greeting}
              </span>
              <span
                className={`text-[10px] ${
                  isVerified ? 'magic-pill-secondary' : 'magic-pill-primary'
                }`}
              >
                {isVerified ? 'Verified Creator' : 'Verification Pending'}
              </span>
              {twoFactorEnabled && (
                <span className="magic-pill text-[10px]">
                  {__t('2FA Protected')}
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-fg">
              {__t('Welcome back')}
              {', '}
              {displayName}
            </h1>
            <p className="text-fg-muted text-xs">
              {__t(
                'Here is an overview of your creator account, workspace capacity, active subscription, and connected websites.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Link
              href={
                hasActivePackage
                  ? `/creator/${effectiveCreatorId}/workspace/new`
                  : '/packages'
              }
              className="magic-btn-primary px-3 py-1.5 text-xs"
            >
              {hasActivePackage ? 'Create Website' : 'Select Package'}
            </Link>
            <Link
              href={`/creator/${effectiveCreatorId}/profile`}
              className="magic-btn-secondary px-3 py-1.5 text-xs"
            >
              {__t('Account Profile')}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-lg bg-bg-subtle border border-border space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
              {__t('Email Address')}
            </span>
            <p className="font-medium text-fg truncate">{creator?.email || '—'}</p>
            <span className="text-[10px] text-fg-muted tabular-nums">
              {__t('Creator ID #')}
              {effectiveCreatorId || '—'}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-bg-subtle border border-border space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
              {__t('Phone Number')}
            </span>
            <p className="font-medium text-fg font-mono tabular-nums">
              {creator?.phone || 'Not provided'}
            </p>
            <span className="text-[10px] text-fg-muted">{__t('Primary contact')}</span>
          </div>

          <div className="p-3 rounded-lg bg-bg-subtle border border-border space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
              {__t('Location')}
            </span>
            <p className="font-medium text-fg truncate">{locationLabel}</p>
            <span className="text-[10px] text-fg-muted">{__t('Registered region')}</span>
          </div>

          <div className="p-3 rounded-lg bg-bg-subtle border border-border space-y-0.5">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
              {__t('Account Activity')}
            </span>
            <p className="font-medium text-fg font-mono tabular-nums">
              {creator?.last_login_at ? formatDate(creator.last_login_at) : 'Active Session'}
            </p>
            <span className="text-[10px] text-fg-muted">
              {__t('Member since')} {formatDate(creator?.created_at)}
            </span>
          </div>
        </div>
      </div>

      {/* Workspace Info Summary */}
      <div className="magic-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-fg">
              {__t('Workspace Summary')}
            </h2>
            <p className="text-[11px] text-fg-muted">
              {__t('Live capacity, billing health, and workspace status.')}
            </p>
          </div>
          <Link
            href={`/creator/${effectiveCreatorId}/workspace`}
            className="text-xs font-medium text-primary hover:underline"
          >
            {__t('Open Workspace')}
            {' →'}
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-bg-subtle border border-border">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-1">
              {__t('Websites Used')}
            </span>
            <div className="text-base font-semibold text-fg font-mono tabular-nums">
              {websites.length} / {maxWebsites}
            </div>
            <span className="text-[10px] text-fg-muted">
              {publishedWebsitesCount} {__t('live &middot')}
              {';'} {Math.max(0, websites.length - publishedWebsitesCount)}{' '}
              {__t('draft or maintenance')}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-bg-subtle border border-border">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-1">
              {__t('Active Plan Time')}
            </span>
            <div className="text-base font-semibold text-fg font-mono tabular-nums">
              {hasActivePackage ? `${daysRemaining} Days Left` : 'No Active Plan'}
            </div>
            <span className="text-[10px] text-fg-muted truncate block">
              {primarySub?.package_name || 'Choose a subscription tier'}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-bg-subtle border border-border">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-1">
              {__t('Billing & Payments')}
            </span>
            {settledBdt > 0 ? (
              <div className="text-base font-semibold text-fg font-mono tabular-nums">
                ৳{settledBdt.toLocaleString()} {__t('BDT')}
              </div>
            ) : settledUsd > 0 ? (
              <div className="text-base font-semibold text-fg font-mono tabular-nums">
                ${settledUsd.toFixed(2)} {__t('USD')}
              </div>
            ) : (
              <div className="text-base font-semibold text-fg font-mono tabular-nums">
                {settledCount} {__t('Settled')}
              </div>
            )}
            <span className="text-[10px] text-fg-muted">
              {pendingPaymentsCount > 0
                ? `${pendingPaymentsCount} pending invoice(s)`
                : 'All invoices settled'}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-bg-subtle border border-border">
            <span className="text-[10px] uppercase font-semibold text-fg-subtle block mb-1">
              {__t('Support & Alerts')}
            </span>
            <div className="text-base font-semibold text-fg font-mono tabular-nums">
              {openTicketsCount} {__t('Open Tickets')}
            </div>
            <span className="text-[10px] text-fg-muted">
              {unreadUpdatesCount} unread release update(s)
            </span>
          </div>
        </div>
      </div>

      {/* Subscription Info */}
      <div className="magic-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-fg">
              {__t('Subscription Info')}
            </h2>
            <p className="text-[11px] text-fg-muted">
              {__t('Current plan entitlements, billing interval, and renewal window.')}
            </p>
          </div>
          <Link
            href={`/creator/${effectiveCreatorId}/subscription`}
            className="text-xs font-medium text-primary hover:underline"
          >
            {__t('Manage Subscription')}
            {' →'}
          </Link>
        </div>

        {primarySub ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-bg-subtle border border-border rounded-lg p-3.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-fg">
                    {primarySub.package_name || 'Subscription Plan'}
                  </span>
                  <span
                    className={`text-[10px] uppercase ${
                      hasActivePackage ? 'magic-pill-secondary' : 'magic-pill-primary'
                    }`}
                  >
                    {primarySub.status || (hasActivePackage ? 'Active' : 'Inactive')}
                  </span>
                </div>
                <p className="text-[11px] text-fg-muted">
                  {primarySub.package_tagline ||
                    primarySub.package_description ||
                    'Institutional SaaS Hosting & Management'}
                </p>
              </div>

              <div className="text-left sm:text-right font-mono text-[11px] text-fg-muted space-y-0.5 tabular-nums">
                <div className="capitalize font-sans font-semibold text-fg">
                  {__t('Cycle')}
                  {':'} {primarySub.billing_interval || primarySub.billing_cycle || 'monthly'}
                </div>
                <div>
                  {__t('Valid')}
                  {':'} {formatDate(primarySub.current_period_start)} &rarr;{' '}
                  {formatDate(primarySub.current_period_end)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border border-border bg-surface">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                  {__t('Students Quota')}
                </span>
                <span className="text-sm font-semibold font-mono text-fg tabular-nums">
                  {Number(primarySub.max_students ?? 0).toLocaleString()} {__t('Max')}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-border bg-surface">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                  {__t('Teachers Quota')}
                </span>
                <span className="text-sm font-semibold font-mono text-fg tabular-nums">
                  {Number(primarySub.max_teachers ?? 0).toLocaleString()} {__t('Max')}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-border bg-surface">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                  {__t('Admin Quota')}
                </span>
                <span className="text-sm font-semibold font-mono text-fg tabular-nums">
                  {Number(primarySub.max_admins ?? 0).toLocaleString()} {__t('Max')}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-border bg-surface">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle block">
                  {__t('Storage Limit')}
                </span>
                <span className="text-sm font-semibold font-mono text-fg tabular-nums">
                  {formatStorage(Number(primarySub.max_storage_mb ?? 5120))}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-lg bg-bg-subtle border border-border text-center space-y-2">
            <p className="text-fg font-medium">
              {__t('You do not have an active subscription plan yet.')}
            </p>
            <p className="text-[11px] text-fg-muted">
              {__t(
                'Subscribe to a package to unlock institutional website provisioning, student/teacher panels, and online billing.'
              )}
            </p>
            <div className="pt-1">
              <Link href="/packages" className="magic-btn-primary px-3 py-1.5 text-xs">
                {__t('Browse Packages')}
                {' →'}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Websites Info */}
      <div className="magic-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-border pb-2.5">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-fg">
              Websites Info ({websites.length})
            </h2>
            <p className="text-[11px] text-fg-muted">
              {__t('Connected educational campuses, domains, themes, and publishing state.')}
            </p>
          </div>
          <Link
            href={`/creator/${effectiveCreatorId}/workspace`}
            className="text-xs font-medium text-primary hover:underline"
          >
            {__t('Manage Websites')}
            {' →'}
          </Link>
        </div>

        {websites.length === 0 ? (
          <div className="p-5 rounded-lg bg-bg-subtle border border-border text-center space-y-2">
            <p className="text-fg font-medium">
              {__t('No websites created in your workspace yet.')}
            </p>
            <p className="text-[11px] text-fg-muted">
              {hasActivePackage
                ? 'Your subscription slot is ready. Provision your website to configure domains, admin, and academic hierarchy.'
                : 'Purchase a subscription plan first to provision and launch your campus website.'}
            </p>
            <div className="pt-1">
              <Link
                href={
                  hasActivePackage
                    ? `/creator/${effectiveCreatorId}/workspace/new`
                    : '/packages'
                }
                className="magic-btn-primary px-3 py-1.5 text-xs"
              >
                {hasActivePackage ? 'Provision Website' : 'Explore Packages'} &rarr;
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                  <th className="pb-2 pr-3">{__t('Website')}</th>
                  <th className="pb-2 pr-3">{__t('Subdomain / Domain')}</th>
                  <th className="pb-2 pr-3">{__t('Type')}</th>
                  <th className="pb-2 pr-3">{__t('Theme & Currency')}</th>
                  <th className="pb-2 pr-3">{__t('Status')}</th>
                  <th className="pb-2 text-right">{__t('Links')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-fg-muted">
                {websites.map((w: any) => {
                  const subKey = String(w.subdomain || w.slug || '').split('.')[0];
                  const isLive = Boolean(
                    w.is_published || (w.status === 'active' && !w.is_maintenance_mode)
                  );
                  return (
                    <tr key={w.id} className="hover:bg-surface-hover transition-colors">
                      <td className="py-2.5 pr-3 font-medium text-fg">
                        <div>{w.name}</div>
                        <div className="text-[10px] text-fg-subtle font-mono tabular-nums">
                          {__t('Storage')}
                          {':'} {formatStorage(Number(w.storage_used_mb || 0))}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">
                        <div className="text-fg">{w.subdomain || w.slug}</div>
                        {w.custom_domain && (
                          <div className="text-[10px] text-fg-subtle">
                            {__t('Custom')}
                            {':'} {w.custom_domain}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 capitalize text-fg-muted">
                        {w.institution_type || 'School'}
                      </td>
                      <td className="py-2.5 pr-3 text-fg-muted">
                        <span className="capitalize">{w.theme || 'default'}</span>{' '}
                        {__t('&middot')}
                        {';'} <span className="font-mono">{w.currency || 'BDT'}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`text-[10px] ${
                            isLive
                              ? 'magic-pill-secondary'
                              : w.is_maintenance_mode
                              ? 'magic-pill-primary'
                              : 'magic-pill'
                          }`}
                        >
                          {isLive
                            ? 'Live'
                            : w.is_maintenance_mode
                            ? 'Maintenance'
                            : w.status || 'Draft'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                        <Link
                          href={`/creator/${effectiveCreatorId}/workspace/${subKey}`}
                          className="text-fg hover:text-primary hover:underline font-medium"
                        >
                          {__t('Manage')}
                        </Link>
                        {subKey && (
                          <a
                            href={`/sites/${subKey}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline font-medium"
                          >
                            {__t('Visit Site')}
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
