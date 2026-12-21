import Footer from 'src/component/website/bars/Footer';
import Navbar from 'src/component/website/bars/Navbar';
import Sidebar from 'src/component/website/bars/Sidebar';
import CampusHomeWrapper from 'src/component/website/CampusHomeWrapper';
import CampusAnnouncementPopup from 'src/component/website/CampusAnnouncementPopup';
import { TenantThemeProvider } from 'src/component/themes/TenantThemeContext';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getActiveTenantFrontendTheme } from 'src/lib/themes/themeService';
import { getActiveTenantModularFiles } from 'src/lib/themes/engine/themeFilesService';
import { hasPublishedModularHomepage } from 'src/lib/themes/engine/routeMatcher';
import { calculateColorShades } from 'src/lib/utils/colors';
import { getWebsiteFontStack, NORMAL_SYSTEM_SANS_STACK } from 'src/lib/themes/fonts';
import { sanitizeCustomCss } from 'src/lib/themes/validation';
import React from 'react';
import { SCHOOL_NAME } from 'src/lib/database/secret';

export const dynamic = 'force-dynamic';

export const metadata: any = {
  title: 'Campus Homepage',
  description: `Official campus portal and homepage for ${SCHOOL_NAME}. Explore academic programs, admissions, notices, campus facilities, and departments.`,
};

const HomeLayout = async ({ children, params }: any) => {
  const resolvedParams = params && typeof params.then === 'function' ? await params : params;
  const website = await resolveWebsiteFromRequest(null, { params: resolvedParams }).catch(() => null);
  const [activeTheme, modularFiles] = website?.id
    ? await Promise.all([
        getActiveTenantFrontendTheme(Number(website.id)).catch(() => null),
        getActiveTenantModularFiles(
          Number(website.id),
          website?.active_custom_theme_id,
          website?.theme_id
        ).catch(() => []),
      ])
    : [null, []];

  const hasModularPages = hasPublishedModularHomepage(modularFiles);

  const tokens = (activeTheme?.design_tokens || {}) as Record<string, any>;
  const primaryShades = calculateColorShades(tokens.primaryColor || tokens.primary || website?.primary_color, '#1e40af');
  const secondaryShades = calculateColorShades(tokens.secondaryColor || tokens.secondary || website?.secondary_color, '#0f172a');
  const accentColor = tokens.accentColor || tokens.accent || '#f59e0b';
  const headingFont = getWebsiteFontStack(tokens.headingFont || website?.heading_font, NORMAL_SYSTEM_SANS_STACK);
  const bodyFont = getWebsiteFontStack(tokens.bodyFont || website?.font_family, NORMAL_SYSTEM_SANS_STACK);
  const ssrCustomCss = sanitizeCustomCss(tokens.customCss || '');

  const rootTokenStyles = {
    ['--brand-primary' as any]: primaryShades.base,
    ['--brand-secondary' as any]: secondaryShades.base,
    ['--brand-accent' as any]: accentColor,
    ['--font-heading' as any]: headingFont,
    ['--font-body' as any]: bodyFont,
    ['--primary' as any]: primaryShades.base,
    ['--primary-light' as any]: primaryShades.light,
    ['--primary-dark' as any]: primaryShades.dark,
    ['--secondary' as any]: secondaryShades.base,
    ['--secondary-light' as any]: secondaryShades.light,
    ['--secondary-dark' as any]: secondaryShades.dark,
    ['--theme-accent' as any]: accentColor,
    fontFamily: bodyFont,
  } as React.CSSProperties;

  return (
    <CampusHomeWrapper>
      {ssrCustomCss && (
        <style>{`.cricen-theme-root.tenant-home-theme-scope{${ssrCustomCss}}`}</style>
      )}
      <TenantThemeProvider initialTheme={activeTheme} domainSlug={resolvedParams?.domain || ''}>
        <div
          style={rootTokenStyles}
          className="cricen-theme-root tenant-home-theme-scope relative min-h-screen w-full flex flex-col justify-between overflow-x-clip bg-bg-subtle text-fg transition-colors"
        >
          {hasModularPages ? (
            <main className="w-full flex-1 flex flex-col">{children}</main>
          ) : (
            <>
              <Navbar />
              <Sidebar />
              <main className="w-full flex-1 flex flex-col">
                {children}
              </main>
              <Footer />
            </>
          )}
          <CampusAnnouncementPopup />
        </div>
      </TenantThemeProvider>
    </CampusHomeWrapper>
  );
};

export default HomeLayout;
