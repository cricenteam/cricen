'use client';
import React, { useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import NotificationBellControl from 'src/component/common/NotificationBellControl';
import { FiLayout, FiLogOut, FiMenu, FiMoon, FiSearch, FiSun, FiUser } from 'react-icons/fi';
const Navbar = ({ adminUser = null, isCreatorAdmin = false, websiteId = null }: any) => {
    const router = useRouter();
    const { t } = useTranslation('common');
    const { adminSidebar, setAdminSidebar, website, tenantUrl, getApiEndpoint, theme, toggleTheme } = useContext<any>(TenantWebsiteContext);
    const isDark = theme === 'dark';
    const [admin, setAdmin] = useState<any>(adminUser);
    useEffect(() => {
        if (adminUser)
            return;
        const fetchAdminProfile = async () => {
            try {
                const response = await fetch(getApiEndpoint('admin-panel/me'));
                if (response.ok) {
                    const data = await response.json();
                    setAdmin(data.payload?.admin || data.paylod?.admin || data.admin);
                }
            }
            catch (error: any) {
                console.error('Failed to fetch admin profile:', error);
            }
        };
        fetchAdminProfile();
    }, [adminUser, getApiEndpoint]);
    const handleFocusSidebarSearch = () => {
        if (typeof window !== 'undefined') {
            if (window.innerWidth < 768) {
                if (typeof setAdminSidebar === 'function')
                    setAdminSidebar(true);
                if (typeof setAdminSidebar === 'function')
                    setAdminSidebar(true);
            }
            window.dispatchEvent(new CustomEvent('focus-admin-sidebar-search'));
        }
    };
    const handleLogout = async () => {
        try {
            const response = await fetch(getApiEndpoint('admin-panel/logout'), {
                method: 'POST',
            });
            if (response.ok) {
                toast.success('Logged out successfully.');
                router.push(tenantUrl('/auth/access/admin/login'));
            }
            else {
                toast.error('Failed to log out.');
            }
        }
        catch {
            toast.error('Logout error occurred.');
        }
    };
    return (<nav className="fixed top-0 left-0 right-0 h-14 bg-surface border-b border-border flex items-center justify-between gap-2 px-4 md:px-6 z-40 transition-colors">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button type="button" onClick={() => setAdminSidebar(!adminSidebar)} className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg md:hidden shrink-0 transition-colors cursor-pointer" aria-label={t("Toggle Navigation")}>
          <FiMenu className="w-4 h-4"/>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <Link href={typeof tenantUrl === 'function' ? tenantUrl('/admin-panel') : '/admin-panel'} className="flex items-center gap-2 min-w-0 text-fg hover:text-primary dark:hover:text-primary-light transition-colors">
            <span className="w-7 h-7 rounded bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <FiLayout className="w-3.5 h-3.5"/>
            </span>
            <span className="font-semibold text-xs sm:text-sm truncate">
              {website?.name ? `${website.name} — Portal` : 'Portal'}
            </span>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <LanguageSwitcher scope="website" variant="compact" />

        <button type="button" onClick={toggleTheme} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg text-xs font-medium transition-colors cursor-pointer" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
          {isDark ? <FiSun className="w-3.5 h-3.5 text-primary"/> : <FiMoon className="w-3.5 h-3.5 text-fg-subtle"/>}
          <span className="hidden sm:inline">{isDark ? t('controls.light') : t('controls.dark')}</span>
        </button>

        <NotificationBellControl
          apiUrl={typeof getApiEndpoint === 'function' ? getApiEndpoint('admin-panel/notifications') : null}
          room={(websiteId || website?.id) ? (isCreatorAdmin ? `admin:${websiteId || website?.id}:admin` : (admin?.admin_id || admin?.id) ? `admin:${websiteId || website?.id}:${admin?.admin_id || admin?.id}` : null) : null}
          socketEvent="admin:notification"
          storageKey={`admin_${websiteId || website?.id || 'web'}_${isCreatorAdmin ? 'admin' : admin?.admin_id || admin?.id || 'admin'}`}
          pageHref={typeof tenantUrl === 'function' ? tenantUrl('/admin-panel/notifications') : '/admin-panel/notifications'}
          resolveLink={(raw) => (raw && typeof tenantUrl === 'function' ? tenantUrl(raw) : raw || null)}
        />

        <Link href={typeof tenantUrl === 'function' ? tenantUrl('/admin-panel/admin-profile') : '/admin-panel/admin-profile'} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-border bg-surface text-fg hover:bg-surface-hover text-xs font-medium transition-colors">
          <FiUser className="w-3.5 h-3.5 text-primary shrink-0"/>
          <span className="hidden sm:inline max-w-[120px] truncate">{admin ? admin.name : 'Admin Profile'}</span>
        </Link>

        <button type="button" onClick={handleLogout} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-secondary/30 bg-secondary/10 text-secondary hover:bg-secondary/20 text-xs font-medium transition-colors cursor-pointer">
          <FiLogOut className="w-3.5 h-3.5"/>
          <span className="hidden sm:inline">{t("Logout")}</span>
        </button>
      </div>
    </nav>);
};
export default Navbar;
