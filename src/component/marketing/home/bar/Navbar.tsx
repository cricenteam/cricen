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
    <nav className="fixed top-0 left-0 right-0 h-16 w-full flex items-center justify-between glass border-b border-border px-4 sm:px-6 lg:px-8 z-50 transition-colors">
      <div className="flex items-center gap-6 xl:gap-8 justify-center">
        <Link href="/" className="text-lg sm:text-xl font-semibold tracking-tight text-fg flex items-center hover:opacity-85 transition-opacity shrink-0">
          <Image src="/icon.png" alt={SITE_NAME} width={24} height={24} priority className="mr-2" />
          <span>{SITE_NAME}</span>
        </Link>

        <div className="hidden lg:flex items-center gap-1">
          <Link href="/packages" className="text-xs xl:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.packages')}
          </Link>

          <Link href="/themes" className="text-xs xl:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.themes')}
          </Link>

          <Link href="/about" className="text-xs xl:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.about')}
          </Link>

          <Link href="/reviews" className="text-xs xl:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.reviews')}
          </Link>
          <Link href="/blogs" className="text-xs xl:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.blogs')}
          </Link>
          <Link href="/updates" className="text-xs xl:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.updates')}
          </Link>
          <Link href="/faqs" className="text-xs xl:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.faq')}
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <LanguageSwitcher scope="platform" variant="compact" />
        <div className="hidden md:flex items-center gap-2">
          <Link href="/contact" className="text-xs sm:text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface-muted px-3 py-1.5 rounded-md transition-colors">
            {t('nav.contact')}
          </Link>

          {creator?.id ? (
            <Link href={`/creator/${creator.id}`} className="magic-btn-primary text-xs sm:text-sm" title={t('Creator Panel')} aria-label={t('Creator Panel')}>
              <BiGridAlt className="text-sm" />
              <span>{t('nav.creatorStudio')}</span>
            </Link>
          ) : (<>
            <Link href="/creator/login" className="magic-btn-secondary text-xs sm:text-sm">
              {t('nav.login')}
            </Link>

            <Link href="/creator/register" className="magic-btn-primary text-xs sm:text-sm">
              <span>{t('nav.getStarted')}</span>
              <BiRightArrowAlt className="text-base" />
            </Link>
          </>)}
        </div>

        <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden flex items-center justify-center p-2 rounded-md border border-border bg-surface text-fg hover:bg-surface-hover text-xl transition-colors cursor-pointer" aria-label={t("Open navigation menu")}>
          <BiMenu />
        </button>
      </div>
    </nav>

    <div className="h-16 w-full shrink-0" aria-hidden="true" />

    <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
  </>);
}
