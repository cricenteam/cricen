'use client';
import { useContext } from 'react';
import Link from 'next/link';
import { FB_LINK, IG_LINK, SITE_ADDRESS, SITE_CONTACT, SITE_MAIL, SITE_NAME, YT_LINK, } from 'src/lib/database/secret';
import { Context } from 'src/component/helper/Context';
import SubscribeForm from './SubscribeForm';
import { CgFacebook, CgInstagram, CgYoutube } from 'react-icons/cg';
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
  const isDark = theme === 'dark';
  return (<footer className="w-full bg-slate-900 dark:bg-slate-950 px-4 sm:px-6 lg:px-8 py-10 sm:py-14 text-slate-100 transition-colors border-t border-slate-800 dark:border-slate-800">
    <div className="w-full flex flex-col space-y-20">

      <div className="lg:col-span-5 ">
        <SubscribeForm source="HOME_FOOTER" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-slate-800">
        {/* 1. Main Website Important Links */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Website
          </p>
          <ul className="space-y-2 text-xs text-slate-400 font-normal">
            <li>
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link href="/packages" className="hover:text-white transition-colors">
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/reviews" className="hover:text-white transition-colors">
                Reviews
              </Link>
            </li>
            <li>
              <Link href="/careers" className="hover:text-white transition-colors">
                Careers
              </Link>
            </li>
            <li>
              <Link href="/policies" className="hover:text-white transition-colors">
                Policies
              </Link>
            </li>
          </ul>
        </div>

        {/* 2. Resources About the Main Website */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Resources
          </p>
          <ul className="space-y-2 text-xs text-slate-400 font-normal">
            <li>
              <Link href="/updates" className="hover:text-white transition-colors">
                Updates
              </Link>
            </li>
            <li>
              <Link href="/tutorials" className="hover:text-white transition-colors">
                Tutorials
              </Link>
            </li>
            <li>
              <Link href="/blogs" className="hover:text-white transition-colors">
                Blogs
              </Link>
            </li>
            <li>
              <Link href="/faqs" className="hover:text-white transition-colors">
                FAQs
              </Link>
            </li>
          </ul>
        </div>

        {/* 3. Information About Tenant Websites */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Websites
          </p>
          <ul className="space-y-2 text-xs text-slate-400 font-normal">
            <li>
              <Link href="/academics" className="hover:text-white transition-colors">
                Academic ystem
              </Link>
            </li>
            <li>
              <Link href="/payment-handlers" className="hover:text-white transition-colors">
                Payment Gateways
              </Link>
            </li>
            <li>
              <Link href="/themes" className="hover:text-white transition-colors">
                Themes
              </Link>
            </li>
            <li>
              <Link href={creator?.id ? `/creator/${creator.id}/workspace` : '/creator/login'} className="hover:text-white transition-colors">
                {creator?.id ? 'Manage Workspace' : 'Creator Studio Login'}
              </Link>
            </li>
          </ul>
        </div>

        {/* 4. Address & Contact Info About the Main Website */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Contact &amp; Address
          </p>
          <div className="space-y-2 text-xs text-slate-400 font-normal">
            <div>
              <Link href="/contact" className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium transition-colors">
                <span>Contact &amp; Support</span>
                <span>&rarr;</span>
              </Link>
            </div>

            <div className="pt-1 space-y-1.5 font-mono text-[11px]">
              {SITE_MAIL && (<div className="flex items-center gap-1.5 truncate">
                <span className="text-slate-500 font-sans text-[10px] uppercase">Email</span>
                <a href={`mailto:${SITE_MAIL}`} className="hover:text-white transition-colors truncate">
                  {SITE_MAIL}
                </a>
              </div>)}

              {SITE_CONTACT && (<div className="flex items-center gap-1.5 truncate">
                <span className="text-slate-500 font-sans text-[10px] uppercase">Phone</span>
                <a href={`tel:${SITE_CONTACT}`} className="hover:text-white transition-colors truncate">
                  {SITE_CONTACT}
                </a>
              </div>)}

              {SITE_ADDRESS && (<div className="flex items-start gap-1.5 pt-0.5">
                <span className="text-slate-500 font-sans text-[10px] uppercase shrink-0 mt-0.5">Address</span>
                <span className="line-clamp-2 text-slate-400 font-sans text-xs">{SITE_ADDRESS}</span>
              </div>)}
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-1 flex flex-col items-center justify-center">
        <Link href="/" className="text-5xl sm:text-[130px] lg:text-[250px] uppercase font-semibold tracking-tight text-white hover:text-slate-200 transition-colors inline-block">
          {SITE_NAME}
        </Link>
        <p className="text-center text-lg lg:text-4xl">
          Build your academy on world wide web
        </p>
      </div>
      <div className="w-full flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400 pt-2">
        <p className="text-center md:text-left font-normal">
          &copy; {new Date().getFullYear()} {SITE_NAME}. All rights reserved.
        </p>
        <div className='w-auto flex flex-row items-center text-base sm:text-xl md:text-2xl justify-center gap-4'>
          <Link href={FB_LINK} className="hover:text-white transition-colors">
            <CgFacebook />
          </Link>
          <Link href={IG_LINK} className="hover:text-white transition-colors">
            <CgInstagram />
          </Link>
          <Link href={YT_LINK} className="hover:text-white transition-colors">
            <CgYoutube />
          </Link>

        </div>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400">Currency</span>
            <select
              value={currency}
              onChange={(e) => typeof setCurrency === 'function' && setCurrency(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded px-2.5 py-1 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {currencies && currencies.length > 0 ? (
                currencies
                  .filter((c: any) => String(c.code || '').toUpperCase() === 'BDT')
                  .map((c: any) => (
                    <option key={c.code} value={c.code} className="bg-slate-900 text-white">
                      {c.code} ({c.symbol}) - {c.name}
                    </option>
                  ))
              ) : (
                <option value="BDT" className="bg-slate-900 text-white">BDT (৳) - Bangladeshi Taka</option>
              )}
            </select>
          </div>

          <div className="inline-flex items-center rounded border border-slate-700 bg-slate-950 p-0.5 text-xs">
            <button type="button" onClick={() => (typeof setTheme === 'function' ? setTheme('light') : typeof toggleTheme === 'function' ? toggleTheme() : null)} className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${!isDark ? 'bg-white text-slate-900 font-semibold' : 'text-slate-400 hover:text-white'}`} title="Light Mode">
              Light
            </button>
            <button type="button" onClick={() => (typeof setTheme === 'function' ? setTheme('dark') : typeof toggleTheme === 'function' ? toggleTheme() : null)} className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${isDark ? 'bg-slate-800 text-white font-semibold' : 'text-slate-400 hover:text-white'}`} title="Dark Mode">
              Dark
            </button>
          </div>
        </div>
      </div>
    </div>
  </footer>);
};
export default Footer;
