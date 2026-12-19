'use client';

import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    FiSliders,
    FiCheckCircle,
    FiEye,
    FiImage,
    FiLayers,
    FiLayout,
    FiSearch,
    FiStar,
} from 'react-icons/fi';
import { Context } from 'src/component/helper/Context';
import { calculateColorShades } from 'src/lib/utils/colors';
import { PublicShowcaseThemeSummary } from 'src/lib/themes/themeService';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
import useTranslation from 'next-translate/useTranslation';

function ThemeGalleryCard({
    theme: t,
    creatorId,
    __t,
}: {
    theme: PublicShowcaseThemeSummary;
    creatorId?: number | null;
    __t: (key: string) => string;
}) {
    const tokens = t.design_tokens || {};
    const primaryShades = calculateColorShades(tokens.primaryColor, '#2457E8');
    const secondaryShades = calculateColorShades(tokens.secondaryColor, '#101B3F');
    const accentColor = tokens.accentColor || '#16B9F5';
    const rawCover = String(t.cover_image || t.preview_image || '').trim();
    const coverSrc = rawCover ? sanitizeSafeUrl(rawCover, '', { allowDataImage: false }) : '';
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [coverSrc]);

    const showImage = Boolean(coverSrc) && !imgFailed;
    const bgSurface = tokens.surfaceColor || '#ffffff';
    const bgCanvas = tokens.backgroundColor || '#f8fafc';
    const inkColor = tokens.textColor || '#0f172a';
    const mutedInk = tokens.mutedTextColor || '#475569';
    const themeParam = encodeURIComponent(t.slug || String(t.id));
    const previewHref = `/themes/${themeParam}`;
    const useThemeHref = creatorId
        ? `/creator/${creatorId}/themes?theme=${themeParam}`
        : `/creator/register?theme=${themeParam}`;

    return (
        <article className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs hover:border-[#2457E8] dark:hover:border-[#16B9F5] hover:shadow-lg transition-all duration-200">
            <div>
                <Link
                    href={previewHref}
                    className="block border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950"
                >
                    <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#101B3F] text-white border-b border-white/10">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-white/30 shrink-0" />
                            <span className="w-2 h-2 rounded-full bg-white/30 shrink-0" />
                            <span className="w-2 h-2 rounded-full bg-white/30 shrink-0" />
                            <span className="ml-1.5 text-[10px] font-mono text-white/75 truncate">
                                /{t.slug || t.id}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            {t.is_default && (
                                <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#16B9F5] text-[#101B3F]">
                                    <FiStar className="w-2.5 h-2.5" />
                                    <span>{__t('Default')}</span>
                                </span>
                            )}
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white">
                                {t.pages_count ?? 0} {__t('Pages')}
                            </span>
                        </div>
                    </div>

                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-50 dark:bg-slate-950">
                        {showImage ? (
                            <img
                                src={coverSrc}
                                alt={t.name || 'Theme cover preview'}
                                loading="lazy"
                                onError={() => setImgFailed(true)}
                                className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                            />
                        ) : (
                            <div
                                className="w-full h-full flex flex-col justify-between p-3 select-none transition-transform duration-300 group-hover:scale-[1.02]"
                                style={{ backgroundColor: bgCanvas, color: inkColor }}
                            >
                                <div
                                    className="rounded-lg px-2.5 py-1.5 flex items-center justify-between text-white shadow-xs"
                                    style={{ backgroundColor: primaryShades.base }}
                                >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="w-3.5 h-3.5 rounded bg-white/25 shrink-0" />
                                        <span className="text-[9px] font-bold truncate">{t.name}</span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <span className="w-6 h-1.5 rounded-full bg-white/40" />
                                        <span
                                            className="px-1.5 py-0.5 rounded text-[8px] font-bold"
                                            style={{ backgroundColor: accentColor, color: '#0f172a' }}
                                        >
                                            Portal
                                        </span>
                                    </div>
                                </div>

                                <div className="my-1.5 px-2 text-center space-y-1">
                                    <span
                                        className="inline-block px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider text-white"
                                        style={{ backgroundColor: secondaryShades.base }}
                                    >
                                        {__t(t.category || 'Academic')}
                                    </span>
                                    <div className="text-[11px] font-bold truncate" style={{ color: inkColor }}>
                                        {t.name}
                                    </div>
                                    <div className="text-[8px] truncate mx-auto max-w-[210px]" style={{ color: mutedInk }}>
                                        {t.description || 'Complete responsive institutional theme'}
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-1.5">
                                    {[0, 1, 2].map((idx) => (
                                        <div
                                            key={idx}
                                            className="rounded-lg p-2 border space-y-1 shadow-2xs"
                                            style={{
                                                backgroundColor: bgSurface,
                                                borderColor: tokens.borderColor || '#e2e8f0',
                                            }}
                                        >
                                            <div
                                                className="h-1.5 w-8 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        idx === 2 ? accentColor : idx === 1 ? secondaryShades.base : primaryShades.base,
                                                }}
                                            />
                                            <div className="h-1.5 w-full rounded bg-slate-200/80" />
                                            <div className="h-1.5 w-3/4 rounded bg-slate-200/60" />
                                        </div>
                                    ))}
                                </div>

                                <div className="flex items-center justify-end gap-1 pt-1 text-[9px] text-slate-400">
                                    <FiImage className="w-3 h-3" />
                                    <span>{__t('Interactive Blueprints Ready')}</span>
                                </div>
                            </div>
                        )}

                        <div className="pointer-events-none absolute inset-0 bg-[#101B3F]/0 group-hover:bg-[#101B3F]/25 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#101B3F] text-white text-xs font-semibold shadow-lg border border-white/20">
                                <FiEye className="w-3.5 h-3.5 text-[#16B9F5]" />
                                <span>{__t('Live Preview')}</span>
                            </span>
                        </div>
                    </div>
                </Link>

                <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <span className="inline-block text-[10px] uppercase tracking-wider font-bold text-[#2457E8] dark:text-[#16B9F5]">
                                {__t(t.category || 'Academic')}
                            </span>
                            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white truncate mt-0.5">
                                {t.name}
                            </h2>
                        </div>
                        {t.is_featured && (
                            <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#16B9F5]/15 text-[#101B3F] dark:text-[#16B9F5] border border-[#16B9F5]/30">
                                <FiCheckCircle className="w-2.5 h-2.5 text-[#2457E8] dark:text-[#16B9F5]" />
                                <span>{__t('Featured')}</span>
                            </span>
                        )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 min-h-[2.25rem]">
                        {t.description || __t('Complete responsive campus theme with Navbar, Footer, Sidebar, Cards, and multi-page layouts.')}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5" title={__t('Brand Palette Tokens')}>
                            <span
                                className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700"
                                style={{ backgroundColor: primaryShades.base }}
                                title={__t('Primary Color')}
                            />
                            <span
                                className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700"
                                style={{ backgroundColor: secondaryShades.base }}
                                title={__t('Secondary Color')}
                            />
                            <span
                                className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700"
                                style={{ backgroundColor: accentColor }}
                                title={__t('Accent Color')}
                            />
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {tokens.headingFont || 'Inter'} &bull; {__t(t.card_styles?.variant || 'elevated')}
                        </span>
                    </div>
                </div>
            </div>

            <div className="px-5 pb-5 pt-3 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800">
                <Link
                    href={previewHref}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-[#2457E8] text-slate-800 dark:text-slate-100 hover:text-[#2457E8] dark:hover:text-[#16B9F5] text-xs font-semibold transition-colors"
                >
                    <FiEye className="w-3.5 h-3.5" />
                    <span>{__t('Live Preview')}</span>
                </Link>
                <Link
                    href={useThemeHref}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#2457E8] hover:bg-[#16B9F5] hover:text-[#101B3F] text-white text-xs font-semibold transition-colors"
                >
                    <FiLayers className="w-3.5 h-3.5" />
                    <span>{__t('Use This Theme')}</span>
                </Link>
            </div>
        </article>
    );
}

export default function PublicThemesGalleryClient({
    initialThemes,
}: {
    initialThemes: PublicShowcaseThemeSummary[];
}) {
    const { t: __t } = useTranslation('common');
    const { creator } = useContext<any>(Context) || {};
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('ALL');
    const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'name'>('featured');

    const categories = useMemo(() => {
        const defaults = ['ALL', 'School & College', 'Coaching & LMS', 'Higher Ed'];
        const set = new Set<string>(defaults);
        (initialThemes || []).forEach((t) => {
            if (t.category) set.add(String(t.category));
        });
        return Array.from(set);
    }, [initialThemes]);

    const filteredThemes = useMemo(() => {
        const list = (initialThemes || []).filter((t) => {
            if (selectedCategory !== 'ALL' && String(t.category || '').toLowerCase() !== selectedCategory.toLowerCase()) {
                return false;
            }
            if (search.trim()) {
                const q = search.toLowerCase().trim();
                return (
                    String(t.name || '').toLowerCase().includes(q) ||
                    String(t.slug || '').toLowerCase().includes(q) ||
                    String(t.category || '').toLowerCase().includes(q) ||
                    String(t.description || '').toLowerCase().includes(q)
                );
            }
            return true;
        });

        if (sortBy === 'newest') {
            return [...list].sort((a, b) => Number(b.id) - Number(a.id));
        }
        if (sortBy === 'name') {
            return [...list].sort((a, b) => a.name.localeCompare(b.name));
        }
        return list;
    }, [initialThemes, selectedCategory, search, sortBy]);

    return (
        <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            {/* Cricen Marketing Hero */}
            <section
                className="w-full border-b border-white/10"
                style={{ background: 'linear-gradient(135deg, #101B3F 0%, #172B6B 55%, #2457E8 100%)' }}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="space-y-3 max-w-2xl">
                        <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-semibold text-[#16B9F5] bg-white/10 border border-white/15 px-3 py-1 rounded-full">
                            <FiLayout className="w-3.5 h-3.5" />
                            <span>{__t('Cricen EdTech Theme Gallery')}</span>
                        </span>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                            {__t('Production-Ready Website Themes for Education')}
                        </h1>
                        <p className="text-sm text-white/85 leading-relaxed">
                            {__t('Explore responsive institutional storefronts with interactive device previews. Switch themes seamlessly while keeping your custom page content intact.')}
                        </p>
                    </div>

                    <div className="w-full lg:w-80 space-y-2 shrink-0">
                        <div className="relative">
                            <FiSearch className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={__t('Search themes, niches, or layouts...')}
                                aria-label={__t('Search themes')}
                                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-white/20 bg-white/95 text-xs sm:text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#16B9F5]"
                            />
                        </div>
                        <div className="flex items-center justify-end">
                            <Link
                                href={creator?.id ? `/creator/${creator.id}/themes` : '/creator/register'}
                                className="text-xs font-semibold text-[#16B9F5] hover:underline"
                            >
                                {creator?.id ? __t('Open Creator Theme Studio →') : __t('Launch Free Campus Portal →')}
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* Filters + Grid */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                                    selectedCategory === cat
                                        ? 'bg-[#2457E8] text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                {cat === 'ALL' ? __t('All') : __t(cat)}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <FiSliders className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-xs text-slate-500 font-medium">{__t('Sort')}:</span>
                        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-0.5 text-xs">
                            {(
                                [
                                    { id: 'featured', label: 'Featured' },
                                    { id: 'newest', label: 'Newest' },
                                    { id: 'name', label: 'Name' },
                                ] as const
                            ).map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setSortBy(opt.id)}
                                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                                        sortBy === opt.id
                                            ? 'bg-[#101B3F] text-white'
                                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                    }`}
                                >
                                    {__t(opt.label)}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {filteredThemes.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-2 text-sm text-slate-500">
                        <p>{__t('No published themes match your filter.')}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedCategory('ALL');
                                setSearch('');
                            }}
                            className="text-xs font-semibold text-[#2457E8] hover:underline cursor-pointer"
                        >
                            {__t('Reset Filters')}
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredThemes.map((t) => (
                            <ThemeGalleryCard key={t.id} theme={t} creatorId={creator?.id} __t={__t} />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
