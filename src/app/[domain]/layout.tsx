import React from 'react';
import { notFound } from 'next/navigation';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { TenantWebsiteProvider } from 'src/component/helper/WebsiteContext';
import { calculateColorShades } from 'src/lib/utils/colors';
import { buildGoogleFontsStylesheetUrl, getWebsiteFontStack } from 'src/lib/themes/fonts';
export async function generateMetadata({ params }: any) {
    const resolvedParams = await params;
    const website = await resolveWebsiteFromRequest(null, { params: resolvedParams });
    if (!website || website.is_active === false) {
        return {
            title: '404 - Page Not Found | Campus Portal',
            description: 'The requested campus website or institution portal does not exist.',
        };
    }
    const cleanName = website.name || resolvedParams?.domain || 'Academic Portal';
    const faviconUrl = website.favicon || website.logo || '/favicon.ico';
    const logoUrl = website.logo || faviconUrl;
    return {
        title: {
            default: `${cleanName} - Academic Portal`,
            template: `%s | ${cleanName}`,
        },
        description: website.settings?.motto || `Official website and institutional management portal for ${cleanName}.`,
        icons: {
            icon: [
                { url: faviconUrl },
                ...(website.logo ? [{ url: website.logo, sizes: '192x192' }] : []),
            ],
            shortcut: faviconUrl,
            apple: logoUrl,
        },
    };
}
export default async function TenantWebsiteMasterLayout({ children, params }: any) {
    const resolvedParams = await params;
    const slug = resolvedParams?.domain || resolvedParams?.slug || '';
    const website = await resolveWebsiteFromRequest(null, { params: resolvedParams });
    if (!website || website.is_active === false) {
        notFound();
    }
    const primaryShades = calculateColorShades(website.primary_color, '#1e40af');
    const secondaryShades = calculateColorShades(website.secondary_color, '#0ea5e9');
    const bodyFont = website.font_family || 'Inter';
    const headingFont = website.heading_font || bodyFont;
    const googleFontsUrl = buildGoogleFontsStylesheetUrl([bodyFont, headingFont]);
    const bodyFontStack = getWebsiteFontStack(bodyFont, 'Inter');
    const headingFontStack = getWebsiteFontStack(headingFont, bodyFont);
    return (<TenantWebsiteProvider slug={slug} initialWebsite={website}>
      {googleFontsUrl && <link rel="stylesheet" href={googleFontsUrl} />}
      <style dangerouslySetInnerHTML={{
            __html: `
            :root {
              --primary: ${primaryShades.base};
              --primary-light: ${primaryShades.light};
              --primary-dark: ${primaryShades.dark};
              --secondary: ${secondaryShades.base};
              --secondary-light: ${secondaryShades.light};
              --secondary-dark: ${secondaryShades.dark};
              --website-font-body: ${bodyFontStack};
              --website-font-heading: ${headingFontStack};
            }
            .tenant-institute-scope {
              font-family: var(--website-font-body);
            }
            .tenant-institute-scope h1,
            .tenant-institute-scope h2,
            .tenant-institute-scope h3,
            .tenant-institute-scope h4,
            .tenant-institute-scope h5,
            .tenant-institute-scope h6 {
              font-family: var(--website-font-heading);
            }
          `,
        }}/>
      <div className="tenant-institute-scope min-h-screen w-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 antialiased transition-colors">
        {children}
      </div>
    </TenantWebsiteProvider>);
}
