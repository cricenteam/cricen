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
      const res = await fetch('/api/marketing/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, source }),
      });
      const data = await res.json().catch(() => ({
        success: false,
        error: t('Subscription request failed.'),
      }));
      if (res.ok && data.success) {
        if (data.alreadySubscribed) {
          setStatus({
            type: 'info',
            message: data.message ? t(data.message) : t("You're already subscribed! Thanks for staying connected."),
          });
        }
        else {
          setStatus({
            type: 'success',
            message: data.message ? t(data.message) : t('Thank you for subscribing! Check your inbox soon.'),
          });
          setEmail('');
        }
      }
      else {
        setStatus({
          type: 'error',
          message: data.error || data.message ? t(data.error || data.message) : t('Something went wrong. Please try again.'),
        });
      }
    }
    catch (_: any) {
      setStatus({
        type: 'error',
        message: t('Network connection error. Please try again later.'),
      });
    }
    finally {
      setLoading(false);
    }
  };
  return (<div className="w-full space-y-3">
    <div className="space-y-1">
      <div className="flex items-center gap-2">

        <h4 className="text-base sm:text-lg md:text-2xl uppercase font-semibold text-white tracking-tight">
          {t("Stay Updated")}</h4>
      </div>
      <p className="text-xs text-slate-300 dark:text-primary leading-relaxed font-normal">
        {t("Get creator insights, new theme drops, and product release updates right to your inbox.")}</p>
    </div>

    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex flex-col sm:flex-row items-stretch gap-2">
        <input type="email" required value={email} onChange={(e: any) => {
          setEmail(e.target.value);
          if (status.type)
            setStatus({ type: '', message: '' });
        }} aria-label={t("Email for newsletter subscription")} className="flex-1 px-3 py-2 rounded bg-secondary-dark text-lg border border-slate-700 text-white placeholder-primary font-normal focus:outline-none focus:border-primary transition-colors" />

        <button type="submit" disabled={loading} className="px-4 py-2 rounded bg-white hover:bg-slate-100 text-slate-900 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0">
          {loading ? t('Joining...') : `${t('Join Free')} →`}
        </button>
      </div>

      {status.message && (<div role="alert" className={`p-2.5 rounded text-xs flex items-start gap-2 border font-medium ${status.type === 'success'
        ? 'bg-primary/20 border-primary/40 text-white'
        : status.type === 'info'
          ? 'bg-white/10 border-white/25 text-white'
          : 'bg-secondary-dark/80 border-white/30 text-white'}`}>
        <span className="text-[10px] uppercase font-semibold px-1 py-0.2 rounded bg-white/10 shrink-0">
          {status.type === 'success' ? t('Success') : status.type === 'info' ? t('Info') : t('Alert')}
        </span>
        <span className="leading-snug">{status.message}</span>
      </div>)}


    </form>
  </div>);
}
