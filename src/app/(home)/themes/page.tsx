'use client';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FiCheckCircle, FiEye, FiImage, FiLayers, FiLayout, FiSearch, FiStar } from 'react-icons/fi';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { calculateColorShades } from 'src/lib/utils/colors';
import useTranslation from 'next-translate/useTranslation';

function ThemeGalleryCard({
    theme: t,
    creatorId,
    __t,
}: {
    theme: any;
    creatorId?: number | null;
    __t: (key: string) => string;
}) {
    const tokens = t.design_tokens || {};
    const primaryShades = calculateColorShades(tokens.primaryColor, '#A6192E');
    const secondaryShades = calculateColorShades(tokens.secondaryColor, '#279989');
    const coverSrc = String(t.cover_image || t.image || t.preview_image || '').trim();
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [coverSrc]);

    const showImage = Boolean(coverSrc) && !imgFailed;
    const bgSurface = tokens.surfaceColor || '#ffffff';
    const bgCanvas = tokens.backgroundColor || '#f8fafc';
    const inkColor = tokens.textColor || '#0f172a';
    const mutedInk = tokens.mutedTextColor || '#475569';

    return (
        <article className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs hover:border-primary dark:hover:border-primary-light hover:shadow-md transition-all">
            <div>
                {/* Browser Chrome + Unobstructed Theme Image Preview */}
                <Link href={`/themes/${t.id}`} className="block border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                    <div className="px-3 py-2 flex items-center justify-between gap-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
                            <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
                            <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
                            <span className="ml-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                /{t.slug || 'theme'}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            {t.is_default && (
                                <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                                    <FiStar className="w-2.5 h-2.5" />
                                    <span>{__t('Default')}</span>
                                </span>
                            )}
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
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
                                className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                        ) : (
                            <div
                                className="w-full h-full flex flex-col justify-between p-3 select-none"
                                style={{ backgroundColor: bgCanvas, color: inkColor }}
                            >
                                {/* Mini simulated navbar */}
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
                                        <span className="w-6 h-1.5 rounded-full bg-white/40" />
                                        <span
                                            className="px-1.5 py-0.5 rounded text-[8px] font-bold"
                                            style={{ backgroundColor: secondaryShades.base }}
                                        >
                                            Portal
                                        </span>
                                    </div>
                                </div>

                                {/* Mini hero & cards wireframe using exact theme tokens */}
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
                                    <div className="text-[8px] truncate mx-auto max-w-[200px]" style={{ color: mutedInk }}>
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
                                                style={{ backgroundColor: idx === 1 ? secondaryShades.base : primaryShades.base }}
                                            />
                                            <div className="h-1.5 w-full rounded bg-slate-200/80" />
                                            <div className="h-1.5 w-3/4 rounded bg-slate-200/60" />
                                        </div>
                                    ))}
                                </div>

                                <div className="flex items-center justify-end gap-1 pt-1 text-[9px] text-slate-400">
                                    <FiImage className="w-3 h-3" />
                                    <span>{__t('Live Preview Ready')}</span>
                                </div>
                            </div>
                        )}

                        <div className="pointer-events-none absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/15 transition-colors flex items-center justify-center">
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/90 text-white text-xs font-semibold shadow-lg">
                                <FiEye className="w-3.5 h-3.5" />
                                <span>{__t('Live Preview')}</span>
                            </span>
                        </div>
                    </div>
                </Link>

                {/* Card Body Details */}
                <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <span className="inline-block text-[10px] uppercase tracking-wider font-bold text-primary dark:text-primary-light">
                                {__t(t.category || 'Academic')}
                            </span>
                            <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white truncate mt-0.5">
                                {t.name}
                            </h2>
                        </div>
                        {t.is_featured && (
                            <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                                <FiCheckCircle className="w-2.5 h-2.5" />
                                <span>{__t('Featured')}</span>
                            </span>
                        )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 min-h-[2.25rem]">
                        {t.description || __t('Complete responsive campus theme with Navbar, Footer, Sidebar, Cards, and all pages.')}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5" title={__t('Primary & Secondary Color Shades')}>
                            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700" style={{ backgroundColor: primaryShades.light }} title={__t('Primary Light')} />
                            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700" style={{ backgroundColor: primaryShades.base }} title={__t('Primary')} />
                            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700" style={{ backgroundColor: primaryShades.dark }} title={__t('Primary Dark')} />
                            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700" style={{ backgroundColor: secondaryShades.light }} title={__t('Secondary Light')} />
                            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700" style={{ backgroundColor: secondaryShades.base }} title={__t('Secondary')} />
                            <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700" style={{ backgroundColor: secondaryShades.dark }} title={__t('Secondary Dark')} />
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {tokens.headingFont || 'Inter'} • {__t(t.card_styles?.variant || 'elevated')}
                        </span>
                    </div>
                </div>
            </div>

            <div className="px-5 pb-5 pt-3 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800">
                <Link
                    href={`/themes/${t.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors"
                >
                    <FiEye className="w-3.5 h-3.5" />
                    <span>{__t('Live Preview')}</span>
                </Link>
                <Link
                    href={creatorId ? `/creator/${creatorId}/themes` : '/creator/login'}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-secondary text-slate-700 dark:text-slate-200 hover:text-secondary dark:hover:text-secondary-light text-xs font-semibold transition-colors"
                >
                    <FiLayers className="w-3.5 h-3.5" />
                    <span>{creatorId ? __t('Use Theme') : __t('Login')}</span>
                </Link>
            </div>
        </article>
    );
}

export default function PublicThemesPage() {
    const { t: __t } = useTranslation('common');
    const { creator } = useContext<any>(Context) || {};
    const [themes, setThemes] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('ALL');

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        fetch('/api/marketing/themes', { cache: 'no-store' })
            .then((r) => r.json())
            .then((json) => {
                if (!cancelled && json?.success) {
                    setThemes(json.themes || []);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const categories = useMemo(() => {
        const set = new Set<string>(['ALL']);
        themes.forEach((t) => {
            if (t.category) set.add(String(t.category));
        });
        return Array.from(set);
    }, [themes]);

    const filteredThemes = useMemo(() => {
        return themes.filter((t) => {
            if (selectedCategory !== 'ALL' && String(t.category || '') !== selectedCategory) return false;
            if (search.trim()) {
                const q = search.toLowerCase().trim();
                return (
                    String(t.name || '').toLowerCase().includes(q) ||
                    String(t.category || '').toLowerCase().includes(q) ||
                    String(t.description || '').toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [themes, selectedCategory, search]);

    if (loading) {
        return <LoadingScreen label="Loading theme showcase..." />;
    }

    return (
        <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <section className="w-full border-b border-slate-200 dark:border-slate-800 bg-primary dark:bg-primary-dark">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="space-y-3 max-w-2xl">
                        <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] font-semibold text-white/95 bg-white/15 px-3 py-1 rounded-full">
                            <FiLayout className="w-3.5 h-3.5" />
                            <span>{__t('Campus Theme Showcase')}</span>
                        </span>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                            {__t('Responsive Institutional Website Themes')}
                        </h1>
                        <p className="text-sm text-white/90 leading-relaxed">
                            {__t('Preview complete campus themes across desktop, tablet, and mobile viewports in both light and dark modes, then extract and apply them in your Creator Workspace.')}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {creator?.id ? (
                            <Link
                                href={`/creator/${creator.id}/themes`}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs"
                            >
                                <span>{__t('Open Creator Theme Studio')}</span>
                            </Link>
                        ) : (
                            <Link
                                href="/creator/login"
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs sm:text-sm font-semibold transition-colors shadow-xs"
                            >
                                <span>{__t('Creator Login to Apply')}</span>
                            </Link>
                        )}
                    </div>
                </div>
            </section>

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
                                        ? 'bg-primary text-white'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                {cat === 'ALL' ? __t('All') : __t(cat)}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full sm:w-72">
                        <FiSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={__t('Search themes by name...')}
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary"
                        />
                    </div>
                </div>

                {filteredThemes.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-sm text-slate-500">
                        {__t('No published themes match your filter.')}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredThemes.map((t) => (
                            <ThemeGalleryCard
                                key={t.id}
                                theme={t}
                                creatorId={creator?.id}
                                __t={__t}
                            />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
