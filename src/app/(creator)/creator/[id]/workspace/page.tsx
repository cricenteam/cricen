'use client';
import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useCreator } from '../layout';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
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
const INSTITUTION_TYPES = [
    { value: 'school', label: 'School' },
    { value: 'university', label: 'University' },
    { value: 'high-school', label: 'High School' },
    { value: 'college', label: 'College' },
    { value: 'coaching academy', label: 'Coaching Academy' },
    { value: 'private isntitution', label: 'Private Institution' },
];
const PRESET_COLORS = [
    { name: 'Navy Blue', hex: '#1e40af' },
    { name: 'Indigo Accent', hex: '#4f46e5' },
    { name: 'Emerald Scholar', hex: '#059669' },
    { name: 'Crimson Pride', hex: '#be123c' },
    { name: 'Deep Violet', hex: '#7c3aed' },
    { name: 'Slate Modern', hex: '#0f172a' },
];
function WorkspaceContent() {
  const { t: __t } = useTranslation('common');
    const { creatorId, creator, websites = [], subscriptions = [], activeSubscription, activeSubscriptions = [], stats = {}, refetch, } = useCreator();
    const searchParams = useSearchParams();
    const setupParam = searchParams.get('setup');
    const targetSubParam = searchParams.get('subscriptionId');
    const [baseDomain, setBaseDomain] = useState<any>(typeof window !== 'undefined' && window.location?.host ? window.location.host : 'localhost:3000');
    const activeSubs = activeSubscriptions.length > 0
        ? activeSubscriptions
        : subscriptions.filter((s: any) => s.is_active === true);
    const hasAvailableSlot = activeSubs.some((s: any) => {
        const allowed = Number(s.websitesAllowed ?? s.max_websites ?? 1);
        const used = Number(s.websitesUsed ?? s.websites_count ?? 0);
        return used < allowed;
    });
    const [showCreateModal, setShowCreateModal] = useState<any>(false);
    const [selectedSubscriptionId, setSelectedSubscriptionId] = useState<any>(targetSubParam || '');
    const [name, setName] = useState<any>('');
    const [contactNumber, setContactNumber] = useState<any>(creator?.phone || '');
    const [mail, setMail] = useState<any>(creator?.email || '');
    const [institutionType, setInstitutionType] = useState<any>('school');
    const [eeinNumber, setEeinNumber] = useState<any>('');
    const [currency, setCurrency] = useState<any>('BDT');
    const [customDomain, setCustomDomain] = useState<any>('');
    const [address, setAddress] = useState<any>('');
    const [tagline, setTagline] = useState<any>('');
    const [primaryColor, setPrimaryColor] = useState<any>('#1e40af');
    const [secondaryColor, setSecondaryColor] = useState<any>('#0ea5e9');
    const [isMaintenanceMode, setIsMaintenanceMode] = useState<any>(false);
    const [logoPreview, setLogoPreview] = useState<any>('');
    const [logoDataUri, setLogoDataUri] = useState<any>('');
    const createLogoInputRef = useRef<any>(null);
    const [faviconPreview, setFaviconPreview] = useState<any>('');
    const [faviconDataUri, setFaviconDataUri] = useState<any>('');
    const createFaviconInputRef = useRef<any>(null);
    const [domainTouched, setDomainTouched] = useState<any>(false);
    const [domainStatus, setDomainStatus] = useState<any>({ state: 'idle', message: '' });
    const [creating, setCreating] = useState<any>(false);
    const [createError, setCreateError] = useState<any>('');
    const [createSuccess, setCreateSuccess] = useState<any>('');
    useEffect(() => {
        if (activeSubs.length > 0 && !selectedSubscriptionId) {
            const preferred = activeSubs.find((s: any) => {
                const allowed = Number(s.websitesAllowed ?? s.max_websites ?? 1);
                const used = Number(s.websitesUsed ?? s.websites_count ?? 0);
                return allowed - used > 0;
            });
            if (preferred)
                setSelectedSubscriptionId(String(preferred.id));
            else
                setSelectedSubscriptionId(String(activeSubs[0].id));
        }
    }, [activeSubs, selectedSubscriptionId]);
    const [editingWebsite, setEditingWebsite] = useState<any>(null);
    const [editName, setEditName] = useState<any>('');
    const [editContactNumber, setEditContactNumber] = useState<any>('');
    const [editMail, setEditMail] = useState<any>('');
    const [editInstitutionType, setEditInstitutionType] = useState<any>('school');
    const [editEeinNumber, setEditEeinNumber] = useState<any>('');
    const [editCurrency, setEditCurrency] = useState<any>('BDT');
    const [editCustomDomain, setEditCustomDomain] = useState<any>('');
    const [editAddress, setEditAddress] = useState<any>('');
    const [editPrimaryColor, setEditPrimaryColor] = useState<any>('#1e40af');
    const [editSecondaryColor, setEditSecondaryColor] = useState<any>('#0ea5e9');
    const [editIsPublished, setEditIsPublished] = useState<any>(true);
    const [editIsMaintenanceMode, setEditIsMaintenanceMode] = useState<any>(false);
    const [editLogoPreview, setEditLogoPreview] = useState<any>('');
    const [editLogoDataUri, setEditLogoDataUri] = useState<any>('');
    const [editRemoveLogo, setEditRemoveLogo] = useState<any>(false);
    const editLogoInputRef = useRef<any>(null);
    const [editFaviconPreview, setEditFaviconPreview] = useState<any>('');
    const [editFaviconDataUri, setEditFaviconDataUri] = useState<any>('');
    const [editRemoveFavicon, setEditRemoveFavicon] = useState<any>(false);
    const editFaviconInputRef = useRef<any>(null);
    const [editDomainStatus, setEditDomainStatus] = useState<any>({ state: 'idle', message: '' });
    const [updating, setUpdating] = useState<any>(false);
    const [updateMsg, setUpdateMsg] = useState<any>('');
    const [updateErr, setUpdateErr] = useState<any>('');
    const [deletingId, setDeletingId] = useState<any>(null);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleteBanner, setDeleteBanner] = useState<any>(null);
    const [copiedSubdomain, setCopiedSubdomain] = useState<any>(null);
    useEffect(() => {
        async function fetchConfig() {
            try {
                const res = await fetch(`/api/creator/websites?creatorId=${creatorId}`);
                const data = await res.json();
                if (data.baseDomain) {
                    setBaseDomain(data.baseDomain);
                }
            }
            catch (err: any) {
                console.error('Error fetching websites config:', err);
            }
        }
        if (creatorId) {
            fetchConfig();
        }
    }, [creatorId]);
    useEffect(() => {
        if (setupParam === 'true' && hasAvailableSlot) {
            const timer = setTimeout(() => setShowCreateModal(true), 0);
            return () => clearTimeout(timer);
        }
    }, [setupParam, hasAvailableSlot]);
    useEffect(() => {
        if (!showCreateModal)
            return;
        const clean = customDomain.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
        if (!clean) {
            setDomainStatus({ state: 'idle', message: '' });
            return;
        }
        if (clean.length < 3) {
            setDomainStatus({
                state: 'invalid',
                message: 'Domain must be at least 3 characters.',
            });
            return;
        }
        if (clean.startsWith('-') || clean.endsWith('-')) {
            setDomainStatus({
                state: 'invalid',
                message: 'Domain cannot start or end with a hyphen.',
            });
            return;
        }
        setDomainStatus({ state: 'checking', message: 'Checking availability...' });
        const timeout = setTimeout(async () => {
            try {
                const res = await fetch(`/api/creator/websites/check-domain?domain=${encodeURIComponent(clean)}`);
                const json = await res.json();
                if (json.available) {
                    setDomainStatus({
                        state: 'available',
                        fullDomain: json.fullDomain || `${clean}.${baseDomain}`,
                        message: `Available! ${json.fullDomain || `${clean}.${baseDomain}`}`,
                    });
                }
                else {
                    setDomainStatus({
                        state: 'taken',
                        fullDomain: json.fullDomain || `${clean}.${baseDomain}`,
                        message: json.error || 'This domain prefix is already in use.',
                    });
                }
            }
            catch {
                setDomainStatus({
                    state: 'error',
                    message: 'Network error checking domain availability.',
                });
            }
        }, 220);
        return () => clearTimeout(timeout);
    }, [customDomain, showCreateModal, baseDomain]);
    useEffect(() => {
        if (!editingWebsite)
            return;
        const clean = editCustomDomain.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
        if (!clean) {
            setEditDomainStatus({ state: 'idle', message: '' });
            return;
        }
        if (clean.length < 3) {
            setEditDomainStatus({ state: 'invalid', message: 'Must be at least 3 characters.' });
            return;
        }
        setEditDomainStatus({ state: 'checking', message: 'Checking availability...' });
        const timeout = setTimeout(async () => {
            try {
                const res = await fetch(`/api/creator/websites/check-domain?domain=${encodeURIComponent(clean)}&websiteId=${editingWebsite.id}`);
                const json = await res.json();
                if (json.available) {
                    setEditDomainStatus({
                        state: 'available',
                        fullDomain: json.fullDomain || `${clean}.${baseDomain}`,
                        message: `Available! ${json.fullDomain || `${clean}.${baseDomain}`}`,
                    });
                }
                else {
                    setEditDomainStatus({
                        state: 'taken',
                        fullDomain: json.fullDomain || `${clean}.${baseDomain}`,
                        message: json.error || 'This domain is already registered.',
                    });
                }
            }
            catch {
                setEditDomainStatus({ state: 'error', message: 'Error checking domain.' });
            }
        }, 220);
        return () => clearTimeout(timeout);
    }, [editCustomDomain, editingWebsite, baseDomain]);
    const maxWebsites = stats?.maxWebsites ?? activeSubs.reduce((sum: number, s: any) => sum + Number(s.websitesAllowed ?? s.max_websites ?? 1), 0);
    const hasActivePackage = activeSubs.length > 0;
    const handleNameChange = (val: any) => {
        setName(val);
        if (!domainTouched) {
            const generated = val
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9\s-]/g, '')
                .replace(/\s+/g, '-')
                .replace(/-+/g, '-')
                .slice(0, 32);
            setCustomDomain(generated);
        }
    };
    const handleOpenEdit = (w: any) => {
        setEditingWebsite(w);
        setEditName(w.name || '');
        let domainPrefix = w.slug || w.subdomain || '';
        if (domainPrefix.includes('.')) {
            domainPrefix = domainPrefix.split('.')[0];
        }
        setEditCustomDomain(domainPrefix);
        setEditContactNumber(w.contact_phone || '');
        setEditMail(w.contact_email || '');
        const normType = (w.institution_type || 'school').toLowerCase();
        const matchedType = INSTITUTION_TYPES.find((t: any) => t.value === normType || t.label.toLowerCase() === normType);
        setEditInstitutionType(matchedType ? matchedType.value : 'school');
        setEditEeinNumber(w.eiin_number || '');
        setEditCurrency(w.currency || 'BDT');
        setEditAddress(w.address || '');
        setEditPrimaryColor(w.primary_color || '#1e40af');
        setEditSecondaryColor(w.secondary_color || '#0ea5e9');
        setEditIsPublished(w.status === 'active' && !w.is_maintenance_mode);
        setEditIsMaintenanceMode(Boolean(w.is_maintenance_mode));
        setEditLogoPreview(w.logo || '');
        setEditLogoDataUri('');
        setEditRemoveLogo(false);
        setEditFaviconPreview(w.favicon || '');
        setEditFaviconDataUri('');
        setEditRemoveFavicon(false);
        setUpdateMsg('');
        setUpdateErr('');
        setEditDomainStatus({ state: 'available', message: 'Current active domain' });
    };
    const handleCopyUrl = (url: any, id: any) => {
        if (navigator?.clipboard) {
            navigator.clipboard.writeText(url);
            setCopiedSubdomain(id);
            setTimeout(() => setCopiedSubdomain(null), 2000);
        }
    };
    const handleCreateWebsite = async (e: any) => {
        e.preventDefault();
        setCreating(true);
        setCreateError('');
        setCreateSuccess('');
        if (activeSubs.length === 0) {
            setCreateError('An active package subscription is required to create a website. Please purchase a package first.');
            setCreating(false);
            return;
        }
        if (!selectedSubscriptionId) {
            setCreateError('Please select a subscription package for this website.');
            setCreating(false);
            return;
        }
        const chosenSub = activeSubs.find((s: any) => String(s.id) === String(selectedSubscriptionId));
        if (chosenSub) {
            const allowed = Number(chosenSub.websitesAllowed ?? chosenSub.max_websites ?? 1);
            const used = Number(chosenSub.websitesUsed ?? chosenSub.websites_count ?? 0);
            if (used >= allowed) {
                setCreateError(`Your subscription for "${chosenSub.package_name}" allows up to ${allowed} website(s). You have already created ${used} website(s) for this subscription.`);
                setCreating(false);
                return;
            }
        }
        const cleanDomain = customDomain.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
        if (!cleanDomain || cleanDomain.length < 3) {
            setCreateError('Custom domain is required and must be at least 3 characters.');
            setCreating(false);
            return;
        }
        if (domainStatus.state === 'taken' || domainStatus.state === 'invalid') {
            setCreateError(domainStatus.message || 'Please choose an available custom domain.');
            setCreating(false);
            return;
        }
        try {
            const res = await fetch('/api/creator/websites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_website',
                    creatorId: Number(creatorId),
                    subscriptionId: Number(selectedSubscriptionId),
                    name: name.trim(),
                    contactNumber: contactNumber.trim(),
                    contactPhone: contactNumber.trim(),
                    mail: mail.trim(),
                    contactEmail: mail.trim(),
                    institutionType: institutionType,
                    institution_type: institutionType,
                    eeinNumber: eeinNumber.trim(),
                    eiinNumber: eeinNumber.trim(),
                    currency: currency,
                    customDomain: cleanDomain,
                    subdomain: cleanDomain,
                    address: address.trim(),
                    tagline: tagline.trim(),
                    primaryColor: primaryColor,
                    secondaryColor: secondaryColor,
                    is_maintenance_mode: isMaintenanceMode,
                    logo: logoDataUri || null,
                    favicon: faviconDataUri || null,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setCreateSuccess(`Website "${name}" created successfully!`);
                if (refetch)
                    await refetch();
                setTimeout(() => {
                    setShowCreateModal(false);
                    setCreateSuccess('');
                    setName('');
                    setCustomDomain('');
                    setDomainTouched(false);
                    setEeinNumber('');
                    setCurrency('BDT');
                    setAddress('');
                    setTagline('');
                    setPrimaryColor('#1e40af');
                    setSecondaryColor('#0ea5e9');
                    setIsMaintenanceMode(false);
                    setLogoPreview('');
                    setLogoDataUri('');
                    setFaviconPreview('');
                    setFaviconDataUri('');
                    if (createLogoInputRef.current)
                        createLogoInputRef.current.value = '';
                    if (createFaviconInputRef.current)
                        createFaviconInputRef.current.value = '';
                }, 1200);
            }
            else {
                setCreateError(data.error || 'Failed to create website.');
            }
        }
        catch {
            setCreateError('Network error while creating website.');
        }
        finally {
            setCreating(false);
        }
    };
    const handleSaveWebsite = async (e: any) => {
        e.preventDefault();
        if (!editingWebsite)
            return;
        setUpdating(true);
        setUpdateMsg('');
        setUpdateErr('');
        const cleanDomain = editCustomDomain.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
        if (!cleanDomain || cleanDomain.length < 3) {
            setUpdateErr('Custom domain prefix must be at least 3 characters.');
            setUpdating(false);
            return;
        }
        if (editDomainStatus.state === 'taken' || editDomainStatus.state === 'invalid') {
            setUpdateErr(editDomainStatus.message || 'Custom domain is invalid or already taken.');
            setUpdating(false);
            return;
        }
        try {
            const res = await fetch('/api/creator/websites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_website',
                    id: editingWebsite.id,
                    creatorId: Number(creatorId),
                    name: editName.trim(),
                    contact_phone: editContactNumber.trim(),
                    contact_email: editMail.trim(),
                    institution_type: editInstitutionType,
                    eiin_number: editEeinNumber.trim(),
                    currency: editCurrency,
                    custom_domain: cleanDomain,
                    subdomain: cleanDomain,
                    address: editAddress.trim(),
                    primary_color: editPrimaryColor,
                    secondary_color: editSecondaryColor,
                    is_published: editIsPublished,
                    is_maintenance_mode: editIsMaintenanceMode,
                    ...(editRemoveLogo ? { remove_logo: true, logo: '' } : editLogoDataUri ? { logo: editLogoDataUri } : {}),
                    ...(editRemoveFavicon ? { remove_favicon: true, favicon: '' } : editFaviconDataUri ? { favicon: editFaviconDataUri } : {}),
                }),
            });
            const json = await res.json();
            if (json.success) {
                setUpdateMsg('Website updated successfully.');
                if (refetch)
                    await refetch();
                setTimeout(() => {
                    setEditingWebsite(null);
                    setUpdateMsg('');
                }, 1000);
            }
            else {
                setUpdateErr(json.error || 'Failed to update website.');
            }
        }
        catch {
            setUpdateErr('Network error updating website.');
        }
        finally {
            setUpdating(false);
        }
    };
    const handleDeleteWebsite = (websiteId: any, websiteName: any) => {
        setDeleteBanner(null);
        setDeleteTarget({ id: websiteId, name: websiteName });
    };
    const confirmDeleteWebsite = async () => {
        if (!deleteTarget)
            return;
        const targetId = deleteTarget.id;
        const targetName = deleteTarget.name;
        setDeletingId(targetId);
        setDeleteBanner(null);
        try {
            const res = await fetch('/api/creator/websites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'delete_website',
                    id: targetId,
                    creatorId: Number(creatorId),
                }),
            });
            const json = await res.json();
            if (json.success) {
                setDeleteTarget(null);
                setDeleteBanner({
                    type: 'success',
                    text: json.message || `Website "${targetName}" has been scheduled for permanent deletion in 30 days.`
                });
                if (refetch)
                    await refetch();
            }
            else {
                setDeleteBanner({
                    type: 'error',
                    text: json.error || 'Failed to schedule website deletion'
                });
            }
        }
        catch {
            setDeleteBanner({
                type: 'error',
                text: 'Network error scheduling website deletion.'
            });
        }
        finally {
            setDeletingId(null);
        }
    };
    const handleCancelDeleteWebsite = async (websiteId: any, websiteName: any) => {
        setDeletingId(websiteId);
        setDeleteBanner(null);
        try {
            const res = await fetch('/api/creator/websites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'cancel_delete_website',
                    id: websiteId,
                    creatorId: Number(creatorId),
                }),
            });
            const json = await res.json();
            if (json.success) {
                setDeleteBanner({
                    type: 'success',
                    text: json.message || `Scheduled deletion cancelled for "${websiteName}".`,
                });
                if (refetch)
                    await refetch();
            }
            else {
                setDeleteBanner({ type: 'error', text: json.error || 'Failed to cancel scheduled deletion.' });
            }
        }
        catch {
            setDeleteBanner({ type: 'error', text: 'Network error cancelling deletion.' });
        }
        finally {
            setDeletingId(null);
        }
    };
    return (<div className="w-full space-y-5 text-xs text-fg">
      <div className="magic-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 magic-grid-bg">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="magic-pill font-mono tabular-nums text-[11px]">
              {websites.length} {__t("of")}{' '}{maxWebsites} {__t("Websites Provisioned")}
            </span>
          </div>
          <h1 className="text-lg font-bold text-fg tracking-tight">
            {__t("Websites & Educational Campuses")}</h1>
          <p className="text-fg-muted text-xs mt-0.5 max-w-2xl">
            {__t("Create, launch, and manage custom branded educational institutions with live subdomain routing, EIIN registry, and multi-tenant portals.")}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {hasAvailableSlot ? (
            <Link href={`/creator/${creatorId}/workspace/new`} className="magic-btn-primary text-xs cursor-pointer">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/>
              </svg>
              {__t("Create Website")}</Link>
          ) : (
            <Link href="/packages" className="magic-btn-primary text-xs">
              {hasActivePackage ? 'Upgrade / Buy Package' : 'Purchase Package'}
            </Link>
          )}
          <Link href={`/creator/${creatorId}/subscription`} className="magic-btn-secondary text-xs">
            {__t("Subscription Details")}</Link>
        </div>
      </div>

      {activeSubs.length > 0 ? (<div className="magic-card p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-fg tabular-nums">
                Purchased Subscriptions & Quotas ({activeSubs.length})
              </h2>
              <p className="text-[11px] text-fg-muted">
                {__t("Websites can be created under each active package tier according to its provisioned website limits.")}</p>
            </div>
            <Link href={`/creator/${creatorId}/subscription`} className="text-xs text-primary hover:underline font-semibold">
              {__t("View All Subscriptions")}{" →"}</Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeSubs.map((sub: any) => {
                const allowed = Number(sub.websitesAllowed ?? sub.max_websites ?? 1);
                const used = Number(sub.websitesUsed ?? sub.websites_count ?? 0);
                const remaining = Math.max(0, allowed - used);
                const isFull = remaining <= 0;
                return (<div key={sub.id} className={`border rounded-xl p-4 space-y-2.5 transition-all ${String(selectedSubscriptionId) === String(sub.id)
                        ? 'border-primary-border ring-2 ring-primary/20 bg-primary-soft'
                        : 'border-border hover:border-border-hover bg-surface-muted'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-fg text-xs">{sub.package_name}</span>
                        <span className="magic-pill magic-pill-secondary !text-[9px] !py-0.5 uppercase">
                          {__t("Active")}</span>
                      </div>
                      <span className="text-[10px] text-fg-muted capitalize">
                        {sub.billing_interval || 'monthly'} {__t("tier")}</span>
                    </div>

                    <span className="text-[11px] font-mono tabular-nums font-bold text-fg">
                      {used} / {allowed} {__t("Sites")}</span>
                  </div>

                  <div className="w-full bg-border rounded-full h-1.5 overflow-hidden">
                    <div className={`h-1.5 rounded-full transition-all duration-300 ${isFull ? 'bg-primary' : 'bg-secondary'}`} style={{ width: `${Math.min(100, Math.round((used / allowed) * 100))}%` }}/>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10px] text-fg-muted pt-0.5 tabular-nums">
                    <div>{__t("Teachers")}{":"}{' '}<strong className="text-fg">{sub.max_teachers ? `${sub.max_teachers} Max` : 'Unlimited'}</strong></div>
                    <div>{__t("Students")}{":"}{' '}<strong className="text-fg">{sub.max_students ? `${sub.max_students} Max` : 'Unlimited'}</strong></div>
                  </div>

                  <div className="pt-1">
                    {!isFull ? (<Link href={`/creator/${creatorId}/workspace/new?subscriptionId=${sub.id}`} className="magic-btn-primary w-full !py-1.5 !text-xs cursor-pointer">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/>
                        </svg>
                        {__t("Create Website for this Plan")}</Link>) : (<div className="w-full py-1.5 px-3 rounded-md bg-surface border border-border text-fg-subtle font-medium text-xs text-center tabular-nums">
                        Quota Reached ({allowed}/{allowed})
                      </div>)}
                  </div>
                </div>);
            })}
          </div>
        </div>) : (<div className="bg-primary-soft border border-primary-border rounded-xl p-4 text-primary flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-xs">{__t("No Active Subscription Package Found")}</h3>
            <p className="text-[11px] text-fg-muted mt-0.5">
              {__t("You need an active subscription package to launch and host educational websites.")}</p>
          </div>
          <Link href="/packages" className="magic-btn-primary text-xs whitespace-nowrap">
            {__t("Browse Packages")}{" →"}</Link>
        </div>)}

      <div className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-fg tabular-nums">
              Provisioned Websites ({websites.length})
            </h2>
            <p className="text-[11px] text-fg-muted">
              {__t("Direct access links, live institutional subdomains, and management portals.")}</p>
          </div>
          {hasAvailableSlot && (
            <Link href={`/creator/${creatorId}/workspace/new`} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              {"+ "}{__t("New Website")}</Link>
          )}
        </div>

        {deleteBanner && !deleteTarget && (<div className={`p-3 rounded-lg border text-xs flex items-center justify-between ${deleteBanner.type === 'success'
                ? 'bg-secondary-soft border-secondary-border text-secondary'
                : 'bg-primary-soft border-primary-border text-primary'}`}>
            <span>{deleteBanner.text}</span>
            <button type="button" onClick={() => setDeleteBanner(null)} className="text-fg-muted hover:text-fg font-bold ml-2 cursor-pointer">
              ✕
            </button>
          </div>)}

        {websites.length === 0 ? (<div className="py-12 px-4 text-center border-2 border-dashed border-border rounded-xl bg-surface-muted magic-dot-bg space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary-soft text-primary border border-primary-border flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
              </svg>
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-fg">
                {hasAvailableSlot ? 'No Websites Created Yet' : 'No Active Package Subscription'}
              </h3>
              <p className="text-fg-muted text-xs max-w-sm mx-auto">
                {hasAvailableSlot
                    ? 'Launch your educational institution with instant domain routing, student portals, and notice boards.'
                    : 'Purchase a paid subscription package first to provision your educational website.'}
              </p>
            </div>
            <div className="pt-2">
              {hasAvailableSlot ? (
                <Link href={`/creator/${creatorId}/workspace/new`} className="magic-btn-primary text-xs cursor-pointer">
                  {__t("Create First Website")}</Link>
              ) : (
                <Link href="/packages" className="magic-btn-primary text-xs">
                  {__t("Browse Packages")}</Link>
              )}
            </div>
          </div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-bold tracking-wider">
                  <th className="pb-3 px-2">{__t("Institution / Name")}</th>
                  <th className="pb-3 px-2">{__t("Type")}</th>
                  <th className="pb-3 px-2">{__t("EIIN No.")}</th>
                  <th className="pb-3 px-2">{__t("Domain & Link")}</th>
                  <th className="pb-3 px-2">{__t("Contact & Address")}</th>
                  <th className="pb-3 px-2">{__t("Status")}</th>
                  <th className="pb-3 px-2 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-fg-muted">
                {websites.map((w: any) => {
                const rawSub = (w.subdomain || w.slug || '').toLowerCase();
                const cleanSub = rawSub.includes('.') ? rawSub.split('.')[0] : rawSub;
                const fullDomainDisplay = `${cleanSub}.${baseDomain}`;
                const manageUrl = `/creator/${creatorId}/workspace/${cleanSub}`;
                const isDevHost = baseDomain.includes('localhost') || baseDomain.includes('127.0.0.1') || /^\d+\.\d+\.\d+\.\d+/.test(baseDomain) || baseDomain.includes(':');
                const tenantProto = isDevHost ? 'http' : 'https';
                const liveUrl = w.custom_domain && w.custom_domain_verified
                    ? `https://${w.custom_domain}`
                    : `${tenantProto}://${fullDomainDisplay}`;
                return (<tr key={w.id} className="hover:bg-surface-hover transition-colors">
                      <td className="py-3 px-2">
                        <Link href={manageUrl} className="font-semibold text-fg text-xs flex items-center gap-1.5 hover:text-primary">
                          <div className="flex items-center -space-x-1 flex-shrink-0" title={`Primary: ${w.primary_color || '#1e40af'} | Secondary: ${w.secondary_color || '#0ea5e9'}`}>
                            <span className="w-2.5 h-2.5 rounded-full border border-surface inline-block flex-shrink-0" style={{ backgroundColor: w.primary_color || '#1e40af' }}/>
                            <span className="w-2.5 h-2.5 rounded-full border border-surface inline-block flex-shrink-0" style={{ backgroundColor: w.secondary_color || '#0ea5e9' }}/>
                          </div>
                          {w.name}
                        </Link>
                        {w.tagline && (<div className="text-[11px] text-fg-subtle truncate max-w-xs mt-0.5">
                            {w.tagline}
                          </div>)}
                        {w.package_name && (<div className="mt-1">
                            <span className="magic-pill magic-pill-primary !text-[9px] !py-0.5">
                              {__t("Plan")}{":"}{' '}{w.package_name}
                            </span>
                          </div>)}
                      </td>

                      <td className="py-3 px-2">
                        <span className="magic-pill !text-[10px] !py-0.5 capitalize text-fg">
                          {w.institution_type || 'School'}
                        </span>
                      </td>

                      <td className="py-3 px-2 font-mono tabular-nums text-[11px] text-fg-muted">
                        {w.eiin_number || <span className="text-fg-subtle">—</span>}
                      </td>

                      <td className="py-3 px-2 font-mono text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">
                            {fullDomainDisplay}
                          </a>
                          <button type="button" title={__t("Copy Domain URL")} onClick={() => handleCopyUrl(liveUrl, w.id)} className="text-fg-subtle hover:text-fg p-0.5 rounded hover:bg-surface-hover cursor-pointer">
                            {copiedSubdomain === w.id ? (<span className="text-[9px] text-secondary font-sans font-bold">{__t("Copied")}</span>) : (<svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/>
                              </svg>)}
                          </button>
                        </div>

                        {w.custom_domain ? (<div className="mt-1 flex items-center gap-1.5">
                            <span className="text-fg font-semibold text-[10px]">
                              {w.custom_domain}
                            </span>
                            <span className={`magic-pill !text-[9px] !py-0.5 font-sans font-bold ${w.custom_domain_verified
                            ? 'magic-pill-secondary'
                            : 'magic-pill-primary'}`}>
                              {w.custom_domain_verified ? 'Verified' : 'Pending DNS'}
                            </span>
                          </div>) : (<Link href={manageUrl} className="text-[10px] text-fg-subtle hover:text-primary hover:underline inline-block mt-0.5">
                            {"+ "}{__t("Custom Domain")}</Link>)}
                      </td>

                      <td className="py-3 px-2 text-[11px] text-fg-muted">
                        <div className="truncate max-w-[180px]" title={w.contact_email || ''}>
                          {w.contact_email || '—'}
                        </div>
                        <div className="text-[10px] text-fg-subtle truncate max-w-[180px] font-mono tabular-nums" title={w.contact_phone || ''}>
                          {w.contact_phone || '—'}
                        </div>
                      </td>

                      <td className="py-3 px-2">
                        <span className={`magic-pill !text-[9px] !py-0.5 font-semibold ${w.status === 'active' && !w.is_maintenance_mode
                        ? 'magic-pill-secondary'
                        : 'magic-pill-primary'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${w.status === 'active' && !w.is_maintenance_mode ? 'bg-secondary' : 'bg-primary'}`}/>
                          {w.status === 'active' && !w.is_maintenance_mode ? 'Live' : 'Draft / Maint'}
                        </span>
                        {w.deletion_scheduled_at && (<div className="mt-1">
                            <span className="magic-pill magic-pill-primary !text-[9px] !py-0.5 tabular-nums">
                              {__t("Del")}{":"}{' '}{new Date(w.deletion_scheduled_at).toLocaleDateString()}
                            </span>
                          </div>)}
                      </td>

                      <td className="py-3 px-2 text-right space-x-2 whitespace-nowrap">
                        <Link href={manageUrl} className="px-2.5 py-1 rounded-md bg-primary-soft text-primary hover:bg-primary hover:text-light font-semibold inline-block transition-colors border border-primary-border">
                          {__t("Manage")}</Link>
                        <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded-md bg-surface-muted hover:bg-surface-hover border border-border text-fg font-medium inline-block transition-colors">
                          {__t("Live Site")}</a>
                        <button type="button" onClick={() => handleOpenEdit(w)} className="px-2 py-1 rounded-md border border-border hover:bg-surface-hover text-fg-muted font-medium cursor-pointer transition-colors">
                          {__t("Quick Edit")}</button>
                        {w.deletion_scheduled_at ? (<button type="button" disabled={deletingId === w.id} onClick={() => handleCancelDeleteWebsite(w.id, w.name)} className="px-2 py-1 rounded-md border border-secondary-border text-secondary hover:bg-secondary-soft font-medium cursor-pointer transition-colors disabled:opacity-50">
                            {deletingId === w.id ? 'Updating...' : 'Cancel Deletion'}
                          </button>) : (<button type="button" disabled={deletingId === w.id} onClick={() => handleDeleteWebsite(w.id, w.name)} className="px-2 py-1 rounded-md border border-primary-border text-primary hover:bg-primary-soft font-medium cursor-pointer transition-colors disabled:opacity-50">
                            {deletingId === w.id ? 'Scheduling...' : 'Delete'}
                          </button>)}
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>

      {editingWebsite && (<div className="magic-card p-6 space-y-4 text-xs text-fg my-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold tracking-tight text-fg">
                  {__t("Edit Website")}{":"}{' '}{editingWebsite.name}
                </h3>
                <p className="text-[11px] text-fg-muted mt-0.5">
                  {__t("Update institution credentials, contact lines, domain binding and status.")}</p>
              </div>
              <button type="button" onClick={() => setEditingWebsite(null)} className="w-7 h-7 rounded-lg text-fg-muted hover:text-fg hover:bg-surface-hover flex items-center justify-center font-bold text-sm cursor-pointer">
                ✕
              </button>
            </div>

            {updateErr && (<div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">
                {updateErr}
              </div>)}
            {updateMsg && (<div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium">
                {updateMsg}
              </div>)}

            <form onSubmit={handleSaveWebsite} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-fg mb-1">
                  {__t("Website Name")}{" *"}</label>
                <input type="text" required value={editName} onChange={(e: any) => setEditName(e.target.value)} className="input-style !text-xs font-medium"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg mb-1">
                  {__t("Custom Domain Prefix")}{" *"}</label>
                <div className={`flex items-center border rounded-md overflow-hidden ${editDomainStatus.state === 'available'
                ? 'border-secondary-border'
                : editDomainStatus.state === 'taken' || editDomainStatus.state === 'invalid'
                    ? 'border-primary-border'
                    : 'border-border'}`}>
                  <span className="px-3 py-2 bg-surface-muted text-fg-muted font-mono text-[11px]">
                    {__t("https")}{"://"}</span>
                  <input type="text" required value={editCustomDomain} onChange={(e: any) => setEditCustomDomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-'))} className="flex-1 bg-surface px-3 py-2 text-xs text-fg font-mono focus:outline-none"/>
                  <span className="px-3 py-2 bg-surface-muted text-primary font-mono text-[11px] font-semibold">
                    .{baseDomain}
                  </span>
                </div>
                {editDomainStatus.message && (<p className={`text-[11px] mt-1 font-medium ${editDomainStatus.state === 'available' ? 'text-secondary' : 'text-primary'}`}>
                    {editDomainStatus.message}
                  </p>)}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg mb-1">
                  {__t("Institution Type")}{" *"}</label>
                <select value={editInstitutionType} onChange={(e: any) => setEditInstitutionType(e.target.value)} className="input-style !text-xs font-medium">
                  {INSTITUTION_TYPES.map((t: any) => (<option key={t.value} value={t.value}>
                      {t.label}
                    </option>))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    {__t("Operating Currency")}{" *"}</label>
                  <select value={editCurrency} onChange={(e: any) => setEditCurrency(e.target.value)} className="input-style !text-xs font-medium">
                    {CURRENCIES.map((c: any) => (<option key={c.code} value={c.code}>
                        {c.label}
                      </option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    {__t("EIIN Number")}</label>
                  <input type="text" value={editEeinNumber} onChange={(e: any) => setEditEeinNumber(e.target.value)} className="input-style !text-xs font-mono tabular-nums"/>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-surface-muted rounded-xl border border-border">
                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    Institution Logo (Upload to Cloudinary)
                  </label>
                  <input type="file" ref={editLogoInputRef} accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e: any) => {
                const file = e.target.files?.[0];
                if (!file)
                    return;
                const reader = new FileReader();
                reader.onload = () => {
                    setEditLogoPreview(reader.result);
                    setEditLogoDataUri(reader.result);
                    setEditRemoveLogo(false);
                };
                reader.readAsDataURL(file);
            }} className="hidden"/>
                  <div className="flex items-center gap-2">
                    <div className="w-12 h-12 rounded-md border border-border bg-surface flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      {editLogoPreview ? (<img src={editLogoPreview} alt="Logo" className="max-h-full max-w-full object-contain"/>) : (<span className="text-[9px] text-fg-subtle font-mono">{__t("No Logo")}</span>)}
                    </div>
                    <div className="flex-1 space-y-1">
                      <button type="button" onClick={() => editLogoInputRef.current?.click()} className="magic-btn-secondary !py-1 !px-2.5 !text-[11px] cursor-pointer">
                        {editLogoPreview ? 'Change Logo' : 'Select Logo'}
                      </button>
                      {editLogoPreview && (<button type="button" onClick={() => {
                    setEditLogoPreview('');
                    setEditLogoDataUri('');
                    setEditRemoveLogo(true);
                    if (editLogoInputRef.current)
                        editLogoInputRef.current.value = '';
                }} className="text-[10px] text-primary hover:underline cursor-pointer block">
                          {__t("Remove Logo")}</button>)}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    Browser Favicon (Upload to Cloudinary)
                  </label>
                  <input type="file" ref={editFaviconInputRef} accept="image/x-icon,image/png,image/svg+xml,image/jpeg" onChange={(e: any) => {
                const file = e.target.files?.[0];
                if (!file)
                    return;
                const reader = new FileReader();
                reader.onload = () => {
                    setEditFaviconPreview(reader.result);
                    setEditFaviconDataUri(reader.result);
                    setEditRemoveFavicon(false);
                };
                reader.readAsDataURL(file);
            }} className="hidden"/>
                  <div className="flex items-center gap-2">
                    <div className="w-12 h-12 rounded-md border border-border bg-surface flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      {editFaviconPreview ? (<img src={editFaviconPreview} alt="Favicon" className="max-h-full max-w-full object-contain"/>) : (<span className="text-[9px] text-fg-subtle font-mono">{__t("No Icon")}</span>)}
                    </div>
                    <div className="flex-1 space-y-1">
                      <button type="button" onClick={() => editFaviconInputRef.current?.click()} className="magic-btn-secondary !py-1 !px-2.5 !text-[11px] cursor-pointer">
                        {editFaviconPreview ? 'Change Favicon' : 'Select Favicon'}
                      </button>
                      {editFaviconPreview && (<button type="button" onClick={() => {
                    setEditFaviconPreview('');
                    setEditFaviconDataUri('');
                    setEditRemoveFavicon(true);
                    if (editFaviconInputRef.current)
                        editFaviconInputRef.current.value = '';
                }} className="text-[10px] text-primary hover:underline cursor-pointer block">
                          {__t("Remove Favicon")}</button>)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    {__t("Contact Phone")}{" *"}</label>
                  <input type="tel" required value={editContactNumber} onChange={(e: any) => setEditContactNumber(e.target.value)} className="input-style !text-xs font-mono tabular-nums"/>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    {__t("Official Email")}{" *"}</label>
                  <input type="email" required value={editMail} onChange={(e: any) => setEditMail(e.target.value)} className="input-style !text-xs"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg mb-1">
                  {__t("Address")}{" *"}</label>
                <textarea required rows={2} value={editAddress} onChange={(e: any) => setEditAddress(e.target.value)} className="input-style !text-xs"/>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    {__t("Primary Color")}</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={editPrimaryColor} onChange={(e: any) => setEditPrimaryColor(e.target.value)} className="w-8 h-8 rounded border border-border p-0.5 cursor-pointer bg-surface"/>
                    <input type="text" value={editPrimaryColor} onChange={(e: any) => setEditPrimaryColor(e.target.value)} className="input-style !py-1 !text-xs font-mono"/>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg mb-1">
                    {__t("Secondary Color")}</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={editSecondaryColor} onChange={(e: any) => setEditSecondaryColor(e.target.value)} className="w-8 h-8 rounded border border-border p-0.5 cursor-pointer bg-surface"/>
                    <input type="text" value={editSecondaryColor} onChange={(e: any) => setEditSecondaryColor(e.target.value)} className="input-style !py-1 !text-xs font-mono"/>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-muted border border-border space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <label htmlFor="editIsPublished" className="text-fg text-xs font-semibold cursor-pointer block">
                      {__t("Live Portal Status")}</label>
                    <span className="text-[10px] text-fg-muted">
                      {__t("Toggle active public access or switch campus to maintenance window.")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" disabled={Boolean(editingWebsite?.subscription_is_active === false || editingWebsite?.status !== 'active') && editIsMaintenanceMode} onClick={() => {
                if ((editingWebsite?.subscription_is_active === false || editingWebsite?.status !== 'active') && editIsMaintenanceMode)
                    return;
                const nextPub = !editIsPublished;
                setEditIsPublished(nextPub);
                setEditIsMaintenanceMode(!nextPub);
            }} className={`magic-pill !text-xs !py-1 !px-3 font-semibold transition cursor-pointer disabled:opacity-50 ${editIsPublished && !editIsMaintenanceMode
                ? 'magic-pill-secondary'
                : 'magic-pill-primary'}`}>
                      {editIsPublished && !editIsMaintenanceMode ? 'Public Live' : 'Maintenance Active'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
                <button type="button" onClick={() => setEditingWebsite(null)} className="magic-btn-secondary text-xs cursor-pointer">
                  {__t("Cancel")}</button>
                <button type="submit" disabled={updating || editDomainStatus.state === 'taken'} className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50">
                  {updating ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
        </div>)}

      {deleteTarget && (<div className="magic-card border-primary-border p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0 border border-primary-border">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                </svg>
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-fg">
                  {__t("Schedule 30-Day Website Deletion")}</h3>
                <p className="text-xs text-fg-muted leading-relaxed">
                  <span className="font-semibold text-fg">{deleteTarget.name}</span> will not be deleted immediately. It will be scheduled for automatic permanent deletion in 30 days, and you can cancel anytime before then.
                </p>
              </div>
            </div>

            {deleteBanner?.type === 'error' && (<div className="p-2.5 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs">
                {deleteBanner.text}
              </div>)}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button type="button" disabled={deletingId !== null} onClick={() => {
                setDeleteTarget(null);
                setDeleteBanner(null);
            }} className="magic-btn-secondary !py-1.5 !text-xs cursor-pointer disabled:opacity-50">
                {__t("Cancel")}</button>
              <button type="button" disabled={deletingId !== null} onClick={confirmDeleteWebsite} className="magic-btn-primary !py-1.5 !text-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
                <span>{deletingId ? 'Scheduling...' : 'Schedule Deletion (30 Days)'}</span>
              </button>
            </div>
        </div>)}
    </div>);
}
export default function CreatorWorkspacePage() {
    return (<Suspense fallback={<LoadingScreen fullScreen={false} label="Loading workspace..."/>}>
      <WorkspaceContent />
    </Suspense>);
}
