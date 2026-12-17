'use client';
import React from 'react';
import useTranslation from 'next-translate/useTranslation';
import Image from 'next/image';
import {
  BiUser,
  BiIdCard,
  BiBookOpen,
  BiCreditCard,
  BiData,
  BiCog,
} from 'react-icons/bi';

const CORE_PILLARS = [
  { label: 'Student', icon: BiUser },
  { label: 'Teacher', icon: BiIdCard },
  { label: 'Academic', icon: BiBookOpen },
  { label: 'Finance', icon: BiCreditCard },
  { label: 'Data', icon: BiData },
  { label: 'System', icon: BiCog },
] as const;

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
          <div className="hidden sm:flex items-center justify-center">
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

          <div className="w-full sm:col-span-2 lg:col-span-1 grid grid-cols-2 gap-4">
            {CORE_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-secondary dark:hover:border-secondary-dark transition-all flex items-center gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-secondary/10 text-secondary dark:text-secondary-dark flex items-center justify-center text-lg shrink-0">
                    <Icon />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {t(item.label)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Main;
