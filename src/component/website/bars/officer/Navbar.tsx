'use client';
import React, { useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
export default function OfficerNavbar({ onToggleSidebar }: any) {
    const router = useRouter();
    const { t } = useTranslation('common');
    const { website, tenantUrl, getApiEndpoint, isDark, toggleTheme } = useContext<any>(TenantWebsiteContext);
    const [officer, setOfficer] = useState<any>(null);
    useEffect(() => {
        const fetchOfficer = async () => {
            try {
                const res = await fetch(getApiEndpoint('officer/me'));
                if (res.ok) {
                    const data = await res.json();
                    setOfficer(data.officer || data.payload?.officer);
                }
            }
            catch (err: any) {
                console.warn('Failed to fetch officer profile in Navbar:', err);
            }
        };
        fetchOfficer();
    }, [getApiEndpoint]);
    const handleLogout = async () => {
        try {
            const res = await fetch(getApiEndpoint('officer/logout'), { method: 'POST' });
            if (res.ok) {
                toast.success('Logged out successfully.');
                router.refresh();
                router.push(tenantUrl('/auth/access/officer/login'));
            }
            else {
                toast.error('Logout request failed.');
            }
        }
        catch {
            toast.error('Logout error occurred.');
        }
    };
    return (<nav className="fixed top-0 left-0 right-0 h-14 bg-surface border-b border-border flex items-center justify-between px-4 md:px-6 z-40 transition-colors">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onToggleSidebar} className="px-2 py-1 text-xs font-medium rounded border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover md:hidden transition-colors cursor-pointer" aria-label={t("Toggle Navigation Menu")}>
          {t("Menu")}</button>

        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/officer')} className="flex items-center gap-2">
            <span className="font-semibold text-fg text-xs sm:text-sm">
              {website?.name ? `${website.name} — Officer Panel` : 'Officer Operations Desk'}
            </span>
          </Link>
          {officer?.department && (<span className="hidden sm:inline-block text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-muted text-fg-subtle border border-border font-mono">
              {officer.department}
            </span>)}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <LanguageSwitcher scope="website" variant="compact" />
        <button type="button" onClick={toggleTheme} className="px-2 py-1 rounded border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover text-xs font-medium transition-colors cursor-pointer" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
          {isDark ? t('controls.light') : t('controls.dark')}
        </button>

        <Link href={tenantUrl('/officer/profile')} className="px-2.5 py-1 rounded border border-border text-fg-muted text-fg hover:bg-bg-subtle hover:bg-surface-hover text-xs font-medium transition-colors">
          {officer?.name || 'Officer Profile'}
        </Link>

        <button type="button" onClick={handleLogout} className="px-2.5 py-1 rounded border border-secondary/30 bg-secondary/10 text-secondary hover:bg-secondary/20 text-xs font-medium transition-colors cursor-pointer">
          {t('nav.signOut')}
        </button>
      </div>
    </nav>);
}
