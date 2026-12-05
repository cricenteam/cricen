'use client';
import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from 'src/component/website/bars/admin/Navbar';
import Sidebar from 'src/component/website/bars/admin/Sidebar';
import StaffModuleRouteGuard from 'src/component/staff/StaffModuleRouteGuard';

export default function StaffPanelChromeFrame({
    children,
    staffUser,
    isCreatorAdmin,
    websiteId,
    allowedModules,
    allowedPaths,
    staffPermissions,
}: {
    children: React.ReactNode;
    staffUser: any;
    isCreatorAdmin: boolean;
    websiteId: any;
    allowedModules: any;
    allowedPaths: any;
    staffPermissions: any;
}) {
    const pathname = usePathname() || '';
    const isFullScreenStudio =
        pathname.includes('/templates/editor') || pathname.includes('/posters/studio');

    if (isFullScreenStudio) {
        return (
            <div className="h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
                <StaffModuleRouteGuard
                    allowedModules={allowedModules}
                    allowedPaths={allowedPaths}
                    isDevAdmin={isCreatorAdmin}
                >
                    {children}
                </StaffModuleRouteGuard>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
            <Navbar staffUser={staffUser} isCreatorAdmin={isCreatorAdmin} websiteId={websiteId} />
            <div className="flex flex-1 pt-14 min-h-[calc(100vh-3.5rem)]">
                <Sidebar
                    allowedModules={allowedModules}
                    allowedPaths={allowedPaths}
                    isDevAdmin={isCreatorAdmin}
                    staffPermissions={staffPermissions}
                />
                <main className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8 transition-all duration-200">
                    <StaffModuleRouteGuard
                        allowedModules={allowedModules}
                        allowedPaths={allowedPaths}
                        isDevAdmin={isCreatorAdmin}
                    >
                        {children}
                    </StaffModuleRouteGuard>
                </main>
            </div>
        </div>
    );
}
