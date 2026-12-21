'use client';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiEye, FiEyeOff, FiAlertCircle } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

export default function AdminLoginPage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [step, setStep] = useState<any>('credentials');
  const [identifier, setIdentifier] = useState<any>('');
  const [password, setPassword] = useState<any>('');
  const [showPassword, setShowPassword] = useState<any>(false);
  const [twoFactorCode, setTwoFactorCode] = useState<any>('');
  const [channel, setChannel] = useState<any>('email');
  const [hasPhone, setHasPhone] = useState<any>(false);
  const [hasEmail, setHasEmail] = useState<any>(false);
  const [maskedTarget, setMaskedTarget] = useState<any>('');
  const [loading, setLoading] = useState<any>(false);
  const [resending, setResending] = useState<any>(false);
  const [cooldown, setCooldown] = useState<any>(0);
  const [lockoutError, setLockoutError] = useState<any>('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleCredentialsSubmit = async (e: any, customChannel: any = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      toast.error('Email address or phone number and password are required.');
      return;
    }
    setLoading(true);
    setLockoutError('');
    try {
      const activeChannel = customChannel || channel;
      const response = await authFetch(getApiEndpoint, 'admin-panel/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanId,
          password,
          channel: activeChannel,
        }),
      });
      const data = await response.json();
      if (!response.ok && response.status === 429 && data.locked) {
        setLockoutError(data.error || 'Your account is temporarily locked.');
        toast.error(data.error || 'Account locked due to multiple failed attempts.');
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to authenticate.');
      }
      if (data.twoFactorRequired || data.requires2FA) {
        setStep('2fa');
        setChannel('email');
        setHasPhone(Boolean(data.hasPhone));
        setHasEmail(Boolean(data.hasEmail));
        setMaskedTarget(data.email || 'your email');
        setCooldown(60);
        toast.success(data.message || 'Verification code dispatched.');
      } else {
        toast.success(data.message || 'Logged in successfully!');
        router.refresh();
        router.push(tenantUrl('/admin-panel'));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: any) => {
    e.preventDefault();
    const cleanCode = twoFactorCode.trim();
    if (!cleanCode || cleanCode.length !== 6) {
      toast.error('Please enter the complete 6-digit security code.');
      return;
    }
    setLoading(true);
    try {
      const response = await authFetch(getApiEndpoint, 'admin-panel/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          code: cleanCode,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || 'Two-factor verification failed.');
      }
      toast.success(data.message || 'Verification successful!');
      router.refresh();
      router.push(tenantUrl('/admin-panel'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async (targetChannel: any = null) => {
    if (resending || cooldown > 0) return;
    const activeChannel = targetChannel || channel;
    setResending(true);
    try {
      const response = await authFetch(getApiEndpoint, 'admin-panel/resend-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          channel: activeChannel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to resend code.');
      }
      setChannel('email');
      setCooldown(60);
      toast.success(data.message || 'New verification code sent via email.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setResending(false);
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
            {website?.name || t("Admin Desk")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Admin Portal Login")}
          </h1>
          <p className="text-xs text-fg-muted">
            {t("Log in to access")}{' '}{website?.name || 'institution'} operational desks & management workstations.
          </p>
        </div>

        {lockoutError && (
          <div className="p-3.5 bg-primary-soft border border-primary-border rounded-lg flex items-start gap-2.5">
            <FiAlertCircle className="text-primary mt-0.5 shrink-0" />
            <div className="text-xs text-primary">
              {lockoutError}
            </div>
          </div>
        )}

        {step === '2fa' ? (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div className="p-3.5 bg-primary-soft border border-primary-border rounded-lg text-center space-y-1">
              <span className="magic-pill magic-pill-primary text-[10px] uppercase tracking-wider">
                {t("Two-Factor Security Verification")}
              </span>
              <p className="text-xs text-fg-muted pt-1">
                {t("A 6-digit passcode was dispatched to")}{' '}
                <strong className="text-fg font-medium">{maskedTarget || identifier}</strong>{' '}
                {t("via EMAIL.")}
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
              {loading ? 'Verifying Code...' : 'Authenticate & Enter Desk →'}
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
                onClick={() => handleResendCode(channel)}
                disabled={resending || cooldown > 0}
                className="text-primary hover:underline font-semibold cursor-pointer disabled:opacity-50 tabular-nums"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : (resending ? 'Sending...' : 'Resend Code')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e: any) => handleCredentialsSubmit(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("Admin Email Address or Phone Number")}{" *"}
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e: any) => setIdentifier(e.target.value)}
                disabled={loading}
                className="input-style text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                  {t("Password")}{" *"}
                </label>
                <Link
                  href={tenantUrl('/auth/access/admin/recovery')}
                  className="text-xs font-medium text-primary hover:underline transition"
                >
                  {t("Forgot Password?")}
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e: any) => setPassword(e.target.value)}
                  disabled={loading}
                  className="input-style pr-10 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg cursor-pointer transition-colors"
                >
                  {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Login to Admin Desk →'}
            </button>
          </form>
        )}

        <div className="pt-4 flex items-center justify-between text-xs text-fg-muted border-t border-border">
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
