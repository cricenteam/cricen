'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SITE_NAME } from 'src/lib/database/secret';
import useTranslation from 'next-translate/useTranslation';
export default function AdminVerifyForm() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialEmail = searchParams.get('email') || '';
    const initialToken = searchParams.get('token') || '';
    const errorParam = searchParams.get('error') || '';
    const [identifier, setIdentifier] = useState<any>(initialEmail);
    const [readOnly, setReadOnly] = useState<any>(true);
    const [code, setCode] = useState<any>('');
    const [channel, setChannel] = useState<any>('email');
    const [autoVerifying, setAutoVerifying] = useState<any>(Boolean(initialToken));
    const [loading, setLoading] = useState<any>(false);
    const [resending, setResending] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const [success, setSuccess] = useState<any>('');
    const [resendCooldown, setResendCooldown] = useState<any>(0);
    const autoVerifyAttempted = useRef<any>(false);
    useEffect(() => {
        if (errorParam === 'invalid_token') {
            setError('This verification link is invalid or has already been used.');
        }
        else if (errorParam === 'expired_token') {
            setError('This verification link has expired. Please request a new activation link.');
        }
        else if (errorParam === 'missing_token') {
            setError('No verification token was provided in the link.');
        }
    }, [errorParam]);
    useEffect(() => {
        if (resendCooldown <= 0)
            return;
        const timer = setInterval(() => {
            setResendCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);
    useEffect(() => {
        if (initialToken && !autoVerifyAttempted.current) {
            autoVerifyAttempted.current = true;
            setAutoVerifying(true);
            setError('');
            setSuccess('');
            fetch('/api/marketing/developer/me/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: initialToken, email: initialEmail || undefined }),
            })
                .then((res: any) => res.json())
                .then((data: any) => {
                if (data.success) {
                    setSuccess(data.message || 'Account verified successfully. Redirecting to login...');
                    setTimeout(() => {
                        router.push('/developer-auth/login?verified=true');
                    }, 1200);
                }
                else {
                    setError(data.error || 'Verification link is invalid or expired.');
                }
            })
                .catch((err: any) => {
                console.error('Auto verify error:', err);
                setError('Network or server error during automatic verification. Please try manual verification.');
            })
                .finally(() => {
                setAutoVerifying(false);
            });
        }
    }, [initialToken, initialEmail, router]);
    const handleVerify = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');
        try {
            const res = await fetch('/api/marketing/developer/me/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: identifier, token: code || initialToken }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setSuccess(data.message || 'Account verified successfully. Redirecting to login...');
                setTimeout(() => {
                    router.push('/developer-auth/login?verified=true');
                }, 1200);
            }
            else {
                setError(data.error || 'Verification failed. Please check the code or link.');
            }
        }
        catch (err: any) {
            setError('Network or server error occurred. Please try again.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleResend = async (targetChannel: any = channel) => {
        if (!identifier.trim()) {
            setError('Please enter your developer email or phone number to resend the code.');
            return;
        }
        setResending(true);
        setError('');
        setSuccess('');
        try {
            const res = await fetch('/api/marketing/developer/me/resend-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: identifier.trim(),
                    identifier: identifier.trim(),
                    channel: targetChannel,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setChannel('email');
                setSuccess(data.message || 'A new verification code and link was sent via email.');
                setResendCooldown(60);
            }
            else {
                setError(data.error || 'Failed to resend verification code.');
            }
        }
        catch (err: any) {
            setError('Network error resending verification code.');
        }
        finally {
            setResending(false);
        }
    };
    if (autoVerifying) {
        return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 shadow-xs space-y-3 text-center">
        <h2 className="text-xl font-medium text-slate-900 dark:text-white">{t("Verifying Account")}</h2>
        <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
          {t("Please wait while your activation token is being verified...")}</p>
      </div>);
    }
    return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 shadow-xs space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-medium text-slate-900 dark:text-white">
          {SITE_NAME} {t("Developer Verification")}</h1>
        <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
          {t("Activate your developer account using the verification code or token.")}</p>
      </div>

      {error && (<div className="p-3 rounded border border-secondary/40 dark:border-secondary bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 text-xs font-normal">
          {error}
        </div>)}

      {success && (<div className="p-3 rounded border border-primary/40 dark:border-primary bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 text-xs font-normal">
          {success}
        </div>)}

      <form onSubmit={handleVerify} autoComplete="off" className="space-y-4">
        <input type="text" name="decoy_username_prevent_autofill" tabIndex={-1} aria-hidden="true" autoComplete="username" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>
        <div className="space-y-1">
          <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
            {t("Email or Phone Number")}{" *"}</label>
          <input type="text" name="dev_verify_identifier" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={identifier} onChange={(e: any) => setIdentifier(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
            {t("Verification Code")}{" *"}</label>
          <input type="text" name="dev_verify_code" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={code} onChange={(e: any) => setCode(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-mono font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
        </div>

        <button type="submit" disabled={loading || Boolean(success)} className="w-full py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
          {loading ? 'Verifying...' : 'Verify & Activate'}
        </button>
      </form>

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end text-xs">
        <button type="button" disabled={resending || resendCooldown > 0} onClick={() => handleResend('email')} className="text-xs font-normal text-slate-700 dark:text-slate-300 hover:underline disabled:opacity-50 cursor-pointer">
          {resending
            ? 'Sending code...'
            : resendCooldown > 0
                ? `Resend code (${resendCooldown}s)`
                : 'Resend code to email'}
        </button>
      </div>

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
        <Link href="/developer-auth/login" className="text-xs font-normal text-slate-500 dark:text-slate-400 hover:underline">
          {t("Return to Login")}</Link>
      </div>
    </div>);
}
