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
    const rawCover = String(t.cover_image || t.preview_image || '').trim();
    const coverSrc = rawCover ? sanitizeSafeUrl(rawCover, '', { allowDataImage: false }) : '';
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [coverSrc]);

    const showImage = Boolean(coverSrc) && !imgFailed;
    const themeParam = encodeURIComponent(t.slug || String(t.id));
    const previewHref = `/themes/${themeParam}`;
    const useThemeHref = creatorId
        ? `/creator/${creatorId}/themes?theme=${themeParam}`
        : `/creator/register?theme=${themeParam}`;

    return (
        <article className="magic-card group overflow-hidden flex flex-col justify-between">
            <div>
                <Link href={previewHref} className="block border-b border-border bg-surface-muted">
                    <div className="px-3 py-2 flex items-center justify-between gap-2 bg-surface border-b border-border text-fg">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-border-hover shrink-0" />
                            <span className="w-2 h-2 rounded-full bg-border-hover shrink-0" />
                            <span className="w-2 h-2 rounded-full bg-border-hover shrink-0" />
                            <span className="ml-1.5 text-[10px] font-mono text-fg-muted truncate">
                                /{t.slug || t.id}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            {t.is_default && (
                                <span className="magic-pill magic-pill-primary text-[10px] uppercase font-semibold">
                                    <FiStar className="w-2.5 h-2.5" />
                                    <span>{__t('Default')}</span>
                                </span>
                            )}
                            <span className="magic-pill text-[10px] font-mono tabular-nums">
                                {t.pages_count ?? 0} {__t('Pages')}
                            </span>
                        </div>
                    </div>

                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-bg-subtle">
                        {showImage ? (
                            <img
                                src={coverSrc}
                                alt={t.name || 'Theme cover preview'}
                                loading="lazy"
                                onError={() => setImgFailed(true)}
                                className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            />
                        ) : (
                            <div className="w-full h-full flex flex-col justify-between p-3 select-none bg-bg-subtle text-fg magic-dot-bg">
                                <div className="rounded-md px-2.5 py-1.5 flex items-center justify-between bg-primary text-light">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="w-3 h-3 rounded bg-light/30 shrink-0" />
                                        <span className="text-[9px] font-semibold truncate">{t.name}</span>
                                    </div>
                                    <span className="px-1.5 py-0.5 rounded text-[8px] font-semibold bg-secondary text-light">
                                        Portal
                                    </span>
                                </div>

                                <div className="my-1 px-2 text-center space-y-1">
                                    <span className="magic-pill magic-pill-secondary text-[8px] uppercase font-semibold">
                                        {__t(t.category || 'Academic')}
                                    </span>
                                    <div className="text-[11px] font-semibold truncate text-fg">{t.name}</div>
                                    <div className="text-[8px] truncate mx-auto max-w-[210px] text-fg-muted">
                                        {t.description || 'Complete responsive institutional theme'}
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-1.5">
                                    {[0, 1, 2].map((idx) => (
                                        <div key={idx} className="rounded-md p-2 border border-border bg-surface space-y-1">
                                            <div className={`h-1.5 w-8 rounded-full ${idx === 1 ? 'bg-secondary' : 'bg-primary'}`} />
                                            <div className="h-1.5 w-full rounded bg-surface-muted" />
                                            <div className="h-1.5 w-3/4 rounded bg-surface-muted" />
                                        </div>
                                    ))}
                                </div>

                                <div className="flex items-center justify-end gap-1 pt-1 text-[9px] text-fg-subtle">
                                    <FiImage className="w-3 h-3" />
                                    <span>{__t('Interactive Blueprints Ready')}</span>
                                </div>
                            </div>
                        )}

                        <div className="pointer-events-none absolute inset-0 bg-dark/0 group-hover:bg-dark/30 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface text-fg text-xs font-semibold border border-border">
                                <FiEye className="w-3.5 h-3.5 text-primary" />
                                <span>{__t('Live Preview')}</span>
                            </span>
                        </div>
                    </div>
                </Link>

                <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <span className="inline-block text-[10px] uppercase tracking-wider font-semibold text-primary">
                                {__t(t.category || 'Academic')}
                            </span>
                            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-fg truncate mt-0.5">
                                {t.name}
                            </h2>
                        </div>
                        {t.is_featured && (
                            <span className="magic-pill magic-pill-secondary shrink-0 text-[10px] font-semibold">
                                <FiCheckCircle className="w-2.5 h-2.5" />
                                <span>{__t('Featured')}</span>
                            </span>
                        )}
                    </div>

                    <p className="text-xs text-fg-muted line-clamp-2 min-h-[2.25rem]">
                        {t.description || __t('Complete responsive campus theme with Navbar, Footer, Sidebar, Cards, and multi-page layouts.')}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-mono text-fg-subtle truncate">
                            {tokens.headingFont || 'System Sans'} &bull; {__t(t.card_styles?.variant || 'elevated')}
                        </span>
                    </div>
                </div>
            </div>

            <div className="px-5 pb-5 pt-3 flex items-center gap-2 border-t border-border">
                <Link href={previewHref} className="flex-1 magic-btn-secondary text-xs">
                    <FiEye className="w-3.5 h-3.5" />
                    <span>{__t('Live Preview')}</span>
                </Link>
                <Link href={useThemeHref} className="flex-1 magic-btn-primary text-xs">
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

        if (sortBy === 'newest') return [...list].sort((a, b) => Number(b.id) - Number(a.id));
        if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
        return list;
    }, [initialThemes, selectedCategory, search, sortBy]);

    return (
        <div className="min-h-screen w-full bg-bg text-fg transition-colors">
            <section className="w-full border-b border-border bg-bg-subtle magic-grid-bg">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="space-y-3 max-w-2xl">
                        <span className="magic-pill magic-pill-primary uppercase tracking-wider text-xs font-semibold">
                            <FiLayout className="w-3.5 h-3.5" />
                            <span>{__t('Cricen EdTech Theme Gallery')}</span>
                        </span>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-fg">
                            {__t('Production-Ready Website Themes for Education')}
                        </h1>
                        <p className="text-sm text-fg-muted leading-relaxed">
                            {__t('Explore responsive institutional storefronts with interactive device previews. Switch themes seamlessly while keeping your custom page content intact.')}
                        </p>
                    </div>

                    <div className="w-full lg:w-80 space-y-2 shrink-0">
                        <div className="relative">
                            <FiSearch className="w-4 h-4 text-fg-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={__t('Search themes, niches, or layouts...')}
                                aria-label={__t('Search themes')}
                                className="input-style pl-10 text-xs sm:text-sm"
                            />
                        </div>
                        <div className="flex items-center justify-end">
                            <Link
                                href={creator?.id ? `/creator/${creator.id}/themes` : '/creator/register'}
                                className="text-xs font-medium text-primary hover:underline"
                            >
                                {creator?.id ? __t('Open Creator Theme Studio →') : __t('Launch Free Campus Portal →')}
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                <div className="magic-card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                                    selectedCategory === cat
                                        ? 'bg-primary text-light border border-primary'
                                        : 'bg-surface-muted border border-border text-fg-muted hover:text-fg hover:bg-surface-hover'
                                }`}
                            >
                                {cat === 'ALL' ? __t('All') : __t(cat)}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <FiSliders className="w-3.5 h-3.5 text-fg-subtle" />
                        <span className="text-xs text-fg-muted font-medium">{__t('Sort')}:</span>
                        <div className="inline-flex items-center rounded-md border border-border bg-bg-subtle p-0.5 text-xs">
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
                                    className={`px-2.5 py-1 rounded font-medium cursor-pointer transition-colors ${
                                        sortBy === opt.id
                                            ? 'bg-primary text-light'
                                            : 'text-fg-muted hover:text-fg'
                                    }`}
                                >
                                    {__t(opt.label)}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {filteredThemes.length === 0 ? (
                    <div className="magic-card p-12 text-center space-y-2 text-sm text-fg-muted">
                        <p>{__t('No published themes match your filter.')}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedCategory('ALL');
                                setSearch('');
                            }}
                            className="text-xs font-medium text-primary hover:underline cursor-pointer"
                        >
                            {__t('Reset Filters')}
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredThemes.map((t) => (
                            <ThemeGalleryCard key={t.id} theme={t} creatorId={creator?.id} __t={__t} />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
