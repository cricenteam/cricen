'use client';
import { useContext } from 'react';
import Link from 'next/link';
import { FB_LINK, IG_LINK, SITE_ADDRESS, SITE_CONTACT, SITE_MAIL, SITE_NAME, WA_LINK, YT_LINK } from 'src/lib/database/secret';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import SubscribeForm from './SubscribeForm';
import { CgFacebook, CgInstagram, CgMoon, CgSun, CgYoutube } from 'react-icons/cg';
import { FaWhatsapp } from 'react-icons/fa';
import Image from 'next/image';
import { PAYSTATION_CATALOG_CURRENCIES } from 'src/lib/paystation/currencies';

const Footer = () => {
  const {
    theme = 'light',
    toggleTheme,
    setTheme,
    creator,
    currencies = [],
    currency = 'BDT',
    setCurrency,
  } = useContext<any>(Context);
  const { t } = useTranslation('common');
  const isDark = theme === 'dark';

  return (<footer className="w-full bg-bg-subtle border-t border-border px-4 sm:px-6 lg:px-8 py-12 sm:py-16 text-fg transition-colors">
    <div className="w-full max-w-7xl mx-auto flex flex-col space-y-14">

      <div className="p-6 sm:p-8 magic-card magic-dot-bg">
        <SubscribeForm source="HOME_FOOTER" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-border">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t("Website")}</p>
          <ul className="space-y-2 text-sm text-fg-muted font-normal">
            <li><Link href="/" className="hover:text-fg transition-colors">{t("Home")}</Link></li>
            <li><Link href="/about" className="hover:text-fg transition-colors">{t("About Us")}</Link></li>
            <li><Link href="/packages" className="hover:text-fg transition-colors">{t("Pricing")}</Link></li>
            <li><Link href="/reviews" className="hover:text-fg transition-colors">{t("Reviews")}</Link></li>
            <li><Link href="/careers" className="hover:text-fg transition-colors">{t("Careers")}</Link></li>
            <li><Link href="/policies" className="hover:text-fg transition-colors">{t("Policies")}</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t("Resources")}</p>
          <ul className="space-y-2 text-sm text-fg-muted font-normal">
            <li><Link href="/updates" className="hover:text-fg transition-colors">{t("Updates")}</Link></li>
            <li><Link href="/tutorials" className="hover:text-fg transition-colors">{t("Tutorials")}</Link></li>
            <li><Link href="/blogs" className="hover:text-fg transition-colors">{t("Blogs")}</Link></li>
            <li><Link href="/faqs" className="hover:text-fg transition-colors">{t("FAQs")}</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t("Websites")}</p>
          <ul className="space-y-2 text-sm text-fg-muted font-normal">
            <li><Link href="/systems/academics" className="hover:text-fg transition-colors">{t("Academic system")}</Link></li>
            <li><Link href="/systems/payment-handlers" className="hover:text-fg transition-colors">{t("Payment Gateways")}</Link></li>
            <li><Link href="/themes" className="hover:text-fg transition-colors">{t("Themes")}</Link></li>
            <li>
              <Link href={creator?.id ? `/creator/${creator.id}/workspace` : '/creator/login'} className="hover:text-fg transition-colors">
                {creator?.id ? t('Manage Workspace') : t('Creator Studio Login')}
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t("Contact & Address")}</p>
          <div className="space-y-2 text-sm text-fg-muted font-normal">
            <div>
              <Link href="/contact" className="inline-flex items-center gap-1 text-primary hover:underline font-medium transition-colors">
                <span>{t("Contact & Support")}</span>
                <span>&rarr;</span>
              </Link>
            </div>

            <div className="pt-1 space-y-1.5 font-mono text-xs text-fg-muted">
              {SITE_MAIL && (<div className="flex items-center gap-1.5 truncate">
                <a href={`mailto:${SITE_MAIL}`} className="hover:text-fg transition-colors truncate">{SITE_MAIL}</a>
              </div>)}
              {SITE_CONTACT && (<div className="flex items-center gap-1.5 truncate">
                <a href={`tel:${SITE_CONTACT}`} className="hover:text-fg transition-colors truncate">{SITE_CONTACT}</a>
              </div>)}
              {SITE_ADDRESS && (<div className="flex items-start gap-1.5 pt-0.5">
                <span className="line-clamp-2 text-fg-muted font-sans text-xs">{SITE_ADDRESS}</span>
              </div>)}
            </div>
          </div>
        </div>
      </div>

      <div className="py-4 flex flex-col items-center justify-center gap-3 text-center">
        <Image src={'/icon.png'} alt={`${SITE_NAME} ${t('Logo')}`} width={88} height={88} className='w-12 h-12 object-contain'/>
        <Link href="/" className="text-4xl sm:text-7xl lg:text-8xl uppercase font-semibold tracking-tight text-fg hover:text-primary transition-colors inline-block">
          {SITE_NAME}
        </Link>
      </div>

      <div className="w-full flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-fg-muted pt-4 border-t border-border">
        <p className="text-center md:text-left font-normal">
          &copy; {new Date().getFullYear()} {SITE_NAME}. {t('footer.allRightsReserved')}
        </p>

        <div className='w-auto flex flex-row items-center text-lg justify-center gap-4 text-fg-muted'>
          <Link href={WA_LINK} className="hover:text-fg transition-colors"><FaWhatsapp /></Link>
          <Link href={FB_LINK} className="hover:text-fg transition-colors"><CgFacebook /></Link>
          <Link href={YT_LINK} className="hover:text-fg transition-colors"><CgYoutube /></Link>
          <Link href={IG_LINK} className="hover:text-fg transition-colors"><CgInstagram /></Link>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <LanguageSwitcher scope="platform" variant="compact" />
          <div className="inline-flex items-center p-0.5 rounded-md border border-border bg-surface text-xs">
            <button type="button" onClick={() => (typeof setTheme === 'function' ? setTheme('light') : typeof toggleTheme === 'function' ? toggleTheme() : null)} className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${!isDark ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`} title={t("Light Mode")}>
              <CgSun/>
            </button>
            <button type="button" onClick={() => (typeof setTheme === 'function' ? setTheme('dark') : typeof toggleTheme === 'function' ? toggleTheme() : null)} className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${isDark ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`} title={t("Dark Mode")}>
              <CgMoon/>
            </button>
          </div>

          <div className="flex items-center">
            <select
              value={currency}
              onChange={(e) => typeof setCurrency === 'function' && setCurrency(e.target.value)}
              className="bg-surface text-fg border border-border text-xs rounded-md px-2.5 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
            >
              {(currencies && currencies.length > 0 ? currencies : PAYSTATION_CATALOG_CURRENCIES).map((c: any) => (
                <option key={c.code} value={c.code} className="bg-surface text-fg">
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  </footer>);
};

export default Footer;
