'use client';
import React from 'react';
import Link from 'next/link';
import {
    BiCheckCircle,
    BiStar,
    BiUser,
    BiGroup,
    BiIdCard,
    BiCloud,
    BiTime,
    BiHeart,
    BiSolidHeart,
    BiLoaderAlt,
} from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';

function formatStorage(mb: number): string {
    if (!mb || mb <= 0) return '0 MB';
    if (mb >= 1024) {
        return mb % 1024 === 0 ? `${mb / 1024} GB` : `${(mb / 1024).toFixed(1)} GB`;
    }
    return `${mb} MB`;
}

export default function Package({
    pkg,
    price,
    billingCycle = 'MONTHLY',
    currency = 'USD',
    isWishlisted = false,
    onToggleWishlist,
    wishlistLoading = false,
    trialUsed = false,
}: any) {
  const { t } = useTranslation('common');
    if (!pkg) return null;

    const currencySymbols: Record<string, string> = {
        BDT: '৳',
        USD: '$',
        EUR: '€',
        GBP: '£',
        AUD: 'A$',
        CAD: 'C$',
    };
    const symbol = currencySymbols[String(currency).toUpperCase()] || '$';
    const isTrial = Boolean(pkg.is_trial) || Number(pkg.bdt_per_month ?? 0) === 0;
    const trialDays = Number(pkg.trial_days || 14);
    const isYearly = !isTrial && billingCycle === 'YEARLY';
    const isPopular = Boolean(pkg.is_popular ?? pkg.popular);
    const trialBlocked = isTrial && Boolean(trialUsed);

    const maxStudents = Number(pkg.max_students ?? pkg.maxStudents ?? 0);
    const maxTeachers = Number(pkg.max_teachers ?? pkg.maxTeachers ?? 0);
    const maxStaff = Number(pkg.max_staff ?? pkg.maxStaff ?? 0);
    const maxOfficers = Number(pkg.max_officers ?? pkg.maxOfficers ?? 10);
    const maxStorageMb = Number(pkg.max_storage_mb ?? pkg.maxStorageMb ?? 0);
    const gracePeriod = Number(pkg.grace_period ?? pkg.gracePeriod ?? 0);
    const storageDisplay = formatStorage(maxStorageMb);

    const displayFeatures: string[] = Array.from(
        new Set<string>(
            Array.isArray(pkg.package_features)
                ? pkg.package_features
                    .filter((f: any) => f && f.is_active !== false && String(f.title || '').trim())
                    .map((f: any) => String(f.title).trim())
                : []
        )
    );
    const summaryText = pkg.tagline || pkg.short_description || pkg.description || '';

    return (
        <div
            className={`relative rounded-xl p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 select-text ${
                isWishlisted
                    ? 'bg-white dark:bg-slate-900 border-2 border-primary '
                    : isPopular
                        ? 'bg-white dark:bg-slate-900 border-2 border-primary  z-10'
                        : 'bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl hover:border-secondary/40 dark:hover:border-secondary/40'
            }`}
        >
            {isWishlisted ? (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary text-white text-[11px] font-semibold uppercase tracking-wider shadow-lg flex items-center gap-1.5 z-20">
                    <BiSolidHeart className="text-xs text-white" />
                    <span>{t("In Your Wishlist")}</span>
                </div>
            ) : isTrial ? (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-semibold uppercase tracking-wider shadow-lg flex items-center gap-1.5 z-20">
                    <BiTime className="text-xs text-white" />
                    <span>{t("{{days}}-Day Free Trial", { days: trialDays })}</span>
                </div>
            ) : isPopular ? (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-linear-to-r from-primary to-primary-dark text-white text-[11px] font-semibold uppercase tracking-wider shadow-lg flex items-center gap-1.5 z-20">
                    <BiStar className="text-sm fill-current text-white" />
                    <span>{t("Most Popular")}</span>
                </div>
            ) : null}

            {!trialBlocked && (
                <button
                    type="button"
                    onClick={(e: any) => {
                        e.preventDefault();
                        if (onToggleWishlist) onToggleWishlist(pkg.id);
                    }}
                    disabled={wishlistLoading}
                    title={isWishlisted ? t('Remove from your saved wishlist') : t('Save package to wishlist')}
                    className={`absolute top-6 right-6 p-2 rounded-2xl border transition-all cursor-pointer z-20 ${
                        isWishlisted
                            ? 'bg-secondary/10 border-secondary/30 text-secondary shadow-xs'
                            : 'bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-secondary hover:border-secondary/40 hover:bg-secondary/5'
                    }`}
                >
                    {wishlistLoading ? (
                        <div className="loader loader-sm" />
                    ) : isWishlisted ? (
                        <BiSolidHeart className="text-base text-secondary animate-scale-up" />
                    ) : (
                        <BiHeart className="text-base" />
                    )}
                </button>
            )}

            <div className="space-y-6">
                <div className="pr-10">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
                            {pkg.name}
                        </h3>
                        {gracePeriod > 0 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                <BiTime className="text-xs" />
                                <span>{t('{{days}}d Grace', { days: gracePeriod })}</span>
                            </span>
                        )}
                    </div>

                    {summaryText && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed line-clamp-2">
                            {summaryText}
                        </p>
                    )}
                </div>

                <div className="pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-4xl font-semibold text-slate-900 dark:text-white font-mono tracking-tight">
                            {isTrial ? t('Free') : `${symbol}${Number(price).toLocaleString()}`}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {isTrial
                                ? `/ ${trialDays} ${t('days')}`
                                : isYearly
                                  ? t('/ year')
                                  : t('/ month')}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                        {isTrial
                            ? t('One-time starter trial period. Upgrade to any paid plan afterward.')
                            : isYearly
                              ? t('Billed annually with full feature access')
                              : t('Billed monthly, cancel anytime')}
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <BiUser className="text-base text-secondary shrink-0" />
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                            {maxStudents.toLocaleString()} {t("Students")}</span>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <BiIdCard className="text-base text-secondary shrink-0" />
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                            {maxTeachers.toLocaleString()} {t("Teachers")}</span>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <BiGroup className="text-base text-secondary shrink-0" />
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                            {maxStaff.toLocaleString()} {t("Staff")} / {maxOfficers.toLocaleString()} {t("Officers")}</span>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <BiCloud className="text-base text-secondary shrink-0" />
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                            {storageDisplay} {t("Storage")}</span>
                    </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                    {[
                        { label: 'Staff Panel', on: pkg.is_available_staff_panel !== false },
                        { label: 'Teacher Panel', on: pkg.is_available_teacher_panel !== false },
                        { label: 'Student Panel', on: pkg.is_available_student_panel !== false },
                        { label: 'Officer Panel', on: pkg.is_available_officer_panel !== false },
                        { label: 'Applicant Panel', on: pkg.is_available_applicant_panel !== false },
                        { label: 'Learner Panel', on: pkg.is_available_learner_panel !== false },
                    ]
                        .filter((p) => p.on)
                        .map((p) => (
                            <span
                                key={p.label}
                                className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary dark:text-primary-light border border-primary/20"
                            >
                                {t(p.label)}
                            </span>
                        ))}
                </div>

                {displayFeatures.length > 0 && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-3">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                            {t("What is included")}{":"}</span>
                        <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
                            {displayFeatures.map((feat: string, fidx: number) => (
                                <li key={fidx} className="flex items-start gap-2.5 leading-relaxed">
                                    <BiCheckCircle className="text-base text-primary dark:text-primary-light shrink-0 mt-0.5" />
                                    <span className="line-clamp-2">{feat}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            <div className="pt-7">
                {trialBlocked ? (
                    <div className="w-full py-3 px-4 rounded-xl font-semibold text-xs text-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                        {t("Trial Already Used — Choose Paid Plan")}
                    </div>
                ) : isWishlisted ? (
                    <Link
                        href="/creator/checkout"
                        className="w-full py-3 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer bg-primary hover:bg-primary-dark text-white "
                    >
                        <span>{t("Proceed to Check Out")}{" →"}</span>
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={(e: any) => {
                            e.preventDefault();
                            if (onToggleWishlist) onToggleWishlist(pkg.id);
                        }}
                        disabled={wishlistLoading}
                        className={`w-full py-3 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer ${
                            isPopular || isTrial
                                ? 'bg-primary hover:bg-primary-dark text-white'
                                : 'bg-slate-900 hover:bg-slate-800 dark:bg-white/10 dark:hover:bg-white/20 text-white border border-slate-800 dark:border-white/10 hover:border-secondary/40'
                        }`}
                    >
                        {wishlistLoading ? (
                            <BiLoaderAlt className="animate-spin text-base" />
                        ) : (
                            <>
                                <BiHeart className="text-base" />
                                <span>{isTrial ? t('Start Free Trial') : (pkg.cta ? t(pkg.cta) : t('Add to Wishlist'))}</span>
                            </>
                        )}
                    </button>
                )}
            </div>
        </div>
    );
}
