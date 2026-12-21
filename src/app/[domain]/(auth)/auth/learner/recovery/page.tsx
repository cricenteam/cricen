'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

function RecoveryForm() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const tokenParam = searchParams.get('token');
    const idParam = searchParams.get('identifier') || searchParams.get('email');
    if (idParam) {
      setIdentifier(idParam);
    }
    if (tokenParam) {
      setToken(tokenParam);
      setStep('reset');
    }
  }, [searchParams]);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      toast.error('Please enter your Email or Enrollment ID.');
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch(getApiEndpoint, 'auth/learner/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to initiate recovery.');
      toast.success(data.message || 'Recovery code sent to your registered email.');
      setStep('reset');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      toast.error('Please enter your Email or Enrollment ID.');
      return;
    }
    if (!token.trim() || newPassword.length < 6) {
      toast.error('Enter the 6-digit recovery code and a new password (min 6 characters).');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch(getApiEndpoint, 'auth/learner/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          recovery_token: token.trim(),
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed.');
      toast.success(data.message || 'Password updated! Sign in now.');
      router.push(tenantUrl('/auth/learner/login'));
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
            {website?.name || t("Learner Recovery")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Learner Account Recovery")}
          </h1>
          <p className="text-xs text-fg-muted">
            {step === 'request'
              ? 'Request a 6-digit reset code to recover access to your courses.'
              : 'Enter the recovery code from your email and choose a new password.'}
          </p>
        </div>

        {step === 'request' ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-muted uppercase tracking-wider block">
                {t("Registered Email or Enrollment ID")}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t("you@example.com or LRN-2026-XXXXXX")}
                className="input-style text-xs"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full magic-btn-primary py-2.5 min-h-[38px] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Sending Recovery Code...' : 'Send Recovery Code'}
            </button>
            <button
              type="button"
              onClick={() => setStep('reset')}
              className="w-full text-center text-xs text-primary hover:underline cursor-pointer"
            >
              {t("Already have a recovery code? Enter it here")}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-muted uppercase tracking-wider block">
                {t("Registered Email or Enrollment ID")}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t("you@example.com or LRN-2026-XXXXXX")}
                className="input-style text-xs"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-muted uppercase tracking-wider block">
                {t("6-Digit Recovery Code")}
              </label>
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="123456"
                className="input-style text-center text-lg font-mono tracking-widest tabular-nums"
                required
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-fg-muted uppercase tracking-wider block">
                  New Password (min 6 characters)
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("Enter new password")}
                className="input-style text-xs"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-muted uppercase tracking-wider block">
                {t("Confirm New Password")}
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("Re-enter new password")}
                className="input-style text-xs"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full magic-btn-primary py-2.5 min-h-[38px] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Updating Password...' : 'Reset Password'}
            </button>
            <button
              type="button"
              onClick={() => setStep('request')}
              className="w-full text-center text-xs text-fg-muted hover:text-fg hover:underline cursor-pointer transition-colors"
            >
              {"← "}{t("Request another code")}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-border text-center">
          <Link href={tenantUrl('/auth/learner/login')} className="text-xs font-medium text-primary hover:underline">
            {"← "}{t("Back to Learner Login")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LearnerRecoveryPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 flex justify-center">
          <div className="loader loader-md" />
        </div>
      }
    >
      <RecoveryForm />
    </Suspense>
  );
}
