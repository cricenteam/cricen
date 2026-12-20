'use client';
import React from 'react';
import { BiCube, BiRightArrowAlt } from 'react-icons/bi';
import { websiteMetrics } from 'src/component/helper/WebsiteMetrics';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';

const data = websiteMetrics;

export default function About() {
  const { t } = useTranslation('common');
  return (<section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-bg border-b border-border transition-colors">
    <div className="w-full max-w-7xl mx-auto space-y-12">
      <div className="text-center space-y-3 max-w-3xl mx-auto">
        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-fg tracking-tight leading-snug">
          {t("Simplifying edtech building experience with ready-to-use, customizable tools")}
        </h2>

        <p className="text-sm sm:text-base text-fg-muted leading-relaxed font-normal">
          {t("Whether launching first educational system and hub, our platform gives you the visual freedom and business backend to succeed without technical debt.")}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {data.map((item: any) => {
          const Icon = item.icon || BiCube;
          return (<div key={item.id} className="magic-card p-6 sm:p-8 flex flex-col items-center text-center">
            <div className="w-11 h-11 rounded-md border border-primary-border bg-primary-soft text-primary flex items-center justify-center text-2xl mb-4">
              <Icon />
            </div>
            <div className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-fg tracking-tight font-mono tabular-nums">
              {item.value}{item.suffix}
            </div>
            <div className="text-xs sm:text-sm font-medium text-fg-muted mt-1">
              {t(item.label)}
            </div>
          </div>);
        })}
      </div>

      <div className="text-center pt-2">
        <Link href="/about" className="magic-btn-primary text-xs sm:text-sm">
          <span>{t("Learn More")}</span>
          <BiRightArrowAlt className="text-base"/>
        </Link>
      </div>
    </div>
  </section>);
}
