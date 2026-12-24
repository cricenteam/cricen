'use client';
import React from 'react';
import Link from 'next/link';
import {
    BiCheckCircle,
    BiXCircle,
    BiStar,
    BiUser,
    BiGroup,
    BiIdCard,
    BiCloud,
    BiTime,
    BiHeart,
    BiSolidHeart,
    BiLoaderAlt,
    BiMessageDetail,
    BiEnvelope,
    BiBookOpen,
    BiGlobe,
} from 'react-icons/bi';
import useTranslation from 'next-translate/useTranslation';
import {
    formatPackageLimitCount,
    formatPackageStorage,
    isUnlimitedLimit,
} from 'src/lib/packages/formatPackage';

export default function Package({
    pkg,
    price,
    billingCycle = 'MONTHLY',
    currency = 'USD',
    isWishlisted = false,
    onToggleWishlist,
    wishlistLoading = false,
    trialUsed = false,
    mode = 'marketing',
    isCurrentPlan = false,
    isSelected = false,
    onSelect,
    selectLabel,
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
    const isYearly = !isTrial && String(billingCycle).toUpperCase() === 'YEARLY';
    const isPopular = Boolean(pkg.is_popular ?? pkg.popular);
    const trialBlocked = isTrial && Boolean(trialUsed);

    const maxStudents = pkg.max_students ?? pkg.maxStudents;
    const maxTeachers = pkg.max_teachers ?? pkg.maxTeachers;
    const maxAdmins = pkg.max_admins ?? pkg.maxAdmins;
    const maxOfficers = pkg.max_officers ?? pkg.maxOfficers ?? 10;
    const maxStorageMb = pkg.max_storage_mb ?? pkg.maxStorageMb;
    const maxCourses = pkg.max_courses ?? pkg.maxCourses ?? 0;
    const maxWebsites = pkg.max_websites ?? pkg.maxWebsites ?? 1;
    const smsAllowed = pkg.is_sms_allowed !== false;
    const smsLimit = pkg.sms_credits_per_month ?? pkg.monthly_sms_limit ?? 200;
    const emailLimit = pkg.email_credits_per_month ?? pkg.monthly_mail_limit ?? 1000;
    const gracePeriod = Number(pkg.grace_period ?? pkg.gracePeriod ?? 0);
    const storageDisplay = formatPackageStorage(maxStorageMb);

    const controlModulesCount = Array.isArray(pkg.control_modules) ? pkg.control_modules.length : 0;

    const capabilityChecklist: Array<{ label: string; enabled: boolean }> = [
        { label: 'Custom Domain Support', enabled: Boolean(pkg.is_available_custom_domain) },
        { label: 'Payment Gateway Integration', enabled: pkg.is_payment_gateway_allowed !== false },
        { label: 'Zoom Live Classes', enabled: pkg.has_zoom_module !== false && pkg.is_available_teacher_panel !== false },
        { label: 'Visual Theme Builder', enabled: pkg.has_theme_builder !== false },
        { label: 'Hostel, Exam & Library Modules', enabled: (pkg.has_hostel_module !== false) || (pkg.has_exam_module !== false) || (pkg.has_library_module !== false) },
        { label: 'Course & LMS Portal', enabled: Boolean(pkg.is_course_allowed) },
        { label: 'SMS Broadcasts & Alerts', enabled: smsAllowed },
    ];

    const customFeatures: string[] = Array.from(
        new Set<string>(
            [
                ...(Array.isArray(pkg.package_features)
                    ? pkg.package_features
                          .filter((f: any) => f && f.is_active !== false && String(f.title || '').trim())
                          .map((f: any) => String(f.title).trim())
                    : []),
                ...(Array.isArray(pkg.features)
                    ? pkg.features
                          .map((f: any) => (typeof f === 'string' ? f : f?.title || f?.name || ''))
                          .filter((s: string) => s.trim().length > 0)
                    : []),
            ]
        )
    );

    const panelBadges = [
        { label: 'Admin', on: pkg.is_available_admin_panel !== false },
        { label: 'Teacher', on: pkg.is_available_teacher_panel !== false },
        { label: 'Student', on: pkg.is_available_student_panel !== false },
        { label: 'Officer', on: pkg.is_available_officer_panel !== false },
        { label: 'Applicant', on: pkg.is_available_applicant_panel !== false },
        { label: 'Learner', on: pkg.is_available_learner_panel !== false },
    ].filter((p) => p.on);

    const summaryText = pkg.tagline || pkg.short_description || pkg.description || '';
    const highlighted = isCurrentPlan || isSelected || isWishlisted || isPopular;

    return (
        <div
            className={`relative h-full rounded-xl p-5 sm:p-6 flex flex-col justify-between transition-colors select-text bg-surface text-fg min-w-0 ${
                highlighted
                    ? 'border-2 border-primary z-10'
                    : 'border border-border hover:border-border-hover'
            }`}
        >
            {isCurrentPlan ? (
                <div className="magic-pill bg-secondary text-light border-secondary absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-wider z-20 whitespace-nowrap">
                    <BiCheckCircle className="text-xs" />
                    <span>{t('Current Plan')}</span>
                </div>
            ) : isWishlisted ? (
                <div className="magic-pill bg-primary text-light border-primary absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-wider z-20 whitespace-nowrap">
                    <BiSolidHeart className="text-xs" />
                    <span>{t('In Your Wishlist')}</span>
                </div>
            ) : isTrial ? (
                <div className="magic-pill bg-secondary text-light border-secondary absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-wider z-20 whitespace-nowrap">
                    <BiTime className="text-xs" />
                    <span>{t('{{days}}-Day Free Trial', { days: trialDays })}</span>
                </div>
            ) : isPopular ? (
                <div className="magic-pill bg-primary text-light border-primary absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-wider z-20 whitespace-nowrap">
                    <BiStar className="text-xs fill-current" />
                    <span>{t('Most Popular')}</span>
                </div>
            ) : null}

            {mode === 'marketing' && !trialBlocked && (
                <button
                    type="button"
                    onClick={(e: any) => {
                        e.preventDefault();
                        if (onToggleWishlist) onToggleWishlist(pkg.id);
                    }}
                    disabled={wishlistLoading}
                    title={isWishlisted ? t('Remove from your saved wishlist') : t('Save package to wishlist')}
                    className={`absolute top-4 right-4 p-2 rounded-md border transition-colors cursor-pointer z-20 ${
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

            <div className="space-y-4">
                {/* Header */}
                <div className={mode === 'marketing' && !trialBlocked ? 'pr-10' : ''}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-lg sm:text-xl font-semibold text-fg tracking-tight">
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
                        <p className="text-xs text-fg-muted mt-1 leading-relaxed line-clamp-2">
                            {summaryText}
                        </p>
                    )}
                </div>

                {/* Price */}
                <div className="pt-3 border-t border-border">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-3xl font-semibold text-fg font-mono tracking-tight tabular-nums">
                            {isTrial ? t('Free') : `${symbol}${Number(price).toLocaleString()}`}
                        </span>
                        <span className="text-xs text-fg-muted font-medium">
                            {isTrial
                                ? `/ ${trialDays} ${t('days')}`
                                : isYearly
                                  ? t('/year')
                                  : t('/month')}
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

                {/* Core Quotas Grid */}
                <div className="grid grid-cols-2 gap-2 text-[11px] sm:text-xs">
                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiMessageDetail className="text-sm text-primary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('SMS Credits')}</span>
                            <span className="font-semibold text-fg block truncate tabular-nums">
                                {!smsAllowed
                                    ? t('Not Included')
                                    : `${formatPackageLimitCount(smsLimit, 'SMS')} ${t('/ month')}`}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiEnvelope className="text-sm text-primary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('Email Credits')}</span>
                            <span className="font-semibold text-fg block truncate tabular-nums">
                                {`${formatPackageLimitCount(emailLimit, 'Emails')} ${t('/ month')}`}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiUser className="text-sm text-secondary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('Students')}</span>
                            <span className="font-medium text-fg block truncate tabular-nums">
                                {formatPackageLimitCount(maxStudents)}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiIdCard className="text-sm text-secondary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('Teachers')}</span>
                            <span className="font-medium text-fg block truncate tabular-nums">
                                {formatPackageLimitCount(maxTeachers)}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiGroup className="text-sm text-secondary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('Admins / Staff')}</span>
                            <span className="font-medium text-fg block truncate tabular-nums">
                                {formatPackageLimitCount(maxAdmins)} / {formatPackageLimitCount(maxOfficers)}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiCloud className="text-sm text-secondary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('Storage')}</span>
                            <span className="font-medium text-fg block truncate tabular-nums">
                                {storageDisplay}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiBookOpen className="text-sm text-secondary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('Courses / Modules')}</span>
                            <span className="font-medium text-fg block truncate tabular-nums">
                                {pkg.is_course_allowed
                                    ? `${formatPackageLimitCount(maxCourses, t('Courses'))}${controlModulesCount > 0 ? ` · ${controlModulesCount}m` : ''}`
                                    : controlModulesCount > 0
                                      ? `${controlModulesCount} ${t('Modules')}`
                                      : t('Core Modules')}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-md bg-surface-muted border border-border min-w-0">
                        <BiGlobe className="text-sm text-secondary shrink-0" />
                        <div className="min-w-0">
                            <span className="block text-[10px] text-fg-subtle uppercase">{t('Websites')}</span>
                            <span className="font-medium text-fg block truncate tabular-nums">
                                {isUnlimitedLimit(maxWebsites)
                                    ? t('Unlimited')
                                    : `${Number(maxWebsites)} ${Number(maxWebsites) === 1 ? t('Website') : t('Websites')}`}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Portals Included */}
                {panelBadges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                        {panelBadges.map((p) => (
                            <span key={p.label} className="magic-pill magic-pill-primary text-[10px]">
                                {t(p.label)}
                            </span>
                        ))}
                    </div>
                )}

                {/* Feature Checklist */}
                <div className="border-t border-border pt-3.5 space-y-2">
                    <span className="text-[11px] font-semibold text-fg-muted uppercase tracking-wider block">
                        {t('Included Capabilities & Features')}
                    </span>
                    <ul className="space-y-1.5 text-xs">
                        {capabilityChecklist.map((item) => (
                            <li
                                key={item.label}
                                className={`flex items-start gap-2 leading-snug ${
                                    item.enabled ? 'text-fg' : 'text-fg-subtle line-through'
                                }`}
                            >
                                {item.enabled ? (
                                    <BiCheckCircle className="text-base text-primary shrink-0 mt-0.5" />
                                ) : (
                                    <BiXCircle className="text-base text-fg-subtle shrink-0 mt-0.5" />
                                )}
                                <span>{t(item.label)}</span>
                            </li>
                        ))}
                        {customFeatures.map((feat, fidx) => (
                            <li key={`cf-${fidx}`} className="flex items-start gap-2 leading-snug text-fg-muted">
                                <BiCheckCircle className="text-base text-secondary shrink-0 mt-0.5" />
                                <span>{feat}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            {/* Footer CTA */}
            <div className="pt-5">
                {mode === 'select' ? (
                    isCurrentPlan ? (
                        <div className="w-full py-2.5 px-4 rounded-md font-medium text-xs text-center bg-surface-muted text-fg-muted border border-border">
                            {t('Current Plan')}
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={(e: any) => {
                                e.preventDefault();
                                if (onSelect) onSelect(pkg);
                            }}
                            className={`w-full text-xs cursor-pointer ${
                                isSelected || isPopular ? 'magic-btn-primary' : 'magic-btn-secondary'
                            }`}
                        >
                            <span>{selectLabel || (isSelected ? t('Selected Plan') : t('Select Plan'))}</span>
                        </button>
                    )
                ) : trialBlocked ? (
                    <div className="w-full py-2.5 px-4 rounded-md font-medium text-xs text-center bg-surface-muted text-fg-muted border border-border">
                        {t('Trial Already Used — Choose Paid Plan')}
                    </div>
                ) : isWishlisted ? (
                    <Link href="/creator/checkout" className="w-full magic-btn-primary text-xs">
                        <span>{t('Proceed to Check Out')} →</span>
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
                                <span>{isTrial ? t('Start Free Trial') : pkg.cta ? t(pkg.cta) : t('Select Plan')}</span>
                            </>
                        )}
                    </button>
                )}
            </div>
        </div>
    );
}
