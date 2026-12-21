'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
import Image from 'next/image';

const Main = () => {
  const { t } = useTranslation('common');

  return (
    <section className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-bg magic-grid-bg border-b border-border transition-colors">
      <div className="w-full max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-10">
        <div className="text-center md:text-left max-w-3xl space-y-4">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold text-fg tracking-tight leading-tight">
            {t('home.mainHeadline')}
          </h1>
        </div>

        <div className="flex items-center justify-center shrink-0">
          <Image
            src="/student.png"
            alt={t('Student')}
            width={380}
            height={380}
            priority
            className="w-full max-w-[400px] h-auto object-contain scale-140"
          />
        </div>
      </div>
    </section>
  );
};

export default Main;
