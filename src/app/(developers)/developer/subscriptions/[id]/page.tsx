'use client';
import { useState, useEffect, useContext, use } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { Context } from 'src/component/helper/Context';
import { FiArrowLeft, FiRefreshCw, FiCalendar, FiCreditCard, FiGlobe, FiUser, FiPackage, FiCheckCircle, FiAlertCircle, FiClock, FiDollarSign, FiCheck, FiX, FiExternalLink, FiCopy, FiRepeat, FiLayers, FiEdit2, FiTrash2, FiShield, FiServer } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function SubscriptionDetailsPage({ params }: any) {
  const { t } = useTranslation('common');
    const router = useRouter();
    const routeParams: any = useParams();
    const subId = routeParams?.id || (params ? (typeof params.then === 'function' ? (use(params) as any)?.id : params.id) : null);
    const baseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'localhost:3000';
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Boolean(user?.is_owner) || Number(user?.id) === 1 || Number(user?.role_id) === 1 || permissions.includes('*');
    const isAuthorized = isOwner || permissions.includes('subscriptions') || permissions.includes('creators');
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>(null);
    const [data, setData] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<any>('overview');
    const [renewalModalOpen, setRenewalModalOpen] = useState<any>(false);
    const [renewalSubmitting, setRenewalSubmitting] = useState<any>(false);
    const [linkingWebsite, setLinkingWebsite] = useState<any>(false);
    const [copiedKey, setCopiedKey] = useState<any>(null);
    const [feedback, setFeedback] = useState<any>(null);
    const [renewForm, setRenewForm] = useState<any>({
        package_id: '',
        duration_type: 'monthly',
        duration_multiplier: 1,
        custom_period_end: '',
        extend_from: 'period_end',
        amount: '',
        currency: 'BDT',
        payment_status: 'PAID',
        payment_method: 'BKASH',
        transaction_id: '',
        notes: '',
    });
    const [editingWebsite, setEditingWebsite] = useState<any>(false);
    const [websiteUpdating, setWebsiteUpdating] = useState<any>(false);
    const [websiteForm, setWebsiteForm] = useState<any>({
        name: '',
        subdomain: '',
        custom_domain: '',
        custom_domain_verified: false,
        status: 'published',
        institution_type: 'School',
        eiin_number: '',
        primary_color: '#1e40af',
        secondary_color: '#0ea5e9',
        is_maintenance_mode: false,
        maintenance_message: '',
    });
    const showFeedback = (msg: any, type: any = 'success') => {
        setFeedback({ msg, type });
        setTimeout(() => setFeedback(null), 5000);
    };
    const handleCopy = (text: any, key: any) => {
        if (!text)
            return;
        navigator.clipboard.writeText(String(text));
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
    };
    const fetchSubscription = async () => {
        if (!subId)
            return;
        try {
            setLoading(true);
            setError(null);
            const res = await fetch(`/api/marketing/developer/subscriptions/${subId}`);
            const json = await res.json();
            if (json.success) {
                setData(json);
                const subCurr = json.subscription?.payment_currency || json.subscription?.currency || 'BDT';
                const defaultMeth = subCurr === 'BDT' ? 'BKASH' : 'MANUAL_USD';
                setRenewForm((prev: any) => ({
                    ...prev,
                    package_id: json.subscription?.package_id || '',
                    currency: subCurr,
                    payment_method: defaultMeth,
                    amount: json.subscription?.total_amount || (subCurr === 'BDT' ? json.package?.monthly_price_bdt : json.package?.monthly_price_usd) || '',
                    notes: `Subscription renewal for ${json.package?.name || 'Package'}`,
                }));
                if (json.website) {
                    setWebsiteForm({
                        name: json.website.name || '',
                        subdomain: json.website.subdomain || '',
                        custom_domain: json.website.custom_domain || '',
                        custom_domain_verified: Boolean(json.website.custom_domain_verified),
                        status: json.website.status || 'published',
                        institution_type: json.website.institution_type || 'School',
                        eiin_number: json.website.eiin_number || '',
                        primary_color: json.website.primary_color || '#1e40af',
                        secondary_color: json.website.secondary_color || '#0ea5e9',
                        is_maintenance_mode: Boolean(json.website.is_maintenance_mode),
                        maintenance_message: json.website.maintenance_message || '',
                    });
                }
            }
            else {
                setError(json.error || 'Subscription not found');
            }
        }
        catch (err: any) {
            console.error(err);
            setError('Network error loading subscription details');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let ignore = false;
        if (!isAuthorized || !subId)
            return;
        fetch(`/api/marketing/developer/subscriptions/${subId}`)
            .then((res: any) => res.json())
            .then((json: any) => {
            if (!ignore) {
                if (json.success) {
                    setData(json);
                    const subCurr = json.subscription?.payment_currency || (Number(json.subscription?.total_amount) > 500 ? 'BDT' : 'BDT');
                    const defaultMeth = subCurr === 'BDT' ? 'BKASH' : 'MANUAL_USD';
                    setRenewForm((prev: any) => ({
                        ...prev,
                        package_id: json.subscription?.package_id || '',
                        currency: subCurr,
                        payment_method: defaultMeth,
                        amount: json.subscription?.total_amount || (subCurr === 'BDT' ? json.package?.monthly_price_bdt : json.package?.monthly_price_usd) || '',
                        notes: `Subscription renewal for ${json.package?.name || 'Package'}`,
                    }));
                    if (json.website) {
                        setWebsiteForm({
                            name: json.website.name || '',
                            subdomain: json.website.subdomain || '',
                            custom_domain: json.website.custom_domain || '',
                            custom_domain_verified: Boolean(json.website.custom_domain_verified),
                            status: json.website.status || 'published',
                            institution_type: json.website.institution_type || 'School',
                            eiin_number: json.website.eiin_number || '',
                            is_maintenance_mode: Boolean(json.website.is_maintenance_mode),
                            maintenance_message: json.website.maintenance_message || '',
                        });
                    }
                }
                else {
                    setError(json.error || 'Subscription not found');
                }
                setLoading(false);
            }
        })
            .catch((err: any) => {
            if (!ignore) {
                console.error(err);
                setError('Network error loading subscription details');
                setLoading(false);
            }
        });
        return () => {
            ignore = true;
        };
    }, [isAuthorized, subId]);
    const handleRenewSubmit = async (e: any) => {
        e.preventDefault();
        setRenewalSubmitting(true);
        try {
            const res = await fetch(`/api/marketing/developer/subscriptions/${subId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'renew',
                    package_id: Number(renewForm.package_id) || Number(data.subscription?.package_id),
                    duration_type: renewForm.duration_type,
                    duration_multiplier: Number(renewForm.duration_multiplier) || 1,
                    custom_period_end: renewForm.custom_period_end || undefined,
                    extend_from: renewForm.extend_from,
                    amount: renewForm.amount ? Number(renewForm.amount) : undefined,
                    currency: renewForm.currency,
                    payment_status: renewForm.payment_status,
                    payment_method: renewForm.payment_method,
                    transaction_id: renewForm.transaction_id || undefined,
                    notes: renewForm.notes,
                }),
            });
            const json = await res.json();
            if (json.success) {
                showFeedback(json.message || 'Subscription renewed successfully!', 'success');
                setRenewalModalOpen(false);
                fetchSubscription();
            }
            else {
                showFeedback(json.error || 'Failed to renew subscription', 'error');
            }
        }
        catch (err: any) {
            console.error(err);
            showFeedback('Network error while processing renewal', 'error');
        }
        finally {
            setRenewalSubmitting(false);
        }
    };
    const handleUpdateWebsite = async (e: any) => {
        e.preventDefault();
        const targetWebsiteId = data?.website?.id || data?.subscription?.website_id;
        if (!targetWebsiteId)
            return;
        setWebsiteUpdating(true);
        try {
            const res = await fetch(`/api/marketing/developer/websites/${targetWebsiteId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    data: websiteForm,
                }),
            });
            const json = await res.json();
            if (json.success) {
                showFeedback('Website information updated successfully!', 'success');
                setEditingWebsite(false);
                fetchSubscription();
            }
            else {
                showFeedback(json.error || 'Failed to update website', 'error');
            }
        }
        catch {
            showFeedback('Network error updating website', 'error');
        }
        finally {
            setWebsiteUpdating(false);
        }
    };
    const handleLinkWebsite = async (selectedWebId: any) => {
        setLinkingWebsite(true);
        try {
            const res = await fetch(`/api/marketing/developer/subscriptions/${subId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    data: {
                        website_id: selectedWebId ? Number(selectedWebId) : null,
                    },
                }),
            });
            const json = await res.json();
            if (json.success) {
                showFeedback(selectedWebId ? 'Website container linked successfully!' : 'Website unlinked from subscription.', 'success');
                fetchSubscription();
            }
            else {
                showFeedback(json.error || 'Failed to update linked website', 'error');
            }
        }
        catch {
            showFeedback('Network error linking website', 'error');
        }
        finally {
            setLinkingWebsite(false);
        }
    };
    const handleUpdateStatus = async (newStatus: any) => {
        try {
            const res = await fetch(`/api/marketing/developer/subscriptions/${subId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_status',
                    status: newStatus,
                }),
            });
            const json = await res.json();
            if (json.success) {
                showFeedback(`Subscription status updated to "${newStatus}"`, 'success');
                fetchSubscription();
            }
            else {
                showFeedback(json.error || 'Failed to update status', 'error');
            }
        }
        catch (err: any) {
            showFeedback('Network error updating status', 'error');
        }
    };
    const handleSettlePayment = async (paymentId: any) => {
        try {
            const res = await fetch(`/api/marketing/developer/subscriptions/${subId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'settle_payment',
                    payment_id: paymentId,
                }),
            });
            const json = await res.json();
            if (json.success) {
                showFeedback(json.message || 'Payment marked as PAID successfully!', 'success');
                fetchSubscription();
            }
            else {
                showFeedback(json.error || 'Failed to settle payment', 'error');
            }
        }
        catch {
            showFeedback('Network error settling payment', 'error');
        }
    };
    const handleToggleAutoRenew = async () => {
        try {
            const res = await fetch(`/api/marketing/developer/subscriptions/${subId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'toggle_cancel' }),
            });
            const json = await res.json();
            if (json.success) {
                showFeedback('Auto-renewal preference toggled', 'success');
                fetchSubscription();
            }
            else {
                showFeedback(json.error || 'Failed to update auto-renewal', 'error');
            }
        }
        catch (err: any) {
            showFeedback('Network error updating auto-renewal', 'error');
        }
    };
    const calculateRenewalPreview = () => {
        const pkg = data?.available_packages?.find((p: any) => p.id === Number(renewForm.package_id)) || data?.package;
        const now = new Date();
        let start = new Date();
        const curEnd = data?.subscription?.current_period_end || data?.subscription?.purchase_period_end;
        if (renewForm.extend_from === 'period_end' && curEnd && new Date(curEnd) > now) {
            start = new Date(curEnd);
        }
        let end = new Date(start);
        const multiplier = Math.max(1, Number(renewForm.duration_multiplier) || 1);
        if (renewForm.duration_type === 'yearly') {
            end.setFullYear(end.getFullYear() + 1);
        }
        else if (renewForm.duration_type === 'multiple_years') {
            end.setFullYear(end.getFullYear() + multiplier);
        }
        else if (renewForm.duration_type === 'multiple_months') {
            end.setMonth(end.getMonth() + multiplier);
        }
        else if (renewForm.duration_type === 'custom' && renewForm.custom_period_end) {
            end = new Date(renewForm.custom_period_end);
        }
        else {
            end.setMonth(end.getMonth() + 1);
        }
        let calculatedCost = 0;
        const isYearly = renewForm.duration_type === 'yearly' || renewForm.duration_type === 'multiple_years';
        const yearCount = renewForm.duration_type === 'multiple_years' ? multiplier : 1;
        const monthCount = renewForm.duration_type === 'multiple_months' ? multiplier : 1;
        if (pkg) {
            const currKey = `${renewForm.currency.toLowerCase()}_per_month`;
            const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
            calculatedCost = isYearly ? monthlyRate * 12 * yearCount : monthlyRate * monthCount;
        }
        return {
            startDate: start.toLocaleDateString(),
            endDate: end.toLocaleDateString(),
            estimatedCost: calculatedCost.toFixed(2),
        };
    };
    if (!isAuthorized && user) {
        return (<div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-secondary/25 dark:border-secondary rounded p-6 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-secondary/10 dark:bg-secondary/90 text-secondary flex items-center justify-center text-xl">
            <FiShield />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{t("Access Restricted")}</h2>
          <p className="text-xs text-slate-500 mb-4">{t("You require subscriptions management permissions to view this resource.")}</p>
          <Link href="/developer/subscriptions" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium">
            <FiArrowLeft /> {t("Return to Subscriptions")}</Link>
        </div>
      </div>);
    }
    if (loading) {
        return (<div className="py-24">
        <LoadingScreen fullScreen={false} size="sm" label="Loading subscription details..."/>
      </div>);
    }
    if (error || !data?.subscription) {
        return (<div className="w-full space-y-4 py-12">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-secondary/10 dark:bg-secondary/90 text-secondary flex items-center justify-center text-xl">
            <FiAlertCircle />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t("Subscription Not Found")}</h3>
            <p className="text-xs text-slate-500 mt-1">{error || `No record found matching identifier #${subId}`}</p>
          </div>
          <Link href="/developer/subscriptions" className="inline-flex items-center gap-2 px-4 py-2 rounded bg-slate-900 text-white text-xs font-medium hover:bg-slate-800">
            <FiArrowLeft /> {t("Back to Subscriptions Directory")}</Link>
        </div>
      </div>);
    }
    const { subscription, creator, package: pkg, website, payments = [], purchases = [] } = data;
    const isPaid = subscription.payment_status === 'successful' || subscription.purchase_status === 'completed';
    const isActive = subscription.status === 'active';
    const preview = calculateRenewalPreview();
    return (<div className="w-full space-y-5 pb-12">
      <div className="flex items-center justify-between">
        <Link href="/developer/subscriptions" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors">
          <FiArrowLeft className="text-sm"/> {t("Back to Subscriptions Ledger")}</Link>
        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchSubscription} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
            <FiRefreshCw className="text-xs"/> {t("Refresh")}</button>
        </div>
      </div>

      {feedback && (<div className={`p-3 rounded text-xs font-medium border flex items-center justify-between ${feedback.type === 'error'
                ? 'bg-secondary/10 border-secondary/25 text-secondary dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80'
                : 'bg-primary/10 border-primary/25 text-primary dark:bg-primary/90 dark:border-primary dark:text-primary/80'}`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
            <span>{feedback.msg}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <FiX />
          </button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700">
                {t("Subscription #")}{subscription.id}
              </span>
              {subscription.purchase_code && (<span className="font-mono text-[11px] text-slate-500">
                  {t("Ref")}{":"}{' '}{subscription.purchase_code}
                </span>)}
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${isActive
            ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary dark:border-primary'
            : subscription.status === 'past_due'
                ? 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary'
                : 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary'}`}>
                <span className="w-1.5 h-1.5 rounded-full bg-current"/>
                {subscription.status || 'Active'}
              </span>

              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${isPaid
            ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary'
            : 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary'}`}>
                {isPaid ? `Paid • ${subscription.payment_method || 'Grant'}` : 'Unpaid Invoice'}
              </span>
            </div>

            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              {pkg?.name || 'Educational Plan'} {t("&bull")}{";"}{' '}{creator?.name || 'Creator Account'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Client")}{":"}{' '}<span className="font-medium text-slate-700 dark:text-slate-300">{creator?.name}</span> {t("&bull")}{";"}{' '}{creator?.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setRenewalModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary hover:bg-primary text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors">
              <FiRepeat className="text-sm"/> {t("Renew Subscription")}</button>

            <select aria-label={t("Change Subscription Status")} value={subscription.status || 'active'} onChange={(e: any) => handleUpdateStatus(e.target.value)} className="px-2.5 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
              <option value="active">{t("Status: Active")}</option>
              <option value="inactive">{t("Status: Inactive")}</option>
              <option value="suspended">{t("Status: Suspended")}</option>
              <option value="past_due">{t("Status: Past Due")}</option>
              <option value="expired">{t("Status: Expired")}</option>
              <option value="cancelled">{t("Status: Cancelled")}</option>
            </select>

            {isActive ? (<button type="button" onClick={() => handleUpdateStatus('suspended')} className="px-3 py-2 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium cursor-pointer transition-colors">
                {t("Suspend")}</button>) : (<button type="button" onClick={() => handleUpdateStatus('active')} className="px-3 py-2 rounded border border-primary/25 text-primary hover:bg-primary/10 text-xs font-medium cursor-pointer transition-colors">
                {t("Activate")}</button>)}

            <button type="button" onClick={handleToggleAutoRenew} className={`px-3 py-2 rounded border text-xs font-medium cursor-pointer transition-colors ${subscription.cancel_at_period_end
            ? 'border-secondary/25 text-secondary hover:bg-secondary/10'
            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300'}`}>
              {subscription.cancel_at_period_end ? 'Enable Auto-Renew' : 'Disable Auto-Renew'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Billing Interval")}</span>
            <div className="text-xs font-semibold text-slate-900 dark:text-white capitalize flex items-center gap-1.5">
              <FiRepeat className="text-slate-400"/>
              {subscription.billing_cycle || 'Monthly'}
            </div>
          </div>

          <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Amount / Cost")}</span>
            <div className="text-xs font-mono font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <FiDollarSign className="text-slate-400"/>
              {subscription.payment_currency === 'BDT' ? '৳' : '$'}
              {Number(subscription.total_amount || subscription.payment_amount || pkg?.monthly_price_usd || 0).toFixed(2)}
              <span className="text-[10px] font-normal text-slate-400">({subscription.payment_currency || 'USD'})</span>
            </div>
          </div>

          <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Validity Range")}</span>
            <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300">
              {subscription.current_period_start ? new Date(subscription.current_period_start).toLocaleDateString() : '—'}
              {' → '}
              {subscription.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString() : '—'}
            </div>
          </div>

          <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80">
            <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Time Remaining")}</span>
            <div className={`text-xs font-semibold ${subscription.days_remaining <= 0
            ? 'text-secondary'
            : subscription.days_remaining < 7
                ? 'text-secondary'
                : 'text-primary'}`}>
              {subscription.days_remaining > 0
            ? `${subscription.days_remaining} Days Remaining`
            : subscription.days_remaining === 0
                ? 'Expires Today'
                : `Expired (${Math.abs(subscription.days_remaining)} days ago)`}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button type="button" onClick={() => setActiveTab('overview')} className={`pb-2.5 px-3 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${activeTab === 'overview'
            ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
            : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
          {t("Overview & Containers")}</button>
        <button type="button" onClick={() => setActiveTab('payments')} className={`pb-2.5 px-3 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${activeTab === 'payments'
            ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
            : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
          Payment Ledger ({payments.length})
        </button>
        <button type="button" onClick={() => setActiveTab('history')} className={`pb-2.5 px-3 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${activeTab === 'history'
            ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
            : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
          Purchases History ({purchases.length})
        </button>
      </div>

      {activeTab === 'overview' && (<div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-sm font-semibold">
                    <FiPackage />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{t("Package Plan Tier")}</h3>
                    <p className="text-[11px] text-slate-400">{t("Configuration quotas and limits assigned by this tier")}</p>
                  </div>
                </div>
                <Link href={`/developer/packages/${pkg?.slug || ''}`} className="text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white inline-flex items-center gap-1 font-medium">
                  {t("Manage Package")}{' '}<FiExternalLink />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Plan Name")}</span>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{pkg?.name || 'N/A'}</div>
                    {pkg?.tagline && <p className="text-xs text-slate-500">{pkg.tagline}</p>}
                  </div>

                  <div className="pt-2">
                    <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Standard Pricing Rates")}</span>
                    <div className="text-xs text-slate-700 dark:text-slate-300 font-mono space-y-0.5 mt-0.5">
                      <div>{t("USD: $")}{Number(pkg?.usd_per_month || 0).toFixed(2)}{"/"}{t("mo &bull; $")}{(Number(pkg?.usd_per_month || 0) * 12).toFixed(2)}{"/"}{t("yr")}</div>
                      <div>{t("BDT: ৳")}{Number(pkg?.bdt_per_month || 0).toFixed(2)}{"/"}{t("mo &bull; ৳")}{(Number(pkg?.bdt_per_month || 0) * 12).toFixed(2)}{"/"}{t("yr")}</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">{t("Quotas & Allocation")}</span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 text-[10px]">{t("Max Students")}{":"}</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{pkg?.max_students ?? '500'}</div>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">{t("Max Teachers")}{":"}</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{pkg?.max_teachers ?? '30'}</div>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">{t("Max Staff")}{":"}</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{pkg?.max_staff ?? '20'}</div>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px]">{t("Storage MB")}{":"}</span>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 font-mono">{pkg?.max_storage_mb ?? '5120'} {t("MB")}</div>
                    </div>
                  </div>
                </div>
              </div>

              {Array.isArray(pkg?.features) && pkg.features.length > 0 && (<div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-2">{t("Included Features")}</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pkg.features.map((feat: any, idx: any) => (<div key={idx} className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                        <FiCheck className="text-primary text-xs shrink-0"/>
                        <span>{typeof feat === 'string' ? feat : feat?.name || JSON.stringify(feat)}</span>
                      </div>))}
                  </div>
                </div>)}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-2">
                    Connected Home Modules ({Array.isArray(pkg?.home_modules) ? pkg.home_modules.length : 0})
                  </span>
                  {Array.isArray(pkg?.home_modules) && pkg.home_modules.length > 0 ? (<div className="flex flex-wrap gap-1.5">
                      {pkg.home_modules.map((hm: any) => (<span key={hm.id || hm.slug} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 dark:bg-primary/90 border border-primary/25 dark:border-primary text-primary dark:text-primary/80 text-[11px] font-medium">
                          <span>{hm.name}</span>
                          <span className="text-[10px] opacity-75 font-mono">{hm.path}</span>
                        </span>))}
                    </div>) : (<p className="text-[11px] text-slate-400 italic">{t("No home modules linked to this subscription package.")}</p>)}
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-2">
                    Connected Control Modules ({Array.isArray(pkg?.control_modules) ? pkg.control_modules.length : 0})
                  </span>
                  {Array.isArray(pkg?.control_modules) && pkg.control_modules.length > 0 ? (<div className="flex flex-wrap gap-1.5">
                      {pkg.control_modules.map((cm: any) => (<span key={cm.id || cm.slug} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                          <span>{cm.name}</span>
                        </span>))}
                    </div>) : (<p className="text-[11px] text-slate-400 italic">{t("No control modules linked to this subscription package.")}</p>)}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-sm font-semibold">
                    <FiGlobe />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{t("Hosted Website Container")}</h3>
                    <p className="text-[11px] text-slate-400">{t("View and update existing website configuration for this subscription")}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select disabled={linkingWebsite} value={website?.id || ''} onChange={(e: any) => handleLinkWebsite(e.target.value)} className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1 text-slate-700 dark:text-slate-300 focus:outline-none">
                    <option value="">{website ? '-- Detach Container --' : '-- Attach an Existing Website --'}</option>
                    {data?.creator_websites?.map((w: any) => (<option key={w.id} value={w.id}>
                        {t("Site #")}{w.id}: {w.name} ({w.subdomain})
                      </option>))}
                  </select>
                  {website && (<div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setEditingWebsite(!editingWebsite)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer transition-colors">
                        <FiEdit2 className="text-xs"/>
                        <span>{editingWebsite ? 'Cancel' : 'Edit Website Info'}</span>
                      </button>
                      <Link href={`/developer/websites/${website.id}`} className="text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white inline-flex items-center gap-1 font-medium">
                        {t("Inspect")}{' '}<FiExternalLink />
                      </Link>
                    </div>)}
                </div>
              </div>

              {website ? (editingWebsite ? (<form onSubmit={handleUpdateWebsite} className="space-y-3.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Website Name")}</label>
                        <input type="text" required value={websiteForm.name} onChange={(e: any) => setWebsiteForm({ ...websiteForm, name: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"/>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Subdomain")}</label>
                        <div className="flex items-center">
                          <input type="text" required value={websiteForm.subdomain} onChange={(e: any) => setWebsiteForm({ ...websiteForm, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} className="w-full bg-slate-50 dark:bg-slate-800 border border-r-0 border-slate-300 dark:border-slate-700 rounded-l px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                          <span className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-r text-[11px] text-slate-500 font-mono">
                            .{baseDomain}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Custom Domain")}</label>
                        <input type="text" value={websiteForm.custom_domain} onChange={(e: any) => setWebsiteForm({ ...websiteForm, custom_domain: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Institution Type")}</label>
                        <select value={websiteForm.institution_type} onChange={(e: any) => setWebsiteForm({ ...websiteForm, institution_type: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none">
                          <option value="School">{t("School")}</option>
                          <option value="College">{t("College")}</option>
                          <option value="University">{t("University")}</option>
                          <option value="Madrasa">{t("Madrasa")}</option>
                          <option value="Training Center">{t("Training Center")}</option>
                          <option value="Academy">{t("Academy")}</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Status")}</label>
                        <select value={websiteForm.status} onChange={(e: any) => setWebsiteForm({ ...websiteForm, status: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none">
                          <option value="published">Published (Live)</option>
                          <option value="draft">Draft (Private)</option>
                          <option value="maintenance">{t("Maintenance")}</option>
                          <option value="expired">{t("Expired")}</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Primary Color")}</label>
                        <div className="flex items-center gap-1.5">
                          <input type="color" value={websiteForm.primary_color || '#1e40af'} onChange={(e: any) => setWebsiteForm({ ...websiteForm, primary_color: e.target.value })} className="w-7 h-7 rounded border border-slate-300 cursor-pointer p-0.5"/>
                          <input type="text" value={websiteForm.primary_color} onChange={(e: any) => setWebsiteForm({ ...websiteForm, primary_color: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Secondary Color")}</label>
                        <div className="flex items-center gap-1.5">
                          <input type="color" value={websiteForm.secondary_color || '#0ea5e9'} onChange={(e: any) => setWebsiteForm({ ...websiteForm, secondary_color: e.target.value })} className="w-7 h-7 rounded border border-slate-300 cursor-pointer p-0.5"/>
                          <input type="text" value={websiteForm.secondary_color} onChange={(e: any) => setWebsiteForm({ ...websiteForm, secondary_color: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <div className="flex items-center gap-4 pt-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                          <input type="checkbox" checked={websiteForm.custom_domain_verified} onChange={(e: any) => setWebsiteForm({ ...websiteForm, custom_domain_verified: e.target.checked })} className="rounded border-slate-300 dark:border-slate-700 text-primary focus:ring-0"/>
                          <span>{t("Domain Verified")}</span>
                        </label>

                        <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                          <input type="checkbox" checked={websiteForm.is_maintenance_mode} onChange={(e: any) => setWebsiteForm({ ...websiteForm, is_maintenance_mode: e.target.checked })} className="rounded border-slate-300 dark:border-slate-700 text-secondary focus:ring-0"/>
                          <span>{t("Maintenance Mode")}</span>
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button type="button" onClick={() => setEditingWebsite(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                          {t("Cancel")}</button>
                        <button type="submit" disabled={websiteUpdating} className="px-4 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-semibold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5 transition-colors">
                          {websiteUpdating ? (<div className="loader loader-sm loader-white"/>) : (<>
                              <FiCheckCircle className="text-xs"/> Save Changes
                            </>)}
                        </button>
                      </div>
                    </div>
                  </form>) : (<div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3 rounded border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Website Name")}</span>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{website.name}</div>
                        <div className="text-[10px] text-slate-400 capitalize">{website.institution_type || 'School'}</div>
                      </div>

                      <div className="p-3 rounded border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Subdomain")}</span>
                        <div className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                          {website.subdomain}.{baseDomain}
                        </div>
                      </div>

                      <div className="p-3 rounded border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Custom Domain")}</span>
                        <div className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate">
                          {website.custom_domain || 'None configured'}
                        </div>
                        {website.custom_domain_verified && (<span className="text-[9px] text-primary font-semibold">{t("&bull; Verified")}</span>)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-3">
                        <span>{t("Status")}{":"}{' '}<strong className="capitalize text-slate-700 dark:text-slate-300">{website.status || 'published'}</strong></span>
                        <span>{t("Mode")}{":"}{' '}<strong className={website.is_maintenance_mode ? 'text-secondary' : 'text-primary'}>{website.is_maintenance_mode ? 'Maintenance' : 'Active'}</strong></span>
                        <span>{t("Storage Consumed")}{":"}{' '}<span className="font-mono font-medium text-slate-700 dark:text-slate-300">{website.storage_used_mb ?? 0} {t("MB")}</span></span>
                        <div className="flex items-center gap-1.5 pl-1 border-l border-slate-200 dark:border-slate-700">
                          <span className="text-[11px] text-slate-400">{t("Brand")}{":"}</span>
                          <span className="w-3.5 h-3.5 rounded-full border border-slate-200 shadow-xs inline-block" style={{ backgroundColor: website.primary_color || '#1e40af' }} title={`Primary: ${website.primary_color || '#1e40af'}`}/>
                          <span className="w-3.5 h-3.5 rounded-full border border-slate-200 shadow-xs inline-block" style={{ backgroundColor: website.secondary_color || '#0ea5e9' }} title={`Secondary: ${website.secondary_color || '#0ea5e9'}`}/>
                        </div>
                      </div>
                      <div>
                        {t("Website Expiration")}{":"}{' '}<span className="font-mono font-medium text-slate-700 dark:text-slate-300">{website.subscription_expires_at ? new Date(website.subscription_expires_at).toLocaleDateString() : '—'}</span>
                      </div>
                    </div>
                  </div>)) : (<div className="py-6 text-center text-slate-400 text-xs space-y-3">
                  <p>{t("No specific website container is linked directly to this subscription record.")}</p>
                  {data?.creator_websites?.length > 0 ? (<div className="flex flex-col items-center gap-2">
                      <p className="text-[11px] text-slate-500">{t("Attach one of this creator's existing websites")}{":"}</p>
                      <div className="flex flex-wrap justify-center gap-2">
                        {data.creator_websites.map((w: any) => (<button key={w.id} type="button" onClick={() => handleLinkWebsite(w.id)} disabled={linkingWebsite} className="px-2.5 py-1 rounded border border-primary/25 dark:border-primary bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 hover:bg-primary/10 text-xs font-mono cursor-pointer transition-colors">
                            {"+ "}{t("Attach Site #")}{w.id} ({w.name})
                          </button>))}
                      </div>
                    </div>) : (<p className="text-[11px] text-slate-500">{t("This creator does not have any existing websites.")}</p>)}
                </div>)}
            </div>
          </div>

          <div className="space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-sm font-semibold">
                    <FiUser />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{t("Client / Creator")}</h3>
                    <p className="text-[11px] text-slate-400">{t("Account billing holder")}</p>
                  </div>
                </div>
                <Link href={`/developer/creators/${creator?.id}`} className="text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white inline-flex items-center gap-1 font-medium">
                  {t("Profile")}{' '}<FiExternalLink />
                </Link>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Name")}</span>
                  <div className="font-semibold text-slate-900 dark:text-white">{creator?.name}</div>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Email Address")}</span>
                  <div className="font-mono text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <span>{creator?.email}</span>
                    <button type="button" onClick={() => handleCopy(creator?.email, 'creator_email')} className="cursor-pointer opacity-60 hover:opacity-100">
                      <FiCopy className="text-[10px]"/>
                    </button>
                    {copiedKey === 'creator_email' && <span className="text-[9px] text-primary">{t("Copied")}</span>}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Phone")}</span>
                  <div className="font-mono text-slate-700 dark:text-slate-300">{creator?.phone || 'Not provided'}</div>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400 block">{t("Location")}</span>
                  <div className="text-slate-700 dark:text-slate-300">
                    {[creator?.city, creator?.country].filter(Boolean).join(', ') || 'Global'}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{t("Account Status")}{":"}</span>
                  <span className={`font-semibold ${creator?.is_active ? 'text-primary' : 'text-secondary'}`}>
                    {creator?.is_active ? 'Active' : 'Disabled'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-3">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">{t("Developer Controls")}</h3>
              <div className="space-y-2">
                <button type="button" onClick={() => setRenewalModalOpen(true)} className="w-full text-left px-3 py-2 rounded border border-primary/25 bg-primary/10 text-primary hover:bg-primary/10 dark:bg-primary/90 dark:border-primary dark:text-primary/80 text-xs font-semibold cursor-pointer transition-colors flex items-center justify-between">
                  <span>{t("Renew Subscription")}</span>
                  <FiRepeat />
                </button>

                <button type="button" onClick={() => handleUpdateStatus('past_due')} className="w-full text-left px-3 py-2 rounded border border-secondary/25 bg-secondary/10 text-secondary hover:bg-secondary/10 dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80 text-xs font-medium cursor-pointer transition-colors flex items-center justify-between">
                  <span>{t("Mark as Past Due / Awaiting Payment")}</span>
                  <FiClock />
                </button>

                <button type="button" onClick={() => handleUpdateStatus('expired')} className="w-full text-left px-3 py-2 rounded border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer transition-colors flex items-center justify-between">
                  <span>{t("Force Mark Expired")}</span>
                  <FiAlertCircle />
                </button>
              </div>
            </div>
          </div>
        </div>)}

      {activeTab === 'payments' && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{t("Transaction & Payment Ledger")}</h3>
              <p className="text-[11px] text-slate-400">{t("All recorded payments tied to this subscription or client")}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 text-[10px] uppercase font-semibold">
                  <th className="pb-2">{t("Payment ID")}</th>
                  <th className="pb-2">{t("Txn Reference")}</th>
                  <th className="pb-2">{t("Method & Gateway")}</th>
                  <th className="pb-2">{t("Amount")}</th>
                  <th className="pb-2">{t("Status")}</th>
                  <th className="pb-2">{t("Payment Date")}</th>
                  <th className="pb-2 text-right">{t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {payments.length === 0 ? (<tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      {t("No payment transactions recorded for this subscription.")}</td>
                  </tr>) : (payments.map((p: any) => (<tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 font-mono font-medium text-slate-400">#{p.id}</td>
                      <td className="py-2.5 font-mono text-[11px] font-medium text-slate-900 dark:text-white">
                        {p.transaction_id || '—'}
                      </td>
                      <td className="py-2.5 capitalize">
                        {p.payment_method || 'Direct'}
                        {p.payment_gateway && <span className="text-[10px] text-slate-400 ml-1">({p.payment_gateway})</span>}
                      </td>
                      <td className="py-2.5 font-mono font-semibold text-slate-900 dark:text-white">
                        {p.currency === 'BDT' ? '৳' : '$'}{Number(p.amount || 0).toFixed(2)} {p.currency}
                      </td>
                      <td className="py-2.5">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-semibold uppercase border ${p.status === 'successful' || p.status === 'completed'
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                          {p.status || 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-400 font-mono text-[11px]">
                        {p.payment_date ? new Date(p.payment_date).toLocaleString() : '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        {(p.status === 'pending' || !p.status) && (<button type="button" onClick={() => handleSettlePayment(p.id)} className="px-2.5 py-1 rounded bg-primary/10 text-primary hover:bg-primary/10 dark:bg-primary/90 dark:text-primary/80 border border-primary/25 dark:border-primary text-[10px] font-semibold cursor-pointer transition-colors">
                            {t("Mark Paid")}</button>)}
                      </td>
                    </tr>)))}
              </tbody>
            </table>
          </div>
        </div>)}

      {activeTab === 'history' && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{t("Purchase & Invoice History")}</h3>
              <p className="text-[11px] text-slate-400">{t("Orders placed by this client account")}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 text-[10px] uppercase font-semibold">
                  <th className="pb-2">{t("Order ID")}</th>
                  <th className="pb-2">{t("Purchase Code")}</th>
                  <th className="pb-2">{t("Package Plan")}</th>
                  <th className="pb-2">{t("Billing Term")}</th>
                  <th className="pb-2">{t("Total Amount")}</th>
                  <th className="pb-2">{t("Order Status")}</th>
                  <th className="pb-2">{t("Period Dates")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {purchases.length === 0 ? (<tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      {t("No prior purchase records found.")}</td>
                  </tr>) : (purchases.map((pu: any) => (<tr key={pu.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 font-mono font-medium text-slate-400">#{pu.id}</td>
                      <td className="py-2.5 font-mono text-[11px] font-medium text-slate-900 dark:text-white">
                        {pu.purchase_code}
                      </td>
                      <td className="py-2.5 font-medium">{pu.package_name || `Package #${pu.package_id}`}</td>
                      <td className="py-2.5 capitalize">{pu.billing_cycle || 'Monthly'}</td>
                      <td className="py-2.5 font-mono font-semibold text-slate-900 dark:text-white">
                        ${Number(pu.total_amount || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-semibold uppercase border ${pu.status === 'completed'
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                          {pu.status}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-slate-400">
                        {pu.period_start ? new Date(pu.period_start).toLocaleDateString() : '—'}
                        {' → '}
                        {pu.period_end ? new Date(pu.period_end).toLocaleDateString() : '—'}
                      </td>
                    </tr>)))}
              </tbody>
            </table>
          </div>
        </div>)}

      {renewalModalOpen && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full p-5 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiRepeat className="text-primary"/> {t("Renew Subscription Plan")}</h3>
                <p className="text-xs text-slate-500">
                  {t("Process renewal order and handle payment transaction for client &ldquo")}{";"}{creator?.name}{t("&rdquo")}{";"}</p>
              </div>
              <button type="button" onClick={() => setRenewalModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1">
                <FiX className="text-lg"/>
              </button>
            </div>

            <form onSubmit={handleRenewSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t("Select Package Plan")}</label>
                <select value={renewForm.package_id} onChange={(e: any) => {
                const nextPkgId = e.target.value;
                setRenewForm((prev: any) => {
                    const pkg = data?.available_packages?.find((p: any) => p.id === Number(nextPkgId));
                    let nextAmount = prev.amount;
                    if (pkg) {
                        const isYearly = prev.duration_type === 'yearly' || prev.duration_type === 'multiple_years';
                        const count = isYearly
                            ? (prev.duration_type === 'multiple_years' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1)
                            : (prev.duration_type === 'multiple_months' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1);
                        const currKey = `${prev.currency.toLowerCase()}_per_month`;
                        const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
                        nextAmount = isYearly ? monthlyRate * 12 * count : monthlyRate * count;
                    }
                    return {
                        ...prev,
                        package_id: nextPkgId,
                        amount: nextAmount ? String(nextAmount) : prev.amount,
                        notes: pkg ? `Subscription renewal for ${pkg.name}` : prev.notes,
                    };
                });
            }} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 font-medium">
                  {data?.available_packages?.map((p: any) => (<option key={p.id} value={p.id}>
                      {p.name} — ৳{p.bdt_per_month}{"/"}{t("mo | $")}{p.usd_per_month}{"/"}{t("mo")}</option>))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t("Duration Cycle")}</label>
                  <select value={renewForm.duration_type} onChange={(e: any) => {
                const nextType = e.target.value;
                setRenewForm((prev: any) => {
                    const pkg = data?.available_packages?.find((p: any) => p.id === Number(prev.package_id)) || data?.package;
                    let nextAmount = prev.amount;
                    if (pkg && nextType !== 'custom') {
                        const isYearly = nextType === 'yearly' || nextType === 'multiple_years';
                        const count = isYearly
                            ? (nextType === 'multiple_years' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1)
                            : (nextType === 'multiple_months' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1);
                        const currKey = `${prev.currency.toLowerCase()}_per_month`;
                        const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
                        nextAmount = isYearly ? monthlyRate * 12 * count : monthlyRate * count;
                    }
                    return {
                        ...prev,
                        duration_type: nextType,
                        amount: nextAmount ? String(nextAmount) : prev.amount,
                    };
                });
            }} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-500">
                    <option value="monthly">Monthly (1 Month)</option>
                    <option value="yearly">Yearly (1 Year)</option>
                    <option value="multiple_months">{t("Multiple Months")}</option>
                    <option value="multiple_years">{t("Multiple Years")}</option>
                    <option value="custom">{t("Custom End Date")}</option>
                  </select>
                </div>

                {renewForm.duration_type.startsWith('multiple') ? (<div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Multiplier (Count)
                    </label>
                    <input type="number" min="1" max="120" value={renewForm.duration_multiplier} onChange={(e: any) => {
                    const nextCount = Math.max(1, Number(e.target.value) || 1);
                    setRenewForm((prev: any) => {
                        const pkg = data?.available_packages?.find((p: any) => p.id === Number(prev.package_id)) || data?.package;
                        let nextAmount = prev.amount;
                        if (pkg) {
                            const isYearly = prev.duration_type === 'yearly' || prev.duration_type === 'multiple_years';
                            const currKey = `${prev.currency.toLowerCase()}_per_month`;
                            const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
                            nextAmount = isYearly ? monthlyRate * 12 * nextCount : monthlyRate * nextCount;
                        }
                        return {
                            ...prev,
                            duration_multiplier: e.target.value,
                            amount: nextAmount ? String(nextAmount) : prev.amount,
                        };
                    });
                }} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                  </div>) : renewForm.duration_type === 'custom' ? (<div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t("Custom Expiration Date")}</label>
                    <input type="date" required value={renewForm.custom_period_end} onChange={(e: any) => setRenewForm({ ...renewForm, custom_period_end: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                  </div>) : (<div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t("Renewal Start Point")}</label>
                    <select value={renewForm.extend_from} onChange={(e: any) => setRenewForm({ ...renewForm, extend_from: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none">
                      <option value="period_end">{t("Extend after Current Period End")}</option>
                      <option value="now">{t("Start from Today Immediately")}</option>
                    </select>
                  </div>)}
              </div>

              <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-3">
                <span className="text-xs font-bold text-slate-900 dark:text-white block uppercase tracking-wider">
                  {t("Payment Processing & Settlement")}</span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t("Payment Status")}</label>
                    <select value={renewForm.payment_status} onChange={(e: any) => setRenewForm({ ...renewForm, payment_status: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs text-slate-900 dark:text-white font-semibold focus:outline-none">
                      <option value="PAID">PAID (Record payment &amp; Activate immediately)</option>
                      <option value="UNPAID">UNPAID (Issue pending invoice to client)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t("Payment Method")}</label>
                    <select value={renewForm.payment_method} onChange={(e: any) => {
                const nextMethod = e.target.value;
                const nextCurrency = nextMethod === 'BKASH' ? 'BDT' : 'USD';
                setRenewForm((prev: any) => {
                    const pkg = data?.available_packages?.find((p: any) => p.id === Number(prev.package_id)) || data?.package;
                    let nextAmount = prev.amount;
                    if (pkg) {
                        const isYearly = prev.duration_type === 'yearly' || prev.duration_type === 'multiple_years';
                        const count = isYearly
                            ? (prev.duration_type === 'multiple_years' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1)
                            : (prev.duration_type === 'multiple_months' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1);
                        const currKey = `${nextCurrency.toLowerCase()}_per_month`;
                        const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
                        nextAmount = isYearly ? monthlyRate * 12 * count : monthlyRate * count;
                    }
                    return {
                        ...prev,
                        payment_method: nextMethod,
                        currency: nextCurrency,
                        amount: nextAmount ? String(nextAmount) : prev.amount,
                    };
                });
            }} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none">
                      <option value="BKASH">bKash (BDT)</option>
                      <option value="MANUAL_USD">{t("Manual USD")}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">{t("Currency")}</label>
                    <select value={renewForm.currency} onChange={(e: any) => {
                const nextCurr = e.target.value;
                const nextMethod = nextCurr === 'BDT' ? 'BKASH' : 'MANUAL_USD';
                setRenewForm((prev: any) => {
                    const pkg = data?.available_packages?.find((p: any) => p.id === Number(prev.package_id)) || data?.package;
                    let nextAmount = prev.amount;
                    if (pkg) {
                        const isYearly = prev.duration_type === 'yearly' || prev.duration_type === 'multiple_years';
                        const count = isYearly
                            ? (prev.duration_type === 'multiple_years' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1)
                            : (prev.duration_type === 'multiple_months' ? Math.max(1, Number(prev.duration_multiplier) || 1) : 1);
                        const currKey = `${nextCurr.toLowerCase()}_per_month`;
                        const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
                        nextAmount = isYearly ? monthlyRate * 12 * count : monthlyRate * count;
                    }
                    return {
                        ...prev,
                        currency: nextCurr,
                        payment_method: nextMethod,
                        amount: nextAmount ? String(nextAmount) : prev.amount,
                    };
                });
            }} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs text-slate-900 dark:text-white font-medium focus:outline-none">
                      <option value="BDT">BDT (৳)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Amount (Override or auto)
                    </label>
                    <input type="number" step="0.01" value={renewForm.amount} onChange={(e: any) => setRenewForm({ ...renewForm, amount: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t("Transaction / Ref ID")}</label>
                    <input type="text" value={renewForm.transaction_id} onChange={(e: any) => setRenewForm({ ...renewForm, transaction_id: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none"/>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t("Renewal Order Notes")}</label>
                <input type="text" value={renewForm.notes} onChange={(e: any) => setRenewForm({ ...renewForm, notes: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"/>
              </div>

              <div className="p-3.5 rounded bg-primary/10 border border-primary/25 text-xs text-slate-900 dark:text-white space-y-1">
                <div className="font-semibold flex items-center justify-between">
                  <span>{t("Calculated Term Preview")}{":"}</span>
                  <span className="font-mono">
                    {renewForm.currency === 'BDT' ? '৳' : '$'}
                    {renewForm.amount ? Number(renewForm.amount).toFixed(2) : preview.estimatedCost}{' '}
                    {renewForm.currency}
                  </span>
                </div>
                <div className="text-[11px] text-primary font-mono">
                  {t("New Active Period")}{":"}{' '}{preview.startDate} &rarr; {preview.endDate}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setRenewalModalOpen(false)} className="px-4 py-2 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={renewalSubmitting} className="px-5 py-2 rounded bg-primary hover:bg-primary/90 text-white text-xs font-semibold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5 transition-colors">
                  {renewalSubmitting ? (<div className="loader loader-sm loader-white"/>) : (<>
                      <FiCheckCircle /> Confirm &amp; Apply Renewal
                    </>)}
                </button>
              </div>
            </form>
        </div>)}
    </div>);
}
