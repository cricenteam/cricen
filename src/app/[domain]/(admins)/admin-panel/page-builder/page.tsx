'use client';

import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  FiCheck,
  FiCode,
  FiEdit3,
  FiExternalLink,
  FiFileText,
  FiLayout,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSliders,
  FiTrash2,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';

type BuilderTab = 'pages' | 'styles' | 'navbar' | 'sidebar' | 'footer' | 'cards' | 'announcement_card';

export default function AdminPageBuilderPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const endpoint = useMemo(() => getApiEndpoint('admin-panel/page-builder'), [getApiEndpoint]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<BuilderTab>('pages');
  const [pages, setPages] = useState<any[]>([]);
  const [theme, setTheme] = useState<any>(null);

  // Page editor state (inline panel, zero popup modals)
  const [editingPageId, setEditingPageId] = useState<number | null>(null);
  const [showPageForm, setShowPageForm] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [pageTitle, setPageTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [pageMetaTitle, setPageMetaTitle] = useState('');
  const [pageMetaDesc, setPageMetaDesc] = useState('');
  const [pageIsPublished, setPageIsPublished] = useState(true);
  const [pageIsHomepage, setPageIsHomepage] = useState(false);
  const [pagePuckJson, setPagePuckJson] = useState('{\n  "root": { "props": {} },\n  "content": [],\n  "zones": {}\n}');

  // Extracted group editors
  const [primaryColor, setPrimaryColor] = useState('#2457E8');
  const [secondaryColor, setSecondaryColor] = useState('#16B9F5');
  const [accentColor, setAccentColor] = useState('#101B3F');
  const [designTokensJson, setDesignTokensJson] = useState('{}');
  const [customCss, setCustomCss] = useState('');
  const [navbarJson, setNavbarJson] = useState('{}');
  const [sidebarJson, setSidebarJson] = useState('{}');
  const [footerJson, setFooterJson] = useState('{}');
  const [cardsJson, setCardsJson] = useState('{}');
  const [announcementCardJson, setAnnouncementCardJson] = useState('{}');

  const loadBuilderData = useCallback(async () => {
    if (!endpoint) return;
    try {
      setLoading(true);
      const res = await fetch(endpoint);
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to load extracted website theme.');
        return;
      }
      setPages(Array.isArray(data.pages) ? data.pages : []);
      const th = data.theme || null;
      setTheme(th);

      const tokens = data.extracted_groups?.styles?.design_tokens || th?.design_tokens || {};
      setPrimaryColor(String(tokens.primary_color || tokens.primaryColor || '#2457E8'));
      setSecondaryColor(String(tokens.secondary_color || tokens.secondaryColor || '#16B9F5'));
      setAccentColor(String(tokens.accent_color || tokens.accentColor || '#101B3F'));
      setDesignTokensJson(JSON.stringify(tokens, null, 2));
      setCustomCss(String(data.extracted_groups?.styles?.custom_css ?? th?.custom_css ?? ''));
      setNavbarJson(JSON.stringify(data.extracted_groups?.navbar || th?.navbar_data || {}, null, 2));
      setSidebarJson(JSON.stringify(data.extracted_groups?.sidebar || th?.sidebar_data || {}, null, 2));
      setFooterJson(JSON.stringify(data.extracted_groups?.footer || th?.footer_data || {}, null, 2));
      setCardsJson(JSON.stringify(data.extracted_groups?.cards || th?.card_styles || {}, null, 2));
      setAnnouncementCardJson(JSON.stringify(data.extracted_groups?.announcement_card || th?.announcement_card || {}, null, 2));
    } catch {
      toast.error('Network error loading theme & page builder.');
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    loadBuilderData();
  }, [loadBuilderData]);

  const openNewPage = () => {
    setEditingPageId(null);
    setPageTitle('');
    setPageSlug('');
    setPageMetaTitle('');
    setPageMetaDesc('');
    setPageIsPublished(true);
    setPageIsHomepage(false);
    setPagePuckJson(JSON.stringify({ root: { props: {} }, content: [], zones: {} }, null, 2));
    setShowPageForm(true);
  };

  const openEditPage = (p: any) => {
    setEditingPageId(Number(p.id));
    setPageTitle(String(p.title || ''));
    setPageSlug(String(p.slug || ''));
    setPageMetaTitle(String(p.meta_title || ''));
    setPageMetaDesc(String(p.meta_description || ''));
    setPageIsPublished(Boolean(p.is_published));
    setPageIsHomepage(Boolean(p.is_homepage));
    setPagePuckJson(JSON.stringify(p.puck_data || { root: { props: {} }, content: [], zones: {} }, null, 2));
    setShowPageForm(true);
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageTitle.trim()) {
      toast.error('Page title is required.');
      return;
    }
    let parsedPuck: any = null;
    try {
      parsedPuck = JSON.parse(pagePuckJson);
    } catch {
      toast.error('Invalid JSON in Puck Page Data.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_page',
          id: editingPageId || undefined,
          title: pageTitle.trim(),
          slug: pageSlug.trim() || undefined,
          meta_title: pageMetaTitle.trim() || null,
          meta_description: pageMetaDesc.trim() || null,
          is_published: pageIsPublished,
          is_homepage: pageIsHomepage,
          puck_data: parsedPuck,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to save page.');
        return;
      }
      toast.success(data.message || 'Page saved.');
      setShowPageForm(false);
      await loadBuilderData();
    } catch {
      toast.error('Error saving page.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePage = async (id: number) => {
    setSaving(true);
    try {
      const res = await fetch(`${endpoint}?page_id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to delete page.');
        return;
      }
      toast.success('Page deleted.');
      setDeleteConfirmId(null);
      if (editingPageId === id) setShowPageForm(false);
      await loadBuilderData();
    } catch {
      toast.error('Error deleting page.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExtractedGroup = async (group: Exclude<BuilderTab, 'pages'>) => {
    const payload: any = { action: 'update_theme' };
    try {
      if (group === 'styles') {
        const parsedTokens = JSON.parse(designTokensJson || '{}');
        parsedTokens.primary_color = primaryColor;
        parsedTokens.secondary_color = secondaryColor;
        parsedTokens.accent_color = accentColor;
        payload.design_tokens = parsedTokens;
        payload.custom_css = customCss;
      } else if (group === 'navbar') {
        payload.navbar_data = JSON.parse(navbarJson || '{}');
      } else if (group === 'sidebar') {
        payload.sidebar_data = JSON.parse(sidebarJson || '{}');
      } else if (group === 'footer') {
        payload.footer_data = JSON.parse(footerJson || '{}');
      } else if (group === 'cards') {
        payload.card_styles = JSON.parse(cardsJson || '{}');
      } else if (group === 'announcement_card') {
        payload.announcement_card = JSON.parse(announcementCardJson || '{}');
      }
    } catch {
      toast.error('Invalid JSON structure. Please check syntax before saving.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to save theme section.');
        return;
      }
      toast.success('Extracted website theme section updated.');
      await loadBuilderData();
    } catch {
      toast.error('Network error updating theme section.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader size="sm" />
      </div>
    );
  }

  const tabs: { key: BuilderTab; label: string }[] = [
    { key: 'pages', label: 'Pages' },
    { key: 'styles', label: 'Styles & Tokens' },
    { key: 'navbar', label: 'Navbar' },
    { key: 'sidebar', label: 'Sidebar' },
    { key: 'footer', label: 'Footer' },
    { key: 'cards', label: 'Cards' },
    { key: 'announcement_card', label: 'Announcement Card' },
  ];

  const jsonEditorMap: Record<
    Exclude<BuilderTab, 'pages' | 'styles'>,
    { title: string; subtitle: string; value: string; setter: (v: string) => void }
  > = {
    navbar: {
      title: 'Website Navbar Configuration',
      subtitle: 'Stored independently in website_theme_navbars. Controls links, dropdown menus, and layout style.',
      value: navbarJson,
      setter: setNavbarJson,
    },
    sidebar: {
      title: 'Website Sidebar Configuration',
      subtitle: 'Stored independently in website_theme_sidebars.',
      value: sidebarJson,
      setter: setSidebarJson,
    },
    footer: {
      title: 'Website Footer Configuration',
      subtitle: 'Stored independently in website_theme_footers. Controls columns, social links, and footer variant.',
      value: footerJson,
      setter: setFooterJson,
    },
    cards: {
      title: 'Website Card Styles',
      subtitle: 'Stored independently in website_theme_cards.',
      value: cardsJson,
      setter: setCardsJson,
    },
    announcement_card: {
      title: 'Home Popup Announcement Card Style',
      subtitle: 'Stored independently in website_theme_announcement_cards. Sets default styling for campus popup announcements.',
      value: announcementCardJson,
      setter: setAnnouncementCardJson,
    },
  };

  return (
    <div className="space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <FiLayout className="text-primary" />
            <span className="font-semibold text-sm text-fg">
              {theme?.name || t('Website Extracted Theme')}
            </span>
            {theme?.theme_id && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-muted border border-border text-fg-muted">
                Source Theme #{theme.theme_id}
              </span>
            )}
          </div>
          <p className="text-[11px] text-fg-muted">
            {t('Edits apply only to your institution website tables without affecting other sites or the base theme.')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={tenantUrl('/')}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg font-medium"
          >
            <FiExternalLink className="w-3.5 h-3.5" />
            <span>{t('View Live Site')}</span>
          </a>
          <button
            type="button"
            onClick={loadBuilderData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg font-medium"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{t('Refresh')}</span>
          </button>
        </div>
      </div>

      {!theme && (
        <div className="magic-card p-6 text-center space-y-2 border-border">
          <p className="font-semibold text-fg">{t('No extracted theme found for this website yet.')}</p>
          <p className="text-fg-muted">
            {t('Select and save a base theme in Admin Settings or Architecture to extract pages and components.')}
          </p>
        </div>
      )}

      {theme && (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-border">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap border transition-colors ${
                  activeTab === tab.key
                    ? 'bg-primary text-light border-primary'
                    : 'bg-surface text-fg-muted border-border hover:text-fg hover:bg-surface-hover'
                }`}
              >
                {t(tab.label)}
              </button>
            ))}
          </div>

          {activeTab === 'pages' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-fg flex items-center gap-1.5">
                  <FiFileText className="text-primary" />
                  <span>{t('Extracted Pages')} ({pages.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={openNewPage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90"
                >
                  <FiPlus className="w-3.5 h-3.5" />
                  <span>{t('Add Page')}</span>
                </button>
              </div>

              {showPageForm && (
                <form onSubmit={handleSavePage} className="magic-card p-4 space-y-3 border-primary/40">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <h3 className="font-semibold text-sm text-fg">
                      {editingPageId ? t('Edit Custom Page') : t('Create Custom Page')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPageForm(false)}
                      className="text-fg-muted hover:text-fg text-[11px]"
                    >
                      {t('Close')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Page Title')}</label>
                      <input
                        type="text"
                        value={pageTitle}
                        onChange={(e) => setPageTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Slug')}</label>
                      <input
                        type="text"
                        value={pageSlug}
                        onChange={(e) => setPageSlug(e.target.value)}
                        placeholder="about-us"
                        className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Meta Title')}</label>
                      <input
                        type="text"
                        value={pageMetaTitle}
                        onChange={(e) => setPageMetaTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Meta Description')}</label>
                      <input
                        type="text"
                        value={pageMetaDesc}
                        onChange={(e) => setPageMetaDesc(e.target.value)}
                        className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pageIsPublished}
                        onChange={(e) => setPageIsPublished(e.target.checked)}
                      />
                      <span>{t('Published')}</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pageIsHomepage}
                        onChange={(e) => setPageIsHomepage(e.target.checked)}
                      />
                      <span>{t('Set as Homepage')}</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-fg-muted mb-1 flex items-center gap-1">
                      <FiCode className="w-3.5 h-3.5" />
                      <span>{t('Page Layout Blocks (Puck JSON)')}</span>
                    </label>
                    <textarea
                      rows={10}
                      value={pagePuckJson}
                      onChange={(e) => setPagePuckJson(e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono text-[11px] outline-none focus:border-primary"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPageForm(false)}
                      className="px-3 py-1.5 rounded-md border border-border bg-surface text-fg hover:bg-surface-hover"
                    >
                      {t('Cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90 disabled:opacity-50"
                    >
                      <FiSave className="w-3.5 h-3.5" />
                      <span>{saving ? t('Saving...') : t('Save Page')}</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="magic-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-surface-muted/40 text-[11px] text-fg-muted uppercase">
                        <th className="px-4 py-2.5 font-semibold">{t('Title')}</th>
                        <th className="px-4 py-2.5 font-semibold">{t('Slug')}</th>
                        <th className="px-4 py-2.5 font-semibold">{t('Status')}</th>
                        <th className="px-4 py-2.5 font-semibold text-right">{t('Actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pages.map((p: any) => (
                        <tr key={p.id} className="hover:bg-surface-hover/50">
                          <td className="px-4 py-2.5 font-medium text-fg">
                            {p.title}{' '}
                            {p.is_homepage && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary border border-primary/25">
                                Home
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-fg-muted">/{p.slug}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                p.is_published
                                  ? 'bg-secondary-soft text-secondary border-secondary-border'
                                  : 'bg-surface-muted text-fg-muted border-border'
                              }`}
                            >
                              {p.is_published ? <FiCheck className="w-3 h-3" /> : null}
                              {p.is_published ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditPage(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-fg"
                              >
                                <FiEdit3 className="w-3 h-3" />
                                <span>{t('Edit')}</span>
                              </button>
                              {deleteConfirmId === p.id ? (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleDeletePage(Number(p.id))}
                                  className="px-2.5 py-1 rounded border border-border bg-danger text-light font-medium"
                                >
                                  {t('Confirm Delete')}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(Number(p.id))}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-danger"
                                >
                                  <FiTrash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {pages.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-fg-muted">
                            {t('No extracted pages yet.')}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'styles' && (
            <div className="magic-card p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div>
                  <h2 className="text-sm font-semibold text-fg flex items-center gap-1.5">
                    <FiSliders className="text-primary" />
                    <span>{t('Theme Design Tokens & Custom CSS')}</span>
                  </h2>
                  <p className="text-[11px] text-fg-muted">
                    {t('Stored independently in website_theme_styles.')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveExtractedGroup('styles')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90 disabled:opacity-50"
                >
                  <FiSave className="w-3.5 h-3.5" />
                  <span>{saving ? t('Saving...') : t('Save Styles')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Primary Color')}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-9 w-12 rounded border border-border bg-surface cursor-pointer"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Secondary Color')}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="h-9 w-12 rounded border border-border bg-surface cursor-pointer"
                    />
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Accent Color')}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-9 w-12 rounded border border-border bg-surface cursor-pointer"
                    />
                    <input
                      type="text"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Full Design Tokens JSON')}</label>
                <textarea
                  rows={8}
                  value={designTokensJson}
                  onChange={(e) => setDesignTokensJson(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono text-[11px] outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Custom CSS')}</label>
                <textarea
                  rows={6}
                  value={customCss}
                  onChange={(e) => setCustomCss(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono text-[11px] outline-none focus:border-primary"
                />
              </div>
            </div>
          )}

          {activeTab !== 'pages' && activeTab !== 'styles' && (
            <div className="magic-card p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div>
                  <h2 className="text-sm font-semibold text-fg">{t(jsonEditorMap[activeTab].title)}</h2>
                  <p className="text-[11px] text-fg-muted">{t(jsonEditorMap[activeTab].subtitle)}</p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveExtractedGroup(activeTab)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90 disabled:opacity-50"
                >
                  <FiSave className="w-3.5 h-3.5" />
                  <span>{saving ? t('Saving...') : t('Save Section')}</span>
                </button>
              </div>
              <textarea
                rows={16}
                value={jsonEditorMap[activeTab].value}
                onChange={(e) => jsonEditorMap[activeTab].setter(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg font-mono text-[11px] outline-none focus:border-primary"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
