'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

export default function TeacherLoginPage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [step, setStep] = useState<any>('credentials');
  const [identifier, setIdentifier] = useState<any>('');
  const [password, setPassword] = useState<any>('');
  const [showPassword, setShowPassword] = useState<any>(false);
  const [twoFactorCode, setTwoFactorCode] = useState<any>('');
  const [selectedChannel, setSelectedChannel] = useState<any>('email');
  const [contactInfo, setContactInfo] = useState<any>({
    email: '',
    phone: '',
    hasPhone: false,
    hasEmail: false,
  });
  const [loading, setLoading] = useState<any>(false);
  const [resending, setResending] = useState<any>(false);
  const [resendCooldown, setResendCooldown] = useState<any>(0);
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

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleCredentialsSubmit = async (e: any) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error('Email address or phone number and password are required.');
      return;
    }
    setLoading(true);
    setLockoutState({ isLocked: false, remainingSeconds: 0, message: '' });
    try {
      const response = await authFetch(getApiEndpoint, 'auth/teacher/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          channel: selectedChannel,
        }),
      });
      const data = await response.json();
      if (response.status === 429 && data.locked) {
        const secs = Number(data.remainingSeconds) || Number(data.remainingMinutes) * 60 || 900;
        setLockoutState({
          isLocked: true,
          remainingSeconds: secs,
          message: data.error || 'Account is temporarily locked due to multiple failed login attempts.',
        });
        toast.error(data.error);
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || 'Failed to authenticate teacher.');
      }
      if (data.requires2FA || data.twoFactorRequired) {
        setContactInfo({
          email: data.email || '',
          phone: data.phone || '',
          hasPhone: Boolean(data.hasPhone || data.phone),
          hasEmail: Boolean(data.hasEmail || data.email),
        });
        setSelectedChannel(data.channel || 'email');
        setStep('2fa');
        setResendCooldown(60);
        toast.success(data.message || 'Security verification code dispatched.');
        return;
      }
      toast.success(data.message || 'Logged into teacher portal successfully.');
      router.push(tenantUrl('/teacher'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2Fa = async (e: any) => {
    e.preventDefault();
    if (!twoFactorCode || twoFactorCode.trim().length !== 6) {
      toast.error('Please enter the 6-digit verification code.');
      return;
    }
    setLoading(true);
    try {
      const response = await authFetch(getApiEndpoint, 'auth/teacher/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          code: twoFactorCode.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Security verification failed.');
      }
      toast.success(data.message || 'Verification successful. Redirecting...');
      router.push(tenantUrl('/teacher'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend2Fa = async (targetChannel: any) => {
    if (resending || resendCooldown > 0) return;
    const channelToUse = targetChannel || selectedChannel;
    setResending(true);
    try {
      const response = await authFetch(getApiEndpoint, 'auth/teacher/resend-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          channel: channelToUse,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to dispatch verification code.');
      }
      if (data.channel) {
        setSelectedChannel(data.channel);
      }
      setResendCooldown(60);
      toast.success(data.message || 'New verification code dispatched.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  const formatLockoutTimer = (totalSeconds: any) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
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
            {website?.name || t("Faculty Desk")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Teacher Portal Login")}
          </h1>
          <p className="text-xs text-fg-muted">
            {t("Log in to manage assigned classes, attendance logs, evaluations, and routine.")}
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

        {step === '2fa' ? (
          <form onSubmit={handleVerify2Fa} className="space-y-4">
            <div className="p-3.5 bg-primary-soft border border-primary-border rounded-lg text-center space-y-1">
              <span className="magic-pill magic-pill-primary text-[10px] uppercase tracking-wider">
                {t("Two-Factor Security Verification")}
              </span>
              <p className="text-xs text-fg-muted pt-1">
                {t("A 6-digit passcode was sent to your registered")}{' '}
                <strong className="text-fg font-medium">
                  {contactInfo.email || identifier}
                </strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("6-Digit Security Code")}{" *"}
              </label>
              <input
                type="text"
                required
                maxLength={6}
                autoFocus
                value={twoFactorCode}
                onChange={(e: any) => setTwoFactorCode(e.target.value.replace(/[^0-9]/g, ''))}
                disabled={loading}
                placeholder="123456"
                className="input-style text-center text-lg font-mono tracking-widest tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={loading || twoFactorCode.length !== 6}
              className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Verifying Code...' : 'Authenticate & Log In →'}
            </button>

            <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
              <button
                type="button"
                onClick={() => setStep('credentials')}
                className="text-fg-muted hover:text-fg cursor-pointer transition-colors"
              >
                {"← "}{t("Back to credentials")}
              </button>

              <button
                type="button"
                onClick={() => handleResend2Fa(selectedChannel)}
                disabled={resending || resendCooldown > 0}
                className="text-primary hover:underline font-semibold cursor-pointer disabled:opacity-50 tabular-nums"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : resending ? 'Sending...' : 'Resend Code'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("Email Address or Phone Number")}{" *"}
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
                  href={tenantUrl('/auth/access/teacher/recovery')}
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
              {loading ? 'Authenticating...' : 'Teacher Portal →'}
            </button>

            <div className="text-center text-xs text-fg-muted pt-3 border-t border-border">
              {t("Received a faculty invitation?")}{' '}
              <Link href={tenantUrl('/auth/access/teacher/verify')} className="font-semibold text-primary hover:underline">
                {t("Verify profile & set password")}
              </Link>
            </div>
          </form>
        )}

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
