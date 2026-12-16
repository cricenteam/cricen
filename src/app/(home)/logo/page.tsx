import React from 'react';
import Image from 'next/image';
import { BASE_URL, LOGO_URL, SITE_NAME, extractBaseDomain } from 'src/lib/database/secret';

export default function LogoPage() {
  const domain = extractBaseDomain(BASE_URL);
  const cleanOrigin =
    domain.startsWith('localhost') || domain.startsWith('127.') ? `http://${domain}` : `https://${domain}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: cleanOrigin,
    logo: `${cleanOrigin}${LOGO_URL}`,
  };

  return (
    <section
      className="min-h-[calc(100vh-8rem)] w-full flex flex-col items-center justify-center px-4 py-24 bg-slate-50 dark:bg-slate-950 transition-colors"
      aria-label={`${SITE_NAME} Logo`}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <figure className="flex flex-col items-center justify-center gap-4 p-8 sm:p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
        <Image
          src={LOGO_URL}
          alt={`${SITE_NAME} Logo`}
          width={240}
          height={240}
          priority
          className="w-48 h-48 sm:w-60 sm:h-60 object-contain"
        />
        <figcaption className="text-center">
          <h1 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
            {SITE_NAME}
          </h1>
        </figcaption>
      </figure>
    </section>
  );
}
