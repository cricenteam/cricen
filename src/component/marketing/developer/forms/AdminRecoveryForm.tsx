'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { SITE_NAME } from 'src/lib/database/secret';
import useTranslation from 'next-translate/useTranslation';
export default function AdminRecoveryForm() {
  const { t } = useTranslation('common');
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
            const res = await fetch('/api/marketing/developer/me/recovery', {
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
            const res = await fetch('/api/marketing/developer/me/recovery', {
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
    return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 shadow-xs space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-medium text-slate-900 dark:text-white">
          {SITE_NAME} {t("Password Recovery")}</h1>
        <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
          {t("Request a security recovery token and set a new password.")}</p>
      </div>

      {error && (<div className="p-3 rounded border border-secondary/40 dark:border-secondary bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 text-xs font-normal">
          {error}
        </div>)}

      {step === 'success' && (<div className="space-y-4">
          <div className="p-3 rounded border border-primary/40 dark:border-primary bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 text-xs font-normal space-y-1">
            <p className="font-medium">{t("Password Reset Complete")}</p>
            <p>{t("Your password has been updated. You can now login with your new password.")}</p>
          </div>
          <Link href="/developer-auth/login" className="block text-center w-full py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium transition-colors">
            {t("Login with New Password")}</Link>
        </div>)}

      {step === 'reset' && (<form onSubmit={handleResetPassword} autoComplete="off" className="space-y-4">
          {successMessage && (<div className="p-3 rounded border border-primary/40 dark:border-primary bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 text-xs font-normal">
              {successMessage}
            </div>)}

          <div className="space-y-1">
            <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
              {t("Security Token")}{" *"}</label>
            <input type="text" name="developer_recovery_token" autoComplete="off" required value={token} onChange={(e: any) => setToken(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-mono font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
              {t("New Password")}{" *"}</label>
            <input type="password" name="developer_new_password" autoComplete="new-password" required minLength={6} value={newPassword} onChange={(e: any) => setNewPassword(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
              {t("Confirm New Password")}{" *"}</label>
            <input type="password" name="developer_confirm_password" autoComplete="new-password" required minLength={6} value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
          </div>

          <button type="submit" disabled={loading} className="w-full py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
            {loading ? 'Updating Password...' : 'Save New Password'}
          </button>

          <div className="flex items-center justify-end text-xs pt-1">
            <button type="button" onClick={() => handleRequestToken(null, 'email')} disabled={loading || cooldown > 0} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-50 cursor-pointer">
              {cooldown > 0 ? `Resend token (${cooldown}s)` : 'Resend token to email'}
            </button>
          </div>

          <div className="text-center pt-1">
            <button type="button" onClick={() => {
                setStep('request');
                setChannel('email');
                setError('');
                setSuccessMessage('');
            }} className="text-xs text-slate-500 dark:text-slate-400 hover:underline cursor-pointer">
              {t("Change Identifier")}</button>
          </div>
        </form>)}

      {step === 'request' && (<form onSubmit={(e: any) => handleRequestToken(e, 'email')} autoComplete="off" className="space-y-4">
          <input type="text" name="decoy_username_prevent_autofill" tabIndex={-1} aria-hidden="true" autoComplete="username" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>

          <div className="space-y-1">
            <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
              {t("Email or Phone Number")}{" *"}</label>
            <input type="text" name="dev_rec_identifier" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={identifier} onChange={(e: any) => setIdentifier(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
          </div>

          <button type="submit" disabled={loading || cooldown > 0} className="w-full py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
            {loading ? 'Sending Request...' : cooldown > 0 ? `Please wait ${cooldown}s` : 'Send Recovery Token'}
          </button>
        </form>)}

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
        <Link href="/developer-auth/login" className="text-xs font-normal text-slate-500 dark:text-slate-400 hover:underline">
          {t("Return to Login")}</Link>
      </div>
    </div>);
}
