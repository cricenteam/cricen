'use client';
import { useContext } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { BiX, BiRightArrowAlt, BiGridAlt } from 'react-icons/bi';
import { Context } from 'src/component/helper/Context';
import { SITE_NAME } from 'src/lib/database/secret';

export default function Sidebar({ isOpen, onClose }: any) {
  const { t } = useTranslation('common');
  const { creator } = useContext<any>(Context) || {};

  return (<>
    <div className={`fixed inset-0 bg-dark/60 backdrop-blur-xs z-50 lg:hidden transition-opacity duration-200 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} onClick={onClose} aria-hidden="true"/>

    <aside className={`fixed top-0 right-0 bottom-0 w-80 max-w-[85vw] bg-surface border-l border-border text-fg z-50 lg:hidden flex flex-col justify-between transition-transform duration-200 ease-in-out ${isOpen ? 'translate-x-0' : 'translate-x-full'}`} aria-label={t("Mobile Navigation")}>
      <div className="flex flex-col h-full overflow-y-auto">
        <div className="h-16 px-5 flex items-center justify-between border-b border-border">
          <Link href="/" onClick={onClose} className="text-lg font-semibold tracking-tight text-fg hover:text-primary transition-colors">
            {SITE_NAME}
          </Link>
          <button type="button" onClick={onClose} className="text-xl p-1.5 text-fg-muted hover:text-fg rounded-md hover:bg-surface-hover border border-transparent hover:border-border transition-colors cursor-pointer" aria-label={t("Close menu")}>
            <BiX />
          </button>
        </div>

        <nav className="flex flex-col p-3 space-y-1">
          {[
            { href: '/themes', label: t('nav.themes') },
            { href: '/packages', label: t('nav.packages') },
            { href: '/updates', label: t('nav.updates') },
            { href: '/tutorials', label: t('nav.tutorials') },
            { href: '/blogs', label: t('nav.blogs') },
            { href: '/faqs', label: t('nav.faq') },
            { href: '/reviews', label: t('nav.reviews') },
            { href: '/about', label: t('nav.about') },
          ].map((item) => (
            <Link key={item.href} href={item.href} onClick={onClose} className="px-3 py-2 rounded-md font-medium text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors text-sm">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="p-4 border-t border-border space-y-2.5">
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="text-xs font-medium text-fg-muted">{t('controls.language')}</span>
          <LanguageSwitcher variant="compact" scope="platform" />
        </div>
        <Link href="/contact" onClick={onClose} className="w-full magic-btn-secondary justify-between text-xs">
          <span>{t('Need Help? Contact Us')}</span>
          <BiRightArrowAlt className="text-base"/>
        </Link>

        {creator?.id ? (
          <Link href={`/creator/${creator.id}`} onClick={onClose} className="w-full magic-btn-primary text-xs">
            <BiGridAlt className="text-base"/>
            <span>{t('Creator Panel')}</span>
          </Link>
        ) : (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Link href="/creator/login" onClick={onClose} className="magic-btn-secondary text-xs">
              {t('nav.login')}
            </Link>
            <Link href="/creator/register" onClick={onClose} className="magic-btn-primary text-xs">
              {t('nav.getStarted')}
            </Link>
          </div>
        )}
      </div>
    </aside>
  </>);
}
