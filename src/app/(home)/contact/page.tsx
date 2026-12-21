'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { CheckCircleIcon } from 'src/component/website/ui/Icons';
import { MdMail } from 'react-icons/md';
import { SITE_ADDRESS, SITE_CONTACT, SITE_MAIL } from 'src/lib/database/secret';
import { BiGlobe } from 'react-icons/bi';
import { IoCall } from 'react-icons/io5';
import useTranslation from 'next-translate/useTranslation';

export default function ContactPage() {
  const { t } = useTranslation('common');
  const [name, setName] = useState<any>('');
  const [email, setEmail] = useState<any>('');
  const [subject, setSubject] = useState<any>('');
  const [message, setMessage] = useState<any>('');
  const [submitting, setSubmitting] = useState<any>(false);
  const [submitted, setSubmitted] = useState<any>(false);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const subj = sp.get('subject');
      if (subj) setSubject(subj);
    }
  }, []);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/home/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const ok = res.ok;
      const data = await res.json();
      if (ok && data.success) {
        setSubmitted(true);
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      } else {
        setError(data.error ? t(data.error) : t('Failed to submit message.'));
      }
    } catch {
      setError(t('A network error occurred. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (<div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
    <div className="w-full flex flex-col gap-4 border-b border-border pb-10">
      <h1 className="text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-fg leading-tight">
        {t("We are here to assist your academic journey")}
      </h1>
      <p className="text-sm sm:text-base text-fg-muted max-w-2xl leading-relaxed">
        {t("Have questions about website provisioning, custom enterprise services, or package upgrades? Send us a message and our team will get back to you within 24 hours.")}
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="magic-card p-5 flex items-center gap-3 text-sm text-fg">
        <MdMail className="text-primary text-lg shrink-0" />
        <p className="truncate">{SITE_MAIL}</p>
      </div>
      <div className="magic-card p-5 flex items-center gap-3 text-sm text-fg">
        <BiGlobe className="text-secondary text-lg shrink-0" />
        <p className="truncate">{SITE_ADDRESS}</p>
      </div>
      <div className="magic-card p-5 flex items-center gap-3 text-sm text-fg">
        <IoCall className="text-primary text-lg shrink-0" />
        <p className="truncate font-mono tabular-nums">{SITE_CONTACT}</p>
      </div>
    </div>

    <div className="magic-card p-6 sm:p-8">
      {submitted ? (<div className="text-center py-10 space-y-4">
        <div className="w-12 h-12 rounded-full bg-primary-soft text-primary flex items-center justify-center mx-auto border border-primary-border">
          <CheckCircleIcon className="w-7 h-7"/>
        </div>
        <h3 className="text-xl font-semibold text-fg">{t("Message Delivered Successfully")}</h3>
        <p className="text-xs text-fg-muted max-w-sm mx-auto leading-relaxed">
          {t("Thank you for reaching out. Our support team and administrators have received your inquiry and will follow up shortly.")}
        </p>
        <button onClick={() => setSubmitted(false)} className="magic-btn-secondary text-xs cursor-pointer">
          {t("Send Another Message")}
        </button>
      </div>) : (<form onSubmit={handleSubmit} className="space-y-4">
        {error && (<div className="p-3 rounded-md bg-primary-soft border border-primary-border text-primary text-xs font-medium">
          {error}
        </div>)}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-fg mb-1">{t("Your Name")}</label>
            <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} className="input-style"/>
          </div>
          <div>
            <label className="block text-xs font-medium text-fg mb-1">{t("Work Email")}</label>
            <input type="email" required value={email} onChange={(e: any) => setEmail(e.target.value)} className="input-style"/>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1">{t("Subject")}</label>
          <input type="text" required value={subject} onChange={(e: any) => setSubject(e.target.value)} className="input-style"/>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1">{t("Your Message")}</label>
          <textarea rows={5} required value={message} onChange={(e: any) => setMessage(e.target.value)} className="input-style"/>
        </div>

        <button type="submit" disabled={submitting} className="w-full magic-btn-primary text-xs sm:text-sm disabled:opacity-50 cursor-pointer">
          {submitting ? t('Transmitting Inquiries...') : `${t('Send Message Now')} →`}
        </button>
      </form>)}
    </div>

    <div className="magic-card magic-dot-bg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1.5 max-w-2xl">
        <h4 className="font-semibold text-xl text-fg tracking-tight">{t("Need Instant Assistance?")}</h4>
        <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
          {t("If you have already purchased a website subscription, you can submit priority tickets directly through the Creator Dashboard or inspect active solutions in the Admin Center.")}
        </p>
      </div>
      <Link href="/creator/login" className="magic-btn-primary text-xs shrink-0">
        <span>{t("Go to Workspace")} →</span>
      </Link>
    </div>
  </div>);
}
