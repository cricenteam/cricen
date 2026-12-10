import React from 'react';
import { redirect } from 'next/navigation';
import { getOfficerSession } from 'src/lib/middleware/officer';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import OfficerShell from 'src/component/website/bars/officer/OfficerShell';

export const metadata: any = {
    title: 'Officer Workstation | Campus Portal',
    description: 'Campus operations and administrative module management workstation for officers.',
};

export const dynamic = 'force-dynamic';

export default async function OfficerLayout({ children, params }: any) {
    const resolvedParams = params ? await params : {};
    const domain = resolvedParams?.domain;
    const [website, sessionData] = await Promise.all([
        domain ? resolveWebsiteFromRequest(null, { params: resolvedParams }) : Promise.resolve(null),
        getOfficerSession(),
    ]);

    const officer = sessionData?.officer;
    const isValidOfficer = Boolean(officer && officer.isActive);
    const sameTenant = !website || !sessionData?.website_id || String(sessionData.website_id) === String(website.id);

    if (!isValidOfficer || !sameTenant) {
        redirect(domain ? `/${domain}/auth/access/officer` : '/auth/access/officer');
    }

    return <OfficerShell>{children}</OfficerShell>;
}
