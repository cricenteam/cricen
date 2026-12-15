'use client';
import { useState, useEffect, useContext } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SITE_NAME } from 'src/lib/database/secret';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
export default function AdminLoginForm() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const searchParams = useSearchParams();
    const context = useContext<any>(Context);
    const initialVerified = searchParams.get('verified') === 'true';
    const [identifier, setIdentifier] = useState<any>('');
    const [password, setPassword] = useState<any>('');
    const [twoFactorRequired, setTwoFactorRequired] = useState<any>(false);
    const [twoFactorChannel, setTwoFactorChannel] = useState<any>('email');
    const [twoFactorCode, setTwoFactorCode] = useState<any>('');
    const [cooldown, setCooldown] = useState<any>(0);
    const [readOnly, setReadOnly] = useState<any>(true);
    const [showPassword, setShowPassword] = useState<any>(false);
    const [loading, setLoading] = useState<any>(false);
    const [channelSwitching, setChannelSwitching] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const [verifiedSuccess, setVerifiedSuccess] = useState<any>(initialVerified);
    const [unverifiedInfo, setUnverifiedInfo] = useState<any>(null);
    const [resending, setResending] = useState<any>(false);
    const [resendNotice, setResendNotice] = useState<any>('');
    useEffect(() => {
        setIdentifier('');
        setPassword('');
        if (initialVerified) {
            setVerifiedSuccess(true);
        }
    }, [initialVerified]);
    useEffect(() => {
        if (cooldown <= 0)
            return;
        const timer = setInterval(() => {
            setCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);
    const handleLogin = async (e: any, customChannel: any = null) => {
        if (e && e.preventDefault)
            e.preventDefault();
        setLoading(true);
        setError('');
        setUnverifiedInfo(null);
        setResendNotice('');
        try {
            const activeChannel = customChannel || twoFactorChannel;
            const payload: any = {
                identifier: identifier.trim(),
                password,
                channel: activeChannel,
            };
            if (twoFactorRequired) {
                payload.twoFactorCode = twoFactorCode.trim();
            }
            const res = await fetch('/api/marketing/developer/me/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (context?.fetchCurrentUser) {
                    await context.fetchCurrentUser();
                }
                router.push('/developer');
                router.refresh();
            }
            else if (data.twoFactorRequired || data.requires2FA) {
                setTwoFactorRequired(true);
                if (data.channel) {
                    setTwoFactorChannel(data.channel);
                }
                if (data.rateLimited) {
                    setError(data.message || data.error || 'Verification limit reached.');
                }
                else {
                    setCooldown(60);
                    setError('');
                    if (data.message) {
                        setResendNotice(data.message);
                    }
                }
            }
            else {
                if (data.unverified) {
                    setUnverifiedInfo({
                        email: data.email || identifier,
                        message: data.error || 'Your developer account has not been verified yet. Please check your email for the activation link.',
                    });
                }
                else {
                    setError(data.error || 'Authentication failed. Please check your credentials.');
                }
            }
        }
        catch (err: any) {
            setError('Network or server error occurred. Please try again.');
        }
        finally {
            setLoading(false);
            setChannelSwitching(false);
        }
    };
    const handleSelectChannel = async (targetChannel: any) => {
        if (cooldown > 0 && targetChannel === twoFactorChannel)
            return;
        setChannelSwitching(true);
        setTwoFactorCode('');
        setError('');
        setResendNotice('');
        await handleLogin(null, targetChannel);
    };
    const handleResendLink = async () => {
        const targetEmail = unverifiedInfo?.email || identifier;
        if (!targetEmail)
            return;
        setResending(true);
        setResendNotice('');
        try {
            const res = await fetch('/api/marketing/developer/me/resend-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: targetEmail, identifier: targetEmail }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setResendNotice('A new verification activation link has been sent to your email.');
            }
            else {
                setError(data.error || 'Failed to resend verification link.');
            }
        }
        catch (err: any) {
            setError('Network error resending verification link.');
        }
        finally {
            setResending(false);
        }
    };
    const handleCancelTwoFactor = () => {
        setTwoFactorRequired(false);
        setTwoFactorCode('');
        setError('');
        setResendNotice('');
    };
    return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 shadow-xs space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-medium text-slate-900 dark:text-white">
          {SITE_NAME} {t("Developer Access")}</h1>
        <p className="text-xs font-normal text-slate-500 dark:text-slate-400">
          {twoFactorRequired
            ? 'Two-Factor Authentication required to verify your identity.'
            : 'Login to the developer administration console.'}
        </p>
      </div>

      {verifiedSuccess && (<div className="p-3 rounded border border-primary/40 dark:border-primary bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 text-xs font-normal space-y-0.5">
          <p className="font-medium">{t("Account verified successfully.")}</p>
          <p>{t("Your administrator account is now active. Please login below.")}</p>
        </div>)}

      {unverifiedInfo && (<div className="p-3 rounded border border-secondary/40 dark:border-secondary bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 text-xs font-normal space-y-2">
          <p>{unverifiedInfo.message}</p>

          {resendNotice ? (<p className="text-primary dark:text-primary/80 font-medium">
              {resendNotice}
            </p>) : (<div className="flex items-center gap-3 pt-1">
              <button type="button" onClick={handleResendLink} disabled={resending} className="px-3 py-1.5 rounded border border-secondary bg-secondary text-white text-xs font-medium hover:bg-secondary disabled:opacity-50 cursor-pointer">
                {resending ? 'Sending Link...' : 'Resend Verification Link'}
              </button>

              <Link href={`/developer-auth/verify?email=${encodeURIComponent(unverifiedInfo.email)}`} className="text-xs text-secondary dark:text-secondary/80 hover:underline font-normal">
                {t("Enter code manually")}</Link>
            </div>)}
        </div>)}

      {error && !unverifiedInfo && (<div className="p-3 rounded border border-secondary/40 dark:border-secondary bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 text-xs font-normal">
          {error}
        </div>)}

      {resendNotice && twoFactorRequired && !error && (<div className="p-3 rounded border border-primary/40 dark:border-primary bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 text-xs font-normal">
          {resendNotice}
        </div>)}

      {twoFactorRequired ? (<form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
          <div className="p-3 rounded border border-primary/25 dark:border-primary bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 text-xs space-y-1">
            <p className="font-medium">
              {t("Email Code Dispatched")}</p>
            <p>
              {t("Please enter the 6-digit verification code sent to your registered email address.")}</p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
              {t("Verification Code")}{" *"}</label>
            <input type="text" name="dev_2fa_code" autoComplete="one-time-code" required maxLength={6} value={twoFactorCode} onChange={(e: any) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-center text-lg tracking-widest font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
          </div>

          <div className="space-y-2 pt-1">
            <button type="submit" disabled={loading || twoFactorCode.length < 6} className="w-full py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>

            <div className="flex items-center justify-end text-xs pt-1">
              <button type="button" disabled={cooldown > 0 || channelSwitching || loading} onClick={() => handleSelectChannel('email')} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-50 cursor-pointer">
                {cooldown > 0 ? `Resend code (${cooldown}s)` : 'Resend code to email'}
              </button>
            </div>

            <button type="button" onClick={handleCancelTwoFactor} disabled={loading} className="w-full py-2 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-normal hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              {t("Cancel & Re-enter Credentials")}</button>
          </div>
        </form>) : (<form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
          <input type="text" name="decoy_username_prevent_autofill" tabIndex={-1} aria-hidden="true" autoComplete="username" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>
          <input type="password" name="decoy_password_prevent_autofill" tabIndex={-1} aria-hidden="true" autoComplete="current-password" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>

          <div className="space-y-1">
            <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
              {t("Email or Phone Number")}{" *"}</label>
            <input type="text" name="dev_auth_identifier" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={identifier} onChange={(e: any) => setIdentifier(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Password")}{" *"}</label>
              <Link href="/developer-auth/recovery" className="text-xs font-normal text-slate-500 dark:text-slate-400 hover:underline">
                {t("Forgot password?")}</Link>
            </div>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} name="dev_auth_secret" autoComplete="new-password" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={password} onChange={(e: any) => setPassword(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800 pr-12"/>
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-normal text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
            {loading ? 'Authenticating...' : 'Login'}
          </button>
        </form>)}

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
        <Link href="/" className="text-xs font-normal text-slate-500 dark:text-slate-400 hover:underline">
          {t("Return to Home")}</Link>
      </div>
    </div>);
}
