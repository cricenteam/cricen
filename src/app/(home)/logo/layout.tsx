import React from 'react';
import type { Metadata } from 'next';
import { BASE_URL, LOGO_URL, SITE_NAME, extractBaseDomain } from 'src/lib/database/secret';

const domain = extractBaseDomain(BASE_URL);
const baseUrl = domain.startsWith('localhost') || domain.startsWith('127.') ? `http://${domain}` : `https://${domain}`;

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: `Official Logo | ${SITE_NAME}`,
  description: `Official brand logo of ${SITE_NAME}.`,
  alternates: {
    canonical: `${baseUrl}/logo`,
  },
  openGraph: {
    title: `${SITE_NAME} Official Logo`,
    description: `Official brand logo and visual identity mark for ${SITE_NAME}.`,
    url: `${baseUrl}/logo`,
    siteName: SITE_NAME,
    images: [
      {
        url: LOGO_URL,
        width: 512,
        height: 512,
        alt: `${SITE_NAME} Official Logo`,
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: `${SITE_NAME} Official Logo`,
    description: `Official brand logo for ${SITE_NAME}.`,
    images: [LOGO_URL],
  },
  icons: {
    icon: LOGO_URL,
    apple: LOGO_URL,
  },
};

export default function LogoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
