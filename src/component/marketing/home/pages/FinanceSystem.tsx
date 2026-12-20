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
    icon: BiCreditCard,
    title: '10 Domestic & Global Gateways',
    desc: 'Connect PayStation, bKash, Nagad, EPS, shurjoPay, Sonali Bank, Pubali Bank & Bangla QR, Stripe, PayPal, and Paddle.',
  },
  {
    icon: BiLockAlt,
    title: 'AES-256-GCM Encrypted Vault',
    desc: 'Every institution stores its own merchant credentials sealed with authenticated AES-256-GCM encryption and masked key protection.',
  },
  {
    icon: BiShuffle,
    title: '7-Purpose & Failover Routing',
    desc: 'Route tuition, exams, admissions, hostels, and courses through a universal default or dedicated primary and fallback accounts.',
  },
  {
    icon: BiShieldQuarter,
    title: 'Zero-Trust Settlement & Ledger',
    desc: 'Verifies HMAC/RSA signatures, amount, and currency parity before clearing invoices—backed by counter collection and withdrawal tracking.',
  },
];

const FinanceSystem: React.FC = () => {
  const { t } = useTranslation('common');
  return (
    <section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-bg-subtle border-b border-border transition-colors">
      <div className="w-full max-w-7xl mx-auto space-y-12">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-fg tracking-tight leading-snug">
            {t('home.financeTitle')}
          </h2>

          <p className="text-sm sm:text-base text-fg-muted leading-relaxed font-normal">
            {t('home.financeSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {SUMMARY_CARDS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="magic-card p-6 space-y-3">
                <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
                  <Icon />
                </div>
                <h3 className="text-base font-semibold text-fg tracking-tight">
                  {t(item.title)}
                </h3>
                <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                  {t(item.desc)}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/systems/payment-handlers" className="magic-btn-primary text-xs sm:text-sm">
            <span>{t('home.explorePaymentHandlers')}</span>
            <BiRightArrowAlt className="text-base" />
          </Link>
          <Link href="/packages" className="magic-btn-secondary text-xs sm:text-sm">
            <span>{t('home.explorePackages')}</span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default FinanceSystem;
