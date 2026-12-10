'use client';
import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
export default function OfficerSidebar({ isOpen, onClose }: any) {
    const pathname = usePathname();
    const { tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [officer, setOfficer] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({});
    useEffect(() => {
        async function loadOfficerSession() {
            try {
                const res = await fetch(getApiEndpoint('officer/me'));
                if (res.ok) {
                    const data = await res.json();
                    setOfficer(data.officer || data.payload?.officer);
                    setPermissions(data.permissions || data.payload?.permissions || {});
                }
            }
            catch (err: any) {
                console.warn('Failed to load officer permissions in Sidebar:', err);
            }
        }
        loadOfficerSession();
    }, [getApiEndpoint]);
    const coreLinks = [
        { label: 'Overview', href: '/officer' },
        { label: 'Notices', href: '/officer/notices' },
        { label: 'IDCard', href: '/officer/id-card' },
    ];
    const moduleLinks: any[] = [];
    const deptLower = String(officer?.department || '').toLowerCase();
    const hasHall = permissions['hostel']?.can_view || permissions['residence']?.can_view || permissions['hall']?.can_view || permissions['management-hall']?.can_view || ['hall', 'hostel', 'residence'].includes(deptLower);
    if (hasHall) {
        moduleLinks.push({ label: 'Residence', href: '/officer/residential' });
    }
    const hasLibrary = permissions['library']?.can_view || permissions['management-library']?.can_view || deptLower === 'library';
    if (hasLibrary) {
        moduleLinks.push({ label: 'Library', href: '/officer/library' });
    }
    const hasClub = permissions['club']?.can_view || permissions['clubs']?.can_view || permissions['management-club']?.can_view || deptLower === 'club';
    if (hasClub) {
        moduleLinks.push({ label: 'Clubs', href: '/officer/club' });
    }
    const hasEvents = permissions['events'] ? permissions['events']?.can_view : true;
    if (hasEvents) {
        moduleLinks.push({ label: 'Events', href: '/officer/events' });
    }
    const accountLinks = [
        { label: 'Profile', href: '/officer/profile' },
        { label: 'Settings', href: '/officer/settings' },
    ];
    return (<>
      {isOpen && (<div className="fixed inset-0 top-14 bg-slate-950/60 backdrop-blur-xs z-30 md:hidden transition-opacity" onClick={onClose}/>)}

      <aside className={`fixed md:sticky top-14 z-30 h-[calc(100vh-3.5rem)] w-60 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform duration-200 ease-in-out md:translate-x-0 overflow-y-auto ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-3 space-y-3">
          {officer && (<div className="px-2.5 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded space-y-0.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {officer.name}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {officer.designation || 'Officer'} • {officer.department || 'General'}
              </div>
            </div>)}

          <div className="space-y-0.5">
            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-2.5 pt-1 pb-1">
              Operations
            </p>
            <nav className="flex flex-col space-y-0.5">
              {coreLinks.map((link: any) => {
            const target = tenantUrl(link.href);
            const isActive = pathname === target || pathname === link.href;
            return (<Link key={link.href} href={target} onClick={onClose} className={`px-2.5 py-1.5 rounded text-xs transition-colors flex items-center justify-between ${isActive
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium'}`}>
                    <span>{link.label}</span>
                  </Link>);
        })}
            </nav>
          </div>

          {moduleLinks.length > 0 && (<div className="space-y-0.5 pt-1">
              <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-2.5 pt-1 pb-1">
                Modules
              </p>
              <nav className="flex flex-col space-y-0.5">
                {moduleLinks.map((link: any) => {
                const target = tenantUrl(link.href);
                const isActive = pathname === target || pathname === link.href;
                return (<Link key={link.href} href={target} onClick={onClose} className={`px-2.5 py-1.5 rounded text-xs transition-colors flex items-center justify-between ${isActive
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium'}`}>
                      <span>{link.label}</span>
                    </Link>);
            })}
              </nav>
            </div>)}

          <div className="space-y-0.5 pt-1">
            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-2.5 pt-1 pb-1">
              Account
            </p>
            <nav className="flex flex-col space-y-0.5">
              {accountLinks.map((link: any) => {
            const target = tenantUrl(link.href);
            const isActive = pathname === target || pathname === link.href;
            return (<Link key={link.href} href={target} onClick={onClose} className={`px-2.5 py-1.5 rounded text-xs transition-colors flex items-center justify-between ${isActive
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium'}`}>
                    <span>{link.label}</span>
                  </Link>);
        })}
            </nav>
          </div>
        </div>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400">
          Campus Officer Desk v2.4
        </div>
      </aside>
    </>);
}
