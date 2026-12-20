'use client';
import React from 'react';
import { BiAward, BiBuildings, BiCheckShield, BiGlobe, BiBookOpen } from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';

export default function Partners() {
  const { t } = useTranslation('common');
  const partners = [
    { name: 'Cambridge Academic Alliance', icon: BiAward },
    { name: 'Global EdTech Consortium', icon: BiGlobe },
    { name: 'Metropolitan Cadet Academy', icon: BiBuildings },
    { name: 'Chartered Institute of Scholars', icon: BiBookOpen },
    { name: 'Enterprise Cloud Trust', icon: BiCheckShield },
  ];

  return (<section className="w-full py-12 px-4 sm:px-6 lg:px-8 bg-bg border-b border-border transition-colors">
    <div className="w-full max-w-7xl mx-auto space-y-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {t("Trusted by Premier Educational Institutions & Modern Businesses")}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10">
        {partners.map((p: any, idx: any) => {
          const Icon = p.icon;
          return (<div key={idx} className="magic-pill py-1.5 px-3.5 text-fg-muted hover:text-fg hover:border-border-hover transition-colors">
            <Icon className="text-lg text-primary"/>
            <span className="text-xs sm:text-sm font-medium tracking-tight">{p.name}</span>
          </div>);
        })}
      </div>
    </div>
  </section>);
}
