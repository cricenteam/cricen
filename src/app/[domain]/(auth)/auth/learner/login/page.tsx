'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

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
      const res = await authFetch(getApiEndpoint, 'auth/learner/login', {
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
            {website?.name || t("Course Portal")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Course Learner Login")}
          </h1>
          <p className="text-xs text-fg-muted">
            {t("Sign in with your Enrollment ID (CRS-... or LRN-...) or registered email address.")}
          </p>
        </div>

        {lockoutState.isLocked && (
          <div className="p-3.5 rounded-lg bg-primary-soft border border-primary-border text-xs text-primary space-y-1">
            <p className="font-semibold">{lockoutState.message}</p>
            <p className="font-mono tabular-nums">{t("Retry in")}{":"}{' '}{formatTimer(lockoutState.remainingSeconds)}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider">
              {t("Enrollment ID or Email Address")}
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t("CRS-2026-XXXXXX or you@example.com")}
              className="input-style text-xs"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-fg-muted uppercase tracking-wider block">
                {t("Password")}
              </label>
              <Link
                href={tenantUrl('/auth/learner/recovery')}
                className="text-xs text-primary hover:underline font-medium transition"
              >
                {t("Forgot password?")}
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Enter password sent to your email")}
                className="input-style pr-16 text-xs"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-fg-subtle hover:text-fg cursor-pointer transition-colors"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || lockoutState.isLocked}
            className="w-full magic-btn-primary py-2.5 min-h-[38px] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Access My Courses'}
          </button>
        </form>

        <div className="pt-4 border-t border-border flex flex-col gap-2 text-center text-xs">
          <Link href={tenantUrl('/courses')} className="text-primary hover:underline font-semibold">
            {t("Browse & Enroll in Courses")}{" →"}
          </Link>
          <div className="flex items-center justify-between text-fg-muted pt-1">
            <Link href={tenantUrl('/auth/student/login')} className="hover:text-fg hover:underline transition-colors">
              {t("Institutional Student Login")}
            </Link>
            <Link href={tenantUrl('/')} className="hover:text-fg hover:underline transition-colors">
              {"← "}{t("Homepage")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
