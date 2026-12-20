'use client';

import React, { useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { learnerFetch } from 'src/app/[domain]/(learner)/learner/api';

export default function LearnerShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation('common');
  const { website, tenantUrl, getApiEndpoint, isDark, toggleTheme } = useContext<any>(TenantWebsiteContext);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [learner, setLearner] = useState<any>(null);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await learnerFetch(getApiEndpoint, 'learner/me');
        if (res.ok) {
          const data = await res.json();
          setLearner(data.learner || null);
        }
      } catch { }
    };
    loadProfile();
  }, [getApiEndpoint]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const res = await learnerFetch(getApiEndpoint, 'learner/logout', { method: 'POST' });
      if (res.ok) {
        toast.success('Signed out.');
        router.push(tenantUrl('/auth/learner/login'));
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
    { label: 'Courses', href: '/learner' },
    { label: 'Payments', href: '/learner/payments' },
    { label: 'Discussions', href: '/learner/course-chat' },
    { label: 'Courses', href: '/courses' },
    { label: 'Profile', href: '/learner/profile' },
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
      <nav className="fixed top-0 left-0 right-0 h-14 glass border-b border-border flex items-center justify-between px-4 md:px-6 z-40">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="px-2.5 py-1 text-xs font-medium rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg md:hidden cursor-pointer transition-colors"
          >
            {t("Menu")}</button>
          <Link href={tenantUrl('/learner')} className="font-semibold tracking-tight text-fg text-xs sm:text-sm flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary inline-block shrink-0" />
            <span>{website?.name ? `${website.name} — Learner Portal` : 'Course Learner Portal'}</span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher scope="website" variant="compact" />
          <button
            type="button"
            onClick={toggleTheme}
            className="px-2.5 py-1 rounded-md border border-border bg-surface text-fg-muted hover:bg-surface-hover hover:text-fg text-xs font-medium cursor-pointer transition-colors"
          >
            {isDark ? t('controls.light') : t('controls.dark')}
          </button>
          <Link
            href={tenantUrl('/learner/profile')}
            className="px-2.5 py-1 rounded-md border border-border bg-surface text-fg hover:bg-surface-hover text-xs font-medium transition-colors"
          >
            {learner?.name || 'Profile'}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="px-2.5 py-1 min-w-[68px] flex items-center justify-center rounded-md border border-secondary-border bg-secondary-soft text-secondary text-xs font-medium cursor-pointer disabled:opacity-50 hover:opacity-90 transition-opacity"
          >
            {loggingOut ? <div className="loader loader-sm" /> : 'Sign Out'}
          </button>
        </div>
      </nav>

      <div className="flex flex-1 pt-14 min-h-[calc(100vh-3.5rem)]">
        {sidebarOpen && (
          <div
            className="fixed inset-0 top-14 bg-dark/60 z-30 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <aside
          className={`fixed md:sticky top-14 z-30 h-[calc(100vh-3.5rem)] w-60 bg-surface border-r border-border flex flex-col justify-between transition-transform duration-200 md:translate-x-0 overflow-y-auto ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
        >
          <div className="p-3 space-y-1">
            <p className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider px-2.5 pt-2 pb-1">
              {t("Course Learner")}</p>
            <nav className="flex flex-col space-y-0.5">
              {links.map((l) => {
                const target = tenantUrl(l.href);
                const isRoot = l.href === '/learner';
                const active = isRoot
                  ? pathname === target || pathname === l.href || pathname.startsWith(`${target}/courses/`)
                  : pathname === target || pathname === l.href || pathname.startsWith(`${target}/`);
                return (
                  <Link
                    key={l.href}
                    href={target}
                    onClick={() => setSidebarOpen(false)}
                    className={`px-3 py-2 rounded-md text-xs transition-colors ${active
                        ? 'bg-primary-soft text-primary border border-primary-border font-semibold'
                        : 'text-fg-muted hover:bg-surface-hover hover:text-fg font-medium border border-transparent'
                      }`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>
            {learner?.enrollment_uid && (
              <div className="mt-4 mx-1 p-3 rounded-lg bg-surface-muted border border-border text-[11px] space-y-1">
                <p className="text-fg-subtle uppercase font-semibold text-[10px] tracking-wider">{t("Learner ID")}</p>
                <p className="font-mono font-bold text-fg tabular-nums">{learner.enrollment_uid}</p>
              </div>
            )}
          </div>
        </aside>
        <main className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
