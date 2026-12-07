import React from 'react';
import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: `Payment Gateways & Handlers | ${SITE_NAME}`,
  description: `Detailed overview of multi-tenant payment gateway integrations, AES-256-GCM encryption security, purpose routing, frontend checkout workflows, and settlement verification on ${SITE_NAME}.`,
};

export default function PaymentHandlersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
