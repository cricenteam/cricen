'use client';
import React from 'react';
import Link from 'next/link';
import { BiLayer, BiDevices, BiRightArrowAlt } from 'react-icons/bi';
import { DiDatabase } from 'react-icons/di';
import { CgIfDesign } from 'react-icons/cg';
import useTranslation from 'next-translate/useTranslation';

export default function LearnMore() {
  const { t } = useTranslation('common');
  return (<section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-bg-subtle border-b border-border transition-colors">
    <div className="w-full max-w-7xl mx-auto space-y-12">
      <div className="text-center space-y-3 max-w-3xl mx-auto">
        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-fg tracking-tight leading-snug">
          {t("Build website instantly with live preview")}
        </h2>

        <p className="text-sm sm:text-base text-fg-muted leading-relaxed font-normal">
          {t("No convoluted code or complicated deployments. Design every pixel with instantaneous preview feedback, backed by robust cloud infrastructure.")}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="magic-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
            <CgIfDesign />
          </div>
          <h3 className="text-base font-semibold text-fg tracking-tight">{t("Design With Full Control")}</h3>
          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            {t("Fine-tune typography, colors, padding, borders, and animations without writing CSS. Total creative liberty.")}
          </p>
        </div>

        <div className="magic-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
            <BiLayer />
          </div>
          <h3 className="text-base font-semibold text-fg tracking-tight">{t("Pre-Built Block Library")}</h3>
          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            {t("Accelerate your workflow with 110+ production-tested blocks: hero headers, pricing grids, testimonials, and FAQs.")}
          </p>
        </div>

        <div className="magic-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-2xl">
            <DiDatabase />
          </div>
          <h3 className="text-base font-semibold text-fg tracking-tight">{t("Frontend to Backend Bridged")}</h3>
          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            {t("Contact forms, leads, live chat, and checkout seamlessly save straight into your structured PostgreSQL database.")}
          </p>
        </div>

        <div className="magic-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-md border border-border bg-secondary-soft text-secondary flex items-center justify-center text-xl">
            <BiDevices />
          </div>
          <h3 className="text-base font-semibold text-fg tracking-tight">{t("Multi-Device Breakpoints")}</h3>
          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            {t("Preview and adjust responsiveness across desktop, tablet, and mobile displays with one click.")}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link href="/about" className="magic-btn-primary text-xs sm:text-sm">
          <span>{t("Learn More About Architecture")}</span>
          <BiRightArrowAlt className="text-base" />
        </Link>
        <Link href="/creator/login" className="magic-btn-secondary text-xs sm:text-sm">
          <span>{t("Try the Studio")}</span>
        </Link>
      </div>
    </div>
  </section>);
}
