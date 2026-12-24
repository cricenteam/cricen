'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SITE_NAME } from 'src/lib/database/secret';
import useTranslation from 'next-translate/useTranslation';
export default function AdminRecoveryForm() {
  const { t } = useTranslation('common');
    const searchParams = useSearchParams();
    const [step, setStep] = useState<any>('request');
    const [identifier, setIdentifier] = useState<any>('');
    const [channel, setChannel] = useState<any>('email');
    const [readOnly, setReadOnly] = useState<any>(true);
    const [token, setToken] = useState<any>('');
    const [newPassword, setNewPassword] = useState<any>('');
    const [confirmPassword, setConfirmPassword] = useState<any>('');
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const [successMessage, setSuccessMessage] = useState<any>('');
    const [cooldown, setCooldown] = useState<any>(0);
    useEffect(() => {
        const paramToken = searchParams.get('token');
        const paramEmail = searchParams.get('email');
        if (paramEmail && !identifier) {
            setIdentifier(paramEmail);
        }
        if (paramToken) {
            setToken(paramToken);
            setStep('reset');
            setReadOnly(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams]);
    useEffect(() => {
        if (cooldown <= 0)
            return;
        const timer = setInterval(() => {
            setCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);
    const handleRequestToken = async (e: any, customChannel: any = null) => {
        if (e && e.preventDefault)
            e.preventDefault();
        const activeChannel = customChannel || channel;
        if (cooldown > 0 && activeChannel === channel)
            return;
        setLoading(true);
        setError('');
        setSuccessMessage('');
        if (!identifier.trim()) {
            setError('Email or phone number is required.');
            setLoading(false);
            return;
        }
        try {
            const res = await fetch('/api/developer/me/recovery', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'request_token',
                    identifier: identifier.trim(),
                    channel: activeChannel,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setChannel(activeChannel);
                setSuccessMessage(data.message || 'Recovery token has been sent.');
                setStep('reset');
                setCooldown(60);
            }
            else {
                setError(data.error || 'Failed to generate recovery token.');
            }
        }
        catch (err: any) {
            setError('Server error processing recovery.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleResetPassword = async (e: any) => {
        e.preventDefault();
        setError('');
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        if (newPassword.length < 6) {
            setError('Password must be at least 6 characters long.');
            return;
        }
        setLoading(true);
        try {
            const res = await fetch('/api/developer/me/recovery', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'reset_password',
                    identifier: identifier.trim(),
                    token: token.trim(),
                    newPassword,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setStep('success');
            }
            else {
                setError(data.error || 'Failed to reset password.');
            }
        }
        catch (err: any) {
            setError('Server error processing password reset.');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="w-full magic-card p-6 sm:p-7 space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="magic-pill magic-pill-primary text-[11px]">{t("Password Recovery")}</span>
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          {SITE_NAME} {t("Password Recovery")}</h1>
        <p className="text-xs font-normal text-fg-muted">
          {t("Request a security recovery token and set a new password.")}</p>
      </div>

      {error && (<div className="p-3 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-normal">
          {error}
        </div>)}

      {step === 'success' && (<div className="space-y-4">
          <div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-secondary text-xs font-normal space-y-1">
            <p className="font-medium">{t("Password Reset Complete")}</p>
            <p>{t("Your password has been updated. You can now login with your new password.")}</p>
          </div>
          <Link href="/developer-auth/login" className="w-full magic-btn-primary py-2.5 text-xs">
            {t("Login with New Password")}</Link>
        </div>)}

      {step === 'reset' && (<form onSubmit={handleResetPassword} autoComplete="off" className="space-y-4">
          {successMessage && (<div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-secondary text-xs font-normal">
              {successMessage}
            </div>)}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">
              {t("Security Token")}{" *"}</label>
            <input type="text" name="developer_recovery_token" autoComplete="off" required value={token} onChange={(e: any) => setToken(e.target.value)} className="input-style text-xs font-mono"/>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">
              {t("New Password")}{" *"}</label>
            <input type="password" name="developer_new_password" autoComplete="new-password" required minLength={6} value={newPassword} onChange={(e: any) => setNewPassword(e.target.value)} className="input-style text-xs"/>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">
              {t("Confirm New Password")}{" *"}</label>
            <input type="password" name="developer_confirm_password" autoComplete="new-password" required minLength={6} value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} className="input-style text-xs"/>
          </div>

          <button type="submit" disabled={loading} className="w-full magic-btn-primary py-2.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Updating Password...' : 'Save New Password'}
          </button>

          <div className="flex items-center justify-end text-xs pt-1">
            <button type="button" onClick={() => handleRequestToken(null, 'email')} disabled={loading || cooldown > 0} className="text-xs text-fg-muted hover:text-fg disabled:opacity-50 cursor-pointer transition-colors">
              {cooldown > 0 ? `Resend token (${cooldown}s)` : 'Resend token to email'}
            </button>
          </div>

          <div className="text-center pt-1">
            <button type="button" onClick={() => {
                setStep('request');
                setChannel('email');
                setError('');
                setSuccessMessage('');
            }} className="text-xs text-fg-muted hover:text-fg hover:underline cursor-pointer transition-colors">
              {t("Change Identifier")}</button>
          </div>
        </form>)}

      {step === 'request' && (<form onSubmit={(e: any) => handleRequestToken(e, 'email')} autoComplete="off" className="space-y-4">
          <input type="text" name="decoy_username_prevent_autofill" tabIndex={-1} aria-hidden="true" autoComplete="username" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">
              {t("Email or Phone Number")}{" *"}</label>
            <input type="text" name="dev_rec_identifier" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={identifier} onChange={(e: any) => setIdentifier(e.target.value)} className="input-style text-xs"/>
          </div>

          <button type="submit" disabled={loading || cooldown > 0} className="w-full magic-btn-primary py-2.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Sending Request...' : cooldown > 0 ? `Please wait ${cooldown}s` : 'Send Recovery Token'}
          </button>
        </form>)}

      <div className="pt-3 border-t border-border text-center">
        <Link href="/developer-auth/login" className="text-xs font-normal text-fg-muted hover:text-fg hover:underline transition-colors">
          {t("Return to Login")}</Link>
      </div>
    </div>);
}
