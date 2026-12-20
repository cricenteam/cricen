'use client';
import React from 'react';
import Link from 'next/link';
import { SITE_NAME } from 'src/lib/database/secret';
import Image from 'next/image';
import useTranslation from 'next-translate/useTranslation';

export default function CreatorAuthLayout({
  headline = 'Creator Studio',
  description = 'Educational portfolio website builder and creator management workspace.',
  features = [
    'Subdomain and custom domain routing',
    'Drag-and-drop website editor',
    'Direct support and developer collaboration',
  ],
  badge,
  topRightLink,
  children,
}: any) {
  const { t } = useTranslation('common');

  return (
    <div className="min-h-screen w-full bg-bg text-fg flex flex-col lg:flex-row text-xs">
      <div className="hidden lg:flex lg:w-5/12 bg-bg-subtle border-r border-border magic-grid-bg p-8 lg:p-12 flex-col justify-between shrink-0 relative overflow-hidden">
        <div className="flex items-center justify-between relative z-10">
          <Link
            href="/"
            className="text-base font-semibold tracking-tight text-fg hover:text-primary transition-colors"
          >
            {SITE_NAME}
          </Link>
          <Link
            href="/"
            className="magic-btn-secondary px-3 py-1 text-xs rounded-full"
          >
            {t('Home')}
          </Link>
        </div>

        <div className="space-y-5 my-auto max-w-sm relative z-10">
          <div className="space-y-2.5">
            <span className="magic-pill-primary">
              {badge || headline}
            </span>
            <h2 className="text-2xl font-semibold tracking-tight text-fg">
              {headline}
            </h2>
            <p className="text-fg-muted text-xs leading-relaxed">
              {description}
            </p>
          </div>

          <div className="space-y-2 pt-1">
            {features.map((feature: any, idx: any) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 text-xs text-fg bg-surface/80 border border-border rounded-lg px-3 py-2"
              >
                <span className="text-secondary font-mono font-bold">✓</span>
                <span>{feature}</span>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <Image
              src="/images/creator.png"
              alt="creator png by vecteezy"
              width={400}
              height={400}
              loading="eager"
              className="rounded-xl border border-border bg-surface/60 p-2"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-fg-subtle relative z-10">
          <span>{t('Edtech Managment Platform')}</span>
          <span className="magic-pill">{SITE_NAME}</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center items-center px-4 py-8 sm:px-6 lg:p-10 bg-bg w-full min-h-screen lg:min-h-0 magic-dot-bg">
        <div className="w-full max-w-sm sm:max-w-md mx-auto my-auto flex flex-col justify-center">
          <div className="lg:hidden w-full mb-4 flex items-center justify-between px-1 shrink-0">
            <Link
              href="/"
              className="text-sm font-semibold tracking-tight text-fg"
            >
              {SITE_NAME}
            </Link>
            <div className="flex items-center gap-2">
              {topRightLink?.href && (
                <Link
                  href={topRightLink.href}
                  className="magic-btn-secondary px-3 py-1 text-[11px] rounded-full"
                >
                  {topRightLink.text}
                </Link>
              )}
              <Link
                href="/"
                className="magic-btn-secondary px-3 py-1 text-[11px] rounded-full"
              >
                {t('Home')}
              </Link>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
