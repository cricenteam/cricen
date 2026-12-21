'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

export default function StudentLoginPage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [identifier, setIdentifier] = useState<any>('');
  const [password, setPassword] = useState<any>('');
  const [showPassword, setShowPassword] = useState<any>(false);
  const [loading, setLoading] = useState<any>(false);
  const [statusFeedback, setStatusFeedback] = useState<any>(null);
  const [lockoutState, setLockoutState] = useState<any>({
    isLocked: false,
    remainingSeconds: 0,
    message: '',
  });

  useEffect(() => {
    if (lockoutState.remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setLockoutState((prev: any) => {
        if (prev.remainingSeconds <= 1) {
          return { isLocked: false, remainingSeconds: 0, message: '' };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutState.remainingSeconds]);

  const formatLockoutTimer = (seconds: any) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setStatusFeedback(null);
    if (!identifier.trim() || !password) {
      toast.error('Registration number, email, or phone number and password are required.');
      return;
    }
    setLoading(true);
    setLockoutState({ isLocked: false, remainingSeconds: 0, message: '' });
    try {
      const response = await authFetch(getApiEndpoint, 'auth/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 429 && data.locked) {
          const seconds =
            Number(data.remainingSeconds) ||
            (Number(data.remainingMinutes) ? data.remainingMinutes * 60 : 900);
          setLockoutState({
            isLocked: true,
            remainingSeconds: seconds,
            message:
              data.error ||
              'Too many consecutive failed login attempts. Your account has been temporarily locked.',
          });
          return;
        }
        if (data.admissionFeePending) {
          setStatusFeedback({
            status: 'admission_fee_pending',
            message: data.error,
          });
        } else if (data.verification_status) {
          setStatusFeedback({
            status: data.verification_status,
            message: data.error,
          });
        }
        throw new Error(data.error || 'Failed to authenticate.');
      }
      toast.success(data.message || 'Logged in successfully!');
      router.push(tenantUrl('/student'));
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
            {website?.name || t("Student Desk")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Student Portal Login")}
          </h1>
          <p className="text-xs text-fg-muted">
            {t("Log in with your verified student registration credentials.")}
          </p>
        </div>

        {lockoutState.isLocked && (
          <div className="p-3.5 rounded-lg border border-primary-border bg-primary-soft text-primary space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider">{t("Account Locked")}</span>
            </div>
            <p className="text-xs leading-relaxed text-fg">{lockoutState.message}</p>
            <div className="flex items-center justify-between text-xs font-mono font-semibold pt-1.5 border-t border-primary-border tabular-nums">
              <span>{t("Time Remaining")}{":"}</span>
              <span>{formatLockoutTimer(lockoutState.remainingSeconds)}</span>
            </div>
          </div>
        )}

        {statusFeedback && (
          <div
            className={`p-3.5 rounded-lg text-xs space-y-1.5 border ${
              statusFeedback.status === 'submitted'
                ? 'bg-secondary-soft border-secondary-border text-secondary-dark dark:text-secondary-light'
                : 'bg-primary-soft border-primary-border text-primary'
            }`}
          >
            <p className="font-semibold">
              {statusFeedback.status === 'admission_fee_pending' && 'Admission Fee Payment Required'}
              {statusFeedback.status === 'submitted' && 'Account Under Review'}
              {statusFeedback.status === 'pending_setup' && 'Incomplete Setup'}
              {statusFeedback.status === 'rejected' && 'Profile Rejected'}
            </p>
            <p className="text-[11px] leading-relaxed text-fg-muted">{statusFeedback.message}</p>
            {statusFeedback.status === 'pending_setup' && (
              <div className="pt-1">
                <Link href={tenantUrl('/auth/student/setup')} className="font-bold underline text-primary">
                  {t("Go to Account Setup")}{" →"}
                </Link>
              </div>
            )}
            {statusFeedback.status === 'admission_fee_pending' && (
              <div className="pt-1 flex flex-wrap gap-3">
                <Link href={tenantUrl('/pay/education-fees')} className="font-bold underline text-primary">
                  {t("Pay Admission Fee")}{" →"}
                </Link>
                <Link href={tenantUrl('/contact')} className="font-medium underline text-fg-muted hover:text-fg">
                  {t("Contact Campus Authority")}
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("Registration Number, Email, or Phone Number")}{" *"}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e: any) => setIdentifier(e.target.value)}
              disabled={loading || lockoutState.isLocked}
              className="input-style text-xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                {t("Password")}{" *"}
              </label>
              <Link
                href={tenantUrl('/auth/student/recovery')}
                className="text-xs font-medium text-primary hover:underline transition"
              >
                {t("Forgot Password?")}
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e: any) => setPassword(e.target.value)}
                disabled={loading || lockoutState.isLocked}
                className="input-style pr-12 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-fg-subtle hover:text-fg cursor-pointer select-none transition-colors"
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
            {loading ? 'Authenticating Credentials...' : 'Student Portal →'}
          </button>

          <div className="text-center text-xs text-fg-muted pt-3 border-t border-border">
            {t("Received your enrollment invitation?")}{' '}
            <Link href={tenantUrl('/auth/student/setup')} className="font-semibold text-primary hover:underline">
              {t("Setup your account here")}
            </Link>
          </div>
        </form>

        <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-fg-muted">
          <Link href={tenantUrl('/auth/access')} className="hover:text-fg transition-colors">
            {"← "}{t("Switch Role")}
          </Link>
          <Link href={tenantUrl('/')} className="hover:text-fg transition-colors">
            {t("Homepage")}
          </Link>
        </div>
      </div>
    </div>
  );
}
