import React from 'react';
import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: `Academic Management System | ${SITE_NAME}`,
  description: `Complete tenant academic architecture, modular hierarchy presets, schema tables, frontend portals, and REST API documentation for ${SITE_NAME}.`,
};

export default function AcademicsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
