'use client';
import Link from 'next/link';
import { useState } from 'react';
import { BoxIcon, LayoutGridIcon, ExternalLinkIcon, ShieldCheckIcon, StarIcon, } from 'src/component/website/ui/Icons';
import useTranslation from 'next-translate/useTranslation';
export default function BuilderNavbar({ subdomain = 'alex-design', portfolioTitle = 'Alex Vance – Portfolio', }: any) {
  const { t } = useTranslation('common');
    const [mobileMenuOpen, setMobileMenuOpen] = useState<any>(false);
    return (<header className="sticky top-0 z-50 w-full border-b border-primary-border bg-dark/60 backdrop-blur-xl shadow-indigo-950/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2.5 group" title="Return to Creator Dashboard">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary via-secondary to-primary flex items-center justify-center text-light font-black text-lg shadow-indigo-500/30 group-hover:scale-105 transition-transform">
              <BoxIcon className="w-5 h-5 text-light"/>
            </div>
            <div className="flex flex-col">
              <span className="font-black text-light text-base leading-tight tracking-tight flex items-center gap-2">
                {t("Canvas Studio")}</span>
              <span className="text-[10px] uppercase font-semibold tracking-wider text-fg-subtle">
                {t("Drag-and-Drop Realtime Engine")}</span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-2 bg-dark/60 border border-light/10 px-3 py-1.5 rounded-xl text-xs">
            <span className="w-2 h-2 rounded-full bg-secondary-soft animate-pulse"></span>
            <span className="text-fg-subtle">{t("Website")}{":"}</span>
            <span className="font-mono font-bold text-light tracking-tight">{subdomain}{"."}{t("platform")}</span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3">
          <Link href="/dashboard" className="px-3.5 py-1.5 rounded-xl bg-surface/5 hover:bg-surface-muted text-fg-muted hover:text-light text-xs font-semibold flex items-center gap-1.5 border border-light/10 transition-all">
            <LayoutGridIcon className="w-3.5 h-3.5 text-secondary"/>
            <span>{"← "}{t("Dashboard")}</span>
          </Link>

          <a href={`/sites/${subdomain}`} target="_blank" rel="noopener noreferrer" className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-primary to-primary hover:from-primary hover:to-primary text-secondary text-xs font-semibold flex items-center gap-1.5 border border-secondary-border transition-all" title={t("Open Live Public Portfolio Site")}>
            <span>{t("Live Site")}</span>
            <ExternalLinkIcon className="w-3 h-3 text-secondary"/>
          </a>

          <Link href="/admin" className="px-3.5 py-1.5 rounded-xl bg-surface/5 hover:bg-surface-muted text-fg-subtle hover:text-fg-muted text-xs font-medium flex items-center gap-1.5 transition-all" title="Switch to Admin Center">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-primary"/>
            <span className="hidden lg:inline">{t("Admin Hub")}</span>
          </Link>

          <Link href="/" className="px-3 py-1.5 rounded-xl bg-surface/5 hover:bg-surface-muted text-fg-subtle hover:text-light text-xs font-medium transition-all">
            {t("Home")}</Link>
        </div>

        <div className="sm:hidden flex items-center gap-2">
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 rounded-lg bg-surface/5 border border-light/10 text-fg-muted hover:text-light" aria-label={t("Toggle builder menu")}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>) : (<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/>)}
            </svg>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (<div className="sm:hidden border-t border-light/10 bg-primary px-4 py-3 space-y-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary border border-light/10 text-xs">
            <span className="w-2 h-2 rounded-full bg-secondary-soft"></span>
            <span className="text-fg-subtle">{t("Website")}{":"}</span>
            <span className="font-mono font-bold text-light">{subdomain}{"."}{t("platform")}</span>
          </div>

          <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-fg-muted hover:bg-surface/5">
            <LayoutGridIcon className="w-4 h-4 text-secondary"/>
            <span>{"← "}{t("Back to Dashboard")}</span>
          </Link>

          <a href={`/sites/${subdomain}`} target="_blank" rel="noopener noreferrer" onClick={() => setMobileMenuOpen(false)} className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-secondary bg-secondary border border-secondary-border">
            <span>{t("Preview Live Site")}</span>
            <ExternalLinkIcon className="w-3.5 h-3.5"/>
          </a>

          <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-fg-subtle hover:bg-surface/5">
            <ShieldCheckIcon className="w-4 h-4 text-primary"/>
            <span>{t("Admin Center")}</span>
          </Link>

          <Link href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-fg-subtle hover:bg-surface/5">
            <ExternalLinkIcon className="w-4 h-4 text-primary"/>
            <span>{t("Platform Home")}</span>
          </Link>
        </div>)}
    </header>);
}
