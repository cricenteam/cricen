'use client';
import React from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import { BiRightArrowAlt } from 'react-icons/bi';
import { SITE_NAME } from 'src/lib/database/secret';

export default function Hero() {
  const { t } = useTranslation('common');

  return (<section className="relative overflow-hidden w-full bg-bg-subtle border-b border-border magic-dot-bg transition-colors">
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 relative z-10">
      <div className="space-y-6 text-center lg:text-left max-w-4xl">
        <h2 className="text-4xl md:text-6xl lg:text-7xl font-semibold text-fg tracking-tight leading-tight">
          {t('home.heroHeadlinePrefix')} <span className="text-primary">{SITE_NAME}</span> {t('home.heroHeadlineSuffix')}
        </h2>

        <p className="text-base sm:text-lg text-fg-muted max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
          {t('home.heroDesc')}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
          <Link href="/creator/login" className="w-full sm:w-auto magic-btn-primary px-6 py-2.5">
            <span>{t('nav.getStarted')}</span>
            <BiRightArrowAlt className="text-lg" />
          </Link>
          <Link href="/packages" className="w-full sm:w-auto magic-btn-secondary px-6 py-2.5">
            <span>{t('home.explorePackages')}</span>
          </Link>
        </div>
      </div>
    </div>
  </section>);
}
