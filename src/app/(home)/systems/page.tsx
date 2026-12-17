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
    <div className="w-full min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-16 sm:py-24 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="w-full space-y-14">
        <div className="max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-primary">
            <BiShieldQuarter className="text-base" />
            <span>{SITE_NAME} {t("System Architecture")}</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
            {t("Unified academic, finance, and portal infrastructure")}</h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('Every campus provisioned through {{site}} runs with tenant-isolated data boundaries, configurable academic hierarchies, multi-gateway fee settlement, and dedicated stakeholder portals.', { site: SITE_NAME })}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SYSTEM_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.href}
                className="p-6 sm:p-7 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-6 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-2xl">
                    <Icon />
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{t(item.title)}</h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {t(item.description)}
                  </p>
                </div>

                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>{t(item.cta)}</span>
                  <BiRightArrowAlt className="text-base" />
                </Link>
              </div>
            );
          })}
        </div>

        <div className="p-6 sm:p-8 rounded-2xl bg-secondary text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{t("Ready to launch your institutional workspace?")}</h2>
            <p className="text-xs text-white/80">
              {t("Compare package capacities and launch with instant subdomain provisioning.")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/packages"
              className="px-5 py-2.5 rounded-xl bg-white text-slate-900 font-semibold text-xs hover:bg-slate-100 transition-colors"
            >
              {t("View Packages")}</Link>
            <Link
              href="/contact"
              className="px-5 py-2.5 rounded-xl border border-white/30 text-white font-semibold text-xs hover:bg-white/10 transition-colors"
            >
              {t("Contact Team")}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
