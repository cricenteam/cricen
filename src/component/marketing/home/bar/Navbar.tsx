'use client';
import Link from 'next/link';
import { SITE_NAME } from 'src/lib/database/secret';
import { BiMenu, BiGridAlt, BiRightArrowAlt } from 'react-icons/bi';
import { useContext, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { Context } from 'src/component/helper/Context';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import Sidebar from './Sidebar';
import Image from 'next/image';
export default function HomeNavbar() {
  const { creator } = useContext<any>(Context) || {};
  const { t } = useTranslation('common');
  const [sidebarOpen, setSidebarOpen] = useState<any>(false);
  return (<>
    <nav className="fixed top-0 left-0 right-0 h-16 w-full flex items-center justify-between bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 z-50 transition-colors shadow-xs">
      <div className="flex items-center gap-5 xl:gap-8 justify-center">
        <Link href="/" className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white flex items-center hover:opacity-90 transition-opacity shrink-0">
          <Image src="/icon.png" alt={SITE_NAME} width={25} height={25} className="mr-2" />
          {SITE_NAME}
        </Link>

        <div className="hidden lg:flex items-center gap-1 xl:gap-1.5">
          <Link href="/packages" className="text-xs xl:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.packages')}
          </Link>

          <Link href="/themes" className="text-xs xl:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.themes')}
          </Link>

          <Link href="/about" className="text-xs xl:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.about')}
          </Link>

          <Link href="/reviews" className="text-xs xl:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.reviews')}
          </Link>
          <Link href="/blogs" className="text-xs xl:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.blogs')}
          </Link>
          <Link href="/updates" className="text-xs xl:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.updates')}
          </Link>
          <Link href="/faqs" className="text-xs xl:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.faq')}
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <LanguageSwitcher scope="platform" variant="compact" />
        <div className="hidden md:flex items-center gap-1.5 lg:gap-2">
          <Link href="/contact" className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
            {t('nav.contact')}
          </Link>

          {creator?.id ? (<Link href={`/creator/${creator.id}`} className="inline-flex items-center justify-center gap-1.5 px-4.5 py-2 rounded-full bg-secondary hover:bg-secondary-dark text-white font-bold text-xs sm:text-sm transition-all duration-200" title={t('Creator Panel')} aria-label={t('Creator Panel')}>
            <BiGridAlt className="text-sm" />
            <span>{t('nav.creatorStudio')}</span>
          </Link>) : (<>
            <Link href="/creator/login" className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-secondary dark:hover:text-secondary-light px-3 py-2 rounded-xl transition-colors">
              {t('nav.login')}
            </Link>

            <Link href="/creator/register" className="inline-flex items-center justify-center gap-1.5 px-4.5 py-2 rounded-full bg-secondary hover:bg-secondary-dark text-white font-bold text-xs sm:text-sm transition-all duration-200">
              <span>{t('nav.getStarted')}</span>
              <BiRightArrowAlt className="text-base" />
            </Link>
          </>)}
        </div>



        <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden flex items-center justify-center p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-2xl transition-colors cursor-pointer" aria-label={t("Open navigation menu")}>
          <BiMenu />
        </button>
      </div>
    </nav>

    <div className="h-16 w-full shrink-0" aria-hidden="true" />

    <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
  </>);
}
