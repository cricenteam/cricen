'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { MessageSquareIcon, CheckCircleIcon, ShieldCheckIcon, ExternalLinkIcon, } from 'src/component/website/ui/Icons';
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
            if (subj) {
                setSubject(subj);
            }
        }
    }, []);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setError(null);
        try {
            const res = await fetch('/api/marketing/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, subject, message }),
            });
            const data = await res.json().catch(() => ({ success: false, error: t('Failed to send message.') }));
            if (res.ok && data.success) {
                setSubmitted(true);
                setName('');
                setEmail('');
                setSubject('');
                setMessage('');
            }
            else {
                setError(data.error ? t(data.error) : t('Failed to submit message.'));
            }
        }
        catch (err: any) {
            setError(t('A network error occurred. Please try again.'));
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      <div className="w-full flex flex-col gap-7">

        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-7xl font-semibold">
          {t("We are here to assist your academic journey")}</h1>
        <p className="text-sm sm:text-base md:text-lg lg:text-xl">
          {t("Have questions about website provisioning, custom enterprise services, or package upgrades? Send us a message and our team will get back to you within 24 hours.")}</p>
      </div>


      <div className='w-full flex flex-col gap-4 text-lg text-balance md:text-xl '>
        <div className='w-full flex flex-row items-center gap-4'>
          <MdMail />
          <p>{SITE_MAIL}</p>
        </div>
        <div className='w-full flex flex-row items-center gap-4'>
          <BiGlobe />
          <p>{SITE_ADDRESS}</p>
        </div>
        <div className='w-full flex flex-row items-center gap-4'>
          <IoCall />
          <p>{SITE_CONTACT}</p>
        </div>
      </div>
      <div className="w-full flex flex-col">
        {submitted ? (<div className="text-center py-12 space-y-4">
            <div className="w-14 h-14 rounded-full bg-primary/15 text-primary flex items-center justify-center mx-auto border border-primary/30">
              <CheckCircleIcon className="w-8 h-8"/>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{t("Message Delivered Successfully")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
              {t("Thank you for reaching out. Our support team and administrators have received your inquiry and will follow up shortly.")}</p>
            <button onClick={() => setSubmitted(false)} className="px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-semibold transition-all cursor-pointer">
              {t("Send Another Message")}</button>
          </div>) : (<form onSubmit={handleSubmit} className="space-y-4">
            {error && (<div className="p-3 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-medium">
                {error}
              </div>)}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Your Name")}</label>
                <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} className="input-style bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"/>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Work Email")}</label>
                <input type="email" required value={email} onChange={(e: any) => setEmail(e.target.value)} className="input-style bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"/>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Subject")}</label>
              <input type="text" required value={subject} onChange={(e: any) => setSubject(e.target.value)} className="input-style bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"/>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Your Message")}</label>
              <textarea rows={5} required value={message} onChange={(e: any) => setMessage(e.target.value)} className="input-style bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"/>
            </div>

            <button type="submit" disabled={submitting} className="w-full py-3 rounded-xl bg-secondary hover:opacity-90 disabled:opacity-50  text-xs fontsemibold cursor-pointer text-light transition-all">
              {submitting ? t('Transmitting Inquiries...') : `${t('Send Message Now')} →`}
            </button>
          </form>)}
      </div>
      <div className="w-full flex flex-col md:flex-row items-center justify-center gap-8">


        <div className="w-full flex flex-col md:flex-row items-center justify-center gap-6">


          <div className="p-4 rounded-xl text-light bg-primary w-full space-y-4">
            <h4 className="font-semibold  text-2xl uppercase">{t("Need Instant Assistance?")}</h4>
            <p className="text-sm opacity-85  leading-relaxed">
              {t("If you have already purchased a website subscription, you can submit priority tickets directly through the Creator Dashboard or inspect active solutions in the Admin Center.")}</p>
            <Link href="/creator/login" className="inline-flex bg-white dark:bg-dark p-2 rounded-lg  items-center gap-1.5 text-xs font-semibold text-dark dark:text-light transition-colors">
              <span>{t("Go to Workspace")}</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </div>
    </div>);
}
