'use client';
import { useState, useEffect, useContext, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import CreatorAuthLayout from 'src/component/marketing/creator/CreatorAuthLayout';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
import { creatorFetch } from 'src/app/(creator)/creator/api';

function resolveCreatorDestination(redirect: any, creatorId: any) {
  if (!redirect || typeof redirect !== 'string' || !redirect.startsWith('/')) {
    return `/creator/${creatorId}`;
  }
  if (redirect.startsWith('/creator/login') || redirect.startsWith('/creator/register')) {
    return `/creator/${creatorId}`;
  }
  const creatorMatch = redirect.match(/^\/creator\/(\d+)(.*)$/);
  if (creatorMatch) {
    const subPath = creatorMatch[2] || '';
    return `/creator/${creatorId}${subPath}`;
  }
  return redirect;
}

function CreatorLoginForm() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const { setCreator, fetchCurrentUser } = useContext<any>(Context) || {};
  const [checkingAuth, setCheckingAuth] = useState<any>(true);
  const [identifier, setIdentifier] = useState<any>('');
  const [password, setPassword] = useState<any>('');
  const [readOnly, setReadOnly] = useState<any>(true);
  const [showPassword, setShowPassword] = useState<any>(false);
  const [twoFactorCode, setTwoFactorCode] = useState<any>('');
  const [is2FARequired, setIs2FARequired] = useState<any>(false);
  const [twoFactorChannel, setTwoFactorChannel] = useState<any>('email');
  const [cooldown, setCooldown] = useState<any>(0);
  const [loading, setLoading] = useState<any>(false);
  const [channelSwitching, setChannelSwitching] = useState<any>(false);
  const [error, setError] = useState<any>('');
  const [isUnverified, setIsUnverified] = useState<any>(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<any>('');
  const [resending, setResending] = useState<any>(false);
  const [resendMsg, setResendMsg] = useState<any>('');

  useEffect(() => {
    let ignore = false;
    async function checkExistingAuth() {
      try {
        const { data } = await creatorFetch('auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'me' }),
        });
        if (!ignore && data?.success && data.creator) {
          if (typeof setCreator === 'function') {
            setCreator(data.creator);
          }
          if (typeof fetchCurrentUser === 'function') {
            fetchCurrentUser();
          }
          const dest = resolveCreatorDestination(redirectParam, data.creator.id);
          router.replace(dest);
          return;
        }
      } catch (_: any) {
      } finally {
        if (!ignore) setCheckingAuth(false);
      }
    }
    checkExistingAuth();
    return () => {
      ignore = true;
    };
  }, [router, redirectParam]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleLogin = async (e: any, customChannel: any = null) => {
    if (e && e.preventDefault) e.preventDefault();
    setLoading(true);
    setError('');
    setIsUnverified(false);
    setResendMsg('');
    try {
      const activeChannel = customChannel || twoFactorChannel;
      const { ok, data } = await creatorFetch('auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          identifier: identifier.trim(),
          password,
          twoFactorCode: is2FARequired ? twoFactorCode.trim() : undefined,
          channel: activeChannel,
        }),
      });
      if (!ok || !data?.success) {
        if (data?.requiresVerification || data?.unverified) {
          setIsUnverified(true);
          setUnverifiedEmail(data.email || identifier);
          setError(data.error || 'Account not verified. Please verify your email.');
          return;
        }
        if (data?.requires2FA || data?.twoFactorRequired) {
          setIs2FARequired(true);
          setTwoFactorChannel('email');
          if (data.rateLimited) {
            setError(data.error || 'Verification code limit reached.');
          } else {
            setCooldown(60);
            setError('');
            setResendMsg(
              data.error ? '' : 'Two-factor verification code dispatched via email.'
            );
          }
          return;
        }
        if (data?.locked) {
          setError(
            data.error || 'Account temporarily locked due to multiple failed login attempts.'
          );
          return;
        }
        setError(data?.error || 'Login failed. Check your credentials.');
        return;
      }
      if (data.creator) {
        if (typeof setCreator === 'function') {
          setCreator(data.creator);
        }
        if (typeof fetchCurrentUser === 'function') {
          fetchCurrentUser();
        }
        const dest = resolveCreatorDestination(redirectParam, data.creator.id);
        router.replace(dest);
      }
    } catch (_: any) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
      setChannelSwitching(false);
    }
  };

  const handleSelectChannel = async (targetChannel: any) => {
    if (cooldown > 0 && targetChannel === twoFactorChannel) return;
    setChannelSwitching(true);
    setTwoFactorCode('');
    setError('');
    setResendMsg('');
    await handleLogin(null, targetChannel);
  };

  const handleResendVerification = async () => {
    setResending(true);
    setResendMsg('');
    setError('');
    try {
      const { data } = await creatorFetch('auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resend_verification',
          email: unverifiedEmail,
        }),
      });
      if (data?.success) {
        setResendMsg('Verification code resent. Check your inbox.');
      } else {
        setError(data?.error || 'Failed to resend code.');
      }
    } catch {
      setError('Network error resending verification.');
    } finally {
      setResending(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="magic-card p-8 text-center text-xs text-fg-muted font-medium">
        {t('Verifying session...')}
      </div>
    );
  }

  return (
    <div className="w-full magic-card p-5 sm:p-6 space-y-4 text-xs text-fg shadow-sm">
      <div>
        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-fg">
          {t('Login')}
        </h1>
        <p className="text-fg-muted text-xs mt-1 leading-relaxed">
          {is2FARequired
            ? 'Two-Factor Authentication required to verify your identity.'
            : 'Access your websites workspace and creator studio.'}
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium text-xs space-y-1.5">
          <div>{error}</div>
          {(error.toLowerCase().includes('register') ||
            error.toLowerCase().includes('no creator account')) && (
            <div className="pt-0.5">
              <Link
                href="/creator/register"
                className="font-semibold text-primary underline hover:opacity-80 text-xs"
              >
                {t('Create a new Creator account')}
                {' →'}
              </Link>
            </div>
          )}
        </div>
      )}

      {resendMsg && (
        <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium text-xs">
          {resendMsg}
        </div>
      )}

      {isUnverified ? (
        <div className="space-y-3 pt-1">
          <p className="text-fg-muted text-xs leading-relaxed">
            {t('A 6-digit confirmation code was sent to your registered email address.')}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <Link
              href={`/creator/verify?email=${encodeURIComponent(unverifiedEmail)}`}
              className="magic-btn-primary flex-1 py-2.5 px-3 text-xs sm:text-sm"
            >
              {t('Enter Code')}
            </Link>
            <button
              type="button"
              disabled={resending}
              onClick={handleResendVerification}
              className="magic-btn-secondary px-4 py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
            >
              {resending ? 'Sending...' : 'Resend'}
            </button>
          </div>
        </div>
      ) : is2FARequired ? (
        <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
          <div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-fg text-xs space-y-1">
            <p className="font-semibold text-secondary">{t('Email Code Dispatched')}</p>
            <p className="leading-relaxed text-fg-muted">
              {t(
                'Please enter the 6-digit verification code sent to your registered email address.'
              )}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-muted mb-1.5">
              {t('Verification Code')}
              {' *'}
            </label>
            <input
              type="text"
              name="creator_2fa_code"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={twoFactorCode}
              onChange={(e: any) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
              className="input-style text-center text-xl tracking-widest font-mono font-medium"
            />
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="submit"
              disabled={loading || twoFactorCode.length < 6}
              className="magic-btn-primary w-full py-2.5 px-3 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>

            <div className="flex items-center justify-end gap-2 text-xs pt-1">
              <button
                type="button"
                disabled={cooldown > 0 || channelSwitching || loading}
                onClick={() => handleSelectChannel('email')}
                className="text-xs text-fg-muted hover:text-fg disabled:opacity-50 cursor-pointer"
              >
                {cooldown > 0 ? `Resend code (${cooldown}s)` : 'Resend code to email'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIs2FARequired(false);
                setTwoFactorCode('');
                setError('');
                setResendMsg('');
              }}
              className="magic-btn-secondary w-full py-2 text-xs cursor-pointer"
            >
              {t('Cancel & Re-enter Credentials')}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleLogin} autoComplete="off" className="space-y-3.5">
          <input
            type="text"
            name="decoy_username_prevent_autofill"
            tabIndex={-1}
            aria-hidden="true"
            autoComplete="username"
            className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"
          />
          <input
            type="password"
            name="decoy_password_prevent_autofill"
            tabIndex={-1}
            aria-hidden="true"
            autoComplete="current-password"
            className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"
          />
          <div>
            <label className="block text-xs font-medium text-fg-muted mb-1.5">
              {t('Email or Phone Number')}
              {' *'}
            </label>
            <input
              type="text"
              name="creator_auth_identifier"
              autoComplete="off"
              required
              readOnly={readOnly}
              onFocus={() => setReadOnly(false)}
              onPointerDown={() => setReadOnly(false)}
              value={identifier}
              onChange={(e: any) => setIdentifier(e.target.value)}
              className="input-style text-xs sm:text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-fg-muted">
                {t('Password')}
                {' *'}
              </label>
              <Link
                href="/creator/recovery"
                className="text-xs text-fg-muted hover:text-primary underline"
              >
                {t('Forgot password?')}
              </Link>
            </div>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                name="creator_auth_secret"
                autoComplete="new-password"
                required
                readOnly={readOnly}
                onFocus={() => setReadOnly(false)}
                onPointerDown={() => setReadOnly(false)}
                value={password}
                onChange={(e: any) => setPassword(e.target.value)}
                className="input-style text-xs sm:text-sm pr-14"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev: any) => !prev)}
                className="absolute right-2 px-1.5 py-1 text-[11px] font-semibold text-fg-subtle hover:text-fg cursor-pointer font-mono"
              >
                {showPassword ? 'HIDE' : 'SHOW'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="magic-btn-primary w-full py-2.5 px-3 text-xs sm:text-sm cursor-pointer disabled:opacity-50 mt-1"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      )}

      <div className="pt-3 border-t border-border text-center text-fg-muted text-xs">
        {t("Don't have a creator account?")}{' '}
        <Link
          href="/creator/register"
          className="font-semibold text-primary hover:underline"
        >
          {t('Register here')}
        </Link>
      </div>
    </div>
  );
}

export default function CreatorLoginPage() {
  return (
    <CreatorAuthLayout
      headline="Creator Login"
      description="Access your school, university, and educational website deployments."
    >
      <Suspense
        fallback={<LoadingScreen fullScreen={false} size="sm" label="Loading login..." />}
      >
        <CreatorLoginForm />
      </Suspense>
    </CreatorAuthLayout>
  );
}
