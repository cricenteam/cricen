'use client';
import { useState, useEffect, useMemo, useContext } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BiPackage, BiRefresh, BiCheckCircle, BiRocket, BiCheckShield, BiServer, BiPhoneCall, BiEnvelope, BiSolidHeart } from 'react-icons/bi';
import Package from 'src/component/marketing/home/cards/Package';
import { SITE_MAIL, SITE_CONTACT } from 'src/lib/database/secret';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
import { getPackageMonthlyRate } from 'src/lib/paystation/currencies';

export default function PackagesPage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { currency: contextCurrency } = useContext<any>(Context) || {};
  const currency = String(contextCurrency || 'BDT').toUpperCase();
  const [billingCycle, setBillingCycle] = useState<any>('MONTHLY');
  const [packages, setPackages] = useState<any>([]);
  const [loading, setLoading] = useState<any>(true);
  const [creator, setCreator] = useState<any>(null);
  const [wishlistIds, setWishlistIds] = useState<any>([]);
  const [wishlistLoadingId, setWishlistLoadingId] = useState<any>(null);
  const [wishlistToast, setWishlistToast] = useState<any>('');

  const fetchPackages = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/home/packages');
      const data = await res.json();
      if (data.success && Array.isArray(data.packages)) {
        setPackages(data.packages.filter((p: any) => p.is_public !== false && p.is_active !== false));
      } else {
        setPackages([]);
      }
    } catch (err: any) {
      console.error('Failed to load packages:', err);
      setPackages([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchWishlist = async () => {
    try {
      const res = await fetch('/api/home/wishlist');
      const data = await res.json();
      if (data.success && Array.isArray(data.package_ids)) {
        setWishlistIds(data.package_ids);
      }
    } catch {}
  };

  useEffect(() => {
    fetchPackages();
    fetch('/api/home/session')
      .then((res: any) => res.json())
      .then((data: any) => {
        if (data.success && data.creator) {
          setCreator(data.creator);
          fetchWishlist();
        }
      })
      .catch(() => setCreator(null));
  }, []);

  const handleToggleWishlist = async (packageId: any) => {
    if (!creator) {
      router.push(`/creator/login?redirect=${encodeURIComponent('/packages')}`);
      return;
    }
    setWishlistLoadingId(Number(packageId));
    try {
      const res = await fetch('/api/home/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId: Number(packageId), creatorId: Number(creator.id), action: 'toggle' }),
      });
      const data = await res.json();
      if (data.success) {
        setWishlistIds(data.isWishlisted ? [Number(packageId)] : []);
        setWishlistToast(data.message ? t(data.message) : (data.isWishlisted ? t('Package saved to wishlist!') : t('Removed from wishlist.')));
        setTimeout(() => setWishlistToast(''), 3500);
      } else {
        setWishlistToast(data.error ? t(data.error) : t('Failed to update wishlist'));
        setTimeout(() => setWishlistToast(''), 3500);
      }
    } catch (err: any) {
      console.error('Error toggling wishlist:', err);
    } finally {
      setWishlistLoadingId(null);
    }
  };

  const sortedPackages = useMemo(() => {
    const getPrice = (pkg: any) => {
      const monthlyRate = getPackageMonthlyRate(pkg, currency);
      return billingCycle === 'YEARLY' ? monthlyRate * 12 : monthlyRate;
    };
    return [...(packages || [])]
      .filter((pkg: any) => pkg.is_public !== false && pkg.is_active !== false)
      .sort((a: any, b: any) => {
        const priceA = getPrice(a);
        const priceB = getPrice(b);
        if (priceA !== priceB) return priceA - priceB;
        return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
      });
  }, [packages, billingCycle, currency]);

  return (<div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14 relative">
    {wishlistToast && (<div className="fixed top-20 right-6 z-50 flex items-center gap-2 bg-surface text-fg px-4 py-2.5 rounded-md border border-border text-xs font-medium">
      <BiSolidHeart className="text-primary text-base"/>
      <span>{wishlistToast}</span>
    </div>)}

    <div className="text-center max-w-3xl mx-auto space-y-4">
      <h1 className="text-3xl sm:text-5xl font-semibold text-fg tracking-tight leading-tight">
        {t("Invest in Your Educational Excellence")}
      </h1>

      <p className="text-sm sm:text-base text-fg-muted leading-relaxed">
        {t("Predictable subscription tiers designed for schools, academies, colleges, and training institutes. Every plan includes automated student records, dedicated portal isolation, and instant subdomain provisioning.")}
      </p>

      <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
        <div className="bg-surface p-1 rounded-md border border-border inline-flex items-center gap-1 text-xs font-medium">
          <button type="button" onClick={() => setBillingCycle('MONTHLY')} className={`px-3.5 py-1.5 rounded transition-colors cursor-pointer ${billingCycle === 'MONTHLY'
            ? 'bg-primary text-light'
            : 'text-fg-muted hover:text-fg'}`}>
            {t("Monthly Billing")}
          </button>
          <button type="button" onClick={() => setBillingCycle('YEARLY')} className={`px-3.5 py-1.5 rounded transition-colors cursor-pointer ${billingCycle === 'YEARLY'
            ? 'bg-primary text-light'
            : 'text-fg-muted hover:text-fg'}`}>
            {t("Annual Billing")}
          </button>
        </div>
      </div>
    </div>

    {loading ? (<LoadingScreen fullScreen={false} label="Loading subscription packages..."/>) : sortedPackages.length === 0 ? (<div className="magic-card py-14 text-center max-w-md mx-auto space-y-4 p-8">
      <div className="w-12 h-12 mx-auto rounded-md bg-secondary-soft flex items-center justify-center text-secondary text-xl border border-secondary-border">
        <BiPackage />
      </div>
      <h3 className="text-base font-semibold text-fg">{t("No Packages Found")}</h3>
      <p className="text-xs text-fg-muted leading-relaxed">
        {t("Subscription tiers will appear here once published in the administrative system.")}
      </p>
      <button type="button" onClick={fetchPackages} className="magic-btn-primary text-xs cursor-pointer">
        <BiRefresh className="text-base"/>
        <span>{t("Refresh Plans")}</span>
      </button>
    </div>) : (<div className="space-y-6">
      {creator?.has_used_trial && (
        <div className="p-3 rounded-md bg-secondary-soft border border-secondary-border text-secondary text-xs font-medium text-center">
          {t("Your one-time free trial has already been claimed. Please choose any paid plan below to continue or upgrade.")}
        </div>
      )}

      <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch">
        {sortedPackages.map((pkg: any, idx: any) => {
          const isTrial = Boolean(pkg.is_trial) || Number(pkg.bdt_per_month ?? 0) === 0;
          const monthlyRate = isTrial ? 0 : getPackageMonthlyRate(pkg, currency);
          const price = !isTrial && billingCycle === 'YEARLY' ? monthlyRate * 12 : monthlyRate;
          const hasExplicitPopular = sortedPackages.some((p: any) => Boolean(p.is_popular));
          const isPopular = hasExplicitPopular ? Boolean(pkg.is_popular) : sortedPackages.length >= 3 && idx === 1;
          return (<Package key={pkg.id} pkg={{ ...pkg, popular: isPopular }} price={price} billingCycle={billingCycle} currency={currency} trialUsed={Boolean(creator?.has_used_trial)} isWishlisted={wishlistIds.includes(Number(pkg.id))} onToggleWishlist={handleToggleWishlist} wishlistLoading={wishlistLoadingId === Number(pkg.id)}/>);
        })}
      </div>
    </div>)}

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-border">
      <div className="magic-card flex items-start gap-3.5 p-5">
        <div className="w-10 h-10 rounded-md bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-center text-lg shrink-0">
          <BiRocket />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-fg">{t("Instant Provisioning")}</h4>
          <p className="text-xs text-fg-muted mt-1 leading-relaxed">
            {t("Subdomain, SSL encryption, and institutional databases are initialized automatically upon checkout settlement.")}
          </p>
        </div>
      </div>

      <div className="magic-card flex items-start gap-3.5 p-5">
        <div className="w-10 h-10 rounded-md bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-center text-lg shrink-0">
          <BiCheckShield />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-fg">{t("Full Data Isolation")}</h4>
          <p className="text-xs text-fg-muted mt-1 leading-relaxed">
            {t("Every institution operates with separated security boundaries, automated audit logs, and encrypted cloud backups.")}
          </p>
        </div>
      </div>

      <div className="magic-card flex items-start gap-3.5 p-5">
        <div className="w-10 h-10 rounded-md bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-center text-lg shrink-0">
          <BiServer />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-fg">{t("99.9% High Availability")}</h4>
          <p className="text-xs text-fg-muted mt-1 leading-relaxed">
            {t("Enterprise-grade uptime with geo-redundant server clusters ensuring seamless online classes, exams, and attendance.")}
          </p>
        </div>
      </div>
    </div>

    <div className="magic-card magic-dot-bg p-8 sm:p-10">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="space-y-4 max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-fg leading-snug">
            {t("Need a Custom Package for Your Educational Network?")}
          </h2>

          <p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
            {t("Managing a multi-campus school, large university, or district education board? Require custom student capacity, dedicated cloud VPS or on-premise servers, custom tenant modules, or legacy SIS data migration?")}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs text-fg-muted">
            <div className="flex items-center gap-2"><BiCheckCircle className="text-primary text-base shrink-0"/><span>{t("Custom Student, Teacher & Staff Quotas")}</span></div>
            <div className="flex items-center gap-2"><BiCheckCircle className="text-primary text-base shrink-0"/><span>{t("Dedicated High-Availability Server Clusters")}</span></div>
            <div className="flex items-center gap-2"><BiCheckCircle className="text-primary text-base shrink-0"/><span>{t("Bespoke Tenant Modules & API Integrations")}</span></div>
            <div className="flex items-center gap-2"><BiCheckCircle className="text-primary text-base shrink-0"/><span>{t("Direct 24/7 Creator Support & Dedicated SLA")}</span></div>
          </div>
        </div>

        <div className="lg:w-80 shrink-0 bg-surface p-6 rounded-xl border border-border flex flex-col gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-fg">{t("Support Desk")}</h3>
            <p className="text-[11px] text-fg-muted">
              {t("Talk directly with our technical architecture & creator support team.")}
            </p>
          </div>

          {creator?.id && (<Link href={`/creator/${creator.id}/tickets`} className="w-full magic-btn-primary text-xs">
            <span>{t("Open Support Ticket")}</span>
          </Link>)}

          <Link href="/contact?subject=Custom+Institutional+Package+Request" className="w-full magic-btn-secondary text-xs">
            <span>{t("Contact via Contact Page")}</span>
          </Link>

          <div className="pt-2 border-t border-border flex flex-col gap-1.5 text-[11px] text-fg-muted">
            {SITE_MAIL && (<div className="flex items-center gap-2 truncate">
              <BiEnvelope className="text-secondary shrink-0 text-xs"/>
              <a href={`mailto:${SITE_MAIL}`} className="hover:text-fg transition-colors truncate">{SITE_MAIL}</a>
            </div>)}
            {SITE_CONTACT && (<div className="flex items-center gap-2 truncate">
              <BiPhoneCall className="text-secondary shrink-0 text-xs"/>
              <a href={`tel:${SITE_CONTACT}`} className="hover:text-fg transition-colors truncate">{SITE_CONTACT}</a>
            </div>)}
          </div>
        </div>
      </div>
    </div>
  </div>);
}
