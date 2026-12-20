'use client';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCreator } from '../layout';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { FiCheck, FiCopy, FiEdit3, FiLayout, FiTrash2 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function CreatorThemesPage() {
  const { t: __t } = useTranslation('common');
  const { creatorId, refetch: refetchCreator } = useCreator();
  const searchParams = useSearchParams();
  const requestedThemeParam = searchParams.get('theme') || '';

  const [activeTab, setActiveTab] = useState<'my' | 'library'>(() => (requestedThemeParam ? 'library' : 'my'));
  const [loading, setLoading] = useState(true);
  const [publishedThemes, setPublishedThemes] = useState<any[]>([]);
  const [myThemes, setMyThemes] = useState<any[]>([]);
  const [websites, setWebsites] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  // Inline extraction target controls
  const [extractingThemeId, setExtractingThemeId] = useState<number | null>(null);
  const [customCopyName, setCustomCopyName] = useState('');
  const [targetWebsiteId, setTargetWebsiteId] = useState<string>('');
  const [applyOnExtract, setApplyOnExtract] = useState(true);

  // Per-card apply website selection for My Saved Themes
  const [applySiteMap, setApplySiteMap] = useState<Record<number, string>>({});

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/creator/themes', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'Failed to load themes');
      }
      setPublishedThemes(json.publishedThemes || []);
      setMyThemes(json.myThemes || []);
      const sites = json.websites || [];
      setWebsites(sites);
      if (sites.length > 0 && !targetWebsiteId) {
        setTargetWebsiteId(String(sites[0].id));
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load themes');
    } finally {
      setLoading(false);
    }
  }, [targetWebsiteId]);

  useEffect(() => {
    if (!requestedThemeParam || publishedThemes.length === 0) return;
    const clean = requestedThemeParam.trim().toLowerCase();
    const found = publishedThemes.find(
      (pt: any) => String(pt.slug || '').toLowerCase() === clean || String(pt.id) === clean
    );
    if (found) {
      setActiveTab('library');
      setExtractingThemeId(Number(found.id));
      setCustomCopyName(`${found.name} Copy`);
    }
  }, [requestedThemeParam, publishedThemes]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleExtractTheme = async (sourceTheme: any) => {
    try {
      setBusyId(sourceTheme.id);
      setError('');
      const res = await fetch('/api/creator/themes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_theme_id: sourceTheme.id,
          name: customCopyName.trim() || `${sourceTheme.name} Copy`,
          website_id: targetWebsiteId ? Number(targetWebsiteId) : null,
          apply_immediately: Boolean(targetWebsiteId && applyOnExtract),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'Extraction failed');
      setExtractingThemeId(null);
      setCustomCopyName('');
      setFeedback(`Extracted "${json.theme.name}" separately to your saved themes!`);
      await loadAll();
      if (typeof refetchCreator === 'function') refetchCreator();
      setActiveTab('my');
    } catch (err: any) {
      setError(err.message || 'Failed to extract theme');
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyToWebsite = async (creatorTheme: any) => {
    const chosenSite =
      applySiteMap[creatorTheme.id] ||
      (creatorTheme.website_id ? String(creatorTheme.website_id) : websites[0]?.id ? String(websites[0].id) : '');
    if (!chosenSite) {
      setError('Please select a website first.');
      return;
    }
    try {
      setBusyId(creatorTheme.id);
      setError('');
      const res = await fetch('/api/creator/themes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply_to_website',
          creator_theme_id: creatorTheme.id,
          website_id: Number(chosenSite),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to apply theme');
      setFeedback(`Applied "${creatorTheme.name}" to your tenant website frontend!`);
      await loadAll();
      if (typeof refetchCreator === 'function') refetchCreator();
    } catch (err: any) {
      setError(err.message || 'Failed to apply theme');
    } finally {
      setBusyId(null);
    }
  };

  const handleDetachWebsite = async (websiteId: number) => {
    try {
      setError('');
      const res = await fetch('/api/creator/themes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'detach_from_website',
          website_id: websiteId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to detach theme');
      setFeedback('Website reverted to Default Theme.');
      await loadAll();
      if (typeof refetchCreator === 'function') refetchCreator();
    } catch (err: any) {
      setError(err.message || 'Failed to revert theme');
    }
  };

  const handleDeleteCreatorTheme = async (creatorTheme: any) => {
    try {
      setBusyId(creatorTheme.id);
      setError('');
      const res = await fetch(`/api/creator/themes?id=${creatorTheme.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to delete saved theme');
      setMyThemes((prev) => prev.filter((t) => t.id !== creatorTheme.id));
      setFeedback(`Deleted saved theme "${creatorTheme.name}".`);
    } catch (err: any) {
      setError(err.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <LoadingScreen label="Loading themes studio..." />;

  return (
    <div className="w-full space-y-5 text-xs text-fg">
      <div className="magic-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 magic-grid-bg">
        <div>
          <h1 className="text-base font-bold tracking-tight text-fg flex items-center gap-2">
            <FiLayout className="w-4 h-4 text-primary" />
            <span>{__t("Custom Themes & Puck Editor")}</span>
          </h1>
          <p className="text-fg-muted mt-1 max-w-2xl">
            {__t("Pick any developer-designed theme, extract a separate editable copy into your account, customize pages/navbar/footer/sidebar/cards with Puck, and apply it to your public campus website.")}
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-surface-muted p-1 rounded-lg border border-border shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('my')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer tabular-nums ${
              activeTab === 'my' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
            }`}
          >
            My Saved Themes ({myThemes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer tabular-nums ${
              activeTab === 'library' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'
            }`}
          >
            Developer Library ({publishedThemes.length})
          </button>
        </div>
      </div>

      {(error || feedback) && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between ${
            error
              ? 'bg-primary-soft border-primary-border text-primary'
              : 'bg-secondary-soft border-secondary-border text-secondary'
          }`}
        >
          <span className="font-medium">{error || feedback}</span>
          <button
            type="button"
            onClick={() => {
              setError('');
              setFeedback('');
            }}
            className="underline cursor-pointer"
          >
            {__t("Dismiss")}
          </button>
        </div>
      )}

      {activeTab === 'my' && (
        <div className="space-y-4">
          {myThemes.length === 0 ? (
            <div className="magic-card p-10 text-center space-y-3 magic-dot-bg">
              <p className="text-sm font-semibold tracking-tight text-fg">{__t("No extracted themes saved yet")}</p>
              <p className="text-fg-muted max-w-md mx-auto">
                {__t("Browse published themes from the Developer Library and extract one into your account to customize its Navbar, Footer, Sidebar, Cards, and Pages.")}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className="magic-btn-primary text-xs cursor-pointer"
              >
                {__t("Browse Developer Theme Library")}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myThemes.map((ct) => {
                const tokens = ct.design_tokens || {};
                const selectedSite =
                  applySiteMap[ct.id] ?? (ct.website_id ? String(ct.website_id) : websites[0]?.id ? String(websites[0].id) : '');
                return (
                  <div key={ct.id} className="magic-card p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div
                        className="relative h-32 rounded-lg overflow-hidden p-3 flex flex-col justify-between text-light border border-border"
                        style={{
                          background: `linear-gradient(135deg, ${tokens.primaryColor || '#1e40af'}, ${tokens.secondaryColor || '#0f172a'})`,
                        }}
                      >
                        {(ct.image || ct.preview_image) && (
                          <>
                            <img
                              src={ct.image || ct.preview_image}
                              alt={ct.name}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-dark/80 via-dark/35 to-dark/45" />
                          </>
                        )}
                        <div className="relative z-10 flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-dark/55 backdrop-blur-xs">
                            {ct.source_theme_name ? `From ${ct.source_theme_name}` : 'Custom Theme'}
                          </span>
                          {ct.is_active && (
                            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-secondary text-light">
                              {__t("Live on Site")}
                            </span>
                          )}
                        </div>
                        <div className="relative z-10 text-sm font-semibold truncate">{ct.name}</div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono tabular-nums text-fg-muted">
                        <span className="magic-pill">
                          {__t("Pages")}{":"}{' '}{ct.pages_count ?? 0}
                        </span>
                        <span className="magic-pill">
                          {__t("Card")}{":"}{' '}{ct.card_styles?.variant || 'elevated'}
                        </span>
                        {ct.website_name && (
                          <span className="magic-pill magic-pill-secondary">
                            {__t("Site")}{":"}{' '}{ct.website_name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-3 border-t border-border">
                      {websites.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedSite}
                            onChange={(e) => setApplySiteMap((m) => ({ ...m, [ct.id]: e.target.value }))}
                            className="input-style !py-1.5 !text-xs flex-1"
                          >
                            {websites.map((w) => (
                              <option key={w.id} value={String(w.id)}>
                                {w.name} ({w.slug})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busyId === ct.id}
                            onClick={() => handleApplyToWebsite(ct)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-light font-semibold cursor-pointer transition-colors"
                          >
                            <FiCheck className="w-3.5 h-3.5" />
                            <span>{__t("Apply")}</span>
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/creator/${creatorId}/themes/editor/${ct.id}`}
                          className="magic-btn-primary flex-1 !py-1.5 !text-xs"
                        >
                          <FiEdit3 className="w-3.5 h-3.5" />
                          <span>{__t("Edit in Puck Studio")}</span>
                        </Link>

                        {ct.is_active && ct.website_id && (
                          <button
                            type="button"
                            onClick={() => handleDetachWebsite(ct.website_id)}
                            className="px-2.5 py-1.5 rounded-md border border-primary-border text-primary bg-primary-soft font-medium cursor-pointer"
                          >
                            {__t("Revert")}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busyId === ct.id}
                          onClick={() => handleDeleteCreatorTheme(ct)}
                          className="p-1.5 rounded-md border border-border text-fg-muted hover:text-primary hover:bg-primary-soft hover:border-primary-border cursor-pointer transition-colors"
                          title={__t("Delete Saved Theme")}
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'library' && (
        <div className="space-y-4">
          {publishedThemes.length === 0 ? (
            <div className="magic-card p-10 text-center text-fg-muted">
              {__t("No published developer themes are available yet.")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {publishedThemes.map((t) => {
                const tokens = t.design_tokens || {};
                const isExpanded = extractingThemeId === t.id;
                return (
                  <div key={t.id} className="magic-card p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div
                        className="relative h-36 rounded-lg overflow-hidden p-3.5 flex flex-col justify-between text-light border border-border"
                        style={{
                          background: `linear-gradient(135deg, ${tokens.primaryColor || '#1e40af'}, ${tokens.secondaryColor || '#0f172a'})`,
                        }}
                      >
                        {(t.image || t.preview_image) && (
                          <>
                            <img
                              src={t.image || t.preview_image}
                              alt={t.name}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-dark/80 via-dark/35 to-dark/45" />
                          </>
                        )}
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-dark/55 backdrop-blur-xs">
                            {t.category || 'Academic'}
                          </span>
                          <div className="flex items-center gap-1">
                            {t.is_default && (
                              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-primary text-light">
                                {__t("Default")}
                              </span>
                            )}
                            <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-dark/55 backdrop-blur-xs">
                              {t.pages_count ?? 0} {__t("Pages")}
                            </span>
                          </div>
                        </div>
                        <div className="relative z-10 text-sm font-semibold truncate">{t.name}</div>
                      </div>

                      <p className="text-fg-muted line-clamp-2 min-h-[2rem]">
                        {t.description || 'Complete responsive Puck theme including Navbar, Footer, Sidebar, Cards & Pages.'}
                      </p>

                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-fg-muted">
                        <span className="magic-pill">{__t("Navbar")}</span>
                        <span className="magic-pill">{__t("Footer")}</span>
                        <span className="magic-pill">{__t("Sidebar")}</span>
                        <span className="magic-pill">
                          Cards ({t.card_styles?.variant || 'elevated'})
                        </span>
                      </div>
                    </div>

                    {isExpanded ? (
                      <div className="pt-3 border-t border-border space-y-2.5 bg-surface-muted p-3 rounded-lg">
                        <div>
                          <label className="block font-medium text-fg mb-1">{__t("Saved Theme Name")}</label>
                          <input
                            type="text"
                            value={customCopyName}
                            onChange={(e) => setCustomCopyName(e.target.value)}
                            placeholder={`${t.name} Copy`}
                            className="input-style !py-1.5 !text-xs"
                          />
                        </div>
                        {websites.length > 0 && (
                          <div>
                            <label className="block font-medium text-fg mb-1">Assign to Website (optional)</label>
                            <select
                              value={targetWebsiteId}
                              onChange={(e) => setTargetWebsiteId(e.target.value)}
                              className="input-style !py-1.5 !text-xs"
                            >
                              <option value="">{__t("Save to Library Only")}</option>
                              {websites.map((w) => (
                                <option key={w.id} value={String(w.id)}>
                                  {w.name} ({w.slug})
                                </option>
                              ))}
                            </select>
                            {targetWebsiteId && (
                              <label className="mt-1.5 flex items-center gap-1.5 text-[11px] text-fg-muted cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={applyOnExtract}
                                  onChange={(e) => setApplyOnExtract(e.target.checked)}
                                />
                                <span>{__t("Activate immediately on website frontend")}</span>
                              </label>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyId === t.id}
                            onClick={() => handleExtractTheme(t)}
                            className="magic-btn-primary flex-1 !py-1.5 !text-xs cursor-pointer"
                          >
                            {busyId === t.id ? 'Extracting...' : 'Extract & Save Copy'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setExtractingThemeId(null)}
                            className="magic-btn-secondary !py-1.5 !text-xs cursor-pointer"
                          >
                            {__t("Cancel")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-3 border-t border-border flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setExtractingThemeId(t.id);
                            setCustomCopyName(`${t.name} Custom`);
                          }}
                          className="magic-btn-primary w-full !py-2 !text-xs cursor-pointer"
                        >
                          <FiCopy className="w-3.5 h-3.5" />
                          <span>{__t("Extract & Customize Theme")}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
