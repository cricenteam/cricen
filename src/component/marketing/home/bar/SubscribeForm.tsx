'use client';
import { useState } from 'react';
import useTranslation from 'next-translate/useTranslation';

export default function SubscribeForm({ source = 'HOME_FOOTER' }: any) {
  const { t } = useTranslation('common');
  const [email, setEmail] = useState<any>('');
  const [loading, setLoading] = useState<any>(false);
  const [status, setStatus] = useState<any>({ type: '', message: '' });

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setStatus({ type: 'error', message: t('Please enter your email address.') });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setStatus({ type: 'error', message: t('Please enter a valid email address.') });
      return;
    }
    setLoading(true);
    setStatus({ type: '', message: '' });
    try {
      const res = await fetch('/api/home/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, source }),
      });
      const ok = res.ok;
      const data = await res.json();
      if (ok && data.success) {
        if (data.alreadySubscribed) {
          setStatus({
            type: 'info',
            message: data.message ? t(data.message) : t("You're already subscribed! Thanks for staying connected."),
          });
        } else {
          setStatus({
            type: 'success',
            message: data.message ? t(data.message) : t('Thank you for subscribing! Check your inbox soon.'),
          });
          setEmail('');
        }
      } else {
        setStatus({
          type: 'error',
          message: data.error || data.message ? t(data.error || data.message) : t('Something went wrong. Please try again.'),
        });
      }
    } catch {
      setStatus({
        type: 'error',
        message: t('Network connection error. Please try again later.'),
      });
    } finally {
      setLoading(false);
    }
  };

  return (<div className="w-full space-y-3">
    <div className="space-y-1">
      <h4 className="text-base sm:text-lg font-semibold text-fg tracking-tight">
        {t("Stay Updated")}
      </h4>
      <p className="text-xs sm:text-sm text-fg-muted leading-relaxed font-normal">
        {t("Get creator insights, new theme drops, and product release updates right to your inbox.")}
      </p>
    </div>

    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex flex-col sm:flex-row items-stretch gap-2">
        <input
          type="email"
          required
          value={email}
          placeholder="you@institution.edu"
          onChange={(e: any) => {
            setEmail(e.target.value);
            if (status.type) setStatus({ type: '', message: '' });
          }}
          aria-label={t("Email for newsletter subscription")}
          className="input-style flex-1"
        />

        <button type="submit" disabled={loading} className="magic-btn-primary text-xs sm:text-sm disabled:opacity-60 cursor-pointer shrink-0">
          {loading ? t('Joining...') : `${t('Join Free')} →`}
        </button>
      </div>

      {status.message && (<div role="alert" className={`p-2.5 rounded-md text-xs flex items-start gap-2 border font-medium ${status.type === 'success'
        ? 'bg-secondary-soft border-secondary-border text-fg'
        : status.type === 'info'
          ? 'bg-surface-muted border-border text-fg'
          : 'bg-primary-soft border-primary-border text-primary'}`}>
        <span className="magic-pill text-[10px] uppercase shrink-0">
          {status.type === 'success' ? t('Success') : status.type === 'info' ? t('Info') : t('Alert')}
        </span>
        <span className="leading-snug">{status.message}</span>
      </div>)}
    </form>
  </div>);
}
