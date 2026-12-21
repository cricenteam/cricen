'use client';
import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiEye, FiEyeOff, FiCheckCircle } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

function AdminRecoveryInner() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const initialIdentifier = searchParams.get('email') || searchParams.get('identifier') || '';
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [step, setStep] = useState<any>(initialToken ? 'reset' : 'request');
  const [identifier, setIdentifier] = useState<any>(initialIdentifier);
  const [channel, setChannel] = useState<any>('email');
  const [token, setToken] = useState<any>(initialToken);
  const [newPassword, setNewPassword] = useState<any>('');
  const [confirmPassword, setConfirmPassword] = useState<any>('');
  const [showPassword, setShowPassword] = useState<any>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<any>(false);
  const [loading, setLoading] = useState<any>(false);
  const [cooldown, setCooldown] = useState<any>(0);
  const [success, setSuccess] = useState<any>(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestCode = async (e: any, customChannel: any = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const activeChannel = customChannel || channel;
    if (cooldown > 0 && activeChannel === channel) return;
    const cleanId = identifier.trim();
    if (!cleanId) {
      toast.error('Email address or phone number is required.');
      return;
    }
    setLoading(true);
    try {
      const response = await authFetch(getApiEndpoint, 'admin-panel/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanId,
          channel: activeChannel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to dispatch recovery code.');
      }
      setChannel('email');
      setCooldown(60);
      setStep('reset');
      toast.success(data.message || 'Recovery code and link sent via email.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: any) => {
    e.preventDefault();
    const cleanToken = token.trim();
    if (!cleanToken) {
      toast.error('Recovery code is required.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const response = await authFetch(getApiEndpoint, 'admin-panel/recovery', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          token: cleanToken,
          password: newPassword,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to reset password.');
      }
      toast.success(data.message || 'Password reset successfully!');
      setSuccess(true);
      setTimeout(() => {
        router.push(tenantUrl('/auth/access/admin/login'));
      }, 2000);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="space-y-4 text-center py-6">
        <div className="w-12 h-12 bg-secondary-soft border border-secondary-border text-secondary rounded-full flex items-center justify-center mx-auto text-xl">
          <FiCheckCircle />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-fg">
            {t("Password Reset Complete")}
          </h2>
          <p className="text-xs text-fg-muted max-w-sm mx-auto leading-relaxed">
            {t("Your admin account credentials have been updated successfully. Redirecting you to the admin portal login...")}
          </p>
        </div>
        <div className="pt-2">
          <Link href={tenantUrl('/auth/access/admin/login')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
            {t("Go to Admin Login Now")}{" →"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {step === 'request' ? (
        <form onSubmit={(e: any) => handleRequestCode(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("Admin Email Address or Phone Number")}{" *"}
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              autoFocus
              value={identifier}
              onChange={(e: any) => setIdentifier(e.target.value)}
              disabled={loading}
              className="input-style text-xs"
            />
          </div>

          <div className="p-3 rounded-lg border border-border bg-bg-subtle text-xs text-fg-muted">
            {t("Recovery code & reset link will be dispatched to your registered email address.")}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Dispatching Recovery Code...' : 'Send Recovery Code →'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div className="p-3.5 bg-primary-soft border border-primary-border rounded-lg text-center space-y-1">
            <span className="magic-pill magic-pill-primary text-[10px] uppercase tracking-wider">
              {t("Verification Code Dispatched")}
            </span>
            <p className="text-xs text-fg-muted pt-1">
              {t("Code dispatched to")}{' '}
              <strong className="text-fg font-medium">{identifier || 'your account'}</strong>{' '}
              {t("via")}{' '}{channel.toUpperCase()}.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("6-Digit Recovery Code")}{" *"}
            </label>
            <input
              type="text"
              required
              maxLength={6}
              autoFocus
              value={token}
              onChange={(e: any) => setToken(e.target.value.replace(/[^0-9]/g, ''))}
              disabled={loading}
              placeholder="123456"
              className="input-style text-center text-lg font-mono tracking-widest tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("New Password")}{" *"}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e: any) => setNewPassword(e.target.value)}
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

          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("Confirm New Password")}{" *"}
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e: any) => setConfirmPassword(e.target.value)}
                disabled={loading}
                className="input-style pr-10 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg cursor-pointer transition-colors"
              >
                {showConfirmPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || token.length !== 6 || newPassword.length < 6}
            className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Updating Password...' : 'Reset Password & Re-authenticate →'}
          </button>

          <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
            <button
              type="button"
              onClick={() => setStep('request')}
              className="text-fg-muted hover:text-fg cursor-pointer transition-colors"
            >
              {"← "}{t("Change identifier")}
            </button>

            <button
              type="button"
              onClick={(e: any) => handleRequestCode(e, channel)}
              disabled={loading || cooldown > 0}
              className="text-primary hover:underline font-semibold cursor-pointer disabled:opacity-50 tabular-nums"
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend Code'}
            </button>
          </div>
        </form>
      )}

      <div className="pt-3 flex items-center justify-between text-xs text-fg-muted border-t border-border">
        <Link href={tenantUrl('/auth/access/admin/login')} className="hover:text-fg transition-colors">
          {"← "}{t("Back to Admin Login")}
        </Link>
        <Link href={tenantUrl('/')} className="hover:text-fg transition-colors">
          {t("Homepage")}
        </Link>
      </div>
    </div>
  );
}

export default function AdminRecoveryPage() {
  const { t } = useTranslation('common');
  const { website } = useTenantWebsite();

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
            {website?.name || t("Admin Recovery")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Admin Account Recovery")}
          </h1>
          <p className="text-xs text-fg-muted">
            {t("Reset credentials for your")}{' '}{website?.name || 'institution'} {t("admin account.")}
          </p>
        </div>

        <Suspense
          fallback={
            <div className="py-8 flex items-center justify-center">
              <div className="loader loader-md" />
            </div>
          }
        >
          <AdminRecoveryInner />
        </Suspense>
      </div>
    </div>
  );
}
