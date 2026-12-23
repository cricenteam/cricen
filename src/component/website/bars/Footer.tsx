'use client';
import React, { useContext } from 'react';
import Link from 'next/link';
import { FaFacebookF, FaTwitter, FaInstagram, FaYoutube, FaLinkedinIn } from 'react-icons/fa';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { ThemedFooterRenderer } from 'src/component/themes/ThemeRenderer';
import { SCHOOL_NAME } from 'src/lib/database/secret';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
import { resolvePrimaryNavbarPoint } from 'src/lib/modules/academicNavbarHelper';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
import useTranslation from 'next-translate/useTranslation';
const Footer = () => {
  const { t } = useTranslation('common');
    const { website, departments, classes, sessions, sections, academicConfig, websiteSettings, tenantUrl, isDark, toggleTheme, secondaryColor, } = useContext<any>(TenantWebsiteContext);
    const { hasCustomTheme, activeTheme } = useTenantTheme();
    const checkAllowed = (path: string) => {
        if (!website) return true;
        if (path === '/courses' || path.startsWith('/courses/')) return website.is_course_allowed !== false;
        if (path === '/auth/student') return website.is_available_student_panel !== false;
        if (path === '/auth/applicant') return website.is_available_applicant_panel !== false;
        if (path === '/auth/learner') return website.is_available_learner_panel !== false;
        if (path === '/auth/access/teacher') return website.is_available_teacher_panel !== false;
        if (path === '/auth/access/admin') return website.is_available_admin_panel !== false;
        if (path === '/auth/access/officer') return website.is_available_officer_panel !== false;
        return true;
    };
    const primaryNav = resolvePrimaryNavbarPoint({
        academicConfig: academicConfig || website?.academic_config || website?.academicConfig,
        departments,
        classes,
        sessions,
        sections,
    });
    const schoolName = website?.name || websiteSettings?.school_name || SCHOOL_NAME;
    const phone = website?.contact_phone || websiteSettings?.contact_phone || '';
    const email = website?.contact_email || websiteSettings?.contact_email || '';
    const address = website?.address || websiteSettings?.address || '';
    const eiin = website?.eiin_number || websiteSettings?.eiin || '';
    const mapUrl = websiteSettings?.map_url || null;
    const facebookUrl = website?.facebook_url || websiteSettings?.facebook_url || '';
    const twitterUrl = website?.twitter_url || websiteSettings?.twitter_url || '';
    const instagramUrl = website?.instagram_url || websiteSettings?.instagram_url || '';
    const youtubeUrl = website?.youtube_url || websiteSettings?.youtube_url || '';
    const linkedinUrl = website?.linkedin_url || websiteSettings?.linkedin_url || '';
    const socialLinks = [
        { name: 'Facebook', url: facebookUrl, icon: FaFacebookF },
        { name: 'Twitter', url: twitterUrl, icon: FaTwitter },
        { name: 'Instagram', url: instagramUrl, icon: FaInstagram },
        { name: 'YouTube', url: youtubeUrl, icon: FaYoutube },
        { name: 'LinkedIn', url: linkedinUrl, icon: FaLinkedinIn },
    ];
    const footerBg = secondaryColor || website?.secondary_color || '#CC3A63';
    const renderFooterMap = () => {
        if (!mapUrl)
            return null;
        let iframeSrc = String(mapUrl || '').trim();
        if (iframeSrc.toLowerCase().includes('<iframe')) {
            const srcMatch = iframeSrc.match(/\ssrc\s*=\s*["']([^"']+)["']/i);
            iframeSrc = srcMatch?.[1] ? srcMatch[1].trim() : '';
        }
        if (iframeSrc.includes('google.com/maps') && !iframeSrc.includes('embed') && address) {
            iframeSrc = `https://maps.google.com/maps?q=${encodeURIComponent(address)}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
        } else if (!iframeSrc && address) {
            iframeSrc = `https://maps.google.com/maps?q=${encodeURIComponent(address)}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
        }
        const safeSrc = sanitizeSafeUrl(iframeSrc, '', { allowDataImage: false });
        if (!safeSrc || !/^https:\/\//i.test(safeSrc)) {
            return null;
        }
        return (<iframe src={safeSrc} width="100%" height="100%" style={{ border: 0 }} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" title="Campus Map"/>);
    };
    const linkColClass = 'flex flex-col space-y-2 text-xs';
    const navLinkClass = 'text-light/80 hover:text-light transition-colors duration-150 py-0.5 inline-flex items-center gap-1.5';
    if (hasCustomTheme && activeTheme) {
        return <ThemedFooterRenderer data={activeTheme.footer_data} />;
    }
    return (<footer className="w-full text-light/90 border-t border-light/10 transition-colors" style={{ backgroundColor: footerBg }}>
      <div className="w-full border-b border-light/10 bg-dark/60">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-light/90">
              {t("Follow us on")}{" :"}</span>
          </div>

          <div className="flex items-center gap-2.5">
            {socialLinks.map((item: any) => {
            const Icon = item.icon;
            return (<Link key={item.name} href={item.url || '#'} target={item.url ? '_blank' : undefined} rel={item.url ? 'noopener noreferrer' : undefined} aria-label={item.name} className="w-8 h-8 rounded-full bg-surface-muted hover:bg-light/25 text-light/90 hover:text-light flex items-center justify-center transition-all duration-150 border border-light/15 hover:scale-105" title={item.name}>
                  <Icon className="w-3.5 h-3.5"/>
                </Link>);
        })}
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-6 lg:px-8 py-12 bg-dark/60 w-full flex flex-col items-start space-y-4">
        <div className="space-y-1.5">
          <span className="text-lg font-bold text-light tracking-tight">
            {schoolName}
          </span>
        </div>

        <p className="text-xs text-light/75 leading-relaxed max-w-sm">
          {t("Committed to academic excellence, innovative pedagogy, and developing future-ready leaders. Official institutional management portal and digital registry.")}</p>

        <div className="space-y-1.5 text-xs text-light/75 pt-1">
          {address && (<p className="flex items-start gap-1.5">
              <span className="font-semibold text-light">{t("Address")}{":"}</span>
              <span>{address}</span>
            </p>)}
          {phone && (<p className="flex items-center gap-1.5">
              <span className="font-semibold text-light">{t("Telephone")}{":"}</span>
              <span>{phone}</span>
            </p>)}
          {email && (<p className="flex items-center gap-1.5">
              <span className="font-semibold text-light">{t("Email")}{":"}</span>
              <span>{email}</span>
            </p>)}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <LanguageSwitcher scope="website" variant="navbar-transparent" />
          <button type="button" onClick={toggleTheme} className="px-3 py-1.5 text-xs font-semibold rounded-md border border-light/20 text-light/90 hover:bg-surface-muted hover:text-light transition-all cursor-pointer flex items-center gap-1.5" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
            <span>{isDark ? '☀' : '☾'}</span>
          </button>
        </div>
      </div>
      <div className="w-full px-4 sm:px-6 lg:px-8 py-12 space-y-10 bg-dark/60">
        {(() => {
          const aboutLinks = [
            { label: t('Read'), href: '/about' },
            { label: t('History'), href: '/about/history' },
            { label: t('Mission'), href: '/about/mission' },
            { label: t('Vision'), href: '/about/vision' },
            { label: t('Governing Board'), href: '/about/board' },
            { label: t('Campus Grounds'), href: '/about/campus' },
            { label: t('Collaborations'), href: '/collaborations' },
            { label: t('Alumni Network'), href: '/alumni' },
          ].filter((l) => checkAllowed(l.href));

          const academicAdmissionLinks = [
            ...(checkAllowed(primaryNav.directoryHref)
              ? [{ label: primaryNav.directoryLabel, href: primaryNav.directoryHref, highlight: true }]
              : []),
            ...(checkAllowed('/departments')
              ? (departments || []).slice(0, 3).map((dept: any) => ({
                  label: dept.name,
                  href: `/departments/${dept.slug || dept.id}`,
                }))
              : []),
            { label: t('Academic Classes'), href: '/classes' },
            { label: t('Courses & LMS'), href: '/courses' },
            { label: t('Online Fee Payment (Pay Portal)'), href: '/pay' },
            { label: t('Admission Circular'), href: '/admission' },
            { label: t('Apply Online'), href: '/admission/apply' },
            { label: t('Tuition Fees Schedule'), href: '/student-fees' },
            { label: t('Examination Results'), href: '/results' },
          ].filter((l) => checkAllowed(l.href));

          const campusLifeLinks = [
            { label: t('Faculty Members'), href: '/teachers' },
            { label: t('Clubs & Societies'), href: '/clubs' },
            { label: t('Club Announcements'), href: '/club-news' },
            { label: t('Official Notices'), href: '/notices' },
            { label: t('Campus Events'), href: '/events' },
            { label: t('News & Updates'), href: '/news' },
            { label: t('Awards & Honors'), href: '/awards' },
            { label: t('Campus Gallery'), href: '/gallery' },
            { label: t('Campus Facilities'), href: '/facilities' },
            { label: t('Hostels & Residences'), href: '/facilities/hostels' },
            { label: t('Classrooms & Labs'), href: '/facilities/classrooms' },
          ].filter((l) => checkAllowed(l.href));

          const verificationPortalLinks = [
            { label: t('Student'), href: '/verify-student' },
            { label: t('ID Card'), href: '/verify-id-card' },
            { label: t('Testimonial'), href: '/verify-testimonial' },
            { label: t('Transfer Cert'), href: '/verify-tc' },
            { label: t('Student Portal'), href: '/auth/student' },
            { label: t('Teacher Login'), href: '/auth/access/teacher' },
          ].filter((l) => checkAllowed(l.href));

          const columns = [
            { title: t('About'), links: aboutLinks },
            { title: t('Academic Departments'), links: academicAdmissionLinks },
            { title: t('Campus Life'), links: campusLifeLinks },
            { title: t('Verification & Portals'), links: verificationPortalLinks },
          ].filter((col) => col.links.length > 0);

          if (columns.length === 0) return null;
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {columns.map((col) => (
                <div key={col.title} className="space-y-3">
                  <h3 className="text-xs font-bold text-light uppercase tracking-wider border-b border-light/15 pb-1.5">
                    {col.title}
                  </h3>
                  <div className={linkColClass}>
                    {col.links.map((item: any, idx: number) => (
                      <Link
                        key={`${item.href}-${idx}`}
                        href={tenantUrl(item.href)}
                        className={item.highlight ? `${navLinkClass} font-semibold text-light` : navLinkClass}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          );
        })()}

        {mapUrl && (<div className="w-full aspect-[21/9] max-h-52 rounded-xl border border-light/15 overflow-hidden bg-dark/60">
            {renderFooterMap()}
          </div>)}

        <div className="pt-6 border-t border-light/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-light/70">
          <p>
            {t("Copyright &copy")}{";"}{' '}{new Date().getFullYear()} {schoolName}{". "}{t("All rights reserved")}{"."}</p>
          <div className="flex flex-wrap items-center gap-4">
            {checkAllowed('/policies') && (
              <Link href={tenantUrl('/policies')} className="hover:text-light transition-colors">
                {t("Campus Policies")}
              </Link>
            )}
            {checkAllowed('/faqs') && (
              <Link href={tenantUrl('/faqs')} className="hover:text-light transition-colors">
                {t("FAQs")}
              </Link>
            )}
            {checkAllowed('/contact') && (
              <Link href={tenantUrl('/contact')} className="hover:text-light transition-colors">
                {t("Contact Office")}
              </Link>
            )}
          </div>
        </div>
      </div>
    </footer>);
};
export default Footer;
