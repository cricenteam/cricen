'use client';
import { useContext } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
import {
  FiBarChart2,
  FiGlobe,
  FiRepeat,
  FiPackage,
  FiCreditCard,
  FiLifeBuoy,
  FiStar,
  FiZap,
  FiUser,
  FiShield,
  FiBell,
  FiLayout,
  FiHome,
  FiLogOut,
  FiX,
} from 'react-icons/fi';
import { Context } from 'src/component/helper/Context';
import { creatorFetch } from 'src/app/(creator)/creator/api';

export const CREATOR_ICON_MAP: Record<string, any> = {
  'bar-chart': FiBarChart2,
  'globe': FiGlobe,
  'repeat': FiRepeat,
  'package': FiPackage,
  'credit-card': FiCreditCard,
  'life-buoy': FiLifeBuoy,
  'star': FiStar,
  'zap': FiZap,
  'bell': FiBell,
  'user': FiUser,
  'shield': FiShield,
  'layout': FiLayout,
};

export function getCreatorModuleIcon(iconKey?: string) {
  return (iconKey && CREATOR_ICON_MAP[iconKey]) || FiBarChart2;
}

export const CREATOR_NAV_SECTIONS = [
  {
    title: 'Workspace',
    links: [
      { href: '', label: 'Overview', exact: true, iconKey: 'bar-chart', icon: FiBarChart2 },
      { href: '/notifications', label: 'Notifications', iconKey: 'bell', icon: FiBell },
      { href: '/workspace', label: 'Websites', iconKey: 'globe', icon: FiGlobe },
      { href: '/themes', label: 'Themes', iconKey: 'layout', icon: FiLayout },
      { href: '/subscription', label: 'Subscription', iconKey: 'repeat', icon: FiRepeat },
      { href: '/purchases', label: 'Packages', iconKey: 'package', icon: FiPackage },
      { href: '/payments', label: 'Payments', iconKey: 'credit-card', icon: FiCreditCard },
    ],
  },
  {
    title: 'Support',
    links: [
      { href: '/tickets', label: 'Tickets', iconKey: 'life-buoy', icon: FiLifeBuoy },
      { href: '/reviews', label: 'Reviews', iconKey: 'star', icon: FiStar },
      { href: '/updates', label: 'Updates', iconKey: 'zap', icon: FiZap },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/profile', label: 'Profile', iconKey: 'user', icon: FiUser },
      { href: '/settings', label: 'Security', iconKey: 'shield', icon: FiShield },
    ],
  },
];

export default function CreatorSidebar({
  isOpen,
  onClose,
  creator,
  activeSubscription,
  subscriptions = [],
  purchases = [],
  websites = [],
  stats = {},
  unreadUpdatesCount = 0,
}: any) {
  const { t } = useTranslation('common');
  const pathname = usePathname();
  const router = useRouter();
  const { setCreator, fetchCurrentUser } = useContext<any>(Context) || {};
  const creatorId = creator?.id;
  const basePath = creatorId ? `/creator/${creatorId}` : '/creator/login';
  const hasActivePlan = Boolean(stats?.hasActivePackage || activeSubscription?.is_active);
  const hasPurchaseHistory =
    (stats?.totalPurchases ?? purchases.length) > 0 ||
    (stats?.totalSubscriptions ?? subscriptions.length) > 0;
  const daysRemaining =
    stats?.daysRemaining ?? (activeSubscription?.current_period_end ? 30 : 0);
  const maxWebsites =
    stats?.maxWebsites ??
    (activeSubscription?.is_active
      ? activeSubscription?.websitesAllowed ?? activeSubscription?.max_websites ?? 1
      : 0);
  const websitesCount = websites.length;

  const isLinkActive = (link: any) => {
    const fullHref = `${basePath}${link.href}`;
    if (link.exact) {
      return pathname === fullHref || pathname === `${fullHref}/`;
    }
    return pathname.startsWith(fullHref);
  };

  const handleLogout = async () => {
    try {
      await creatorFetch('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch (_: any) {}
    if (typeof setCreator === 'function') {
      setCreator(null);
    }
    if (typeof fetchCurrentUser === 'function') {
      fetchCurrentUser();
    }
    router.push('/creator/login');
  };

  const navContent = (
    <div className="flex flex-col h-full overflow-y-auto bg-surface text-fg text-xs">
      <div className="h-12 px-4 flex items-center justify-between border-b border-border bg-surface sticky top-0 z-10">
        <Link
          href={basePath}
          className="font-semibold text-fg tracking-tight text-sm hover:text-primary transition-colors"
        >
          {t('Creator')}
        </Link>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="md:hidden magic-btn-secondary px-2 py-1 text-xs cursor-pointer"
            aria-label={t('Close')}
          >
            <FiX className="w-3.5 h-3.5" />
            <span>{t('Close')}</span>
          </button>
        )}
      </div>

      <div className="p-2.5 space-y-4 flex-1">
        {CREATOR_NAV_SECTIONS.map((section: any) => (
          <div key={section.title} className="space-y-0.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle px-2.5 py-1">
              {t(section.title)}
            </div>
            {section.links.map((link: any) => {
              const active = isLinkActive(link);
              const targetHref = `${basePath}${link.href}`;
              const Icon = link.icon || getCreatorModuleIcon(link.iconKey);
              return (
                <Link
                  key={link.label}
                  href={targetHref}
                  onClick={onClose}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                    active
                      ? 'bg-primary-soft text-primary font-semibold border border-primary-border'
                      : 'text-fg-muted hover:text-fg hover:bg-surface-hover font-normal border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {Icon && (
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-primary' : 'text-fg-subtle'
                        }`}
                      />
                    )}
                    <span className="truncate">{t(link.label)}</span>
                  </span>

                  {link.href === '/workspace' && websitesCount > 0 && (
                    <span className="magic-pill text-[10px] tabular-nums">
                      {websitesCount}
                    </span>
                  )}
                  {link.href === '/updates' && unreadUpdatesCount > 0 && (
                    <span className="magic-pill-primary text-[10px] tabular-nums">
                      {unreadUpdatesCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <div className="p-3 m-2.5 rounded-lg border border-border bg-bg-subtle space-y-2 text-xs">
        <div className="flex items-center justify-between text-[11px] font-medium">
          <span className="text-fg-muted">{t('Websites Quota')}</span>
          <span className="text-fg font-mono tabular-nums">
            {websitesCount} / {maxWebsites}
          </span>
        </div>
        <div className="w-full h-1.5 bg-surface-muted rounded-full overflow-hidden border border-border">
          <div
            className="h-full bg-primary rounded-full transition-all"
            style={{
              width: `${
                maxWebsites > 0
                  ? Math.min(100, Math.round((websitesCount / maxWebsites) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] pt-0.5 text-fg-muted">
          <span>
            {hasActivePlan
              ? daysRemaining > 0
                ? `${daysRemaining}d remaining`
                : 'Active'
              : hasPurchaseHistory
              ? 'Plan expired'
              : 'No purchases'}
          </span>
          {hasActivePlan || hasPurchaseHistory ? (
            <Link
              href={`${basePath}/purchases`}
              className="text-primary font-semibold hover:underline"
            >
              {t('Renew / Change')}
            </Link>
          ) : (
            <Link
              href="/packages"
              className="text-primary font-semibold hover:underline"
            >
              {t('Purchase Plan')}
            </Link>
          )}
        </div>
      </div>

      <div className="p-2.5 border-t border-border bg-surface space-y-1.5 sticky bottom-0">
        <Link
          href="/"
          onClick={onClose}
          className="magic-btn-secondary w-full py-1.5 px-3 text-xs"
        >
          <FiHome className="w-3.5 h-3.5 shrink-0" />
          <span>{t('Home')}</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-1.5 border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light py-1.5 px-3 rounded-md font-medium transition-colors text-xs cursor-pointer"
        >
          <FiLogOut className="w-3.5 h-3.5 shrink-0" />
          <span>{t('Logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div
        className={`fixed inset-0 bg-dark/40 z-50 md:hidden transition-opacity duration-200 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed top-0 left-0 bottom-0 w-64 max-w-[85vw] bg-surface z-50 md:hidden flex flex-col justify-between border-r border-border transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label={t('Creator Mobile Navigation')}
      >
        {navContent}
      </aside>

      <aside
        className="hidden md:flex md:w-56 md:flex-col md:shrink-0 bg-surface border-r border-border h-screen sticky top-0 z-30"
        aria-label={t('Creator Desktop Navigation')}
      >
        {navContent}
      </aside>
    </>
  );
}
