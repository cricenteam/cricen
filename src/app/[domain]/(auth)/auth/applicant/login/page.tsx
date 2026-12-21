'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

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
      const res = await authFetch(getApiEndpoint, 'auth/applicant/auth', {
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
    <div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="w-full max-w-md magic-card p-6 sm:p-8 shadow-xs space-y-6 animate-fade-up">
        <div className="text-center space-y-2 border-b border-border pb-5">
          {website?.logo && (
            <img
              src={website.logo}
              alt={website.name || 'Campus Logo'}
              className="h-10 w-auto mx-auto object-contain mb-2"
            />
          )}
          <span className="magic-pill magic-pill-primary">
            {website?.name || t("Admission Portal")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Admission Applicant Login")}
          </h1>
          <p className="text-xs text-fg-muted">
            {t("Access circulars, application forms, fees, admit cards, and admission results.")}
          </p>
        </div>

        {lockoutState.isLocked && (
          <div className="p-3.5 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs space-y-1">
            <div className="font-semibold">{lockoutState.message}</div>
            <div className="tabular-nums font-mono">{t("Try again in")}{' '}{formatTimer(lockoutState.remainingSeconds)}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("Registered Email or Phone")}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t("applicant@example.com or +8801...")}
              className="input-style text-xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                {t("Password")}
              </label>
              <Link
                href={tenantUrl('/auth/applicant/recovery')}
                className="text-xs font-medium text-primary hover:underline transition"
              >
                {t("Forgot password?")}
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Enter your password")}
                className="input-style pr-14 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-fg-subtle hover:text-fg cursor-pointer transition-colors"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || lockoutState.isLocked}
            className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In to Applicant Portal'}
          </button>
        </form>

        <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-fg-muted">
          <span>
            {t("New applicant?")}{' '}
            <Link href={tenantUrl('/auth/applicant/register')} className="text-primary font-semibold hover:underline">
              {t("Create Applicant Account")}
            </Link>
          </span>
          <Link href={tenantUrl('/admission')} className="hover:text-fg hover:underline transition-colors">
            {t("Admission Circulars")}
          </Link>
        </div>
      </div>
    </div>
  );
}
