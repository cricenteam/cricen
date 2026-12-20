'use client';
import { useState, useEffect, useMemo } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function SubscriptionForm({ packages: initialPackages = null, onSuccess, onCancel, apiEndpoint = '/api/developer/subscriptions', }: any) {
  const { t } = useTranslation('common');
    const [packages, setPackages] = useState<any>(() => (Array.isArray(initialPackages) ? initialPackages : []));
    const [loadingPackages, setLoadingPackages] = useState<any>(() => !(Array.isArray(initialPackages) && initialPackages.length > 0));
    const [creatorEmail, setCreatorEmail] = useState<any>('');
    const [checkingEmail, setCheckingEmail] = useState<any>(false);
    const [creatorFound, setCreatorFound] = useState<any>(null);
    const [creatorError, setCreatorError] = useState<any>('');
    const [selectedPackageId, setSelectedPackageId] = useState<any>(() => Array.isArray(initialPackages) && initialPackages.length > 0 ? String(initialPackages[0].id) : '');
    const [durationType, setDurationType] = useState<any>('monthly');
    const [customUnit, setCustomUnit] = useState<any>('months');
    const [customMultiplier, setCustomMultiplier] = useState<any>(1);
    const [currency, setCurrency] = useState<any>('USD');
    const [customAmount, setCustomAmount] = useState<any>('');
    const [paymentStatus, setPaymentStatus] = useState<any>('PAID');
    const [notes, setNotes] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const [formError, setFormError] = useState<any>('');
    const [formSuccess, setFormSuccess] = useState<any>('');
    useEffect(() => {
        if (Array.isArray(initialPackages) && initialPackages.length > 0) {
            setPackages(initialPackages);
            setSelectedPackageId((prev: any) => prev || String(initialPackages[0].id));
            setLoadingPackages(false);
            return;
        }
        let isMounted = true;
        setLoadingPackages(true);
        fetch('/api/developer/packages')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!isMounted)
                return;
            const pkgs = data.records || data.packages || [];
            setPackages(pkgs);
            if (pkgs.length > 0) {
                setSelectedPackageId((prev: any) => prev || String(pkgs[0].id));
            }
        })
            .catch((err: any) => console.error('Error loading packages for subscription:', err))
            .finally(() => {
            if (isMounted)
                setLoadingPackages(false);
        });
        return () => {
            isMounted = false;
        };
    }, []);
    const handleCheckCreator = async (e?: any) => {
        if (e)
            e.preventDefault();
        const trimmed = creatorEmail.trim().toLowerCase();
        if (!trimmed) {
            setCreatorError('Please enter a creator email address to verify.');
            setCreatorFound(null);
            return;
        }
        if (!trimmed.includes('@') || !trimmed.includes('.')) {
            setCreatorError('Please enter a valid email address (e.g. principal@greenwood.edu).');
            setCreatorFound(null);
            return;
        }
        setCheckingEmail(true);
        setCreatorError('');
        setFormError('');
        try {
            const res = await fetch(`/api/developer/creators?email=${encodeURIComponent(trimmed)}`);
            const data = await res.json();
            if (data.success && data.found && data.creator) {
                setCreatorFound(data.creator);
                if (data.creator.is_active === false) {
                    setCreatorError('Creator found, but this account is currently disabled/inactive. Subscriptions can only be assigned to active accounts.');
                }
                else {
                    setCreatorError('');
                }
            }
            else {
                setCreatorFound(null);
                setCreatorError(data.message || 'No registered creator found with this email address.');
            }
        }
        catch (err: any) {
            setCreatorFound(null);
            setCreatorError('Network error checking creator availability.');
        }
        finally {
            setCheckingEmail(false);
        }
    };
    const currentPackage = useMemo(() => {
        return packages.find((p: any) => String(p.id) === String(selectedPackageId)) || null;
    }, [packages, selectedPackageId]);
    const durationInfo = useMemo(() => {
        const now = new Date();
        const end = new Date(now);
        let months = 1;
        let years = 0;
        let label = '1 Month';
        let billingCycle = 'monthly';
        let apiDurationType = 'monthly';
        let apiMultiplier = 1;
        switch (durationType) {
            case 'monthly':
                months = 1;
                label = '1 Month (Standard Monthly)';
                billingCycle = 'monthly';
                apiDurationType = 'monthly';
                apiMultiplier = 1;
                end.setMonth(end.getMonth() + 1);
                break;
            case '2_months':
                months = 2;
                label = '2 Months';
                billingCycle = 'custom';
                apiDurationType = 'multiple_months';
                apiMultiplier = 2;
                end.setMonth(end.getMonth() + 2);
                break;
            case '3_months':
                months = 3;
                label = '3 Months (Quarterly)';
                billingCycle = 'custom';
                apiDurationType = 'multiple_months';
                apiMultiplier = 3;
                end.setMonth(end.getMonth() + 3);
                break;
            case '6_months':
                months = 6;
                label = '6 Months (Semi-Annual)';
                billingCycle = 'custom';
                apiDurationType = 'multiple_months';
                apiMultiplier = 6;
                end.setMonth(end.getMonth() + 6);
                break;
            case 'yearly':
                years = 1;
                months = 12;
                label = '1 Year (Standard Yearly)';
                billingCycle = 'yearly';
                apiDurationType = 'yearly';
                apiMultiplier = 1;
                end.setFullYear(end.getFullYear() + 1);
                break;
            case '2_years':
                years = 2;
                months = 24;
                label = '2 Years';
                billingCycle = 'yearly';
                apiDurationType = 'multiple_years';
                apiMultiplier = 2;
                end.setFullYear(end.getFullYear() + 2);
                break;
            case '3_years':
                years = 3;
                months = 36;
                label = '3 Years';
                billingCycle = 'yearly';
                apiDurationType = 'multiple_years';
                apiMultiplier = 3;
                end.setFullYear(end.getFullYear() + 3);
                break;
            case 'custom':
                const mult = Math.max(1, parseInt(customMultiplier, 10) || 1);
                apiMultiplier = mult;
                if (customUnit === 'years') {
                    years = mult;
                    months = mult * 12;
                    label = `${mult} Year${mult > 1 ? 's' : ''}`;
                    billingCycle = 'yearly';
                    apiDurationType = 'multiple_years';
                    end.setFullYear(end.getFullYear() + mult);
                }
                else {
                    months = mult;
                    label = `${mult} Month${mult > 1 ? 's' : ''}`;
                    billingCycle = mult === 12 ? 'yearly' : 'custom';
                    apiDurationType = 'multiple_months';
                    end.setMonth(end.getMonth() + mult);
                }
                break;
            default:
                months = 1;
                end.setMonth(end.getMonth() + 1);
        }
        return {
            months,
            years,
            label,
            billingCycle,
            apiDurationType,
            apiMultiplier,
            startDate: now,
            endDate: end,
        };
    }, [durationType, customUnit, customMultiplier]);
    const autoPrice = useMemo(() => {
        if (!currentPackage)
            return 0;
        const currKey = `${currency.toLowerCase()}_per_month`;
        const moPrice = Number(currentPackage[currKey] ?? currentPackage.bdt_per_month ?? 0);
        if (durationInfo.years > 0) {
            return moPrice * 12 * durationInfo.years;
        }
        return moPrice * durationInfo.months;
    }, [currentPackage, durationInfo, currency]);
    const effectivePrice = customAmount !== '' ? Number(customAmount) : autoPrice;
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setFormError('');
        setFormSuccess('');
        if (!creatorFound?.id || !creatorFound.is_active) {
            setFormError('Please verify an active, registered creator before granting the subscription.');
            return;
        }
        if (!selectedPackageId) {
            setFormError('Please select a package plan.');
            return;
        }
        setSubmitting(true);
        try {
            const payload = {
                creator_id: creatorFound.id,
                creator_email: creatorFound.email,
                package_id: Number(selectedPackageId),
                duration_type: durationInfo.apiDurationType,
                duration_multiplier: durationInfo.apiMultiplier,
                period_start: durationInfo.startDate.toISOString(),
                period_end: durationInfo.endDate.toISOString(),
                currency,
                amount: Math.max(0, Number(effectivePrice) || 0),
                payment_status: paymentStatus,
                notes: notes.trim() || undefined,
            };
            const res = await fetch(apiEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFormSuccess(data.message || 'Subscription processed successfully.');
                setCreatorEmail('');
                setCreatorFound(null);
                setCustomAmount('');
                setNotes('');
                if (onSuccess) {
                    setTimeout(() => {
                        onSuccess(data);
                    }, 600);
                }
            }
            else {
                setFormError(data.error || 'Failed to create subscription.');
            }
        }
        catch (err: any) {
            setFormError(err.message || 'Network error submitting subscription.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const isCreatorReady = Boolean(creatorFound && creatorFound.is_active);
    return (<div className="w-full magic-card p-4 space-y-4 mb-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-fg tracking-tight">
              {t("Create & Assign Subscription")}</h3>
            <span className="magic-pill text-[9px]">
              {t("Developer Console")}</span>
          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Step 1: Check creator email availability. Step 2: Select plan, duration, and grant paid or unpaid invoice.")}</p>
        </div>

        {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
            {t("Close")}</button>)}
      </div>

      {formError && (<div className="p-3 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-medium">
          {formError}
        </div>)}

      {formSuccess && (<div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-secondary text-xs font-medium">
          {formSuccess}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 rounded-lg bg-bg-subtle border border-border space-y-3">
          <label className="block text-xs font-semibold text-fg uppercase tracking-wider">
            {t("1. Creator Account Identification")}</label>

          <div className="space-y-2">
            <label className="block text-[11px] font-medium text-fg-muted">
              {t("Creator Email Address")}</label>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input type="email" required value={creatorEmail} onChange={(e: any) => {
            setCreatorEmail(e.target.value);
            if (creatorFound) {
                setCreatorFound(null);
            }
            setCreatorError('');
        }} onKeyDown={(e: any) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                handleCheckCreator();
            }
        }} className={`input-style flex-1 text-xs ${isCreatorReady
            ? 'border-secondary ring-1 ring-secondary-border'
            : creatorError
                ? 'border-primary-border'
                : ''}`}/>

              <button type="button" onClick={handleCheckCreator} disabled={checkingEmail || !creatorEmail.trim()} className="magic-btn-primary px-3.5 py-1.5 text-xs whitespace-nowrap disabled:opacity-50 cursor-pointer">
                {checkingEmail ? 'Checking...' : 'Check Availability'}
              </button>
            </div>
          </div>

          {creatorFound && (<div className={`p-3.5 rounded-lg border bg-surface text-xs space-y-2.5 transition-colors ${creatorFound.is_active
                ? 'border-secondary-border'
                : 'border-primary-border'}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-fg">
                    {creatorFound.name}
                  </span>
                  <span className="font-mono text-[10px] text-fg-muted font-medium tabular-nums">
                    {t("ID #")}{creatorFound.id}
                  </span>
                  {creatorFound.is_active ? (<span className="magic-pill-secondary text-[9px]">
                      {t("Active & Available")}</span>) : (<span className="magic-pill-primary text-[9px]">
                      {t("Disabled / Inactive")}</span>)}
                  {creatorFound.is_verified && (<span className="magic-pill text-[9px]">
                      {t("Verified")}</span>)}
                </div>

                <button type="button" onClick={() => {
                setCreatorFound(null);
                setCreatorEmail('');
                setCreatorError('');
            }} className="text-[11px] text-fg-muted hover:text-fg underline cursor-pointer text-left sm:text-right">
                  {t("Change Creator")}</button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                <div>
                  <span className="text-[10px] text-fg-subtle uppercase font-semibold block">{t("Email")}</span>
                  <span className="font-mono text-fg truncate block">
                    {creatorFound.email}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-fg-subtle uppercase font-semibold block">{t("Location")}</span>
                  <span className="text-fg truncate block">
                    {creatorFound.city || creatorFound.country || 'Individual Creator'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-fg-subtle uppercase font-semibold block">{t("Phone")}</span>
                  <span className="font-mono text-fg tabular-nums truncate block">
                    {creatorFound.phone || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-fg-subtle uppercase font-semibold block">{t("Location")}</span>
                  <span className="text-fg truncate block">
                    {[creatorFound.city, creatorFound.country].filter(Boolean).join(', ') || 'Global'}
                  </span>
                </div>
              </div>
            </div>)}

          {creatorError && (<div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-xs font-medium text-primary">
              {creatorError}
            </div>)}
        </div>

        {!isCreatorReady ? (<div className="p-6 rounded-lg bg-bg-subtle border border-dashed border-border text-center space-y-1">
            <div className="text-xs font-medium text-fg">
              {t("Step 2: Subscription Configuration Locked")}</div>
            <div className="text-[11px] text-fg-muted">
              {t("Enter the creator email address and click \"Check Availability\" above to verify the creator and unlock plan selection, duration, and pricing options.")}</div>
          </div>) : (<>
            <div className="p-3.5 rounded-lg bg-bg-subtle border border-border space-y-2.5">
              <label className="block text-xs font-semibold text-fg uppercase tracking-wider">
                {t("2. Package Plan Tier")}</label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    Select Package (Includes Public &amp; Custom Plans)
                  </label>
                  {loadingPackages ? (<div className="py-1.5 flex items-center">
                      <div className="loader loader-sm"/>
                    </div>) : (<select value={selectedPackageId} onChange={(e: any) => setSelectedPackageId(e.target.value)} className="input-style text-xs cursor-pointer">
                      {packages.map((pkg: any) => (<option key={pkg.id} value={pkg.id}>
                          #{pkg.id} - {pkg.name} {pkg.is_public === false ? '[Custom / Private]' : '[Public]'} {t("&bull; ৳")}{Number(pkg.bdt_per_month ?? 0).toFixed(2)}/mo (${Number(pkg.usd_per_month ?? 0).toFixed(2)})
                        </option>))}
                    </select>)}
                </div>

                {currentPackage && (<div className="p-2.5 rounded-lg bg-surface border border-border text-[11px] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-fg truncate">
                        {currentPackage.name}
                      </span>
                      <span className={currentPackage.is_public === false ? 'magic-pill-primary text-[9px]' : 'magic-pill text-[9px]'}>
                        {currentPackage.is_public === false ? 'Custom Tier' : 'Public Tier'}
                      </span>
                    </div>
                    <div className="text-fg-muted font-mono tabular-nums text-[10px]">
                      {t("BDT: ৳")}{Number(currentPackage.bdt_per_month ?? 0).toFixed(2)}/mo &bull; USD: ${Number(currentPackage.usd_per_month ?? 0).toFixed(2)}{"/"}{t("mo")}</div>
                    <div className="text-fg-muted text-[10px]">
                      {t("Grace Period")}{":"}{' '}<span className="font-mono font-medium tabular-nums text-fg">{currentPackage.grace_period ?? 3} {t("days")}</span> {t("after expiration")}</div>
                  </div>)}
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-bg-subtle border border-border space-y-2.5">
              <label className="block text-xs font-semibold text-fg uppercase tracking-wider">
                {t("3. Subscription Duration & Term")}</label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Duration Term")}</label>
                  <select value={durationType} onChange={(e: any) => setDurationType(e.target.value)} className="input-style text-xs cursor-pointer">
                    <option value="monthly">1 Month (Monthly)</option>
                    <option value="2_months">{t("2 Months")}</option>
                    <option value="3_months">3 Months (Quarterly)</option>
                    <option value="6_months">6 Months (Half-Yearly)</option>
                    <option value="yearly">1 Year (Yearly)</option>
                    <option value="2_years">{t("2 Years")}</option>
                    <option value="3_years">{t("3 Years")}</option>
                    <option value="custom">{t("Custom Multiplier...")}</option>
                  </select>
                </div>

                {durationType === 'custom' ? (<div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">
                        {t("Count")}</label>
                      <input type="number" min="1" value={customMultiplier} onChange={(e: any) => setCustomMultiplier(e.target.value)} className="input-style text-xs font-mono tabular-nums"/>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">
                        {t("Unit")}</label>
                      <select value={customUnit} onChange={(e: any) => setCustomUnit(e.target.value)} className="input-style text-xs">
                        <option value="months">{t("Months")}</option>
                        <option value="years">{t("Years")}</option>
                      </select>
                    </div>
                  </div>) : (<div className="p-2.5 rounded-lg bg-surface border border-border flex flex-col justify-center">
                    <span className="text-[10px] text-fg-subtle uppercase font-semibold">{t("Active Span")}</span>
                    <span className="text-xs font-medium text-fg">
                      {durationInfo.label}
                    </span>
                  </div>)}

                <div className="p-2.5 rounded-lg bg-surface border border-border flex flex-col justify-center">
                  <span className="text-[10px] text-fg-subtle uppercase font-semibold">{t("Calculated Period")}</span>
                  <span className="text-[11px] font-mono tabular-nums text-fg-muted mt-0.5">
                    {durationInfo.startDate.toLocaleDateString()} &rarr; {durationInfo.endDate.toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-bg-subtle border border-border space-y-2.5">
              <label className="block text-xs font-semibold text-fg uppercase tracking-wider">
                {t("4. Payment Status & Pricing")}</label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1 space-y-1.5">
                  <label className="block text-[11px] font-medium text-fg-muted">
                    {t("Payment State")}</label>
                  <div className="space-y-1.5">
                    <label className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${paymentStatus === 'PAID'
                ? 'bg-secondary-soft border-secondary-border text-secondary'
                : 'bg-surface border-border text-fg'}`}>
                      <input type="radio" name="payment_status" value="PAID" checked={paymentStatus === 'PAID'} onChange={() => setPaymentStatus('PAID')} className="mt-0.5 cursor-pointer accent-secondary"/>
                      <div>
                        <div className="text-xs font-semibold">Paid (Grant &amp; Activate Now)</div>
                        <div className="text-[10px] text-fg-muted leading-tight mt-0.5">
                          {t("Creates completed purchase and successful payment receipt. Subscription starts immediately.")}</div>
                      </div>
                    </label>

                    <label className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${paymentStatus === 'UNPAID'
                ? 'bg-primary-soft border-primary-border text-primary'
                : 'bg-surface border-border text-fg'}`}>
                      <input type="radio" name="payment_status" value="UNPAID" checked={paymentStatus === 'UNPAID'} onChange={() => setPaymentStatus('UNPAID')} className="mt-0.5 cursor-pointer accent-primary"/>
                      <div>
                        <div className="text-xs font-semibold">Unpaid (Issue Invoice to Creator)</div>
                        <div className="text-[10px] text-fg-muted leading-tight mt-0.5">
                          {t("Appears in creator panel with \"Pay Now\" checkout button. Activates after payment.")}</div>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-fg-muted mb-1">
                      {t("Currency")}</label>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setCurrency('USD')} className={`flex-1 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors ${currency === 'USD'
                ? 'bg-primary text-light border-primary'
                : 'bg-surface text-fg border-border hover:bg-surface-hover'}`}>
                        USD ($)
                      </button>
                      <button type="button" onClick={() => setCurrency('BDT')} className={`flex-1 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors ${currency === 'BDT'
                ? 'bg-primary text-light border-primary'
                : 'bg-surface text-fg border-border hover:bg-surface-hover'}`}>
                        BDT (৳)
                      </button>
                    </div>

                    <div className="mt-3">
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">
                        Settlement Amount ({currency === 'BDT' ? '৳ BDT' : '$ USD'})
                      </label>
                      <input type="number" step="0.01" min="0" value={customAmount} onChange={(e: any) => setCustomAmount(e.target.value)} className="input-style text-xs font-mono font-medium tabular-nums"/>
                      <div className="text-[10px] text-fg-subtle tabular-nums mt-1">
                        {t("Auto calculated from tier")}{":"}{' '}{currency === 'BDT' ? '৳' : '$'}{autoPrice.toFixed(2)}{". "}{t("Leave empty or customize")}{"."}</div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-fg-muted mb-1">
                      {t("Internal Memo / Notes")}</label>
                    <textarea rows={4} value={notes} onChange={(e: any) => setNotes(e.target.value)} className="input-style text-xs"/>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                  {t("Cancel")}</button>)}
              <button type="submit" disabled={submitting || !isCreatorReady} className="magic-btn-primary px-4 py-1.5 text-xs disabled:opacity-50 cursor-pointer min-w-[160px]">
                {submitting ? (<div className="loader loader-sm loader-white"/>) : paymentStatus === 'PAID' ? ('Grant Paid Subscription') : ('Issue Unpaid Invoice')}
              </button>
            </div>
          </>)}
      </form>
    </div>);
}
