'use client';
import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
const Sidebar = () => {
    const { t } = useTranslation('common');
    const pathname = usePathname();
    const { teacherSidebar, setTeacherSidebar, tenantUrl, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [isClubAdmin, setIsClubAdmin] = useState<any>(false);
    const [isHallProvost, setIsHallProvost] = useState<boolean>(false);
    const [clubDropdownOpen, setClubDropdownOpen] = useState<any>(false);
    useEffect(() => {
        async function checkRoles() {
            try {
                const [clubRes, provostRes] = await Promise.all([
                    fetch(getApiEndpoint('teacher/clubs')).catch(() => null),
                    fetch(getApiEndpoint('teacher/residence?check=1')).catch(() => null),
                ]);
                if (clubRes && clubRes.ok) {
                    const cData = await clubRes.json().catch(() => ({}));
                    if (cData?.success && (cData?.isClubAdmin || cData?.payload?.isClubAdmin || cData?.paylod?.isClubAdmin)) {
                        setIsClubAdmin(true);
                    }
                }
                if (provostRes && provostRes.ok) {
                    const pData = await provostRes.json().catch(() => ({}));
                    if (pData?.isProvost) setIsHallProvost(true);
                }
            } catch {
                // Ignore background navigation role check errors
            }
        }
        checkRoles();
    }, [getApiEndpoint]);
    useEffect(() => {
        if (pathname.includes('/teacher/clubs')) {
            setClubDropdownOpen(true);
        }
    }, [pathname]);
    const teacherLinks = [
        { label: 'Dashboard', href: '/teacher' },
        { label: 'Classrooms', href: '/teacher/classrooms' },
        { label: 'Live Classes', href: '/teacher/live-classes' },
        { label: 'Exams', href: '/teacher/exams' },
        { label: 'Schedule', href: '/teacher/schedule' },
        { label: 'Attendance', href: '/teacher/attendance' },
        { label: 'Rollcall', href: '/teacher/attendance/record' },
        { label: 'Subjects', href: '/teacher/subjects' },
        { label: 'Marks', href: '/teacher/marks' },
        { label: 'Courses', href: '/teacher/courses' },
        { label: 'Contents', href: '/teacher/course-contents' },
        { label: 'Discussions', href: '/teacher/course-chat' },
        { label: 'Leaves', href: '/teacher/leaves' },
        { label: 'Library', href: '/teacher/library' },
        ...(isHallProvost ? [{ label: 'Hall Provost', href: '/teacher/residence' }] : []),
        { label: 'Salary', href: '/teacher/salary' },
        { label: 'Notices', href: '/teacher/notices' },
        { label: 'IDCard', href: '/teacher/id-card' },
        { label: 'Profile', href: '/teacher/profile' },
    ];
    const clubSubLinks = [
        { label: 'Overview', href: '/teacher/clubs' },
        { label: 'Notices', href: '/teacher/clubs/notice' },
        { label: 'Members', href: '/teacher/clubs/members' },
        { label: 'News', href: '/teacher/clubs/news' },
    ];
    useEffect(() => {
        setTeacherSidebar(false);
    }, [pathname, setTeacherSidebar]);
    useEffect(() => {
        if (!teacherSidebar) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setTeacherSidebar(false);
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [teacherSidebar, setTeacherSidebar]);
    return (<>
      {teacherSidebar && (<div className="fixed inset-0 top-14 bg-slate-950/60 backdrop-blur-xs z-30 md:hidden transition-opacity" onClick={() => setTeacherSidebar(false)}/>)}

      <aside className={`fixed md:sticky top-14 z-30 h-[calc(100vh-3.5rem)] w-60 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform duration-200 ease-in-out md:translate-x-0 overflow-y-auto ${teacherSidebar ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-3 space-y-1">
          <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-2.5 pt-2 pb-1">
            {t('Teacher')}
          </p>

          <nav className="flex flex-col space-y-0.5">
            {teacherLinks.map((link: any) => {
            const target = tenantUrl(link.href);
            const isActive = pathname === target || pathname === link.href;
            return (<Link key={link.href} href={target} onClick={() => setTeacherSidebar(false)} className={`px-2.5 py-1.5 rounded text-xs transition-colors flex items-center justify-between ${isActive
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium'}`}>
                  <span>{t(link.label)}</span>
                </Link>);
        })}

            {isClubAdmin && (<div className="flex flex-col space-y-0.5 pt-1">
                <button type="button" onClick={() => setClubDropdownOpen(!clubDropdownOpen)} className="flex items-center justify-between w-full px-2.5 py-1.5 rounded text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer">
                  <span>{t('Clubs')}</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {clubDropdownOpen ? '−' : '+'}
                  </span>
                </button>

                {clubDropdownOpen && (<div className="flex flex-col space-y-0.5 pl-3 border-l border-slate-200 dark:border-slate-800 ml-2 py-0.5">
                    {clubSubLinks.map((sub: any) => {
                    const target = tenantUrl(sub.href);
                    const isSubActive = pathname === target || pathname === sub.href;
                    return (<Link key={sub.href} href={target} onClick={() => setTeacherSidebar(false)} className={`px-2 py-1 rounded text-xs transition-colors ${isSubActive
                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}>
                          {t(sub.label)}
                        </Link>);
                })}
                  </div>)}
              </div>)}
          </nav>
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
          <Link href={tenantUrl('/')} className="w-full block text-center px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors">
            {t('Portal')}
          </Link>
        </div>
      </aside>
    </>);
};
export default Sidebar;
