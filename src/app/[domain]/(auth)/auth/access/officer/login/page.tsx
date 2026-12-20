'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { authFetch } from 'src/app/[domain]/(auth)/auth/api';
export default function OfficerLoginPage() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [step, setStep] = useState<any>('credentials');
    const [email, setEmail] = useState<any>('');
    const [password, setPassword] = useState<any>('');
    const [otpCode, setOtpCode] = useState<any>('');
    const [loading, setLoading] = useState<any>(false);
    const handleCredentialsSubmit = async (e: any) => {
        e.preventDefault();
        if (!email.trim() || !password) {
            toast.error('Officer email and password are required.');
            return;
        }
        setLoading(true);
        try {
            const response = await authFetch(getApiEndpoint, 'auth/officer/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim(), password }),
            });
            const data = await response.json();
            if (!response.ok || data.success === false) {
                throw new Error(data.error || data.message || 'Failed to authenticate officer.');
            }
            if (data.requires2FA || data.payload?.requires2FA) {
                toast.success(data.message || 'Two-factor authentication code sent to your email.');
                setStep('2fa');
            }
            else {
                toast.success(data.message || 'Welcome back! Logged in successfully.');
                router.refresh();
                router.push(tenantUrl('/officer'));
            }
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setLoading(false);
        }
    };
    const handleOtpSubmit = async (e: any) => {
        e.preventDefault();
        if (!otpCode || otpCode.trim().length !== 6) {
            toast.error('Please enter the 6-digit security code.');
            return;
        }
        setLoading(true);
        try {
            const response = await authFetch(getApiEndpoint, 'auth/officer/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim(), password, code: otpCode.trim() }),
            });
            const data = await response.json();
            if (!response.ok || data.success === false || data.requires2FA) {
                throw new Error(data.error || data.message || 'Security code verification failed.');
            }
            toast.success('Two-factor verification successful.');
            router.refresh();
            router.push(tenantUrl('/officer'));
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setLoading(false);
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
            {website?.name || t("Officer Desk")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Officer Portal Login")}</h1>
          <p className="text-xs text-fg-muted">
            {t("Login to access Residential, Library, Club, and Administrative desks.")}</p>
        </div>

        {step === '2fa' ? (<form onSubmit={handleOtpSubmit} className="space-y-4">
            <div className="p-3.5 bg-primary-soft border border-primary-border rounded-lg text-center space-y-1">
              <span className="magic-pill magic-pill-primary text-[10px] uppercase tracking-wider">
                {t("Two-Factor Security Verification")}</span>
              <p className="text-xs text-fg-muted pt-1">
                {t("A 6-digit passcode was sent to")}{' '}<strong className="text-fg font-medium">{email}</strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("6-Digit Security Code")}{" *"}</label>
              <input type="text" required maxLength={6} value={otpCode} onChange={(e: any) => setOtpCode(e.target.value)} placeholder="123456" className="input-style text-center text-lg tracking-widest font-mono tabular-nums"/>
            </div>

            <button type="submit" disabled={loading} className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50">
              {loading ? 'Verifying Passcode...' : 'Verify & Proceed'}
            </button>

            <button type="button" onClick={() => setStep('credentials')} className="w-full text-center text-xs text-fg-muted hover:text-fg pt-2 cursor-pointer transition-colors">
              {t("Back to email login")}</button>
          </form>) : (<form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-fg-muted uppercase tracking-wider mb-1.5">
                {t("Officer Email Address")}{" *"}</label>
              <input type="email" required value={email} onChange={(e: any) => setEmail(e.target.value)} placeholder={t("officer@institution.edu")} className="input-style text-xs"/>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-fg-muted uppercase tracking-wider">
                  {t("Password")}{" *"}</label>
                <Link href={tenantUrl('/auth/access/officer/forget-password')} className="text-xs text-primary hover:underline font-medium transition">
                  {t("Forgot password?")}</Link>
              </div>
              <input type="password" required value={password} onChange={(e: any) => setPassword(e.target.value)} placeholder={t("Enter your password")} className="input-style text-xs"/>
            </div>

            <button type="submit" disabled={loading} className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50">
              {loading ? 'Authenticating...' : 'Login to Officer Portal'}
            </button>
          </form>)}

        <div className="border-t border-border pt-4 text-center space-y-2.5">
          <p className="text-xs text-fg-muted">
            {t("Received an invitation email?")}{' '}
            <Link href={tenantUrl('/auth/access/officer/verify')} className="text-primary font-semibold hover:underline">
              {t("Verify Officer Account")}</Link>
          </p>
          <div className="flex items-center justify-center gap-3 text-[11px] text-fg-subtle pt-1">
            <Link href={tenantUrl('/auth/access/staff/login')} className="hover:text-fg transition-colors">
              {t("Staff Portal")}</Link>
            <span>•</span>
            <Link href={tenantUrl('/auth/access/teacher/login')} className="hover:text-fg transition-colors">
              {t("Faculty Portal")}</Link>
            <span>•</span>
            <Link href={tenantUrl('/')} className="hover:text-fg transition-colors">
              {t("Campus Home")}</Link>
          </div>
        </div>

      </div>
    </div>);
}
