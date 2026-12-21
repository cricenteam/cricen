'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

function VerifyForm() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const emailParam = searchParams.get('email');
    const codeParam = searchParams.get('code');
    if (emailParam) setEmail(emailParam);
    if (codeParam) setCode(codeParam);
  }, [searchParams]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !code.trim()) {
      toast.error('Email address and 6-digit verification code are required.');
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch(getApiEndpoint, 'auth/applicant/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          email: email.trim().toLowerCase(),
          code: code.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Verification failed.');
      }
      toast.success(data.message || 'Email verified!');
      router.push(tenantUrl('/applicant'));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      toast.error('Enter your registered email first.');
      return;
    }
    setResending(true);
    try {
      const res = await authFetch(getApiEndpoint, 'auth/applicant/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resend_code',
          email: email.trim().toLowerCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not resend verification code.');
      }
      toast.success(data.message || 'Verification code sent.');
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
            {website?.name || t("Applicant Verification")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Verify Applicant Email")}
          </h1>
          <p className="text-xs text-fg-muted">
            {t("Enter the 6-digit verification code sent to your email address.")}
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("Registered Email")}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("applicant@example.com")}
              className="input-style text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
              {t("6-Digit Verification Code")}
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              className="input-style text-center font-mono tracking-widest text-lg tabular-nums"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Verifying...' : 'Verify Email & Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-border flex items-center justify-between text-xs text-fg-muted">
          <button
            type="button"
            disabled={resending}
            onClick={handleResend}
            className="text-primary font-semibold hover:underline cursor-pointer disabled:opacity-50"
          >
            {resending ? 'Sending...' : 'Resend Verification Code'}
          </button>
          <Link href={tenantUrl('/auth/applicant/login')} className="hover:text-fg hover:underline transition-colors">
            {t("Back to Sign In")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ApplicantVerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>
      }
    >
      <VerifyForm />
    </Suspense>
  );
}
