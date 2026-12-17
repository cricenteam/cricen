'use client';
import { useState, useEffect, useMemo, useContext } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BiLoaderAlt, BiPackage, BiRefresh, BiCheckCircle, BiSupport, BiRocket, BiCheckShield, BiServer, BiMessageSquareDetail, BiPhoneCall, BiEnvelope, BiArrowBack, BiX, BiHeart, BiSolidHeart, } from 'react-icons/bi';
import Package from 'src/component/marketing/home/cards/Package';
import { SITE_MAIL, SITE_CONTACT } from 'src/lib/database/secret';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
export default function PackagesPage() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const { setCurrency: setContextCurrency } = useContext<any>(Context) || {};
    const currency = 'BDT';
    const handleSelectCurrency = () => {
        if (typeof setContextCurrency === 'function') {
            setContextCurrency('BDT');
        }
    };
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
            const res = await fetch('/api/marketing/packages');
            const data = await res.json();
            if (data.success && Array.isArray(data.packages)) {
                setPackages(data.packages.filter((p: any) => p.is_public !== false && p.is_active !== false));
            }
            else {
                setPackages([]);
            }
        }
        catch (err: any) {
            console.error('Failed to load packages:', err);
            setPackages([]);
        }
        finally {
            setLoading(false);
        }
    };
    const fetchWishlist = async () => {
        try {
            const res = await fetch('/api/marketing/creator/wishlist');
            const data = await res.json();
            if (data.success && Array.isArray(data.package_ids)) {
                setWishlistIds(data.package_ids);
            }
        }
        catch (e: any) {
        }
    };
    useEffect(() => {
        fetchPackages();
        fetch('/api/marketing/creator/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'me' }),
        })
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
            const res = await fetch('/api/marketing/creator/wishlist', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    packageId: Number(packageId),
                    creatorId: Number(creator.id),
                    action: 'toggle',
                }),
            });
            const data = await res.json();
            if (data.success) {
                if (data.isWishlisted) {
                    setWishlistIds([Number(packageId)]);
                }
                else {
                    setWishlistIds([]);
                }
                setWishlistToast(data.message ? t(data.message) : (data.isWishlisted ? t('Package saved to wishlist!') : t('Removed from wishlist.')));
                setTimeout(() => setWishlistToast(''), 3500);
            }
            else {
                setWishlistToast(data.error ? t(data.error) : t('Failed to update wishlist'));
                setTimeout(() => setWishlistToast(''), 3500);
            }
        }
        catch (err: any) {
            console.error('Error toggling wishlist:', err);
        }
        finally {
            setWishlistLoadingId(null);
        }
    };
    const sortedPackages = useMemo(() => {
        const getPrice = (pkg: any) => {
            const currKey = `${currency.toLowerCase()}_per_month`;
            const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
            return billingCycle === 'YEARLY' ? monthlyRate * 12 : monthlyRate;
        };
        return [...(packages || [])]
            .filter((pkg: any) => pkg.is_public !== false && pkg.is_active !== false)
            .sort((a: any, b: any) => {
            const priceA = getPrice(a);
            const priceB = getPrice(b);
            if (priceA !== priceB)
                return priceA - priceB;
            return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
        });
    }, [packages, billingCycle, currency]);
    return (<div className="w-full px-4 sm:px-6 lg:px-8 py-16 space-y-16 relative">
      {wishlistToast && (<div className="fixed top-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-semibold animate-fade-in">
          <BiSolidHeart className="text-primary text-base"/>
          <span>{wishlistToast}</span>
        </div>)}

      <div className="text-center max-w-3xl mx-auto space-y-4">
        <h1 className="text-4xl sm:text-5xl font-semibold text-slate-900 dark:text-white tracking-tight">
          {t("Invest in Your Educational Excellence")}</h1>

        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          {t("Predictable subscription tiers designed for schools, academies, colleges, and training institutes. Every plan includes automated student records, dedicated portal isolation, and instant subdomain provisioning.")}</p>

        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <div className="bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 inline-flex items-center gap-1.5 text-xs font-semibold shadow-xs">
            <button
              type="button"
              onClick={handleSelectCurrency}
              className="px-3 py-1.5 rounded-xl transition-all cursor-pointer font-semibold bg-secondary text-white shadow-xs"
            >
              BDT (৳)
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 inline-flex items-center gap-2 text-xs font-semibold shadow-xs">
            <button type="button" onClick={() => setBillingCycle('MONTHLY')} className={`px-4 py-1.5 rounded-xl transition-all cursor-pointer ${billingCycle === 'MONTHLY'
            ? 'bg-secondary text-white shadow-md shadow-secondary/25'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>
              {t("Monthly Billing")}</button>
            <button type="button" onClick={() => setBillingCycle('YEARLY')} className={`px-4 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${billingCycle === 'YEARLY'
            ? 'bg-secondary text-white shadow-md shadow-secondary/25'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>
              {t("Annual Billing")}</button>
          </div>
        </div>
      </div>

      {loading ? (<LoadingScreen fullScreen={false} label="Loading subscription packages..."/>) : sortedPackages.length === 0 ? (<div className="py-16 text-center max-w-md mx-auto space-y-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xs">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-secondary/10 flex items-center justify-center text-secondary text-2xl border border-secondary/20">
            <BiPackage />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("No Packages Found")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {t("Subscription tiers will appear here once published in the administrative system.")}</p>
          <button type="button" onClick={fetchPackages} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-secondary hover:bg-secondary-dark transition-all cursor-pointer">
            <BiRefresh className="text-base"/>
            <span>{t("Refresh Plans")}</span>
          </button>
        </div>) : (<div className="space-y-6">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
            <span>
              {sortedPackages.length === 1
                ? t('Showing {{count}} available plan (arranged from lowest to highest)', { count: 1 })
                : t('Showing {{count}} available plans (arranged from lowest to highest)', { count: sortedPackages.length })}
            </span>
            <button type="button" onClick={fetchPackages} className="flex items-center gap-1 hover:text-secondary transition-colors cursor-pointer">
              <BiRefresh className="text-sm"/>
              <span>{t("Refresh")}</span>
            </button>
          </div>

          <div className={`grid gap-8 grid-cols-1 sm:grid-cols-2 md:grid-cols-3`}>
            {sortedPackages.map((pkg: any, idx: any) => {
                const currKey = `${currency.toLowerCase()}_per_month`;
                const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
                const price = billingCycle === 'YEARLY' ? monthlyRate * 12 : monthlyRate;
                const hasExplicitPopular = sortedPackages.some((p: any) => Boolean(p.is_popular));
                const isPopular = hasExplicitPopular
                    ? Boolean(pkg.is_popular)
                    : sortedPackages.length >= 3 && idx === 1;
                return (<Package key={pkg.id} pkg={{ ...pkg, popular: isPopular }} price={price} billingCycle={billingCycle} currency={currency} isWishlisted={wishlistIds.includes(Number(pkg.id))} onToggleWishlist={handleToggleWishlist} wishlistLoading={wishlistLoadingId === Number(pkg.id)}/>);
            })}
          </div>
        </div>)}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200/70 dark:border-slate-800">
        <div className="flex items-start gap-3.5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-secondary text-white dark:text-dark flex items-center justify-center text-xl shrink-0">
            <BiRocket />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t("Instant Provisioning")}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t("Subdomain, SSL encryption, and institutional databases are initialized automatically upon checkout settlement.")}</p>
          </div>
        </div>

        <div className="flex items-start gap-3.5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-secondary text-white dark:text-dark flex items-center justify-center text-xl shrink-0">
            <BiCheckShield />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t("Full Data Isolation")}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t("Every institution operates with separated security boundaries, automated audit logs, and encrypted cloud backups.")}</p>
          </div>
        </div>

        <div className="flex items-start gap-3.5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-secondary text-white dark:text-dark flex items-center justify-center text-xl shrink-0">
            <BiServer />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t("99.9% High Availability")}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t("Enterprise-grade uptime with geo-redundant server clusters ensuring seamless online classes, exams, and attendance.")}</p>
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl bg-linear-to-br from-slate-900 via-slate-900 to-secondary-dark text-white p-8 sm:p-10 lg:p-12 shadow-2xl border border-secondary/30">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-secondary/20 blur-3xl pointer-events-none"/>
        <div className="absolute bottom-0 left-1/3 -mb-20 w-64 h-64 rounded-full bg-primary/20 blur-3xl pointer-events-none"/>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-snug">
              {t("Need a Custom Package for Your Educational Network?")}</h2>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t("Managing a multi-campus school, large university, or district education board? Require custom student capacity, dedicated cloud VPS or on-premise servers, custom tenant modules, or legacy SIS data migration?")}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <BiCheckCircle className="text-primary text-base shrink-0"/>
                <span>{t("Custom Student, Teacher & Staff Quotas")}</span>
              </div>
              <div className="flex items-center gap-2">
                <BiCheckCircle className="text-primary text-base shrink-0"/>
                <span>{t("Dedicated High-Availability Server Clusters")}</span>
              </div>
              <div className="flex items-center gap-2">
                <BiCheckCircle className="text-primary text-base shrink-0"/>
                <span>{t("Bespoke Tenant Modules & API Integrations")}</span>
              </div>
              <div className="flex items-center gap-2">
                <BiCheckCircle className="text-primary text-base shrink-0"/>
                <span>{t("Direct 24/7 Creator Support & Dedicated SLA")}</span>
              </div>
            </div>
          </div>

          <div className="lg:w-80 shrink-0 bg-white/5 backdrop-blur-md p-6 rounded-2xl border border-white/10 flex flex-col gap-3.5">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">{t("Support Desk")}</h3>
              <p className="text-[11px] text-slate-300">
                {t("Talk directly with our technical architecture & creator support team.")}</p>
            </div>

            {creator?.id && (<Link href={`/creator/${creator.id}/tickets`} className="w-full py-3 px-4 rounded-xl font-bold text-xs bg-secondary hover:bg-secondary-dark text-white flex items-center justify-center gap-2 transition-all shadow-lg shadow-secondary/30 cursor-pointer">
              <span>{t("Open Support Ticket")}</span>
              </Link>)}

            <Link href="/contact?subject=Custom+Institutional+Package+Request" className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center justify-center gap-2 transition-all cursor-pointer">
              <span>{t("Contact via Contact Page")}</span>
            </Link>

            <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5 text-[11px] text-slate-300">
              {SITE_MAIL && (<div className="flex items-center gap-2 truncate">
                  <BiEnvelope className="text-secondary shrink-0 text-xs"/>
                  <a href={`mailto:${SITE_MAIL}`} className="hover:text-white transition-colors truncate">
                    {SITE_MAIL}
                  </a>
                </div>)}
              {SITE_CONTACT && (<div className="flex items-center gap-2 truncate">
                  <BiPhoneCall className="text-secondary shrink-0 text-xs"/>
                  <a href={`tel:${SITE_CONTACT}`} className="hover:text-white transition-colors truncate">
                    {SITE_CONTACT}
                  </a>
                </div>)}
            </div>
          </div>
        </div>
      </div>
    </div>);
}
