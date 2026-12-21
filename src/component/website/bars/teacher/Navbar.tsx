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
    const { teacherSidebar, setTeacherSidebar, website, tenantUrl, getApiEndpoint, theme, isDark, toggleTheme, } = useContext<any>(TenantWebsiteContext);
    const [teacher, setTeacher] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchTeacherProfile = async () => {
            try {
                const response = await fetch(getApiEndpoint('teacher/me'));
                if (response.ok) {
                    const data = await response.json();
                    setTeacher(data.payload?.teacher || data.paylod?.teacher);
                }
            }
            catch (error: any) {
                console.error('Failed to fetch teacher profile:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchTeacherProfile();
    }, [getApiEndpoint]);
    const handleLogout = async () => {
        try {
            const response = await fetch(getApiEndpoint('teacher/logout'), { method: 'POST' });
            if (response.ok) {
                toast.success('Logged out successfully.');
                router.push(tenantUrl('/auth/access/teacher/login'));
            }
            else {
                toast.error('Failed to log out.');
            }
        }
        catch {
            toast.error('Logout error occurred.');
        }
    };
    return (<nav className="fixed top-0 left-0 right-0 h-14 bg-surface/95 backdrop-blur-md border-b border-border flex items-center justify-between gap-2 px-4 md:px-6 z-40 transition-colors">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button type="button" onClick={() => setTeacherSidebar(!teacherSidebar)} className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg text-xs font-medium md:hidden shrink-0 cursor-pointer transition-colors" aria-label={t("Toggle Sidebar")}>
          {t("Menu")}</button>

        <div className="flex items-center gap-2 min-w-0">
          <Link href={tenantUrl('/teacher')} className="flex items-center gap-2 min-w-0">
            <span className="font-semibold tracking-tight text-fg text-xs sm:text-sm truncate">
              {website?.name ? `${website.name} — Teacher Portal` : 'Faculty Portal'}
            </span>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <LanguageSwitcher scope="website" variant="compact" />

        <button type="button" onClick={toggleTheme} className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg text-xs font-medium cursor-pointer transition-colors" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
          {isDark ? t('controls.light') : t('controls.dark')}
        </button>

        <Link href={tenantUrl('/teacher/profile')} className="inline-flex items-center h-8 px-2.5 rounded-md border border-border bg-surface text-fg hover:bg-surface-hover text-xs font-medium transition-colors max-w-[130px] truncate">
          <span className="truncate">{teacher ? teacher.name : 'Teacher Profile'}</span>
        </Link>

        <button type="button" onClick={handleLogout} className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border border-secondary-border bg-secondary-soft text-secondary hover:bg-secondary hover:text-light text-xs font-medium transition-colors cursor-pointer">
          {t('nav.signOut')}
        </button>
      </div>
    </nav>);
};
export default Navbar;
