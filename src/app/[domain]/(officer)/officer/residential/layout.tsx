import React from 'react';
import { getOfficerSession, hasOfficerModulePermission } from 'src/lib/middleware/officer';
import { hasTenantModuleAllowance, resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';

export const metadata: any = {
    title: 'Officer - Residential Hall Allocation | Campus Portal',
    description: 'Manage student residential halls, room allocations, hostel fees, and vacancy rosters.',
};

export default async function OfficerResidentialLayout({ children, params }: any) {
    const resolvedParams = await params;
    const [website, session] = await Promise.all([
        resolveWebsiteFromRequest(null, { params: resolvedParams }),
        getOfficerSession(),
    ]);

    const moduleEnabled = website
        ? (await hasTenantModuleAllowance(website, 'hostel')) ||
          (await hasTenantModuleAllowance(website, 'residence')) ||
          (await hasTenantModuleAllowance(website, 'hall'))
        : false;
    const deptLower = String(session?.officer?.department || '').toLowerCase();
    const sameTenant = Boolean(website && session?.officer?.websiteId && Number(website.id) === Number(session.officer.websiteId));
    const officerAllowed = Boolean(
        sameTenant &&
        (hasOfficerModulePermission(session, 'hostel', 'view') ||
            hasOfficerModulePermission(session, 'residence', 'view') ||
            hasOfficerModulePermission(session, 'hall', 'view') ||
            ['hall', 'hostel', 'residence'].includes(deptLower))
    );

    if (!moduleEnabled || !officerAllowed) {
        return (
            <div className="bg-white dark:bg-slate-900 border border-secondary/30 rounded-2xl p-6 text-center space-y-2 max-w-lg mx-auto my-8">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Access Restricted</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {!moduleEnabled
                        ? 'The Residence / Hall module is not enabled in your institution package.'
                        : 'Your officer account does not have permission to access the Residence workstation.'}
                </p>
            </div>
        );
    }

    return <>{children}</>;
}
