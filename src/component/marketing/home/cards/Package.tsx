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
    const maxAdmins = Number(pkg.max_admins ?? pkg.maxAdmins ?? 0);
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
            className={`relative rounded-xl p-6 sm:p-7 flex flex-col justify-between transition-colors select-text bg-surface text-fg ${
                isWishlisted || isPopular
                    ? 'border-2 border-primary z-10'
                    : 'border border-border hover:border-border-hover'
            }`}
        >
            {isWishlisted ? (
                <div className="magic-pill bg-primary text-light border-primary absolute -top-3 left-1/2 -translate-x-1/2 text-[11px] font-semibold uppercase tracking-wider z-20">
                    <BiSolidHeart className="text-xs" />
                    <span>{t("In Your Wishlist")}</span>
                </div>
            ) : isTrial ? (
                <div className="magic-pill bg-secondary text-light border-secondary absolute -top-3 left-1/2 -translate-x-1/2 text-[11px] font-semibold uppercase tracking-wider z-20">
                    <BiTime className="text-xs" />
                    <span>{t("{{days}}-Day Free Trial", { days: trialDays })}</span>
                </div>
            ) : isPopular ? (
                <div className="magic-pill bg-primary text-light border-primary absolute -top-3 left-1/2 -translate-x-1/2 text-[11px] font-semibold uppercase tracking-wider z-20">
                    <BiStar className="text-xs fill-current" />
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
                    className={`absolute top-5 right-5 p-2 rounded-md border transition-colors cursor-pointer z-20 ${
                        isWishlisted
                            ? 'bg-secondary-soft border-secondary-border text-secondary'
                            : 'bg-surface border-border text-fg-muted hover:text-secondary hover:border-secondary-border hover:bg-secondary-soft'
                    }`}
                >
                    {wishlistLoading ? (
                        <div className="loader loader-sm" />
                    ) : isWishlisted ? (
                        <BiSolidHeart className="text-base text-secondary" />
                    ) : (
                        <BiHeart className="text-base" />
                    )}
                </button>
            )}

            <div className="space-y-5">
                <div className="pr-10">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-xl font-semibold text-fg tracking-tight">
                            {pkg.name}
                        </h3>
                        {gracePeriod > 0 && (
                            <span className="magic-pill text-[10px] uppercase tracking-wider tabular-nums">
                                <BiTime className="text-xs" />
                                <span>{t('{{days}}d Grace', { days: gracePeriod })}</span>
                            </span>
                        )}
                    </div>

                    {summaryText && (
                        <p className="text-xs text-fg-muted mt-1.5 leading-relaxed line-clamp-2">
                            {summaryText}
                        </p>
                    )}
                </div>

                <div className="pt-3 border-t border-border">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-3xl sm:text-4xl font-semibold text-fg font-mono tracking-tight tabular-nums">
                            {isTrial ? t('Free') : `${symbol}${Number(price).toLocaleString()}`}
                        </span>
                        <span className="text-xs text-fg-muted font-medium">
                            {isTrial
                                ? `/ ${trialDays} ${t('days')}`
                                : isYearly
                                  ? t('/ year')
                                  : t('/ month')}
                        </span>
                    </div>
                    <p className="text-[11px] text-fg-subtle mt-1">
                        {isTrial
                            ? t('One-time starter trial period. Upgrade to any paid plan afterward.')
                            : isYearly
                              ? t('Billed annually with full feature access')
                              : t('Billed monthly, cancel anytime')}
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border">
                        <BiUser className="text-sm text-secondary shrink-0" />
                        <span className="font-medium text-fg truncate tabular-nums">
                            {maxStudents.toLocaleString()} {t("Students")}
                        </span>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border">
                        <BiIdCard className="text-sm text-secondary shrink-0" />
                        <span className="font-medium text-fg truncate tabular-nums">
                            {maxTeachers.toLocaleString()} {t("Teachers")}
                        </span>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border">
                        <BiGroup className="text-sm text-secondary shrink-0" />
                        <span className="font-medium text-fg truncate tabular-nums">
                            {maxAdmins.toLocaleString()} {t("Staff")} / {maxOfficers.toLocaleString()} {t("Officers")}
                        </span>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border">
                        <BiCloud className="text-sm text-secondary shrink-0" />
                        <span className="font-medium text-fg truncate tabular-nums">
                            {storageDisplay} {t("Storage")}
                        </span>
                    </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                    {[
                        { label: 'Admin Panel', on: pkg.is_available_admin_panel !== false },
                        { label: 'Teacher Panel', on: pkg.is_available_teacher_panel !== false },
                        { label: 'Student Panel', on: pkg.is_available_student_panel !== false },
                        { label: 'Officer Panel', on: pkg.is_available_officer_panel !== false },
                        { label: 'Applicant Panel', on: pkg.is_available_applicant_panel !== false },
                        { label: 'Learner Panel', on: pkg.is_available_learner_panel !== false },
                    ]
                        .filter((p) => p.on)
                        .map((p) => (
                            <span key={p.label} className="magic-pill magic-pill-primary text-[10px]">
                                {t(p.label)}
                            </span>
                        ))}
                </div>

                {displayFeatures.length > 0 && (
                    <div className="border-t border-border pt-4 space-y-2.5">
                        <span className="text-[11px] font-semibold text-fg-muted uppercase tracking-wider block">
                            {t("What is included")}:
                        </span>
                        <ul className="space-y-2 text-xs text-fg-muted">
                            {displayFeatures.map((feat: string, fidx: number) => (
                                <li key={fidx} className="flex items-start gap-2 leading-relaxed">
                                    <BiCheckCircle className="text-base text-primary shrink-0 mt-0.5" />
                                    <span className="line-clamp-2">{feat}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            <div className="pt-6">
                {trialBlocked ? (
                    <div className="w-full py-2.5 px-4 rounded-md font-medium text-xs text-center bg-surface-muted text-fg-muted border border-border">
                        {t("Trial Already Used — Choose Paid Plan")}
                    </div>
                ) : isWishlisted ? (
                    <Link href="/creator/checkout" className="w-full magic-btn-primary text-xs">
                        <span>{t("Proceed to Check Out")} →</span>
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={(e: any) => {
                            e.preventDefault();
                            if (onToggleWishlist) onToggleWishlist(pkg.id);
                        }}
                        disabled={wishlistLoading}
                        className={`w-full text-xs cursor-pointer ${
                            isPopular || isTrial ? 'magic-btn-primary' : 'magic-btn-secondary'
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
