'use client';

import React, { useContext } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { Context } from 'src/component/helper/Context';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { SUPPORTED_LANGUAGES, normalizeLocale } from 'src/lib/i18n/dictionaries';

interface LanguageSwitcherProps {
  variant?: 'default' | 'navbar-transparent' | 'compact';
  scope?: 'auto' | 'platform' | 'website';
  className?: string;
}

export default function LanguageSwitcher({
  variant = 'default',
  scope = 'auto',
  className = '',
}: LanguageSwitcherProps) {
  const platformCtx = useContext<any>(Context);
  const websiteCtx = useContext<any>(TenantWebsiteContext);
  const { lang } = useTranslation('common');

  const isWebsiteScope =
    scope === 'website' || (scope === 'auto' && typeof websiteCtx?.setLanguage === 'function');

  const currentLang = normalizeLocale(
    isWebsiteScope && typeof websiteCtx?.setLanguage === 'function'
      ? (websiteCtx?.language || lang || websiteCtx?.website?.default_language)
      : (platformCtx?.language || lang)
  );

  const handleSelect = (nextCode: string) => {
    const normalized = normalizeLocale(nextCode);
    if (isWebsiteScope && typeof websiteCtx?.setLanguage === 'function') {
      websiteCtx.setLanguage(normalized);
    } else if (typeof platformCtx?.setLanguage === 'function') {
      platformCtx.setLanguage(normalized);
    } else {
      try {
        localStorage.setItem(isWebsiteScope ? 'tenant_lang' : 'platform_lang', normalized);
      } catch {
        // ignore storage restrictions
      }
    }
  };

  const selectClass =
    variant === 'navbar-transparent'
      ? 'bg-white/15 hover:bg-white/25 text-white border border-white/30 rounded-md px-2 py-1 text-xs font-semibold outline-none cursor-pointer transition-colors [&>option]:bg-white [&>option]:text-slate-900'
      : variant === 'compact'
        ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded px-2 py-1 text-[11px] font-semibold outline-none cursor-pointer transition-colors'
        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none cursor-pointer transition-colors hover:border-primary/50';

  return (
    <label
      data-language-switcher="true"
      data-no-translate="true"
      className={`inline-flex items-center gap-1 ${className}`}
    >
      <span className="sr-only">Language</span>
      <select
        value={currentLang}
        onChange={(e) => handleSelect(e.target.value)}
        aria-label="Select Language"
        className={selectClass}
      >
        {SUPPORTED_LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.shortLabel} · {item.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
