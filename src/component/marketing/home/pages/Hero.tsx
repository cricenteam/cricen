'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import { BiRocket, BiCheckCircle, BiStar, BiDesktop, BiMobileAlt, BiLaptop, BiTrendingUp, BiLockAlt, BiCheckShield, BiRightArrowAlt, } from 'react-icons/bi';
import { SITE_NAME } from 'src/lib/database/secret';
export default function Hero() {
  const { t } = useTranslation('common');
  const [devicePreview, setDevicePreview] = useState<any>('desktop');
  return (<section className="relative overflow-hidden w-full bg-secondary transition-colors">


    <div className="w-full px-4 sm:px-6 lg:px-8 py-28 relative z-10">
      <div className=" space-y-6 text-center lg:text-left">


        <h1 className="text-4xl md:text-6xl lg:text-8xl font-semibold text-white tracking-tight leading-tight sm:leading-none">
          {t('home.heroHeadlinePrefix')} {SITE_NAME} {t('home.heroHeadlineSuffix')}
        </h1>

        <p className="text-base sm:text-lg text-white/90 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
          {t('home.heroDesc')}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
          <Link href="/creator/login" className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-primary hover:bg-secondary-dark text-white font-bold text-sm shadow-lg shadow-secondary/25 hover:shadow-xl hover:shadow-secondary/35 transition-all duration-200 cursor-pointer">
            <span>{t('nav.getStarted')}</span>
            <BiRightArrowAlt className="text-lg" />
          </Link>
          <Link href="/packages" className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 font-bold text-sm transition-all duration-200 shadow-xs">
            <span>{t('home.explorePackages')}</span>
          </Link>
        </div>

      </div>
    </div>
  </section>);
}
