'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FiCheck, FiExternalLink, FiLayers, FiRefreshCw, FiShield, FiX } from 'react-icons/fi';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
import useTranslation from 'next-translate/useTranslation';

export interface ThemeSwitcherTheme {
    id: number;
    name: string;
    slug?: string;
    category?: string;
    description?: string;
    cover_image?: string | null;
    image?: string | null;
    preview_image?: string | null;
    is_default?: boolean;
    is_featured?: boolean;
    is_active?: boolean;
    website_id?: number | null;
    theme_id?: number | null;
    pages_count?: number;
    design_tokens?: {
        primaryColor?: string;
        secondaryColor?: string;
        accentColor?: string;
        headingFont?: string;
        bodyFont?: string;
    };
}

interface ThemeSwitcherProps {
    creatorId: string | number;
    websiteId: number;
    websiteName: string;
    activeCustomThemeId?: number | null;
    activeMasterThemeId?: number | null;
    publishedThemes: ThemeSwitcherTheme[];
    myThemes?: ThemeSwitcherTheme[];
    loading?: boolean;
    onApplied?: (appliedTheme: any) => Promise<void> | void;
    onBumpRevision?: () => void;
}

type SwitchTarget =
    | { kind: 'master'; theme: ThemeSwitcherTheme }
    | { kind: 'custom'; theme: ThemeSwitcherTheme };

export default function ThemeSwitcher({
    creatorId,
    websiteId,
    websiteName,
    activeCustomThemeId,
    activeMasterThemeId,
    publishedThemes,
    myThemes = [],
    loading = false,
    onApplied,
    onBumpRevision,
}: ThemeSwitcherProps) {
    const { t } = useTranslation('common');
    const [search, setSearch] = useState('');
    const [syncColors, setSyncColors] = useState(true);
    const [pendingTarget, setPendingTarget] = useState<SwitchTarget | null>(null);
    const [preserveContent, setPreserveContent] = useState<boolean>(true);
    const [submitting, setSubmitting] = useState(false);
    const [reverting, setReverting] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const filteredPublished = useMemo(() => {
        const q = search.trim().toLowerCase();
        return (publishedThemes || []).filter((pt) => {
            if (!q) return true;
            return (
                String(pt.name || '').toLowerCase().includes(q) ||
                String(pt.category || '').toLowerCase().includes(q) ||
                String(pt.description || '').toLowerCase().includes(q)
            );
        });
    }, [publishedThemes, search]);

    const handleConfirmApply = async () => {
        if (!pendingTarget || !websiteId) return;
        setSubmitting(true);
        setFeedback(null);
        try {
            let res: Response;
            if (pendingTarget.kind === 'custom') {
                res = await fetch('/api/marketing/creator/themes', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'apply_to_website',
                        creator_theme_id: Number(pendingTarget.theme.id),
                        website_id: Number(websiteId),
                        preserve_content: preserveContent,
                        sync_website_colors: syncColors,
                    }),
                });
            } else {
                res = await fetch('/api/marketing/creator/themes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        source_theme_id: Number(pendingTarget.theme.id),
                        name: `${pendingTarget.theme.name} — ${websiteName}`,
                        website_id: Number(websiteId),
                        apply_immediately: true,
                        preserve_content: preserveContent,
                        sync_website_colors: syncColors,
                    }),
                });
            }
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json?.error || 'Failed to apply theme');
            }
            setFeedback({
                type: 'success',
                text: `Applied "${pendingTarget.theme.name}" to ${websiteName} (${preserveContent ? 'existing page content preserved' : 'fresh theme blueprint cloned'}).`,
            });
            setPendingTarget(null);
            if (onBumpRevision) onBumpRevision();
            if (onApplied) await onApplied(json.theme);
        } catch (err: any) {
            setFeedback({
                type: 'error',
                text: err?.message || 'Unable to apply selected theme',
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleRevertDefault = async () => {
        if (!websiteId) return;
        setReverting(true);
        setFeedback(null);
        try {
            const res = await fetch('/api/marketing/creator/themes', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'detach_from_website',
                    website_id: Number(websiteId),
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json?.error || 'Failed to detach custom theme');
            }
            setFeedback({
                type: 'success',
                text: `${websiteName} reverted to Platform DB Default Theme.`,
            });
            if (onBumpRevision) onBumpRevision();
            if (onApplied) await onApplied(null);
        } catch (err: any) {
            setFeedback({
                type: 'error',
                text: err?.message || 'Failed to revert theme',
            });
        } finally {
            setReverting(false);
        }
    };

    return (
        <div className="space-y-5 pt-4 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 p-3.5 rounded">
                <div className="space-y-0.5">
                    <h3 className="text-xs font-semibold text-slate-900">
                        {t('Website Active Puck Theme')}
                    </h3>
                    <p className="text-[11px] text-slate-600">
                        {activeCustomThemeId
                            ? `Active Custom Theme #${activeCustomThemeId} (Master Theme #${activeMasterThemeId || 'Default'}).`
                            : 'Currently using Platform Default Theme. Switch or extract any theme below cleanly.'}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {activeCustomThemeId && (
                        <>
                            <Link
                                href={`/creator/${creatorId}/themes/editor/${activeCustomThemeId}`}
                                className="px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-semibold text-xs inline-flex items-center gap-1"
                            >
                                <FiLayers className="w-3.5 h-3.5" />
                                <span>{t('Edit Active Theme in Puck')}</span>
                            </Link>
                            <button
                                type="button"
                                disabled={reverting}
                                onClick={handleRevertDefault}
                                className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-medium text-xs cursor-pointer disabled:opacity-50"
                            >
                                {reverting ? 'Reverting...' : 'Revert to Default Theme'}
                            </button>
                        </>
                    )}
                    <Link
                        href="/themes"
                        target="_blank"
                        className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-medium text-xs inline-flex items-center gap-1"
                    >
                        <span>{t('Browse /themes Gallery')}</span>
                        <FiExternalLink className="w-3 h-3" />
                    </Link>
                </div>
            </div>

            {feedback && (
                <div
                    className={`p-3 rounded border text-xs flex items-center justify-between ${
                        feedback.type === 'error'
                            ? 'bg-secondary/10 border-secondary/25 text-secondary'
                            : 'bg-primary/10 border-primary/25 text-primary'
                    }`}
                >
                    <span>{feedback.text}</span>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="underline text-[11px] cursor-pointer ml-3 shrink-0"
                    >
                        {t('Dismiss')}
                    </button>
                </div>
            )}

            {/* Saved Custom Themes */}
            <div className="space-y-2.5">
                <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                    My Saved Custom Themes ({myThemes.length})
                </h4>
                {loading ? (
                    <p className="text-xs text-slate-500">{t('Loading themes...')}</p>
                ) : myThemes.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                        {t('No extracted custom themes yet. Pick any published theme below to clone and apply.')}
                    </p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {myThemes.map((ct) => {
                            const isCurrentActive =
                                Number(activeCustomThemeId) === Number(ct.id) ||
                                Boolean(ct.is_active && Number(ct.website_id) === Number(websiteId));
                            const pCol = ct.design_tokens?.primaryColor || '#1e3a8a';
                            const sCol = ct.design_tokens?.secondaryColor || '#0f172a';
                            const safeThumb = ct.cover_image || ct.image || ct.preview_image;
                            const thumbSrc = safeThumb ? sanitizeSafeUrl(safeThumb, '', { allowDataImage: true }) : '';
                            return (
                                <div
                                    key={`custom-${ct.id}`}
                                    className={`border rounded p-3 flex flex-col justify-between gap-2.5 ${
                                        isCurrentActive ? 'border-primary bg-slate-50' : 'border-slate-200 bg-white'
                                    }`}
                                >
                                    <div className="space-y-2">
                                        {thumbSrc ? (
                                            <div className="relative h-24 rounded overflow-hidden border border-slate-200 bg-slate-100">
                                                <img src={thumbSrc} alt={ct.name} className="w-full h-full object-cover" />
                                                {isCurrentActive && (
                                                    <span className="absolute top-1.5 right-1.5 text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white text-slate-900 shadow-xs">
                                                        {t('Active Here')}
                                                    </span>
                                                )}
                                            </div>
                                        ) : (
                                            <div
                                                className="h-14 rounded p-2.5 flex items-center justify-between text-white"
                                                style={{ background: `linear-gradient(135deg, ${pCol}, ${sCol})` }}
                                            >
                                                <span className="font-semibold text-xs truncate">{ct.name}</span>
                                                {isCurrentActive && (
                                                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white text-slate-900 shrink-0">
                                                        {t('Active Here')}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="font-semibold text-slate-800 truncate">{ct.name}</span>
                                            <span className="font-mono text-slate-500 shrink-0">{ct.pages_count ?? 0} {t('Pages')}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                                        <button
                                            type="button"
                                            disabled={isCurrentActive}
                                            onClick={() => {
                                                setPreserveContent(true);
                                                setPendingTarget({ kind: 'custom', theme: ct });
                                            }}
                                            className={`flex-1 px-2.5 py-1.5 rounded text-xs font-semibold ${
                                                isCurrentActive
                                                    ? 'bg-slate-200 text-slate-600 cursor-default'
                                                    : 'bg-primary hover:bg-primary-dark text-white cursor-pointer'
                                            }`}
                                        >
                                            {isCurrentActive ? 'Active on Site' : 'Apply Theme'}
                                        </button>
                                        <Link
                                            href={`/creator/${creatorId}/themes/editor/${ct.id}`}
                                            className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium"
                                        >
                                            {t('Edit')}
                                        </Link>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Platform Developer Master Themes */}
            <div className="space-y-2.5 pt-3 border-t border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                        Platform Frontend Themes ({filteredPublished.length})
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={syncColors}
                                onChange={(e) => setSyncColors(e.target.checked)}
                                className="rounded border-slate-300"
                            />
                            <span>{t('Sync theme colors to website settings')}</span>
                        </label>
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={t('Filter frontend themes...')}
                            className="bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:border-slate-800"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredPublished.map((pt) => {
                        const pCol = pt.design_tokens?.primaryColor || '#1e3a8a';
                        const sCol = pt.design_tokens?.secondaryColor || '#0f172a';
                        const aCol = pt.design_tokens?.accentColor || '#f59e0b';
                        const rawThumb = pt.cover_image || pt.image || pt.preview_image;
                        const thumbSrc = rawThumb ? sanitizeSafeUrl(rawThumb, '', { allowDataImage: true }) : '';
                        return (
                            <div
                                key={`pub-${pt.id}`}
                                className="border border-slate-200 rounded p-3 bg-white flex flex-col justify-between gap-2.5"
                            >
                                <div className="space-y-2">
                                    {thumbSrc ? (
                                        <div className="relative h-28 rounded overflow-hidden border border-slate-200 bg-slate-100">
                                            <img src={thumbSrc} alt={pt.name} className="w-full h-full object-cover" />
                                            {pt.is_default && (
                                                <span className="absolute top-1.5 right-1.5 text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white text-slate-900 shadow-xs">
                                                    {t('Default')}
                                                </span>
                                            )}
                                        </div>
                                    ) : (
                                        <div
                                            className="h-20 rounded p-3 flex flex-col justify-between text-white"
                                            style={{ background: `linear-gradient(135deg, ${pCol}, ${sCol})` }}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-semibold text-xs truncate">{pt.name}</span>
                                                {pt.is_default && (
                                                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white text-slate-900 shrink-0">
                                                        {t('Default')}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="w-3 h-3 rounded-full border border-white/40" style={{ backgroundColor: pCol }} />
                                                <span className="w-3 h-3 rounded-full border border-white/40" style={{ backgroundColor: sCol }} />
                                                <span className="w-3 h-3 rounded-full border border-white/40" style={{ backgroundColor: aCol }} />
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-semibold text-slate-900 truncate">{pt.name}</span>
                                        <span className="font-mono text-[10px] text-slate-500 shrink-0">
                                            {pt.category || 'Academic'} &bull; {pt.pages_count ?? 0}p
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 line-clamp-2 min-h-[1.75rem]">
                                        {pt.description || 'Responsive Puck theme with customizable bars, cards & pages.'}
                                    </p>
                                </div>

                                <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                                    <Link
                                        href={`/themes/${pt.id}`}
                                        target="_blank"
                                        className="px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center gap-1"
                                    >
                                        <span>{t('Preview')}</span>
                                        <FiExternalLink className="w-3 h-3" />
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPreserveContent(true);
                                            setPendingTarget({ kind: 'master', theme: pt });
                                        }}
                                        className="flex-1 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                                    >
                                        {t('Apply Theme')}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Confirmation Modal with preserve_content selector */}
            {pendingTarget && (
                <div
                    className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="theme-switch-modal-title"
                >
                    <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs text-slate-800">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                            <div className="flex items-center gap-2">
                                <FiRefreshCw className="w-4 h-4 text-primary" />
                                <h3 id="theme-switch-modal-title" className="text-sm font-semibold text-slate-900">
                                    Apply &ldquo;{pendingTarget.theme.name}&rdquo; to {websiteName}
                                </h3>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setPendingTarget(null)}
                                className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                                aria-label="Close confirmation modal"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Choose how page blocks and existing edits in <span className="font-mono text-slate-800">custom_pages</span> should be handled during this atomic switch:
                            </p>

                            <div className="space-y-2.5">
                                <label
                                    className={`flex items-start gap-3 p-3.5 rounded border cursor-pointer transition-colors ${
                                        preserveContent
                                            ? 'border-primary bg-primary/5'
                                            : 'border-slate-200 hover:border-slate-300 bg-white'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="preserve_content_mode"
                                        checked={preserveContent}
                                        onChange={() => setPreserveContent(true)}
                                        className="mt-0.5"
                                    />
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold text-slate-900">
                                                Preserve existing page content
                                            </span>
                                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/25">
                                                Recommended
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-600">
                                            Updates colors, typography, header &amp; footer chrome, and layout design tokens while keeping your existing <span className="font-mono">custom_pages</span> content matched by slug plus custom pages.
                                        </p>
                                    </div>
                                </label>

                                <label
                                    className={`flex items-start gap-3 p-3.5 rounded border cursor-pointer transition-colors ${
                                        !preserveContent
                                            ? 'border-secondary bg-secondary/5'
                                            : 'border-slate-200 hover:border-slate-300 bg-white'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="preserve_content_mode"
                                        checked={!preserveContent}
                                        onChange={() => setPreserveContent(false)}
                                        className="mt-0.5"
                                    />
                                    <div className="space-y-1">
                                        <span className="font-semibold text-slate-900 block">
                                            Install fresh theme blueprints (replace pages)
                                        </span>
                                        <p className="text-[11px] text-slate-600">
                                            Atomically clones the new theme&apos;s starter Home, About, Notices, Courses, and Contact blueprints cleanly into your site.
                                        </p>
                                    </div>
                                </label>
                            </div>

                            <div className="flex items-center gap-2 p-2.5 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                                <FiShield className="w-4 h-4 text-primary shrink-0" />
                                <span>
                                    Protected by transactional row locking and automatic Redis &amp; page cache invalidation.
                                </span>
                            </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setPendingTarget(null)}
                                className="px-3.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-xs cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleConfirmApply}
                                className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-semibold text-xs cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                                <FiCheck className="w-3.5 h-3.5" />
                                <span>{submitting ? 'Applying Theme...' : 'Confirm & Apply'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
