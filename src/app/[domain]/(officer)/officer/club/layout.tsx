import React from 'react';
import { getOfficerSession, hasOfficerModulePermission } from 'src/lib/middleware/officer';
import { hasTenantModuleAllowance, resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';

export const metadata: any = {
    title: 'Officer - Clubs Management | Campus Portal',
    description: 'Supervise registered campus student societies, club activities, and committee approvals.',
};

export default async function OfficerClubLayout({ children, params }: any) {
    const resolvedParams = await params;
    const [website, session] = await Promise.all([
        resolveWebsiteFromRequest(null, { params: resolvedParams }),
        getOfficerSession(),
    ]);

    const moduleEnabled = website
        ? (await hasTenantModuleAllowance(website, 'clubs')) || (await hasTenantModuleAllowance(website, 'club'))
        : false;
    const deptLower = String(session?.officer?.department || '').toLowerCase();
    const sameTenant = Boolean(website && session?.officer?.websiteId && Number(website.id) === Number(session.officer.websiteId));
    const officerAllowed = Boolean(
        sameTenant &&
        (hasOfficerModulePermission(session, 'club', 'view') ||
            hasOfficerModulePermission(session, 'clubs', 'view') ||
            deptLower === 'club')
    );

    if (!moduleEnabled || !officerAllowed) {
        return (
            <div className="bg-white dark:bg-slate-900 border border-secondary/30 rounded-2xl p-6 text-center space-y-2 max-w-lg mx-auto my-8">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Access Restricted</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {!moduleEnabled
                        ? 'The Clubs module is not enabled in your institution package.'
                        : 'Your officer account does not have permission to access the Clubs workstation.'}
                </p>
            </div>
        );
    }

    return <>{children}</>;
}
