'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function LearnerLoginPage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lockoutState, setLockoutState] = useState<{
    isLocked: boolean;
    remainingSeconds: number;
    message: string;
  }>({ isLocked: false, remainingSeconds: 0, message: '' });

  useEffect(() => {
    if (lockoutState.remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setLockoutState((prev) =>
        prev.remainingSeconds <= 1
          ? { isLocked: false, remainingSeconds: 0, message: '' }
          : { ...prev, remainingSeconds: prev.remainingSeconds - 1 }
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutState.remainingSeconds]);

  const formatTimer = (s: number) => `${Math.floor(s / 60)}:${s % 60 < 10 ? '0' : ''}${s % 60}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error('Enrollment ID / Email and password are required.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('learner/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 && data.locked) {
          setLockoutState({
            isLocked: true,
            remainingSeconds: Number(data.remainingSeconds) || 900,
            message: data.error || 'Too many failed attempts. Account temporarily locked.',
          });
          return;
        }
        throw new Error(data.error || 'Login failed.');
      }
      toast.success(data.message || 'Welcome back!');
      router.push(tenantUrl('/learner'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 sm:p-8 shadow-xs space-y-6">
        <div className="text-center space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-5">
          {website?.logo && (
            <img
              src={website.logo}
              alt={website.name || 'Campus Logo'}
              className="h-10 w-auto mx-auto object-contain mb-2"
            />
          )}
          {website?.name && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              {website.name}
            </p>
          )}
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Course Learner Login")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Sign in with your Enrollment ID (CRS-... or LRN-...) or registered email address.")}</p>
        </div>

        {lockoutState.isLocked && (
          <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 text-xs text-secondary-dark dark:text-secondary-light space-y-1">
            <p className="font-semibold">{lockoutState.message}</p>
            <p>{t("Retry in")}{":"}{' '}{formatTimer(lockoutState.remainingSeconds)}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              {t("Enrollment ID or Email Address")}</label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t("CRS-2026-XXXXXX or you@example.com")}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                {t("Password")}</label>
              <Link
                href={tenantUrl('/auth/learner/recovery')}
                className="text-xs text-primary hover:underline font-medium"
              >
                {t("Forgot password?")}</Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Enter password sent to your email")}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-white pr-16 focus:outline-none focus:ring-2 focus:ring-primary/40"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || lockoutState.isLocked}
            className="w-full py-2.5 min-h-[38px] flex items-center justify-center rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? <div className="loader loader-sm loader-white" /> : 'Access My Courses'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2 text-center text-xs">
          <Link href={tenantUrl('/courses')} className="text-primary hover:underline font-semibold">
            {t("Browse & Enroll in Courses")}{" →"}</Link>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <Link href={tenantUrl('/auth/student/login')} className="hover:underline">
              {t("Institutional Student Login")}</Link>
            <Link href={tenantUrl('/')} className="hover:underline">
              {"← "}{t("Homepage")}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
