'use client';

import React, { useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { applicantFetch } from './api';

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
        const res = await applicantFetch(getApiEndpoint, 'applicant/auth');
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
      const res = await applicantFetch(getApiEndpoint, 'applicant/auth', {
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

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-bg-subtle text-fg flex flex-col transition-colors">
      <nav className="fixed top-0 left-0 right-0 h-14 bg-surface/95 backdrop-blur-md border-b border-border flex items-center justify-between gap-2 px-4 md:px-6 z-40 transition-colors">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="inline-flex items-center justify-center h-8 px-2.5 text-xs font-medium rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg md:hidden shrink-0 cursor-pointer transition-colors"
          >
            {t("Menu")}</button>
          <Link href={tenantUrl('/applicant')} className="font-semibold tracking-tight text-fg text-xs sm:text-sm flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-primary inline-block shrink-0" />
            <span className="truncate">{website?.name ? `${website.name} — Applicant Portal` : 'Admission Applicant Portal'}</span>
          </Link>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher scope="website" variant="compact" />
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg text-xs font-medium cursor-pointer transition-colors"
          >
            {isDark ? t('controls.light') : t('controls.dark')}
          </button>
          <Link
            href={tenantUrl('/applicant/profile')}
            className="inline-flex items-center h-8 px-2.5 rounded-md border border-border bg-surface text-fg hover:bg-surface-hover text-xs font-medium transition-colors max-w-[130px] truncate"
          >
            <span className="truncate">{applicant?.name || 'Profile'}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center justify-center h-8 px-2.5 min-w-[68px] rounded-md border border-secondary-border bg-secondary-soft text-secondary text-xs font-medium cursor-pointer disabled:opacity-50 hover:opacity-90 transition-opacity"
          >
            {loggingOut ? '...' : 'Sign Out'}
          </button>
        </div>
      </nav>

      <div className="flex pt-14 flex-1">
        {sidebarOpen && (
          <div
            className="fixed inset-0 top-14 bg-dark/60 z-30 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <aside
          className={`fixed md:sticky top-14 left-0 z-30 h-[calc(100dvh-3.5rem)] max-h-[calc(100dvh-3.5rem)] w-60 shrink-0 bg-surface border-r border-border flex flex-col justify-between overflow-hidden transition-transform duration-200 md:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-1">
            <p className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider px-2.5 pt-1 pb-1.5">
              {t("Applicant Portal")}
            </p>
            {links.map((item) => {
              const target = tenantUrl(item.href);
              const active = pathname === target || (item.href !== '/applicant' && pathname?.startsWith(target));
              return (
                <Link
                  key={item.href}
                  href={target}
                  onClick={() => setSidebarOpen(false)}
                  className={`block px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                    active
                      ? 'bg-primary-soft text-primary border border-primary-border font-semibold'
                      : 'text-fg-muted hover:bg-surface-hover hover:text-fg border border-transparent'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-3 mt-3 border-t border-border space-y-1">
              <Link
                href={tenantUrl('/admission')}
                className="block px-3 py-2 rounded-md text-xs text-fg-muted hover:bg-surface-hover hover:text-fg transition-colors"
              >
                {t("Public Admission Page")}</Link>
              <Link
                href={tenantUrl('/auth/student/setup')}
                className="block px-3 py-2 rounded-md text-xs text-primary font-medium hover:bg-primary-soft transition-colors"
              >
                {t("Student Account Setup")}{" →"}</Link>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
