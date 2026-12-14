'use client';
import React, { useContext } from 'react';
import Link from 'next/link';
import { FaFacebookF, FaTwitter, FaInstagram, FaYoutube, FaLinkedinIn } from 'react-icons/fa';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { ThemedFooterRenderer } from 'src/component/themes/ThemeRenderer';
import { SCHOOL_NAME } from 'src/lib/database/secret';
import LanguageSwitcher from 'src/component/common/LanguageSwitcher';
const Footer = () => {
    const { website, departments, websiteSettings, tenantUrl, isDark, toggleTheme, secondaryColor, } = useContext<any>(TenantWebsiteContext);
    const { hasCustomTheme, activeTheme } = useTenantTheme();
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
        if (mapUrl.includes('<iframe')) {
            return (<div className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:border-0" dangerouslySetInnerHTML={{ __html: mapUrl }}/>);
        }
        let iframeSrc = mapUrl;
        if (mapUrl.includes('google.com/maps') && !mapUrl.includes('embed') && address) {
            iframeSrc = `https://maps.google.com/maps?q=${encodeURIComponent(address)}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
        }
        return (<iframe src={iframeSrc} width="100%" height="100%" style={{ border: 0 }} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" title="Campus Map"/>);
    };
    const linkColClass = 'flex flex-col space-y-2 text-xs';
    const navLinkClass = 'text-white/80 hover:text-white transition-colors duration-150 py-0.5 inline-flex items-center gap-1.5';
    if (hasCustomTheme && activeTheme) {
        return <ThemedFooterRenderer data={activeTheme.footer_data} />;
    }
    return (<footer className="w-full text-white/90 border-t border-white/10 transition-colors" style={{ backgroundColor: footerBg }}>
      <div className="w-full border-b border-white/10 bg-black/15">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-white/90">
              Follow us on :
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {socialLinks.map((item: any) => {
            const Icon = item.icon;
            return (<Link key={item.name} href={item.url || '#'} target={item.url ? '_blank' : undefined} rel={item.url ? 'noopener noreferrer' : undefined} aria-label={item.name} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 text-white/90 hover:text-white flex items-center justify-center transition-all duration-150 border border-white/15 hover:scale-105" title={item.name}>
                  <Icon className="w-3.5 h-3.5"/>
                </Link>);
        })}
          </div>
        </div>
      </div>
      <div className="px-4 sm:px-6 lg:px-8 py-12 bg-black/5 w-full flex flex-col items-start space-y-4">
        <div className="space-y-1.5">
          <span className="text-lg font-bold text-white tracking-tight">
            {schoolName}
          </span>
        </div>

        <p className="text-xs text-white/75 leading-relaxed max-w-sm">
          Committed to academic excellence, innovative pedagogy, and developing future-ready leaders. Official institutional management portal and digital registry.
        </p>

        <div className="space-y-1.5 text-xs text-white/75 pt-1">
          {address && (<p className="flex items-start gap-1.5">
              <span className="font-semibold text-white">Address:</span>
              <span>{address}</span>
            </p>)}
          {phone && (<p className="flex items-center gap-1.5">
              <span className="font-semibold text-white">Telephone:</span>
              <span>{phone}</span>
            </p>)}
          {email && (<p className="flex items-center gap-1.5">
              <span className="font-semibold text-white">Email:</span>
              <span>{email}</span>
            </p>)}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <LanguageSwitcher scope="website" variant="navbar-transparent" />
          <button type="button" onClick={toggleTheme} className="px-3 py-1.5 text-xs font-semibold rounded-md border border-white/20 text-white/90 hover:bg-white/10 hover:text-white transition-all cursor-pointer flex items-center gap-1.5" title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}>
            <span>{isDark ? '☀' : '☾'}</span>
          </button>
        </div>
      </div>
      <div className="w-full px-4 sm:px-6 lg:px-8 py-12 space-y-10 bg-black/20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-white/15 pb-1.5">
              About
            </h3>
            <div className={linkColClass}>

              <Link href={tenantUrl('/about')} className={navLinkClass}>
                Read
              </Link>
              <Link href={tenantUrl('/about/history')} className={navLinkClass}>
                History
              </Link>
              <Link href={tenantUrl('/about/mission')} className={navLinkClass}>
                Mission
              </Link>
              <Link href={tenantUrl('/about/vision')} className={navLinkClass}>
                Vision
              </Link>

            </div>
          </div>
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-white/15 pb-1.5">
              Academic Departments
            </h3>
            <div className={linkColClass}>
              <Link href={tenantUrl('/departments')} className={`${navLinkClass} font-semibold text-white`}>
                All Departments &rarr;
              </Link>
              {departments && departments.slice(0, 3).map((dept: any) => (<Link key={dept.id} href={tenantUrl(`/departments/${dept.slug || dept.id}`)} className={navLinkClass}>
                  {dept.name}
                </Link>))}
              <Link href={tenantUrl('/pay')} className={navLinkClass}>
                Online Fee Payment (Pay Portal)
              </Link>
              <Link href={tenantUrl('/admission')} className={navLinkClass}>
                Admission Circular
              </Link>
              <Link href={tenantUrl('/admission/apply')} className={navLinkClass}>
                Apply Online
              </Link>
              <Link href={tenantUrl('/student-fees')} className={navLinkClass}>
                Tuition Fees Schedule
              </Link>
              <Link href={tenantUrl('/results')} className={navLinkClass}>
                Examination Results
              </Link>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-white/15 pb-1.5">
              Campus Life
            </h3>
            <div className={linkColClass}>
              <Link href={tenantUrl('/teachers')} className={navLinkClass}>
                Faculty Members
              </Link>
              <Link href={tenantUrl('/clubs')} className={navLinkClass}>
                Clubs &amp; Societies
              </Link>
              <Link href={tenantUrl('/notices')} className={navLinkClass}>
                Official Notices
              </Link>
              <Link href={tenantUrl('/events')} className={navLinkClass}>
                Campus Events
              </Link>
              <Link href={tenantUrl('/news')} className={navLinkClass}>
                News &amp; Updates
              </Link>
              <Link href={tenantUrl('/gallery')} className={navLinkClass}>
                Campus Gallery
              </Link>
              <Link href={tenantUrl('/facilities')} className={navLinkClass}>
                Campus Facilities
              </Link>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-white/15 pb-1.5">
              Verification &amp; Portals
            </h3>
            <div className={linkColClass}>
              <Link href={tenantUrl('/verify-student')} className={navLinkClass}>
                Student
              </Link>
              <Link href={tenantUrl('/verify-id-card')} className={navLinkClass}>
                ID Card
              </Link>
              <Link href={tenantUrl('/verify-testimonial')} className={navLinkClass}>
                Testimonial
              </Link>
              <Link href={tenantUrl('/verify-tc')} className={navLinkClass}>
                Transfer Cert
              </Link>
              <Link href={tenantUrl('/auth/student')} className={navLinkClass}>
                Student Portal
              </Link>
              <Link href={tenantUrl('/auth/access/teacher')} className={navLinkClass}>
                Teacher Login
              </Link>
            </div>
          </div>
        </div>

        {mapUrl && (<div className="w-full aspect-[21/9] max-h-52 rounded-xl border border-white/15 overflow-hidden bg-black/20 shadow-md">
            {renderFooterMap()}
          </div>)}

        <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/70">
          <p>
            Copyright &copy; {new Date().getFullYear()} {schoolName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-4">

            <Link href={tenantUrl('/policies')} className="hover:text-white transition-colors">
              Campus Policies
            </Link>
            <Link href={tenantUrl('/faqs')} className="hover:text-white transition-colors">
              FAQs
            </Link>
            <Link href={tenantUrl('/contact')} className="hover:text-white transition-colors">
              Contact Office
            </Link>
          </div>
        </div>
      </div>
    </footer>);
};
export default Footer;
