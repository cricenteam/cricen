'use client';
import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from 'src/component/website/bars/admin/Navbar';
import Sidebar from 'src/component/website/bars/admin/Sidebar';
import AdminModuleRouteGuard from 'src/component/admin/AdminModuleRouteGuard';

export default function AdminPanelChromeFrame({
    children,
    adminUser,
    isCreatorAdmin,
    websiteId,
    allowedModules,
    allowedPaths,
    adminPermissions,
}: {
    children: React.ReactNode;
    adminUser: any;
    isCreatorAdmin: boolean;
    websiteId: any;
    allowedModules: any;
    allowedPaths: any;
    adminPermissions: any;
}) {
    const pathname = usePathname() || '';
    const isFullScreenStudio = pathname.includes('/templates/editor');

    if (isFullScreenStudio) {
        return (
            <div className="h-screen w-screen overflow-hidden bg-primary text-fg-muted">
                <AdminModuleRouteGuard
                    allowedModules={allowedModules}
                    allowedPaths={allowedPaths}
                    isDevAdmin={isCreatorAdmin}
                >
                    {children}
                </AdminModuleRouteGuard>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-bg-subtle bg-surface text-fg flex flex-col transition-colors">
            <Navbar adminUser={adminUser} isCreatorAdmin={isCreatorAdmin} websiteId={websiteId} />
            <div className="flex flex-1 pt-14 min-h-[calc(100vh-3.5rem)]">
                <Sidebar
                    allowedModules={allowedModules}
                    allowedPaths={allowedPaths}
                    isDevAdmin={isCreatorAdmin}
                    adminPermissions={adminPermissions}
                />
                <main className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8 transition-all duration-200">
                    <AdminModuleRouteGuard
                        allowedModules={allowedModules}
                        allowedPaths={allowedPaths}
                        isDevAdmin={isCreatorAdmin}
                    >
                        {children}
                    </AdminModuleRouteGuard>
                </main>
            </div>
        </div>
    );
}
