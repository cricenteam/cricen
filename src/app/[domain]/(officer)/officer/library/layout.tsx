import React from 'react';
import Link from 'next/link';
import { getOfficerSession, hasOfficerModulePermission } from 'src/lib/middleware/officer';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';

export const metadata: any = {
    title: 'Officer - Library Overview | Campus Portal',
    description: 'Central dashboard for campus library circulation, book inventories, and member services.',
};

const OFFICER_LIBRARY_MODULES = [
    'library',
    'management-library',
    'library-books',
    'library-bookshelf',
    'library-book-category',
    'library-book-writer',
    'library-books-publishers',
    'library-student-issue',
    'library-student-return',
    'library-teacher-issue',
    'library-teacher-return',
];

export default async function OfficerLibraryLayout({ children, params }: any) {
    const resolvedParams = params ? await params : {};
    const domain = resolvedParams?.domain;

    const [website, sessionData] = await Promise.all([
        resolveWebsiteFromRequest(null, { params: resolvedParams }),
        getOfficerSession(),
    ]);

    const moduleEnabled = !website || await hasTenantModuleAllowance(website, 'library');
    const sameTenant = !sessionData || !website || String(sessionData.website_id || '') === String(website.id || '');
    const deptLower = String(sessionData?.officer?.department || '').toLowerCase();
    const officerAllowed =
        sameTenant &&
        (!sessionData ||
            deptLower === 'library' ||
            OFFICER_LIBRARY_MODULES.some((slug) => hasOfficerModulePermission(sessionData, slug, 'view')));

    if (!moduleEnabled || !officerAllowed) {
        return (
            <div className="w-full py-12 px-4 flex items-center justify-center">
                <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center space-y-3 shadow-2xs">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        {!moduleEnabled ? 'Library Module Disabled' : 'Library Access Restricted'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {!moduleEnabled
                            ? 'The Library module is not active for this institution package.'
                            : 'Your officer account does not have permission to view Library operations.'}
                    </p>
                    <Link
                        href={domain ? `/${domain}/officer` : '/officer'}
                        className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium transition-colors"
                    >
                        Back to Officer Home
                    </Link>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
