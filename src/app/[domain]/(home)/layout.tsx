import Footer from 'src/component/website/bars/Footer';
import Navbar from 'src/component/website/bars/Navbar';
import Sidebar from 'src/component/website/bars/Sidebar';
import CampusHomeWrapper from 'src/component/website/CampusHomeWrapper';
import { TenantThemeProvider } from 'src/component/themes/TenantThemeContext';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getActiveTenantFrontendTheme } from 'src/lib/themes/themeService';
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
  const activeTheme = website?.id ? await getActiveTenantFrontendTheme(Number(website.id)).catch(() => null) : null;

  return (
    <CampusHomeWrapper>
      <TenantThemeProvider initialTheme={activeTheme} domainSlug={resolvedParams?.domain || ''}>
        <div className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
          <Navbar />
          <Sidebar />
          <main className="w-full flex-1 flex flex-col">
            {children}
          </main>
          <Footer />
        </div>
      </TenantThemeProvider>
    </CampusHomeWrapper>
  );
};

export default HomeLayout;
