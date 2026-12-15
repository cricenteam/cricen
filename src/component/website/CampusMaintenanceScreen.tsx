'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { SCHOOL_NAME } from 'src/lib/database/secret';
import {
  FiPhone,
  FiMail,
  FiMapPin,
  FiLock,
  FiArrowRight,
  FiRefreshCw,
  FiShield,
  FiClock,
  FiLayers,
  FiSun,
  FiMoon,
  FiBookOpen,
} from 'react-icons/fi';
import {
  FaFacebookF,
  FaTwitter,
  FaInstagram,
  FaYoutube,
  FaLinkedinIn,
} from 'react-icons/fa';
import useTranslation from 'next-translate/useTranslation';

export default function CampusMaintenanceScreen() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const {
    website,
    setWebsite,
    websiteSettings,
    tenantUrl,
    getApiEndpoint,
    isDark,
    toggleTheme,
    primaryColor,
    secondaryColor,
  } = useTenantWebsite();

  const [checking, setChecking] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const name = website?.name || websiteSettings?.school_name || SCHOOL_NAME || 'Educational Institution';
  const institutionType = website?.institution_type || websiteSettings?.institution_type || 'Academic Portal';
  const eiin = website?.eiin_number || websiteSettings?.eiin_number || websiteSettings?.eiin || '';
  const phone = website?.contact_phone || websiteSettings?.contact_phone || '';
  const email = website?.contact_email || websiteSettings?.contact_email || '';
  const address = website?.address || websiteSettings?.address || '';
  const rawLogo = website?.logo || websiteSettings?.logo;
  const logoUrl =
    typeof rawLogo === 'string' &&
    rawLogo.trim() !== '' &&
    rawLogo.trim().toLowerCase() !== 'null' &&
    rawLogo.trim().toLowerCase() !== 'undefined'
      ? rawLogo.trim()
      : null;

  const maintenanceMessage =
    website?.maintenance_message ||
    websiteSettings?.maintenance_message ||
    'Our campus website is temporarily undergoing scheduled maintenance to improve performance and academic services. Please check back shortly.';

  const socialLinks = [
    { name: 'Facebook', url: website?.facebook_url || websiteSettings?.facebook_url || '', icon: FaFacebookF },
    { name: 'Twitter', url: website?.twitter_url || websiteSettings?.twitter_url || '', icon: FaTwitter },
    { name: 'Instagram', url: website?.instagram_url || websiteSettings?.instagram_url || '', icon: FaInstagram },
    { name: 'YouTube', url: website?.youtube_url || websiteSettings?.youtube_url || '', icon: FaYoutube },
    { name: 'LinkedIn', url: website?.linkedin_url || websiteSettings?.linkedin_url || '', icon: FaLinkedinIn },
  ].filter((item) => Boolean(item.url && String(item.url).trim()));

  const handleRefreshStatus = async () => {
    if (checking) return;
    setChecking(true);
    setStatusFeedback(null);
    try {
      const res = await fetch(`${getApiEndpoint('website-settings')}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && data?.website) {
          setWebsite(data.website);
          if (!data.website.is_maintenance_mode) {
            setStatusFeedback('Campus portal is live! Redirecting...');
            router.refresh();
            return;
          }
        }
      }
      setStatusFeedback('Maintenance mode is still active. Please check again shortly.');
      router.refresh();
    } catch {
      setStatusFeedback('Unable to reach status service. Please retry in a moment.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased transition-colors relative overflow-x-hidden">
      {/* Sticky glass top navigation matching main (home) layout */}
      <nav className="sticky top-0 left-0 right-0 h-16 w-full flex items-center justify-between bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 z-50 transition-colors shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          {logoUrl && !logoError ? (
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center p-1">
              <img
                src={logoUrl}
                alt={name}
                className="w-full h-full object-contain"
                onError={() => setLogoError(true)}
              />
            </div>
          ) : (
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0 shadow-xs"
              style={{ backgroundColor: primaryColor || '#1e40af' }}
            >
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold tracking-tight text-slate-900 dark:text-white truncate">
              {name}
            </h1>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {institutionType}
              {eiin ? ` • EIIN: ${eiin}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
            aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
          >
            {isDark ? <FiSun className="w-3.5 h-3.5 text-amber-400" /> : <FiMoon className="w-3.5 h-3.5 text-slate-600" />}
            <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <Link
            href={tenantUrl('/auth/access')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-secondary hover:bg-secondary-dark text-white font-bold text-xs shadow-md shadow-secondary/20 transition-all duration-200"
            style={{ backgroundColor: secondaryColor || undefined }}
          >
            <FiLock className="w-3.5 h-3.5" />
            <span>{t("Staff Access")}</span>
          </Link>
        </div>
      </nav>

      {/* Subtle ambient background accents */}
      <div
        className="pointer-events-none absolute -top-32 left-1/4 w-96 h-96 rounded-full blur-[140px] opacity-15 dark:opacity-20"
        style={{ backgroundColor: primaryColor || '#1e40af' }}
      />
      <div
        className="pointer-events-none absolute top-1/3 right-1/4 w-80 h-80 rounded-full blur-[140px] opacity-15 dark:opacity-20"
        style={{ backgroundColor: secondaryColor || '#0ea5e9' }}
      />

      {/* Main Content Area styled like main (home) editorial sections */}
      <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 space-y-12 relative z-10 flex-1 flex flex-col justify-center">
        <section className="text-center space-y-6 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/90 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 text-xs font-semibold tracking-wide uppercase">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
            </span>
            <span>{t("Scheduled Maintenance Mode")}</span>
          </div>

          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
            {t("Upgrading Our")}{' '}
            <span className="text-transparent bg-clip-text bg-linear-to-r from-slate-900 via-primary to-secondary dark:from-white dark:via-primary-light dark:to-secondary-light">
              {t("Digital Campus")}</span>
          </h2>

          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {maintenanceMessage}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Link
                href={tenantUrl('/auth/access')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-primary hover:bg-primary-dark text-white font-bold text-xs sm:text-sm shadow-md transition-all duration-200"
              >
                <span>{t("Staff & Admin Portal")}</span>
                <FiArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href={tenantUrl('/auth/student')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all duration-200"
              >
                <FiBookOpen className="w-4 h-4 text-secondary" />
                <span>{t("Student Portal")}</span>
              </Link>

              <button
                type="button"
                onClick={handleRefreshStatus}
                disabled={checking}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs sm:text-sm transition-all duration-200 shadow-xs cursor-pointer disabled:opacity-60"
              >
                <FiRefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                <span>{checking ? 'Checking...' : 'Check Live Status'}</span>
              </button>
            </div>

            {statusFeedback && (
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 pt-1">
                {statusFeedback}
              </p>
            )}
          </div>
        </section>

        {/* Feature / Reassurance Cards matching LearnMore grid styling */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-primary flex items-center justify-center">
              <FiShield className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t("Academic Data Protected")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("Student records, attendance logs, fee receipts, and exam results remain safely isolated and intact during maintenance.")}</p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-secondary flex items-center justify-center">
              <FiLayers className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t("Portal Access Available")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("Authorized teachers, administrators, and enrolled students can continue signing in via the dedicated portal links above.")}</p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-primary flex items-center justify-center">
              <FiClock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t("Back Online Shortly")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t("Public notices, admission portals, and campus pages automatically resume as soon as maintenance finishes.")}</p>
          </div>
        </section>
      </main>

      {/* Structured Footer matching main (home) Footer.tsx */}
      <footer className="w-full bg-slate-900 dark:bg-slate-950 px-4 sm:px-6 lg:px-8 py-10 text-slate-100 transition-colors border-t border-slate-800 relative z-10">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-8 border-b border-slate-800">
            <div className="space-y-2">
              <p className="text-sm font-bold text-white tracking-tight">{name}</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {t("Official campus portal and digital academic registry.")}{eiin ? ` Institutional EIIN: ${eiin}.` : ''}
              </p>
              {socialLinks.length > 0 && (
                <div className="flex items-center gap-2 pt-2">
                  {socialLinks.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.name}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={item.name}
                        title={item.name}
                        className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors border border-slate-700"
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2.5 text-xs text-slate-400">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {t("Contact Desk")}</p>
              {phone ? (
                <div className="flex items-center gap-2">
                  <FiPhone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <a href={`tel:${phone}`} className="hover:text-white transition-colors">
                    {phone}
                  </a>
                </div>
              ) : (
                <p className="text-slate-500">{t("Helpline unavailable during update")}</p>
              )}
              {email && (
                <div className="flex items-center gap-2">
                  <FiMail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <a href={`mailto:${email}`} className="hover:text-white transition-colors truncate">
                    {email}
                  </a>
                </div>
              )}
            </div>

            <div className="space-y-2.5 text-xs text-slate-400">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {t("Campus Location")}</p>
              {address ? (
                <div className="flex items-start gap-2">
                  <FiMapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{address}</span>
                </div>
              ) : (
                <p className="text-slate-500">{institutionType} {t("Campus")}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {t("&copy")}{";"}{' '}{new Date().getFullYear()} {name}{". "}{t("All rights reserved")}{"."}</span>
            <span>{t("System Status: Scheduled Maintenance")}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
