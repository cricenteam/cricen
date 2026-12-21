'use client';
import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

function TeacherRecoveryInner() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlToken = searchParams.get('token') || '';
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [step, setStep] = useState<any>(() => (urlToken ? 2 : 1));
  const [identifier, setIdentifier] = useState<any>('');
  const [selectedChannel] = useState<any>('email');
  const [recoveryToken, setRecoveryToken] = useState<any>(() => urlToken);
  const [newPassword, setNewPassword] = useState<any>('');
  const [confirmPassword, setConfirmPassword] = useState<any>('');
  const [showNewPassword, setShowNewPassword] = useState<any>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<any>(false);
  const [loading, setLoading] = useState<any>(false);

  const handleRequestToken = async (e: any) => {
    e.preventDefault();
    if (!identifier.trim()) {
      toast.error('Email address or phone number is required.');
      return;
    }
    setLoading(true);
    try {
      const response = await authFetch(getApiEndpoint, 'auth/teacher/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          channel: selectedChannel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to dispatch recovery code.');
      }
      toast.success(data.message || 'Recovery code dispatched successfully.');
      setStep(2);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: any) => {
    e.preventDefault();
    if (!recoveryToken.trim() || !newPassword || !confirmPassword) {
      toast.error('All fields are required.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters in length.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const response = await authFetch(getApiEndpoint, 'auth/teacher/recovery', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: recoveryToken.trim(),
          recovery_token: recoveryToken.trim(),
          password: newPassword,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to reset password.');
      }
      toast.success(data.message || 'Password reset successfully! Redirecting to login...');
      setTimeout(() => router.push(tenantUrl('/auth/access/teacher/login')), 1500);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2 border-b border-border pb-5">
        {website?.logo && (
          <img
            src={website.logo}
            alt={website.name || 'Campus Logo'}
            className="h-10 w-auto mx-auto object-contain mb-2"
          />
        )}
        <span className="magic-pill magic-pill-primary">
          {website?.name || t("Faculty Recovery")}
        </span>
        <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
          {t("Teacher Password Recovery")}
        </h1>
        <p className="text-xs text-fg-muted">
          {step === 1
            ? 'Enter your registered faculty email or phone number to receive a security recovery code.'
            : urlToken
            ? 'Security token verified. Establish your new faculty password.'
            : 'Enter your recovery code and establish your new faculty password.'}
        </p>
      </div>

      {step === 1 ? (
        <form onSubmit={handleRequestToken} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("Faculty Email Address or Phone Number")}{" *"}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e: any) => setIdentifier(e.target.value)}
              disabled={loading}
              className="input-style text-xs"
            />
          </div>

          <div className="p-3 rounded-lg border border-border bg-bg-subtle text-xs text-fg-muted">
            {t("Recovery code & reset link will be sent to your registered email address.")}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Dispatching Recovery Code...' : 'Request Recovery Code →'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("Recovery Code or Token")}{" *"}
            </label>
            <input
              type="text"
              required
              value={recoveryToken}
              onChange={(e: any) => setRecoveryToken(e.target.value)}
              disabled={loading}
              className="input-style text-center text-sm font-mono tracking-widest tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("New Password")}{" *"}
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e: any) => setNewPassword(e.target.value)}
                disabled={loading}
                className="input-style pr-12 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-fg-subtle hover:text-fg cursor-pointer select-none transition-colors"
              >
                {showNewPassword ? 'Hide' : 'Show'}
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
                value={confirmPassword}
                onChange={(e: any) => setConfirmPassword(e.target.value)}
                disabled={loading}
                className="input-style pr-12 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-fg-subtle hover:text-fg cursor-pointer select-none transition-colors"
              >
                {showConfirmPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Updating Password...' : 'Reset Teacher Password →'}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep(1);
              setRecoveryToken('');
            }}
            disabled={loading}
            className="w-full text-center text-xs text-fg-muted hover:text-fg cursor-pointer transition-colors"
          >
            {t("Request a new recovery code")}
          </button>
        </form>
      )}

      <div className="pt-3 flex items-center justify-between text-xs text-fg-muted border-t border-border">
        <Link href={tenantUrl('/auth/access/teacher/login')} className="hover:underline font-medium text-primary">
          {"← "}{t("Back to Teacher Login")}
        </Link>
        <Link href={tenantUrl('/')} className="hover:text-fg transition-colors">
          {t("Homepage")}
        </Link>
      </div>
    </div>
  );
}

export default function TeacherRecoveryPage() {
  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="w-full max-w-md magic-card p-6 sm:p-8 shadow-xs animate-fade-up">
        <Suspense
          fallback={
            <div className="py-12 flex justify-center items-center">
              <div className="loader loader-md" />
            </div>
          }
        >
          <TeacherRecoveryInner />
        </Suspense>
      </div>
    </div>
  );
}
