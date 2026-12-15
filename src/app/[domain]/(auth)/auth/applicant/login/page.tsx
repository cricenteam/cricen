'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ApplicantLoginPage() {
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
      toast.error('Email/phone and password are required.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('applicant/auth'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data.requiresVerification) {
          toast.error(data.error || 'Verify your email first.');
          router.push(tenantUrl(`/auth/applicant/verify?email=${encodeURIComponent(data.email || identifier.trim())}`));
          return;
        }
        if (res.status === 429 && data.locked) {
          setLockoutState({
            isLocked: true,
            remainingSeconds: Number(data.remainingSeconds) || 900,
            message: data.error || 'Too many failed attempts. Account temporarily locked.',
          });
          return;
        }
        throw new Error(data.error || 'Sign in failed.');
      }
      toast.success(data.message || 'Welcome to Applicant Portal!');
      router.push(tenantUrl('/applicant'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-950">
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
            {t("Admission Applicant Login")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Access circulars, application forms, fees, admit cards, and admission results.")}</p>
        </div>

        {lockoutState.isLocked && (
          <div className="p-3 rounded border border-secondary/30 bg-secondary/10 text-secondary text-xs space-y-1">
            <div className="font-semibold">{lockoutState.message}</div>
            <div>{t("Try again in")}{' '}{formatTimer(lockoutState.remainingSeconds)}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t("Registered Email or Phone")}</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t("applicant@example.com or +8801...")}
              className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t("Password")}</label>
              <Link
                href={tenantUrl('/auth/applicant/recovery')}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                {t("Forgot password?")}</Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Enter your password")}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 pr-14 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || lockoutState.isLocked}
            className="w-full py-2.5 px-4 rounded bg-primary hover:bg-primary-dark text-white text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In to Applicant Portal'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {t("New applicant?")}{' '}
            <Link href={tenantUrl('/auth/applicant/register')} className="text-primary font-semibold hover:underline">
              {t("Create Applicant Account")}</Link>
          </span>
          <Link href={tenantUrl('/admission')} className="hover:underline text-slate-600 dark:text-slate-300">
            {t("Admission Circulars")}</Link>
        </div>
      </div>
    </div>
  );
}
