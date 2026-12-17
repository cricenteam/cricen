'use client';
import React, { useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
const Navbar = () => {
    const router = useRouter();
    const { t } = useTranslation('common');
    const { studentSidebar, setStudentSidebar, website, tenantUrl, getApiEndpoint, theme, isDark, toggleTheme, } = useContext<any>(TenantWebsiteContext);
    const [student, setStudent] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchStudentProfile = async () => {
            try {
                const response = await fetch(getApiEndpoint('student/me'));
                if (response.ok) {
                    const data = await response.json();
                    setStudent(data.payload?.student || data.paylod?.student || data.student || null);
                }
            }
            catch (error: any) {
                console.error('Failed to fetch student profile:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchStudentProfile();
    }, [getApiEndpoint]);
    const handleLogout = async () => {
        try {
            const response = await fetch(getApiEndpoint('student/logout'), {
                method: 'POST',
            });
            if (response.ok) {
                toast.success('Logged out successfully.');
                router.push(tenantUrl('/auth/student/login'));
            }
            else {
                toast.error('Failed to log out.');
            }
        }
        catch {
            toast.error('Logout error occurred.');
        }
    };
    return (<nav className="fixed top-0 left-0 right-0 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 md:px-6 z-40 transition-colors">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setStudentSidebar(!studentSidebar)} className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 md:hidden transition-colors cursor-pointer" aria-label={t("Toggle Sidebar")}>
          {t("Menu")}</button>

        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/student')} className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">
              {website?.name ? `${website.name} — Student Portal` : 'Student Portal'}
            </span>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <LanguageSwitcher scope="website" variant="compact" />

        <button type="button" onClick={toggleTheme} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
          {isDark ? t('controls.light') : t('controls.dark')}
        </button>

        <Link href={tenantUrl('/student/profile')} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors">
          {student ? student.name : 'Student Profile'}
        </Link>

        <button type="button" onClick={handleLogout} className="px-2.5 py-1 rounded border border-secondary/30 bg-secondary/10 text-secondary hover:bg-secondary/20 text-xs font-medium transition-colors cursor-pointer">
          {t('nav.signOut')}
        </button>
      </div>
    </nav>);
};
export default Navbar;
