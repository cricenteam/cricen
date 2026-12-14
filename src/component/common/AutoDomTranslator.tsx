'use client';

import { useEffect, useRef } from 'react';
import { SupportedLocale } from 'src/lib/i18n/dictionaries';
import { applyDomTranslations } from 'src/lib/i18n/domTranslator';

interface AutoDomTranslatorProps {
  locale: SupportedLocale;
  active?: boolean;
}

export default function AutoDomTranslator({ locale, active = true }: AutoDomTranslatorProps) {
  const localeRef = useRef<SupportedLocale>(locale);
  localeRef.current = locale;

  useEffect(() => {
    if (!active || typeof document === 'undefined' || !document.body) return;

    let rafId: number | null = null;
    let isApplying = false;

    const runPass = (target: ParentNode = document.body) => {
      if (isApplying) return;
      isApplying = true;
      try {
        applyDomTranslations(target, localeRef.current);
      } finally {
        isApplying = false;
      }
    };

    // Translate current DOM immediately when locale switches
    runPass(document.body);

    const observer = new MutationObserver(() => {
      if (isApplying || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        runPass(document.body);
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    });

    return () => {
      observer.disconnect();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [locale, active]);

  return null;
}
