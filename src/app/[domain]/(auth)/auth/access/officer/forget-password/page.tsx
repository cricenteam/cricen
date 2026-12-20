'use client';
import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';
function OfficerForgetPasswordContent() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const searchParams = useSearchParams();
    const tokenParam = searchParams.get('token');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [email, setEmail] = useState<any>('');
    const [step, setStep] = useState<any>(tokenParam ? 'reset' : 'request');
    const [token, setToken] = useState<any>(tokenParam || '');
    const [requestLoading, setRequestLoading] = useState<any>(false);
    const [newPassword, setNewPassword] = useState<any>('');
    const [confirmPassword, setConfirmPassword] = useState<any>('');
    const [resetLoading, setResetLoading] = useState<any>(false);
    const handleRequestSubmit = async (e: any) => {
        e.preventDefault();
        if (!email.trim()) {
            toast.error('Officer email is required.');
            return;
        }
        setRequestLoading(true);
        try {
            const res = await authFetch(getApiEndpoint, 'auth/officer/recovery', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim() }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to dispatch password recovery email.');
            }
            setStep('reset');
            toast.success(data.message || 'Recovery code dispatched. Please check your inbox.');
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setRequestLoading(false);
        }
    };
    const handleResetSubmit = async (e: any) => {
        e.preventDefault();
        const cleanToken = (token || tokenParam || '').trim();
        if (!cleanToken) {
            toast.error('Password recovery passcode is required.');
            return;
        }
        if (!newPassword || newPassword.length < 6) {
            toast.error('New password must be at least 6 characters in length.');
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error('Passwords do not match.');
            return;
        }
        setResetLoading(true);
        try {
            const res = await authFetch(getApiEndpoint, 'auth/officer/recovery', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    token: cleanToken,
                    password: newPassword,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to reset password.');
            }
            toast.success(data.message || 'Password reset successfully! You can now login.');
            router.push(tenantUrl('/auth/access/officer/login'));
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setResetLoading(false);
        }
    };
    return (<div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 animate-fade-in">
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
            {website?.name || t("Officer Recovery")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {step === 'reset' ? 'Reset Officer Password' : 'Officer Password Recovery'}
          </h1>
          <p className="text-xs text-fg-muted">
            {step === 'reset'
            ? 'Enter your recovery code and establish a new secure password.'
            : 'Enter your registered officer email to receive a secure recovery code.'}
          </p>
        </div>

        {step === 'reset' ? (<form onSubmit={handleResetSubmit} className="space-y-4">
            {!tokenParam && (<div>
                <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                  {t("Recovery Passcode")}{" *"}</label>
                <input type="text" required value={token} onChange={(e: any) => setToken(e.target.value)} className="input-style text-xs font-mono"/>
              </div>)}

            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("New Password")}{" *"}</label>
              <input type="password" required minLength={6} value={newPassword} onChange={(e: any) => setNewPassword(e.target.value)} className="input-style text-xs"/>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("Confirm New Password")}{" *"}</label>
              <input type="password" required minLength={6} value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} className="input-style text-xs"/>
            </div>

            <button type="submit" disabled={resetLoading} className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50">
              {resetLoading ? 'Saving New Password...' : 'Update Password & Return to Login'}
            </button>
          </form>) : (<form onSubmit={handleRequestSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("Registered Officer Email")}{" *"}</label>
              <input type="email" required value={email} onChange={(e: any) => setEmail(e.target.value)} className="input-style text-xs"/>
            </div>

            <button type="submit" disabled={requestLoading} className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50">
              {requestLoading ? 'Dispatching Recovery Code...' : 'Send Password Recovery Code'}
            </button>
          </form>)}

        <div className="border-t border-border pt-4 text-center">
          <Link href={tenantUrl('/auth/access/officer/login')} className="text-xs text-fg-muted hover:text-primary font-medium transition-colors">
            {"← "}{t("Back to Officer Portal Login")}</Link>
        </div>

      </div>
    </div>);
}
export default function OfficerForgetPasswordPage() {
    return (<Suspense fallback={<div className="w-full min-h-[60vh] flex items-center justify-center">
          <div className="loader loader-md"/>
        </div>}>
      <OfficerForgetPasswordContent />
    </Suspense>);
}
