'use client';
import Link from 'next/link';
import { BiBookOpen, BiCreditCard, BiGridAlt, BiRightArrowAlt, BiShieldQuarter } from 'react-icons/bi';
import { SITE_NAME } from 'src/lib/database/secret';
import useTranslation from 'next-translate/useTranslation';

const SYSTEM_PILLARS = [
  {
    icon: BiBookOpen,
    title: 'Academic Hierarchy & Records',
    description:
      'Department, faculty, class, session, semester, and batch structures paired with automated admissions, classroom content, routines, attendance, and GPA/CGPA processing.',
    href: '/systems/academics',
    cta: 'Explore Academic Architecture',
  },
  {
    icon: BiCreditCard,
    title: 'Payment Gateways & Counter Finance',
    description:
      'Configure encrypted institutional merchant gateways (PayStation, bKash, Nagad, shurjoPay, EPS, Stripe, PayPal, Paddle) alongside purpose-based fee routing and manual counter collection.',
    href: '/systems/payment-handlers',
    cta: 'Explore Payment Handlers',
  },
  {
    icon: BiGridAlt,
    title: 'Dedicated Role Portals',
    description:
      'Isolated dashboards for Staff, Teachers, Officers, Students, Learners, and Institutional Creators with permission-scoped modules and session security.',
    href: '/systems/panels',
    cta: 'Explore Platform Panels',
  },
];

export default function SystemsOverviewPage() {
  const { t } = useTranslation('common');
  return (
    <div className="w-full min-h-screen bg-bg text-fg py-16 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="w-full max-w-7xl mx-auto space-y-12">
        <div className="max-w-3xl space-y-4">
          <span className="magic-pill magic-pill-primary uppercase tracking-wider">
            <BiShieldQuarter className="text-base" />
            <span>{SITE_NAME} {t("System Architecture")}</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-fg leading-tight">
            {t("Unified academic, finance, and portal infrastructure")}
          </h1>
          <p className="text-sm sm:text-base text-fg-muted leading-relaxed">
            {t('Every campus provisioned through {{site}} runs with tenant-isolated data boundaries, configurable academic hierarchies, multi-gateway fee settlement, and dedicated stakeholder portals.', { site: SITE_NAME })}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SYSTEM_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.href} className="magic-card p-6 sm:p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-md bg-primary-soft border border-primary-border text-primary flex items-center justify-center text-xl">
                    <Icon />
                  </div>
                  <h2 className="text-lg font-semibold text-fg tracking-tight">{t(item.title)}</h2>
                  <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                    {t(item.description)}
                  </p>
                </div>

                <Link href={item.href} className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
                  <span>{t(item.cta)}</span>
                  <BiRightArrowAlt className="text-base" />
                </Link>
              </div>
            );
          })}
        </div>

        <div className="magic-card magic-dot-bg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-fg">{t("Ready to launch your institutional workspace?")}</h2>
            <p className="text-xs text-fg-muted">
              {t("Compare package capacities and launch with instant subdomain provisioning.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/packages" className="magic-btn-primary text-xs">
              {t("View Packages")}
            </Link>
            <Link href="/contact" className="magic-btn-secondary text-xs">
              {t("Contact Team")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
