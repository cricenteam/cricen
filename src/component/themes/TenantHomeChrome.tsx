'use client';
import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { hasPublishedModularHomepage, matchThemeRoute } from 'src/lib/themes/engine/routeMatcher';
import { ThemeFileRecord } from 'src/lib/themes/engine/types';

export default function TenantHomeChrome({
  domainSlug,
  modularFiles,
  navbar,
  sidebar,
  footer,
  children,
}: {
  domainSlug: string;
  modularFiles: ThemeFileRecord[];
  navbar: React.ReactNode;
  sidebar: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/';

  const hideLegacyChrome = useMemo(() => {
    if (!Array.isArray(modularFiles) || modularFiles.length === 0) return false;
    // Strip leading `/{domainSlug}` when accessed on path-based tenant routing
    let relativePath = pathname;
    const cleanDomain = String(domainSlug || '').trim().replace(/^\/+|\/+$/g, '');
    if (cleanDomain) {
      const prefix = `/${cleanDomain}`;
      if (relativePath === prefix) {
        relativePath = '/';
      } else if (relativePath.startsWith(`${prefix}/`)) {
        relativePath = relativePath.slice(prefix.length);
      }
    }
    const matchedModular = matchThemeRoute(modularFiles, relativePath);
    if (!matchedModular) {
      // Fallback Craft.js / built-in sub-pages MUST keep Navbar, Sidebar, and Footer!
      return false;
    }
    return hasPublishedModularHomepage(modularFiles) || Boolean(matchedModular);
  }, [pathname, domainSlug, modularFiles]);

  if (hideLegacyChrome) {
    return <main className="w-full flex-1 flex flex-col">{children}</main>;
  }

  return (
    <>
      {navbar}
      {sidebar}
      <main className="w-full flex-1 flex flex-col">{children}</main>
      {footer}
    </>
  );
}
