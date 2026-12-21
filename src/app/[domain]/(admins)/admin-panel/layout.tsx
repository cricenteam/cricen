import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAdminSession } from 'src/lib/middleware/admin';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import AdminPanelChromeFrame from 'src/component/admin/AdminPanelChromeFrame';
import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Admin Administration Panel',
  description: `Institutional management system for campus admissions, academic records, fee accounting, and admin operations at ${SCHOOL_NAME}.`,
};

export const dynamic = 'force-dynamic';

const AdminPanelLayout = async ({ children, params }: any) => {
  const resolvedParams = await params;
  const domain = resolvedParams?.domain;
  const [adminSession, website] = await Promise.all([
    getAdminSession(domain),
    resolveWebsiteFromRequest(null, { params: resolvedParams }),
  ]);
  let isCreatorAdmin = false;
  let creatorSession = null;

  if (!adminSession) {
    creatorSession = await getCreatorSession();
    if (creatorSession) {
      if (website && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
        isCreatorAdmin = true;
      }
    }
  }

  if (website && website.is_available_admin_panel === false && !isCreatorAdmin) {
    return (
      <div className="min-h-screen bg-bg-subtle bg-surface flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-surface border border-border rounded-xl p-8 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-secondary/10 border border-secondary/25 flex items-center justify-center text-secondary">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m0 0v.01M12 9v4m-7 8h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-fg">
            Admin Panel Not Available
          </h2>
          <p className="text-sm text-fg-muted text-fg-subtle leading-relaxed">
            Access to the Admin Admin Panel is not included in this institution&apos;s current subscription package ({website?.package?.name || 'Current Plan'}).
          </p>
          <div className="pt-2">
            <Link href={domain ? `/${domain}` : '/'} className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light font-medium text-xs transition-colors">
              Return to Campus Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!adminSession && !isCreatorAdmin) {
    const loginTarget = domain ? `/${domain}/auth/access/admin` : '/auth/access/admin';
    redirect(loginTarget);
  }

  const websiteAllowedSlugs = Array.isArray(website?.allowed_control_module_slugs)
    ? website.allowed_control_module_slugs
    : [];
  const allowedModules = isCreatorAdmin
    ? (websiteAllowedSlugs.length > 0 ? websiteAllowedSlugs : ['all'])
    : (adminSession?.allowedModules || []);
  const allowedPaths = isCreatorAdmin
    ? (Array.isArray(website?.allowed_control_module_paths) ? website.allowed_control_module_paths : [])
    : (adminSession?.allowedModulePaths || []);
  const adminUser = adminSession?.admin || adminSession?.user || adminSession || (isCreatorAdmin ? {
    id: creatorSession?.id,
    name: creatorSession?.name || 'Administrator',
    email: creatorSession?.email,
    designation: 'Creator / System Owner',
    isActive: true,
  } : null);

  return (
    <AdminPanelChromeFrame
      adminUser={adminUser}
      isCreatorAdmin={isCreatorAdmin}
      websiteId={website?.id}
      allowedModules={allowedModules}
      allowedPaths={allowedPaths}
      adminPermissions={adminSession?.permissions || null}
    >
      {children}
    </AdminPanelChromeFrame>
  );
};

export default AdminPanelLayout;
