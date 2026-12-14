'use client';

import React, { useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

export default function ApplicantShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation('common');
  const { website, tenantUrl, getApiEndpoint, isDark, toggleTheme } = useContext<any>(TenantWebsiteContext);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [applicant, setApplicant] = useState<any>(null);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await fetch(getApiEndpoint('applicant/auth'));
        if (res.ok) {
          const data = await res.json();
          setApplicant(data.applicant || null);
        }
      } catch {}
    };
    loadProfile();
  }, [getApiEndpoint]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const res = await fetch(getApiEndpoint('applicant/auth'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
      if (res.ok) {
        toast.success('Signed out.');
        router.push(tenantUrl('/auth/applicant/login'));
      } else {
        toast.error('Logout error occurred.');
      }
    } catch {
      toast.error('Logout error occurred.');
    } finally {
      setLoggingOut(false);
    }
  };

  const links = [
    { label: 'Overview & Results', href: '/applicant' },
    { label: 'Admission Circulars', href: '/applicant/circulars' },
    { label: 'Fee Payments', href: '/applicant/payments' },
    { label: 'Admit Cards', href: '/applicant/admit-cards' },
    { label: 'Profile & Info', href: '/applicant/profile' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
      <nav className="fixed top-0 left-0 right-0 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 md:px-6 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="px-2 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 md:hidden cursor-pointer"
          >
            Menu
          </button>
          <Link href={tenantUrl('/applicant')} className="font-semibold text-slate-900 dark:text-white text-xs sm:text-sm">
            {website?.name ? `${website.name} — Applicant Portal` : 'Admission Applicant Portal'}
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher scope="website" variant="compact" />
          <button
            type="button"
            onClick={toggleTheme}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer"
          >
            {isDark ? t('controls.light') : t('controls.dark')}
          </button>
          <Link
            href={tenantUrl('/applicant/profile')}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium"
          >
            {applicant?.name || 'Profile'}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="px-2.5 py-1 min-w-[68px] flex items-center justify-center rounded border border-secondary/30 bg-secondary/10 text-secondary text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            {loggingOut ? '...' : 'Sign Out'}
          </button>
        </div>
      </nav>

      <div className="flex pt-14 flex-1">
        <aside
          className={`fixed md:static inset-y-0 left-0 pt-14 md:pt-0 w-60 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-20 transform transition-transform md:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4 space-y-1">
            {links.map((item) => {
              const target = tenantUrl(item.href);
              const active = pathname === target || (item.href !== '/applicant' && pathname?.startsWith(target));
              return (
                <Link
                  key={item.href}
                  href={target}
                  onClick={() => setSidebarOpen(false)}
                  className={`block px-3 py-2 rounded text-xs font-medium transition ${
                    active
                      ? 'bg-primary text-white font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <Link
                href={tenantUrl('/admission')}
                className="block px-3 py-2 rounded text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Public Admission Page
              </Link>
              <Link
                href={tenantUrl('/auth/student/setup')}
                className="block px-3 py-2 rounded text-xs text-primary font-medium hover:bg-primary/5"
              >
                Student Account Setup &rarr;
              </Link>
            </div>
          </div>
        </aside>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
