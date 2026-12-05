import React from 'react';
import { redirect } from 'next/navigation';
import { getStaffSession } from 'src/lib/middleware/staff';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import StaffPanelChromeFrame from 'src/component/staff/StaffPanelChromeFrame';
import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Staff Administration Panel',
  description: `Institutional management system for campus admissions, academic records, fee accounting, and staff operations at ${SCHOOL_NAME}.`,
};

export const dynamic = 'force-dynamic';

const StaffPanelLayout = async ({ children, params }: any) => {
  const resolvedParams = await params;
  const domain = resolvedParams?.domain;
  const [staffSession, website] = await Promise.all([
    getStaffSession(domain),
    resolveWebsiteFromRequest(null, { params: resolvedParams }),
  ]);
  let isCreatorAdmin = false;
  let creatorSession = null;

  if (!staffSession) {
    creatorSession = await getCreatorSession();
    if (creatorSession) {
      if (website && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
        isCreatorAdmin = true;
      }
    }
  }

  if (!staffSession && !isCreatorAdmin) {
    const loginTarget = domain ? `/${domain}/auth/access/staff` : '/auth/access/staff';
    redirect(loginTarget);
  }

  const websiteAllowedSlugs = Array.isArray(website?.allowed_control_module_slugs)
    ? website.allowed_control_module_slugs
    : [];
  const allowedModules = isCreatorAdmin
    ? (websiteAllowedSlugs.length > 0 ? websiteAllowedSlugs : ['all'])
    : (staffSession?.allowedModules || []);
  const allowedPaths = isCreatorAdmin
    ? (Array.isArray(website?.allowed_control_module_paths) ? website.allowed_control_module_paths : [])
    : (staffSession?.allowedModulePaths || []);
  const staffUser = staffSession?.staff || staffSession?.user || staffSession || (isCreatorAdmin ? {
    id: creatorSession?.id,
    name: creatorSession?.name || 'Administrator',
    email: creatorSession?.email,
    designation: 'Creator / System Owner',
    isActive: true,
  } : null);

  return (
    <StaffPanelChromeFrame
      staffUser={staffUser}
      isCreatorAdmin={isCreatorAdmin}
      websiteId={website?.id}
      allowedModules={allowedModules}
      allowedPaths={allowedPaths}
      staffPermissions={staffSession?.permissions || null}
    >
      {children}
    </StaffPanelChromeFrame>
  );
};

export default StaffPanelLayout;
