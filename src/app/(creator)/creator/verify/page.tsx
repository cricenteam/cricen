'use client';
import { useState, useEffect, useContext, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import CreatorAuthLayout from 'src/component/marketing/creator/CreatorAuthLayout';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
import { creatorFetch } from 'src/app/(creator)/creator/api';

function CreatorVerifyContent() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get('token') || searchParams.get('code') || '';
  const emailParam = searchParams.get('email') || '';
  const { setCreator, fetchCurrentUser } = useContext<any>(Context) || {};

  const [emailInput, setEmailInput] = useState<any>(emailParam);
  const [codeInput, setCodeInput] = useState<any>(tokenParam);
  const [channel, setChannel] = useState<any>('email');
  const [loading, setLoading] = useState<any>(false);
  const [success, setSuccess] = useState<any>(false);
  const [creatorId, setCreatorId] = useState<any>(null);
  const [alreadyVerified, setAlreadyVerified] = useState<any>(false);
  const [error, setError] = useState<any>('');
  const [resending, setResending] = useState<any>(false);
  const [resendMsg, setResendMsg] = useState<any>('');
  const [cooldown, setCooldown] = useState<any>(0);

  useEffect(() => {
    let ignore = false;
    async function checkLoggedIn() {
      try {
        const { data } = await creatorFetch('auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'me' }),
        });
        if (!ignore && data?.success && data.creator?.id) {
          if (typeof setCreator === 'function') {
            setCreator(data.creator);
          }
          if (typeof fetchCurrentUser === 'function') {
            fetchCurrentUser();
          }
          router.replace(`/creator/${data.creator.id}`);
        }
      } catch {}
    }
    checkLoggedIn();
    return () => {
      ignore = true;
    };
  }, [router, setCreator, fetchCurrentUser]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev: any) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleManualVerify = async (e: any) => {
    e.preventDefault();
    if (!emailInput || !codeInput) {
      setError('Please provide both your identifier and 6-digit code.');
      return;
    }
    setLoading(true);
    setError('');
    setResendMsg('');
    try {
      const { data } = await creatorFetch('auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          code: codeInput.trim(),
          email: emailInput.trim().toLowerCase(),
        }),
      });
      if (data?.success) {
        setSuccess(true);
        if (data.creator) {
          if (typeof setCreator === 'function') {
            setCreator(data.creator);
          }
          if (typeof fetchCurrentUser === 'function') {
            fetchCurrentUser();
          }
          if (data.creator.id) {
            setCreatorId(data.creator.id);
            setTimeout(() => {
              router.push(`/creator/${data.creator.id}`);
            }, 1200);
          }
        }
        if (data.alreadyVerified) {
          setAlreadyVerified(true);
        }
      } else {
        setError(data?.error || 'Invalid or expired verification code.');
      }
    } catch {
      setError('Network error during verification. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (targetChannel: any = channel) => {
    if (cooldown > 0 && targetChannel === channel && resendMsg) return;
    const targetIdentifier = emailInput || emailParam;
    if (!targetIdentifier) {
      setError(
        'Please enter your email address or phone number to receive a new code.'
      );
      return;
    }
    setResending(true);
    setResendMsg('');
    setError('');
    try {
      const { data } = await creatorFetch('auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resend_verification',
          email: targetIdentifier.trim().toLowerCase(),
          channel: targetChannel,
        }),
      });
      if (data?.success) {
        setChannel('email');
        setResendMsg(
          data.message ||
            'A new 6-digit verification code and link has been sent via email.'
        );
        setCooldown(60);
      } else {
        setError(data?.error || 'Failed to resend verification code.');
      }
    } catch {
      setError('Server error while requesting new code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <CreatorAuthLayout
      badge="Account Activation"
      headline="Activate Your Creator Account"
      description="Verify your account using the 6-digit confirmation code dispatched to your registered email or phone."
      features={[
        'Instant activation of cloud hosting and domain engine',
        'Protected against automated registrations',
        'Secure 6-digit one-time code verification',
      ]}
      stats={[
        { label: 'Verification', value: 'Instant' },
        { label: 'Fast Activation', value: '100%' },
        { label: 'Live Sites', value: '50k+' },
      ]}
      quote={{
        text: 'Instant 6-digit verification code and my school website was live within seconds.',
        author: 'David Kim',
        role: 'Freelance UI/UX Specialist',
      }}
      topRightLink={{
        prompt: 'Already verified?',
        text: 'Login',
        href: '/creator/login',
      }}
    >
      <div className="w-full magic-card p-5 sm:p-6 space-y-4 shadow-sm">
        {success ? (
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <span className="magic-pill-secondary uppercase tracking-wider text-[10px]">
                {t('Verified')}
              </span>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-fg pt-1">
                {alreadyVerified ? 'Account Already Verified' : 'Account Confirmed'}
              </h1>
              <p className="text-xs text-fg-muted mt-1 leading-relaxed">
                {t(
                  'Your creator account is fully verified and active. Redirecting to your Creator Studio...'
                )}
              </p>
            </div>

            <div className="pt-2">
              {creatorId ? (
                <Link
                  href={`/creator/${creatorId}`}
                  className="magic-btn-primary w-full py-2.5 text-xs sm:text-sm"
                >
                  {t('Enter Creator Studio')}
                </Link>
              ) : (
                <Link
                  href="/creator/login"
                  className="magic-btn-primary w-full py-2.5 text-xs sm:text-sm"
                >
                  {t('Proceed to Login')}
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-fg">
                {t('Account Verification')}
              </h1>
              <p className="text-xs text-fg-muted mt-1 leading-relaxed">
                {t(
                  'Enter your registered email or phone and the 6-digit confirmation code.'
                )}
              </p>
            </div>

            {resendMsg && (
              <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary text-xs">
                {resendMsg}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleManualVerify} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  {t('Email or Phone Number')}
                  {' *'}
                </label>
                <input
                  type="text"
                  required
                  value={emailInput}
                  onChange={(e: any) => setEmailInput(e.target.value)}
                  className="input-style text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg-muted mb-1.5">
                  {t('6-Digit Verification Code')}
                  {' *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={codeInput}
                  onChange={(e: any) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                  className="input-style text-center tracking-[8px] font-mono text-xl font-semibold"
                />
              </div>

              <button
                type="submit"
                disabled={loading || codeInput.length < 6}
                className="magic-btn-primary w-full py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-70 mt-1"
              >
                {loading ? 'Verifying Code...' : 'Verify Account'}
              </button>
            </form>

            <div className="pt-2 border-t border-border flex items-center justify-end gap-2 text-xs">
              <button
                type="button"
                disabled={resending || cooldown > 0}
                onClick={() => handleResend('email')}
                className="text-xs text-fg-muted hover:text-fg disabled:opacity-50 cursor-pointer"
              >
                {cooldown > 0 ? `Resend (${cooldown}s)` : 'Resend Code to Email'}
              </button>
            </div>

            <div className="text-center pt-1">
              <Link
                href="/creator/login"
                className="text-xs text-fg-muted hover:text-fg"
              >
                {t('Back to Login')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </CreatorAuthLayout>
  );
}

export default function CreatorVerifyPage() {
  return (
    <Suspense
      fallback={<LoadingScreen fullScreen={true} label="Loading verification..." />}
    >
      <CreatorVerifyContent />
    </Suspense>
  );
}
