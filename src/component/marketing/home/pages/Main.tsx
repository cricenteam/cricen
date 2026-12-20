'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
import Image from 'next/image';


const Main = () => {
  const { t } = useTranslation('common');

  return (
    <section className="w-full py-14 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 transition-colors">
      <div className="w-full max-w-7xl mx-auto space-y-12">
        <div className="text-center max-w-5xl mx-auto space-y-4">
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-semibold text-primary dark:text-primary-light uppercase tracking-tight leading-tight">
            {t('home.mainHeadline')}
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 items-center">
          <div className="hidden lg:flex items-center justify-center">
            <Image
              src="/teacher.png"
              alt={t('Teacher')}
              width={400}
              height={400}
              priority
              className="w-full max-w-[300px] lg:max-w-[360px] h-auto object-contain"
            />
          </div>

          <div className="flex items-center justify-center">
            <Image
              src="/student.png"
              alt={t('Student')}
              width={400}
              height={400}
              priority
              className="w-full max-w-[300px] lg:max-w-[360px] h-auto object-contain"
            />
          </div>
          <div className="hidden sm:flex items-center justify-center">
            <Image
              src="/student2.png"
              alt={t('Student')}
              width={400}
              height={400}
              priority
              className="w-full max-w-[300px] lg:max-w-[360px] h-auto object-contain"
            />
          </div>

        </div>
      </div>
    </section>
  );
};

export default Main;
