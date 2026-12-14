import React from 'react';
import Link from 'next/link';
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

    if (website && website.is_available_officer_panel === false) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
                <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 shadow-xs space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-full bg-secondary/10 border border-secondary/25 flex items-center justify-center text-secondary">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m0 0v.01M12 9v4m-7 8h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        Officer Portal Not Available
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        Access to the Officer Portal is not included in this institution&apos;s current subscription package ({website?.package?.name || 'Current Plan'}).
                    </p>
                    <div className="pt-2">
                        <Link href={domain ? `/${domain}` : '/'} className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-medium text-xs transition-colors">
                            Return to Campus Homepage
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    const officer = sessionData?.officer;
    const isValidOfficer = Boolean(officer && officer.isActive);
    const sameTenant = !website || !sessionData?.website_id || String(sessionData.website_id) === String(website.id);

    if (!isValidOfficer || !sameTenant) {
        redirect(domain ? `/${domain}/auth/access/officer` : '/auth/access/officer');
    }

    return <OfficerShell>{children}</OfficerShell>;
}
