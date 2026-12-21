'use client';
import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';

function TeacherVerifyInner() {
  const { t: __t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [status, setStatus] = useState<any>(() => (token ? 'loading' : 'invalid'));
  const [errorMessage, setErrorMessage] = useState<any>(() =>
    token ? '' : 'No verification token found in URL. Please click the link sent to your email.'
  );
  const [teacher, setTeacher] = useState<any>(null);
  const [address, setAddress] = useState<any>('');
  const [password, setPassword] = useState<any>('');
  const [confirmPassword, setConfirmPassword] = useState<any>('');
  const [showPassword, setShowPassword] = useState<any>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<any>(false);
  const [submitting, setSubmitting] = useState<any>(false);

  useEffect(() => {
    if (!token) return;
    let isMounted = true;
    const validateToken = async () => {
      try {
        const response = await authFetch(getApiEndpoint, 'auth/teacher/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = await response.json();
        if (!isMounted) return;
        if (response.status === 410) {
          setStatus('expired');
          setErrorMessage(data.error || data.message || 'Verification link has expired.');
          return;
        }
        if (
          response.status === 400 &&
          (data.error?.includes('already') || data.message?.includes('already'))
        ) {
          setStatus('used');
          setErrorMessage(data.error || data.message || 'Account has already been configured.');
          return;
        }
        if (!response.ok) {
          setStatus('invalid');
          setErrorMessage(data.error || data.message || 'Invalid verification token.');
          return;
        }
        const t = data.paylod?.teacher || data.payload?.teacher || data.teacher || {};
        setTeacher(t);
        if (t.address) setAddress(t.address);
        setStatus('valid');
      } catch {
        if (isMounted) {
          setStatus('invalid');
          setErrorMessage('An unexpected error occurred while validating the invitation.');
        }
      }
    };
    validateToken();
    return () => {
      isMounted = false;
    };
  }, [token, getApiEndpoint]);

  const handleCompleteSetup = async (e: any) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const response = await authFetch(getApiEndpoint, 'auth/teacher/verify', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          address: address.trim(),
          password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to complete profile setup.');
      }
      setStatus('success');
      toast.success(data.message || 'Account setup complete! Redirecting to login...');
      setTimeout(() => router.push(tenantUrl('/auth/access/teacher/login')), 1800);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-3">
        <div className="loader loader-md" />
        <span className="text-xs font-medium text-fg-muted">{__t("Validating invitation credentials...")}</span>
      </div>
    );
  }

  if (status === 'invalid' || status === 'expired' || status === 'used') {
    return (
      <div className="space-y-4 text-center py-6">
        <div className="p-3.5 bg-primary-soft border border-primary-border rounded-lg space-y-1.5">
          <h2 className="text-base font-semibold text-fg">
            {status === 'expired'
              ? 'Invitation Expired'
              : status === 'used'
              ? 'Already Registered'
              : 'Invalid Link'}
          </h2>
          <p className="text-xs text-fg-muted leading-relaxed max-w-sm mx-auto">
            {errorMessage}
          </p>
        </div>
        <div className="pt-2">
          {status === 'used' ? (
            <Link href={tenantUrl('/auth/access/teacher/login')} className="magic-btn-primary text-xs font-semibold">
              {__t("Go to Teacher Login")}{" →"}
            </Link>
          ) : (
            <p className="text-xs text-fg-muted">
              {__t("Please contact your campus administration to request a new invitation.")}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="space-y-3 text-center py-6">
        <span className="magic-pill magic-pill-secondary">Verified</span>
        <h2 className="text-base font-semibold text-fg">
          {__t("Account Setup Completed")}
        </h2>
        <p className="text-xs text-fg-muted">
          {__t("Redirecting to Teacher Login...")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="p-3.5 bg-primary-soft border border-primary-border rounded-lg space-y-1">
        <span className="magic-pill magic-pill-primary text-[10px] uppercase tracking-wider">
          {__t("Identity Authenticated")}
        </span>
        <p className="text-xs text-fg-muted pt-1">
          {__t("Welcome")}{","}{' '}
          <strong className="text-fg font-medium">{teacher?.name}</strong>{". "}{__t("Configure your credentials below")}{"."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 bg-bg-subtle p-3.5 rounded-xl border border-border text-xs">
        <div>
          <span className="text-[10px] text-fg-subtle uppercase block">{__t("Full Name")}</span>
          <span className="font-semibold text-fg">{teacher?.name}</span>
        </div>
        <div>
          <span className="text-[10px] text-fg-subtle uppercase block">{__t("Email")}</span>
          <span className="font-semibold text-fg break-all">{teacher?.email}</span>
        </div>
        <div>
          <span className="text-[10px] text-fg-subtle uppercase block">{__t("Contact")}</span>
          <span className="font-semibold text-fg font-mono">{teacher?.phone || teacher?.number || 'N/A'}</span>
        </div>
        <div>
          <span className="text-[10px] text-fg-subtle uppercase block">{__t("Designation")}</span>
          <span className="font-semibold text-fg">{teacher?.designation || 'Faculty'}</span>
        </div>
      </div>

      <form onSubmit={handleCompleteSetup} className="space-y-3.5 text-xs">
        <div>
          <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1.5">
            {__t("Residential Address")}{" *"}
          </label>
          <textarea
            required
            rows={2}
            value={address}
            onChange={(e: any) => setAddress(e.target.value)}
            disabled={submitting}
            className="input-style text-xs resize-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1.5">
            {__t("Create Password")}{" *"}
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e: any) => setPassword(e.target.value)}
              disabled={submitting}
              className="input-style pr-12 text-xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-fg-subtle hover:text-fg cursor-pointer select-none transition-colors"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1.5">
            {__t("Confirm Password")}{" *"}
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e: any) => setConfirmPassword(e.target.value)}
              disabled={submitting}
              className="input-style pr-12 text-xs"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-fg-subtle hover:text-fg cursor-pointer select-none transition-colors"
            >
              {showConfirmPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Finalizing Profile...' : 'Complete Teacher Setup →'}
        </button>
      </form>
    </div>
  );
}

export default function TeacherVerifyPage() {
  const { t: __t } = useTranslation('common');
  const { website, tenantUrl } = useTenantWebsite();

  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="w-full max-w-lg magic-card p-6 sm:p-8 shadow-xs space-y-6 animate-fade-up">
        <div className="text-center space-y-2 border-b border-border pb-5">
          {website?.logo && (
            <img
              src={website.logo}
              alt={website.name || 'Campus Logo'}
              className="h-10 w-auto mx-auto object-contain mb-2"
            />
          )}
          <span className="magic-pill magic-pill-primary">
            {website?.name || __t("Faculty Onboarding")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {__t("Teacher Profile Verification")}
          </h1>
          <p className="text-xs text-fg-muted">
            {__t("Verify your faculty invitation credentials and set up your login password.")}
          </p>
        </div>

        <Suspense
          fallback={
            <div className="py-12 flex justify-center items-center">
              <div className="loader loader-md" />
            </div>
          }
        >
          <TeacherVerifyInner />
        </Suspense>

        <div className="pt-4 text-center text-xs text-fg-muted border-t border-border">
          {__t("Already configured?")}{' '}
          <Link href={tenantUrl('/auth/access/teacher/login')} className="font-semibold text-primary hover:underline">
            {__t("Go to Teacher Login")}
          </Link>
        </div>
      </div>
    </div>
  );
}
