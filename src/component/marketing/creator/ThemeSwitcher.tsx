'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FiCheck, FiExternalLink, FiLayers, FiRefreshCw, FiShield, FiX } from 'react-icons/fi';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';
import useTranslation from 'next-translate/useTranslation';
import { creatorFetch } from 'src/app/(creator)/creator/api';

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
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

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
      const result =
        pendingTarget.kind === 'custom'
          ? await creatorFetch('themes', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'apply_to_website',
                creator_theme_id: Number(pendingTarget.theme.id),
                website_id: Number(websiteId),
                preserve_content: preserveContent,
                sync_website_colors: syncColors,
              }),
            })
          : await creatorFetch('themes', {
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

      const json = result.data;
      if (!result.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to apply theme');
      }
      setFeedback({
        type: 'success',
        text: `Applied "${pendingTarget.theme.name}" to ${websiteName} (${
          preserveContent ? 'existing page content preserved' : 'fresh theme blueprint cloned'
        }).`,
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
      const { ok, data: json } = await creatorFetch('themes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'detach_from_website',
          website_id: Number(websiteId),
        }),
      });
      if (!ok || !json?.success) {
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
    <div className="space-y-5 pt-4 border-t border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-bg-subtle border border-border p-4 rounded-xl">
        <div className="space-y-0.5">
          <h3 className="text-xs font-semibold text-fg">
            {t('Website Active Puck Theme')}
          </h3>
          <p className="text-[11px] text-fg-muted">
            {activeCustomThemeId
              ? `Active Custom Theme #${activeCustomThemeId} (Master Theme #${
                  activeMasterThemeId || 'Default'
                }).`
              : 'Currently using Platform Default Theme. Switch or extract any theme below cleanly.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeCustomThemeId && (
            <>
              <Link
                href={`/creator/${creatorId}/themes/editor/${activeCustomThemeId}`}
                className="magic-btn-primary px-3 py-1.5 text-xs"
              >
                <FiLayers className="w-3.5 h-3.5" />
                <span>{t('Edit Active Theme in Puck')}</span>
              </Link>
              <button
                type="button"
                disabled={reverting}
                onClick={handleRevertDefault}
                className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
              >
                {reverting ? 'Reverting...' : 'Revert to Default Theme'}
              </button>
            </>
          )}
          <Link
            href="/themes"
            target="_blank"
            className="magic-btn-secondary px-3 py-1.5 text-xs"
          >
            <span>{t('Browse /themes Gallery')}</span>
            <FiExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
            feedback.type === 'error'
              ? 'bg-primary-soft border-primary-border text-primary'
              : 'bg-secondary-soft border-secondary-border text-secondary'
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
        <h4 className="text-xs font-semibold text-fg uppercase tracking-wider">
          My Saved Custom Themes ({myThemes.length})
        </h4>
        {loading ? (
          <p className="text-xs text-fg-muted">{t('Loading themes...')}</p>
        ) : myThemes.length === 0 ? (
          <p className="text-xs text-fg-muted italic">
            {t('No extracted custom themes yet. Pick any published theme below to clone and apply.')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {myThemes.map((ct) => {
              const isCurrentActive =
                Number(activeCustomThemeId) === Number(ct.id) ||
                Boolean(ct.is_active && Number(ct.website_id) === Number(websiteId));
              const pCol = ct.design_tokens?.primaryColor || 'var(--primary)';
              const sCol = ct.design_tokens?.secondaryColor || 'var(--secondary-dark)';
              const safeThumb = ct.cover_image || ct.image || ct.preview_image;
              const thumbSrc = safeThumb
                ? sanitizeSafeUrl(safeThumb, '', { allowDataImage: true })
                : '';
              return (
                <div
                  key={`custom-${ct.id}`}
                  className={`magic-card p-3 flex flex-col justify-between gap-2.5 ${
                    isCurrentActive ? 'border-primary bg-primary-soft/30' : ''
                  }`}
                >
                  <div className="space-y-2">
                    {thumbSrc ? (
                      <div className="relative h-24 rounded-lg overflow-hidden border border-border bg-surface-muted">
                        <img
                          src={thumbSrc}
                          alt={ct.name}
                          className="w-full h-full object-cover"
                        />
                        {isCurrentActive && (
                          <span className="absolute top-1.5 right-1.5 magic-pill-secondary text-[10px] uppercase font-bold">
                            {t('Active Here')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div
                        className="h-14 rounded-lg p-2.5 flex items-center justify-between text-light"
                        style={{ background: `linear-gradient(135deg, ${pCol}, ${sCol})` }}
                      >
                        <span className="font-semibold text-xs truncate">{ct.name}</span>
                        {isCurrentActive && (
                          <span className="magic-pill-secondary text-[10px] uppercase font-bold shrink-0">
                            {t('Active Here')}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-fg truncate">{ct.name}</span>
                      <span className="font-mono text-fg-muted shrink-0 tabular-nums">
                        {ct.pages_count ?? 0} {t('Pages')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 pt-2 border-t border-border">
                    <button
                      type="button"
                      disabled={isCurrentActive}
                      onClick={() => {
                        setPreserveContent(true);
                        setPendingTarget({ kind: 'custom', theme: ct });
                      }}
                      className={`flex-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        isCurrentActive
                          ? 'bg-surface-muted text-fg-muted border border-border cursor-default'
                          : 'magic-btn-primary cursor-pointer'
                      }`}
                    >
                      {isCurrentActive ? 'Active on Site' : 'Apply Theme'}
                    </button>
                    <Link
                      href={`/creator/${creatorId}/themes/editor/${ct.id}`}
                      className="magic-btn-secondary px-2.5 py-1.5 text-xs"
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
      <div className="space-y-2.5 pt-3 border-t border-border">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-fg uppercase tracking-wider">
            Platform Frontend Themes ({filteredPublished.length})
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted cursor-pointer">
              <input
                type="checkbox"
                checked={syncColors}
                onChange={(e) => setSyncColors(e.target.checked)}
                className="rounded border-border accent-primary"
              />
              <span>{t('Sync theme colors to website settings')}</span>
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Filter frontend themes...')}
              className="input-style w-auto sm:w-52 py-1 px-2.5 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredPublished.map((pt) => {
            const pCol = pt.design_tokens?.primaryColor || 'var(--primary)';
            const sCol = pt.design_tokens?.secondaryColor || 'var(--secondary-dark)';
            const aCol = pt.design_tokens?.accentColor || 'var(--secondary)';
            const rawThumb = pt.cover_image || pt.image || pt.preview_image;
            const thumbSrc = rawThumb
              ? sanitizeSafeUrl(rawThumb, '', { allowDataImage: true })
              : '';
            return (
              <div
                key={`pub-${pt.id}`}
                className="magic-card p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-2">
                  {thumbSrc ? (
                    <div className="relative h-28 rounded-lg overflow-hidden border border-border bg-surface-muted">
                      <img
                        src={thumbSrc}
                        alt={pt.name}
                        className="w-full h-full object-cover"
                      />
                      {pt.is_default && (
                        <span className="absolute top-1.5 right-1.5 magic-pill-primary text-[10px] uppercase font-bold">
                          {t('Default')}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div
                      className="h-20 rounded-lg p-3 flex flex-col justify-between text-light"
                      style={{ background: `linear-gradient(135deg, ${pCol}, ${sCol})` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs truncate">{pt.name}</span>
                        {pt.is_default && (
                          <span className="magic-pill-primary text-[10px] uppercase font-bold shrink-0">
                            {t('Default')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3 h-3 rounded-full border border-light/40"
                          style={{ backgroundColor: pCol }}
                        />
                        <span
                          className="w-3 h-3 rounded-full border border-light/40"
                          style={{ backgroundColor: sCol }}
                        />
                        <span
                          className="w-3 h-3 rounded-full border border-light/40"
                          style={{ backgroundColor: aCol }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-fg truncate">{pt.name}</span>
                    <span className="font-mono text-[10px] text-fg-muted shrink-0 tabular-nums">
                      {pt.category || 'Academic'} &bull; {pt.pages_count ?? 0}p
                    </span>
                  </div>
                  <p className="text-[11px] text-fg-muted line-clamp-2 min-h-[1.75rem]">
                    {pt.description ||
                      'Responsive Puck theme with customizable bars, cards & pages.'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-border">
                  <Link
                    href={`/themes/${pt.id}`}
                    target="_blank"
                    className="magic-btn-secondary px-2.5 py-1.5 text-xs"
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
                    className="magic-btn-primary flex-1 px-2.5 py-1.5 text-xs cursor-pointer"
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
          className="fixed inset-0 z-50 bg-dark/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="theme-switch-modal-title"
        >
          <div className="w-full max-w-lg magic-card overflow-hidden text-xs text-fg shadow-xl">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-bg-subtle">
              <div className="flex items-center gap-2">
                <FiRefreshCw className="w-4 h-4 text-primary" />
                <h3
                  id="theme-switch-modal-title"
                  className="text-sm font-semibold text-fg tracking-tight"
                >
                  Apply &ldquo;{pendingTarget.theme.name}&rdquo; to {websiteName}
                </h3>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPendingTarget(null)}
                className="p-1 text-fg-muted hover:text-fg cursor-pointer"
                aria-label="Close confirmation modal"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-fg-muted leading-relaxed">
                Choose how page blocks and existing edits in{' '}
                <span className="font-mono text-fg">custom_pages</span> should be handled during
                this atomic switch:
              </p>

              <div className="space-y-2.5">
                <label
                  className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    preserveContent
                      ? 'border-primary bg-primary-soft'
                      : 'border-border hover:border-border-hover bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="preserve_content_mode"
                    checked={preserveContent}
                    onChange={() => setPreserveContent(true)}
                    className="mt-0.5 accent-primary"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-fg">
                        Preserve existing page content
                      </span>
                      <span className="magic-pill-primary text-[10px] font-bold uppercase">
                        Recommended
                      </span>
                    </div>
                    <p className="text-[11px] text-fg-muted">
                      Updates colors, typography, header &amp; footer chrome, and layout design
                      tokens while keeping your existing{' '}
                      <span className="font-mono">custom_pages</span> content matched by slug plus
                      custom pages.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    !preserveContent
                      ? 'border-secondary bg-secondary-soft'
                      : 'border-border hover:border-border-hover bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="preserve_content_mode"
                    checked={!preserveContent}
                    onChange={() => setPreserveContent(false)}
                    className="mt-0.5 accent-secondary"
                  />
                  <div className="space-y-1">
                    <span className="font-semibold text-fg block">
                      Install fresh theme blueprints (replace pages)
                    </span>
                    <p className="text-[11px] text-fg-muted">
                      Atomically clones the new theme&apos;s starter Home, About, Notices, Courses,
                      and Contact blueprints cleanly into your site.
                    </p>
                  </div>
                </label>
              </div>

              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-bg-subtle border border-border text-[11px] text-fg-muted">
                <FiShield className="w-4 h-4 text-primary shrink-0" />
                <span>
                  Protected by transactional row locking and automatic Redis &amp; page cache
                  invalidation.
                </span>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-border bg-bg-subtle flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPendingTarget(null)}
                className="magic-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmApply}
                className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50"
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
