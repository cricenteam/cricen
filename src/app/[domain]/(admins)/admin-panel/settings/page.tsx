'use client';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { toast } from 'react-hot-toast';
import { FiSettings, FiVideo } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
import { SUPPORTED_LANGUAGES } from 'src/lib/i18n/dictionaries';
import { WEBSITE_FONT_OPTIONS } from 'src/lib/themes/fonts';
const CURRENCIES = [
    { code: 'BDT', symbol: '৳', label: 'BDT (৳) - Bangladeshi Taka' },
    { code: 'USD', symbol: '$', label: 'USD ($) - US Dollar' },
    { code: 'EUR', symbol: '€', label: 'EUR (€) - Euro' },
    { code: 'GBP', symbol: '£', label: 'GBP (£) - British Pound' },
    { code: 'INR', symbol: '₹', label: 'INR (₹) - Indian Rupee' },
    { code: 'CAD', symbol: 'CA$', label: 'CAD ($) - Canadian Dollar' },
    { code: 'AUD', symbol: 'AU$', label: 'AUD ($) - Australian Dollar' },
    { code: 'AED', symbol: 'AED', label: 'AED (د.إ) - UAE Dirham' },
    { code: 'SAR', symbol: 'SAR', label: 'SAR (﷼) - Saudi Riyal' },
    { code: 'MYR', symbol: 'RM', label: 'MYR (RM) - Malaysian Ringgit' },
    { code: 'SGD', symbol: 'S$', label: 'SGD ($) - Singapore Dollar' },
];
const KNOWN_GATEWAYS = [
    { code: 'paystation', name: 'PayStation Merchant Gateway', category: 'aggregator', supported_currencies: ['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'] },
    { code: 'sslcommerz', name: 'SSLCommerz Merchant Gateway', category: 'aggregator', supported_currencies: ['BDT', 'USD', 'EUR', 'GBP'] },
    { code: 'pubali_bank', name: 'Pubali Bank Payment Gateway', category: 'banking_portal', supported_currencies: ['BDT'] },
    { code: 'bkash', name: 'bKash Tokenized Checkout', category: 'mobile_banking', supported_currencies: ['BDT'] },
    { code: 'nagad', name: 'Nagad Direct Gateway', category: 'mobile_banking', supported_currencies: ['BDT'] },
    { code: 'stripe', name: 'Stripe Payments', category: 'card_international', supported_currencies: ['USD', 'EUR', 'BDT', 'GBP', 'CAD', 'AUD', 'SGD'] },
    { code: 'paypal', name: 'PayPal', category: 'card_international', supported_currencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD'] },
    { code: 'paddle', name: 'Paddle Billing', category: 'card_international', supported_currencies: ['USD', 'EUR', 'GBP'] },
    { code: 'sonali_gateway', name: 'Sonali Bank e-Payment Gateway', category: 'banking_portal', supported_currencies: ['BDT'] },
    { code: 'surjopay', 'name': 'Shurjopay (SurjoPay)', category: 'aggregator', supported_currencies: ['BDT'] },
    { code: 'razorpay', name: 'Razorpay', category: 'card_international', supported_currencies: ['INR', 'USD', 'EUR', 'GBP', 'BDT', 'AED', 'SGD'] },
];
export default function WebsiteSettingsPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const { website, getApiEndpoint, fetchWebsiteSettings, tenantUrl } = useTenantWebsite();
    const [loading, setLoading] = useState<any>(true);
    const [submitting, setSubmitting] = useState<any>(false);
    const [activeTab, setActiveTab] = useState<any>('general');
    const [name, setName] = useState<any>('');
    const [institutionType, setInstitutionType] = useState<any>('School');
    const [eiinNumber, setEiinNumber] = useState<any>('');
    const [currency, setCurrency] = useState<any>('BDT');
    const [allGatewaysList, setAllGatewaysList] = useState<any>(KNOWN_GATEWAYS);
    const selectedCleanCurrency = useMemo(() => {
        return String(currency || 'BDT').toUpperCase().trim();
    }, [currency]);
    const compatibleGateways = useMemo(() => {
        return allGatewaysList.filter((g: any) => {
            const supported = Array.isArray(g.supported_currencies) ? g.supported_currencies : ['BDT'];
            return supported.includes(selectedCleanCurrency);
        });
    }, [allGatewaysList, selectedCleanCurrency]);
    const incompatibleGateways = useMemo(() => {
        return allGatewaysList.filter((g: any) => {
            const supported = Array.isArray(g.supported_currencies) ? g.supported_currencies : ['BDT'];
            return !supported.includes(selectedCleanCurrency);
        });
    }, [allGatewaysList, selectedCleanCurrency]);
    const [logoPreview, setLogoPreview] = useState<any>('');
    const [logoDataUri, setLogoDataUri] = useState<any>('');
    const [removeLogo, setRemoveLogo] = useState<any>(false);
    const logoInputRef = useRef<any>(null);
    const [faviconPreview, setFaviconPreview] = useState<any>('');
    const [faviconDataUri, setFaviconDataUri] = useState<any>('');
    const [removeFavicon, setRemoveFavicon] = useState<any>(false);
    const faviconInputRef = useRef<any>(null);
    const [contactPhone, setContactPhone] = useState<any>('');
    const [contactEmail, setContactEmail] = useState<any>('');
    const [address, setAddress] = useState<any>('');
    const [mapUrl, setMapUrl] = useState<any>('');
    const [motto, setMotto] = useState<any>('');
    const [mission, setMission] = useState<any>('');
    const [vision, setVision] = useState<any>('');
    const [history, setHistory] = useState<any>('');
    const [facebookUrl, setFacebookUrl] = useState<any>('');
    const [twitterUrl, setTwitterUrl] = useState<any>('');
    const [instagramUrl, setInstagramUrl] = useState<any>('');
    const [youtubeUrl, setYoutubeUrl] = useState<any>('');
    const [linkedinUrl, setLinkedinUrl] = useState<any>('');
    const [themeId, setThemeId] = useState<any>('');
    const [availableThemes, setAvailableThemes] = useState<any[]>([]);
    const [defaultLanguage, setDefaultLanguage] = useState<any>('en');
    const [fontFamily, setFontFamily] = useState<any>('Inter');
    const [headingFont, setHeadingFont] = useState<any>('Inter');
    const [primaryColor, setPrimaryColor] = useState<any>('#1e40af');
    const [secondaryColor, setSecondaryColor] = useState<any>('#0ea5e9');
    const [isMaintenanceMode, setIsMaintenanceMode] = useState<any>(false);
    const [maintenanceMessage, setMaintenanceMessage] = useState<any>('Our campus portal is temporarily under scheduled maintenance. Please check back shortly.');
    const refreshSettings = async () => {
        try {
            const res = await fetch(getApiEndpoint('admin-panel/settings'));
            const data = await res.json();
            if (!res.ok)
                return;
            const s = data.payload?.settings || data.paylod?.settings || data.settings || {};
            setName(s.name || website?.name || '');
            setInstitutionType(s.institution_type || website?.institution_type || 'School');
            setEiinNumber(s.eiin_number || website?.eiin_number || '');
            setCurrency(s.currency || website?.currency || 'BDT');
            if (data.all_gateways && Array.isArray(data.all_gateways) && data.all_gateways.length > 0) {
                setAllGatewaysList(data.all_gateways);
            }
            setLogoPreview(s.logo || website?.logo || '');
            setLogoDataUri('');
            setRemoveLogo(false);
            setFaviconPreview(s.favicon || website?.favicon || '');
            setFaviconDataUri('');
            setRemoveFavicon(false);
            setContactPhone(s.contact_phone || '');
            setContactEmail(s.contact_email || '');
            setAddress(s.address || '');
            setMapUrl(s.map_url || '');
            setMotto(s.motto || '');
            setMission(s.mission || '');
            setVision(s.vision || '');
            setHistory(s.history || '');
            setFacebookUrl(s.facebook_url || '');
            setTwitterUrl(s.twitter_url || '');
            setInstagramUrl(s.instagram_url || '');
            setYoutubeUrl(s.youtube_url || '');
            setLinkedinUrl(s.linkedin_url || '');
                setThemeId(s.theme_id ? String(s.theme_id) : '');
                setDefaultLanguage(String(s.default_language || 'en').trim().toLowerCase());
                setFontFamily(s.font_family || 'Inter');
                setHeadingFont(s.heading_font || 'Inter');
                setPrimaryColor(s.primary_color || '#1e40af');
            setSecondaryColor(s.secondary_color || '#0ea5e9');
            setIsMaintenanceMode(Boolean(s.is_maintenance_mode));
            setMaintenanceMessage(s.maintenance_message ||
                'Our campus portal is temporarily under scheduled maintenance. Please check back shortly.');
        }
        catch {
        }
    };
    useEffect(() => {
        let ignore = false;
        async function loadSettings() {
            try {
                const [res, themesRes] = await Promise.all([
                    fetch(getApiEndpoint('admin-panel/settings')),
                    fetch(getApiEndpoint('admin-panel/themes')).catch(() => null),
                ]);
                const data = await res.json();
                const themesJson = themesRes ? await themesRes.json().catch(() => ({})) : {};
                if (themesRes?.ok && themesJson?.success && Array.isArray(themesJson.themes)) {
                    setAvailableThemes(themesJson.themes);
                }
                if (ignore)
                    return;
                if (!res.ok) {
                    throw new Error(data.error || 'Failed to load website settings.');
                }
                const s = data.payload?.settings || data.paylod?.settings || data.settings || {};
                setName(s.name || website?.name || '');
                setInstitutionType(s.institution_type || website?.institution_type || 'School');
                setEiinNumber(s.eiin_number || website?.eiin_number || '');
                setCurrency(s.currency || website?.currency || 'BDT');
                if (data.all_gateways && Array.isArray(data.all_gateways) && data.all_gateways.length > 0) {
                    setAllGatewaysList(data.all_gateways);
                }
                setLogoPreview(s.logo || website?.logo || '');
                setLogoDataUri('');
                setRemoveLogo(false);
                setFaviconPreview(s.favicon || website?.favicon || '');
                setFaviconDataUri('');
                setRemoveFavicon(false);
                setContactPhone(s.contact_phone || '');
                setContactEmail(s.contact_email || '');
                setAddress(s.address || '');
                setMapUrl(s.map_url || '');
                setMotto(s.motto || '');
                setMission(s.mission || '');
                setVision(s.vision || '');
                setHistory(s.history || '');
                setFacebookUrl(s.facebook_url || '');
                setTwitterUrl(s.twitter_url || '');
                setInstagramUrl(s.instagram_url || '');
                setYoutubeUrl(s.youtube_url || '');
                setLinkedinUrl(s.linkedin_url || '');
                setThemeId(s.theme_id ? String(s.theme_id) : '');
                setDefaultLanguage(String(s.default_language || 'en').trim().toLowerCase());
                setFontFamily(s.font_family || 'Inter');
                setHeadingFont(s.heading_font || 'Inter');
                setPrimaryColor(s.primary_color || '#1e40af');
                setSecondaryColor(s.secondary_color || '#0ea5e9');
                setIsMaintenanceMode(Boolean(s.is_maintenance_mode));
                setMaintenanceMessage(s.maintenance_message ||
                    'Our campus portal is temporarily under scheduled maintenance. Please check back shortly.');
            }
            catch (err: any) {
                if (!ignore)
                    toast.error(err.message);
            }
            finally {
                if (!ignore)
                    setLoading(false);
            }
        }
        loadSettings();
        return () => {
            ignore = true;
        };
    }, [getApiEndpoint, website]);
    const handleLogoSelect = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/')) {
            toast.error('Please select an image file (PNG, JPG, SVG, or WEBP).');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image size must be less than 5MB.');
            return;
        }
        const reader = new FileReader();
        reader.onload = (event: any) => {
            const result = event.target.result;
            setLogoPreview(result);
            setLogoDataUri(result);
            setRemoveLogo(false);
        };
        reader.readAsDataURL(file);
    };
    const handleClearLogo = () => {
        setLogoPreview('');
        setLogoDataUri('');
        setRemoveLogo(true);
        if (logoInputRef.current)
            logoInputRef.current.value = '';
    };
    const handleFaviconSelect = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/') && !file.name.endsWith('.ico')) {
            toast.error('Please select an icon file (ICO, PNG, or SVG).');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            toast.error('Favicon size must be less than 2MB.');
            return;
        }
        const reader = new FileReader();
        reader.onload = (event: any) => {
            const result = event.target.result;
            setFaviconPreview(result);
            setFaviconDataUri(result);
            setRemoveFavicon(false);
        };
        reader.readAsDataURL(file);
    };
    const handleClearFavicon = () => {
        setFaviconPreview('');
        setFaviconDataUri('');
        setRemoveFavicon(true);
        if (faviconInputRef.current)
            faviconInputRef.current.value = '';
    };
    const handleSaveSettings = async (e: any) => {
        if (e)
            e.preventDefault();
        if (!name.trim()) {
            toast.error('Institution name is required.');
            return;
        }
        setSubmitting(true);
        const toastId = toast.loading('Uploading assets & updating settings...');
        try {
            const payload: any = {
                name: name.trim(),
                institution_type: institutionType.trim(),
                eiin_number: eiinNumber.trim() || null,
                currency: currency.trim().toUpperCase() || 'BDT',
                contact_phone: contactPhone.trim() || null,
                contact_email: contactEmail.trim() || null,
                address: address.trim() || null,
                map_url: mapUrl.trim() || null,
                motto: motto.trim() || null,
                mission: mission.trim() || null,
                vision: vision.trim() || null,
                history: history.trim() || null,
                facebook_url: facebookUrl.trim() || null,
                twitter_url: twitterUrl.trim() || null,
                instagram_url: instagramUrl.trim() || null,
                youtube_url: youtubeUrl.trim() || null,
                linkedin_url: linkedinUrl.trim() || null,
                theme_id: themeId ? Number(themeId) : null,
                default_language: String(defaultLanguage || 'en').trim().toLowerCase(),
                font_family: String(fontFamily || 'Inter').trim(),
                heading_font: String(headingFont || 'Inter').trim(),
                primary_color: primaryColor.trim() || '#1e40af',
                secondary_color: secondaryColor.trim() || '#0ea5e9',
                is_maintenance_mode: Boolean(isMaintenanceMode),
                maintenance_message: maintenanceMessage.trim(),
            };
            if (removeLogo) {
                payload.remove_logo = true;
                payload.logo = '';
            }
            else if (logoDataUri) {
                payload.logo = logoDataUri;
            }
            if (removeFavicon) {
                payload.remove_favicon = true;
                payload.favicon = '';
            }
            else if (faviconDataUri) {
                payload.favicon = faviconDataUri;
            }
            const res = await fetch(getApiEndpoint('admin-panel/settings'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to update website settings.');
            }
            toast.success(data.message || 'Website settings and assets updated successfully!', { id: toastId });
            if (typeof fetchWebsiteSettings === 'function') {
                fetchWebsiteSettings();
            }
            refreshSettings();
        }
        catch (err: any) {
            toast.error(err.message || 'Error updating settings', { id: toastId });
        }
        finally {
            setSubmitting(false);
        }
    };
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    return (<div className="w-full space-y-5">
      <div className="bg-surface border border-border rounded p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-fg tracking-tight">
              {t("Website Information & Campus Settings")}</h1>

          </div>
          <p className="text-xs text-fg-subtle mt-1">
            {t("Configure all public institutional metadata, branding, Cloudinary logo & favicon assets, default billing currency, and campus system maintenance.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href={tenantUrl('/admin-panel/zoom-settings')}
            className="px-3.5 py-2 rounded border border-border bg-surface hover:bg-surface-hover text-fg text-xs font-medium transition inline-flex items-center gap-1.5"
          >
            <FiVideo className="w-3.5 h-3.5 text-primary" />
            {t('Zoom Credentials')}
          </Link>
          <button type="button" onClick={handleSaveSettings} disabled={submitting} className="px-5 py-2 rounded bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition cursor-pointer disabled:opacity-60 flex items-center gap-1.5">
            {submitting ? 'Uploading & Updating...' : 'Save All Settings'}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-border pb-0 overflow-x-auto text-xs font-medium">
        {[
            { key: 'general', label: 'General & Identity' },
            { key: 'branding', label: 'Logo, Favicon & Theme' },
            { key: 'contact', label: 'Contact & Location' },
            { key: 'mission', label: 'Mission, Vision & History' },
            { key: 'social', label: 'Social Channels' },
            { key: 'system', label: 'System & Maintenance' },
        ].map((tab: any) => (<button key={tab.key} type="button" onClick={() => setActiveTab(tab.key)} className={`px-3.5 py-2.5 rounded-t text-xs font-medium transition cursor-pointer border-b-2 -mb-px whitespace-nowrap ${activeTab === tab.key
                ? 'border-border border-fg text-fg font-semibold bg-surface'
                : 'border-transparent text-fg-subtle hover:text-fg'}`}>
            {tab.label}
          </button>))}
      </div>

      <form onSubmit={handleSaveSettings} className="bg-surface border border-border rounded p-5 sm:p-6 space-y-6">

        {activeTab === 'general' && (<div className="space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("General Institution Identification & Defaults")}</h2>
              <p className="text-[11px] text-fg-subtle">{t("Core organizational names, accreditation codes, and operational transaction currency.")}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Institution Legal Name")}{" *"}</label>
                <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Institution Type")}{" *"}</label>
                <select value={institutionType} onChange={(e: any) => setInstitutionType(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary cursor-pointer">
                  <option value="School">{t("School")}</option>
                  <option value="High School">{t("High School")}</option>
                  <option value="College">{t("College")}</option>
                  <option value="Madrasah">{t("Madrasah")}</option>
                  <option value="Academy">{t("Academy")}</option>
                  <option value="University">{t("University")}</option>
                  <option value="Polytechnic Institute">{t("Polytechnic Institute")}</option>
                  <option value="Training Center">{t("Training Center")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("EIIN / Registration Code")}</label>
                <input type="text" value={eiinNumber} onChange={(e: any) => setEiinNumber(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary font-mono"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>{t("Default Operating Currency")}{" *"}</span>
                  <span className="text-[10px] text-primary lowercase font-medium">{t("Used for fees & salaries")}</span>
                </label>
                <select value={currency} onChange={(e: any) => setCurrency(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary cursor-pointer font-medium">
                  {CURRENCIES.map((c: any) => (<option key={c.code} value={c.code}>
                      {c.label}
                    </option>))}
                </select>
                <p className="text-[10px] text-fg-subtle mt-1">
                  {t("This currency is automatically used across student admission fees, monthly tuition invoices, fee receipts, payroll scales, and accounting statements.")}</p>
              </div>

              <div className="md:col-span-2 p-4 rounded bg-surface border border-border space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-fg">
                        {t("Compatible Online Payment Gateways for")}{' '}{selectedCleanCurrency}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-secondary text-secondary border border-secondary-border">
                        {compatibleGateways.length} {t("of")}{' '}{allGatewaysList.length} {t("Supported")}</span>
                    </div>
                    <p className="text-[11px] text-fg-subtle mt-0.5">
                      {t("Online payment accounts configured for this institution will only accept transactions if the gateway provider natively supports")}{' '}{selectedCleanCurrency}.
                    </p>
                  </div>
                  <Link href="configure-payments" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-light text-xs font-medium hover:bg-primary/90 transition shrink-0 self-start sm:self-auto cursor-pointer">
                    <FiSettings className="w-3.5 h-3.5"/>
                    <span>{t("Configure Gateways")}</span>
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 pt-1">
                  {compatibleGateways.map((gw: any) => (<div key={gw.code} className="p-2.5 rounded border border-secondary-border bg-secondary-soft flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-semibold text-fg truncate">
                          {gw.name}
                        </div>
                        <div className="text-[10px] text-fg-subtle uppercase tracking-wider mt-0.5">
                          {gw.category ? String(gw.category).replace(/_/g, ' ') : 'Gateway'}
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-1 text-[10px] font-medium text-secondary">
                        <span>✓</span>
                        <span>{t("Supports")}{' '}{selectedCleanCurrency}</span>
                      </div>
                    </div>))}
                </div>

                {incompatibleGateways.length > 0 && (<div className="pt-2 text-[11px] text-fg-subtle border-t border-border flex items-start gap-1.5">
                    <span className="font-semibold text-secondary shrink-0">{t("Incompatible Gateways")}{":"}</span>
                    <span>
                      {incompatibleGateways.map((g: any) => g.name).join(', ')} {t("do not support")}{' '}{selectedCleanCurrency}{". "}{t("If you intend to collect fees using these providers, consider choosing a supported operating currency or secondary multi-currency routing")}{"."}</span>
                  </div>)}
              </div>
            </div>
          </div>)}

        {activeTab === 'branding' && (<div className="space-y-6">
            <div className="border-b border-border pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                Brand Assets &amp; Appearance (Cloudinary Powered)
              </h2>
              <p className="text-[11px] text-fg-subtle">
                {t("Upload your official institution logo and browser tab favicon directly. Files are stored securely on Cloudinary CDN.")}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">

              <div className="p-4 bg-surface rounded border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-fg block">{t("Official Institution Logo")}</span>
                    <span className="text-[10px] text-fg-subtle">{t("Appears in header, navbar, report cards & invoices")}</span>
                  </div>
                  {logoPreview && (<button type="button" onClick={handleClearLogo} className="px-2 py-1 text-[11px] text-primary hover:text-primary hover:bg-primary-soft rounded transition font-medium cursor-pointer">
                      {t("Remove Logo")}</button>)}
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded border border-dashed border-border bg-surface flex items-center justify-center p-2 shrink-0 overflow-hidden">
                    {logoPreview ? (<img src={logoPreview} alt="Logo Preview" className="max-h-full max-w-full object-contain"/>) : (<div className="text-center text-fg-subtle">
                        <span className="text-[10px] block font-mono">{t("No Logo")}</span>
                      </div>)}
                  </div>

                  <div className="flex-1 space-y-2">
                    <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleLogoSelect} className="hidden"/>
                    <button type="button" onClick={() => logoInputRef.current?.click()} className="px-3.5 py-1.5 rounded bg-surface border border-border hover:border-primary text-fg text-xs font-medium transition cursor-pointer">
                      {logoPreview ? 'Replace Logo Image' : 'Select Logo Image'}
                    </button>
                    <p className="text-[10px] text-fg-subtle">
                      {t("Supports PNG, JPG, SVG, WEBP up to 5MB. Cloudinary CDN optimized.")}</p>
                    {logoDataUri && (<span className="inline-block text-[10px] text-secondary font-medium">
                        {"["}{t("Ready to upload")}{"]"}</span>)}
                  </div>
                </div>
              </div>

              <div className="p-4 bg-surface rounded border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-fg block">{t("Browser Tab Favicon")}</span>
                    <span className="text-[10px] text-fg-subtle">{t("Shown in browser tabs & mobile bookmarks")}</span>
                  </div>
                  {faviconPreview && (<button type="button" onClick={handleClearFavicon} className="px-2 py-1 text-[11px] text-primary hover:text-primary hover:bg-primary-soft rounded transition font-medium cursor-pointer">
                      {t("Remove Favicon")}</button>)}
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded border border-dashed border-border bg-surface flex items-center justify-center p-2 shrink-0 overflow-hidden">
                    {faviconPreview ? (<img src={faviconPreview} alt="Favicon Preview" className="max-h-full max-w-full object-contain"/>) : (<div className="text-center text-fg-subtle">
                        <span className="text-[9px] block font-mono">{t("No Icon")}</span>
                      </div>)}
                  </div>

                  <div className="flex-1 space-y-2">
                    <input ref={faviconInputRef} type="file" accept="image/x-icon,image/png,image/svg+xml,image/jpeg" onChange={handleFaviconSelect} className="hidden"/>
                    <button type="button" onClick={() => faviconInputRef.current?.click()} className="px-3.5 py-1.5 rounded bg-surface border border-border hover:border-primary text-fg text-xs font-medium transition cursor-pointer">
                      {faviconPreview ? 'Replace Favicon' : 'Select Favicon'}
                    </button>
                    <p className="text-[10px] text-fg-subtle">
                      Square ratio recommended (32x32 or 64x64, ICO/PNG).
                    </p>
                    {faviconDataUri && (<span className="inline-block text-[10px] text-secondary font-medium">
                        {"["}{t("Ready to upload")}{"]"}</span>)}
                  </div>
                </div>
              </div>

            </div>

            <div className="pt-2 border-t border-border">
              <span className="text-xs font-bold uppercase tracking-wider text-fg block mb-3">
                {t("Color Palette & Accents")}</span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                    {t("Website Theme")}</label>
                  <select value={themeId} onChange={(e: any) => setThemeId(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary cursor-pointer">
                    <option value="">{t("Default Website Theme")}</option>
                    {availableThemes.map((thm: any) => (
                      <option key={thm.id} value={String(thm.id)}>
                        {thm.name}{thm.is_default_theme ? ' (Default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                    {t("Primary Accent Color")}</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={primaryColor} onChange={(e: any) => setPrimaryColor(e.target.value)} className="w-9 h-9 p-0.5 rounded border border-border cursor-pointer bg-surface"/>
                    <input type="text" value={primaryColor} onChange={(e: any) => setPrimaryColor(e.target.value)} className="flex-1 px-3 py-2 rounded bg-surface border border-border text-fg font-mono text-xs outline-none focus:border-primary"/>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                    {t("Secondary Highlight Color")}</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={secondaryColor} onChange={(e: any) => setSecondaryColor(e.target.value)} className="w-9 h-9 p-0.5 rounded border border-border cursor-pointer bg-surface"/>
                    <input type="text" value={secondaryColor} onChange={(e: any) => setSecondaryColor(e.target.value)} className="flex-1 px-3 py-2 rounded bg-surface border border-border text-fg font-mono text-xs outline-none focus:border-primary"/>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs mt-4">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                    {t("Default Website Language")}</label>
                  <select value={defaultLanguage} onChange={(e: any) => setDefaultLanguage(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary cursor-pointer">
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name} ({lang.nativeLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                    {t("Body Font Family")}</label>
                  <select value={fontFamily} onChange={(e: any) => setFontFamily(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary cursor-pointer">
                    {WEBSITE_FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                    {t("Heading Font Family")}</label>
                  <select value={headingFont} onChange={(e: any) => setHeadingFont(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary cursor-pointer">
                    {WEBSITE_FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="p-3 bg-surface rounded border border-border space-y-2">
              <span className="text-[10px] font-semibold uppercase text-fg-subtle block">{t("Recommended Color Presets")}</span>
              <div className="flex flex-wrap gap-2">
                {[
                { name: 'Royal Navy', pri: '#1e40af', sec: '#0ea5e9' },
                { name: 'Emerald Scholar', pri: '#047857', sec: '#10b981' },
                { name: 'Crimson Heritage', pri: '#b91c1c', sec: '#f87171' },
                { name: 'Indigo Modern', pri: '#4338ca', sec: '#818cf8' },
                { name: 'Deep Amethyst', pri: '#6d28d9', sec: '#a78bfa' },
            ].map((preset: any) => (<button key={preset.name} type="button" onClick={() => {
                    setPrimaryColor(preset.pri);
                    setSecondaryColor(preset.sec);
                }} className="px-2.5 py-1 rounded text-[11px] border border-border hover:bg-surface hover:bg-surface-hover flex items-center gap-1.5 transition cursor-pointer">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: preset.pri }}></span>
                    <span className="text-fg-muted font-medium">{preset.name}</span>
                  </button>))}
              </div>
            </div>
          </div>)}

        {activeTab === 'contact' && (<div className="space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Contact & Physical Location Details")}</h2>
              <p className="text-[11px] text-fg-subtle">{t("Official email, telephone numbers, campus address, and Google map embed link.")}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Primary Contact Telephone")}</label>
                <input type="text" value={contactPhone} onChange={(e: any) => setContactPhone(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Official Inquiries Email")}</label>
                <input type="email" value={contactEmail} onChange={(e: any) => setContactEmail(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Physical Campus Postal Address")}</label>
                <textarea rows={2} value={address} onChange={(e: any) => setAddress(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Google Maps Embed URL")}</label>
                <input type="url" value={mapUrl} onChange={(e: any) => setMapUrl(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>
            </div>
          </div>)}

        {activeTab === 'mission' && (<div className="space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Institutional Philosophy & Historical Background")}</h2>
              <p className="text-[11px] text-fg-subtle">{t("Appears on the About Us page, prospectus, and institutional showcases.")}</p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Official Motto / Tagline")}</label>
                <input type="text" value={motto} onChange={(e: any) => setMotto(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Mission Statement")}</label>
                <textarea rows={3} value={mission} onChange={(e: any) => setMission(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Vision Statement")}</label>
                <textarea rows={3} value={vision} onChange={(e: any) => setVision(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Campus Brief History")}</label>
                <textarea rows={3} value={history} onChange={(e: any) => setHistory(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>
            </div>
          </div>)}

        {activeTab === 'social' && (<div className="space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Social Media Channels")}</h2>
              <p className="text-[11px] text-fg-subtle">{t("Public profile links shown in footer and header navigation.")}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Facebook Page URL")}</label>
                <input type="url" value={facebookUrl} onChange={(e: any) => setFacebookUrl(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Twitter / X Profile URL")}</label>
                <input type="url" value={twitterUrl} onChange={(e: any) => setTwitterUrl(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("Instagram Profile URL")}</label>
                <input type="url" value={instagramUrl} onChange={(e: any) => setInstagramUrl(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("YouTube Channel URL")}</label>
                <input type="url" value={youtubeUrl} onChange={(e: any) => setYoutubeUrl(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider mb-1">
                  {t("LinkedIn Profile URL")}</label>
                <input type="url" value={linkedinUrl} onChange={(e: any) => setLinkedinUrl(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary"/>
              </div>
            </div>
          </div>)}

        {activeTab === 'system' && (<div className="space-y-5">
            <div className="border-b border-border pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Operations & Maintenance Status")}</h2>
              <p className="text-[11px] text-fg-subtle">
                {t("Control campus website availability, active service mode, and visitor notices during upgrades.")}</p>
            </div>

            <div className="p-4 bg-surface rounded border border-border flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-fg block">
                    {t("Campus Portal Maintenance Mode")}</span>
                  <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${isMaintenanceMode
                ? 'bg-secondary-soft text-secondary border border-secondary-border'
                : 'bg-secondary-soft text-secondary border border-secondary-border'}`}>
                    {isMaintenanceMode ? 'Maintenance Active' : 'Live & Operational'}
                  </span>
                </div>
                <p className="text-[11px] text-fg-subtle max-w-xl leading-relaxed">
                  {t("When enabled, all public web pages (home, admissions, news, facilities) show an elegant maintenance screen. Admin, teachers, officers, and students can still securely login and access panel workstations.")}</p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input type="checkbox" checked={isMaintenanceMode} onChange={(e: any) => setIsMaintenanceMode(e.target.checked)} className="sr-only peer"/>
                <div className="w-11 h-6 bg-surface-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-light after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-light after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-secondary"></div>
              </label>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block text-[11px] font-semibold text-fg-muted uppercase tracking-wider">
                {t("Public Maintenance Notice Message")}</label>
              <textarea rows={3} value={maintenanceMessage} onChange={(e: any) => setMaintenanceMessage(e.target.value)} className="w-full px-3 py-2 rounded bg-surface border border-border text-fg outline-none focus:border-primary leading-relaxed"/>
              <p className="text-[10px] text-fg-subtle">
                {t("This announcement will be displayed prominently to public visitors on the maintenance screen.")}</p>
            </div>

            {isMaintenanceMode && (<div className="p-4 bg-secondary-soft border border-secondary-border rounded space-y-2">
                <div className="text-secondary font-semibold text-xs">
                  {t("Preview of Public Visitor Screen")}</div>
                <div className="p-4 bg-surface border border-secondary-border rounded space-y-2">
                  <div className="flex items-center gap-2.5">
                    {logoPreview && (<img src={logoPreview} alt="Logo" className="w-6 h-6 object-contain"/>)}
                    <span className="font-bold text-fg text-xs">{name || 'Your Institution'}</span>
                  </div>
                  <p className="text-xs text-fg-muted italic">
                    &ldquo;{maintenanceMessage}&rdquo;</p>
                  <span className="text-[10px] text-fg-subtle block">
                    {t("Campus Helplines")}{":"}{' '}{contactPhone || 'Available'} • {contactEmail || 'Support Available'}
                  </span>
                </div>
              </div>)}
          </div>)}

        <div className="pt-4 border-t border-border flex items-center justify-between">
          <Link href={domain ? `/${domain}/admin-panel` : '/admin-panel'} className="text-xs text-fg-subtle hover:text-fg">
            {"← "}{t("Return to Dashboard")}</Link>

          <button type="submit" disabled={submitting} className="px-5 py-2 rounded bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition cursor-pointer disabled:opacity-60 flex items-center gap-1.5">
            {submitting ? 'Uploading & Updating...' : 'Save All Settings Changes →'}
          </button>
        </div>

      </form>
    </div>);
}
