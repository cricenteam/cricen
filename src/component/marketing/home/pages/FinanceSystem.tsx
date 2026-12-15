'use client';
import React from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import {
  BiLockAlt,
  BiShuffle,
  BiShieldQuarter,
  BiCreditCard,
  BiRightArrowAlt,
} from 'react-icons/bi';

const SUMMARY_CARDS = [
  {
    icon: <BiCreditCard />,
    title: '10 Domestic & Global Gateways',
    desc: 'Connect PayStation, bKash, Nagad, EPS, SSLCommerz, shurjoPay, Sonali Bank, Pubali Bank & Bangla QR, Stripe, PayPal, and Paddle.',
  },
  {
    icon: <BiLockAlt />,
    title: 'AES-256-GCM Encrypted Vault',
    desc: 'Every institution stores its own merchant credentials sealed with authenticated AES-256-GCM encryption and masked key protection.',
  },
  {
    icon: <BiShuffle />,
    title: '7-Purpose & Failover Routing',
    desc: 'Route tuition, exams, admissions, hostels, and courses through a universal default or dedicated primary and fallback accounts.',
  },
  {
    icon: <BiShieldQuarter />,
    title: 'Zero-Trust Settlement & Ledger',
    desc: 'Verifies HMAC/RSA signatures, amount, and currency parity before clearing invoices—backed by counter collection and withdrawal tracking.',
  },
];

const FinanceSystem: React.FC = () => {
  const { t } = useTranslation('common');
  return (
    <section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      <div className="w-full space-y-12">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-slate-900 dark:text-white tracking-tight leading-snug">
            {t('home.financeTitle')}
          </h2>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            {t('home.financeSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {SUMMARY_CARDS.map((item) => (
            <div
              key={item.title}
              className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all space-y-3"
            >
              <div className="w-12 h-12 rounded-2xl text-secondary dark:text-secondary-dark flex items-center justify-center text-2xl">
                {item.icon}
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t(item.title)}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t(item.desc)}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            href="/systems/payment-handlers"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary hover:bg-primary-dark text-light font-bold text-xs shadow-md transition-all"
          >
            <span>{t('home.explorePaymentHandlers')}</span>
            <BiRightArrowAlt className="text-base" />
          </Link>
          <Link
            href="/packages"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-md transition-all"
          >
            <span>{t('home.explorePackages')}</span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default FinanceSystem;