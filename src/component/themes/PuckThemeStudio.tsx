'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ActionBar, Puck, useGetPuck } from '@puckeditor/core';
import '@puckeditor/core/puck.css';
import {
    FiAlignCenter,
    FiAlignLeft,
    FiAlignRight,
    FiArrowDown,
    FiArrowLeft,
    FiArrowUp,
    FiCheck,
    FiCopy,
    FiDatabase,
    FiGlobe,
    FiImage,
    FiLayout,
    FiLayers,
    FiMoon,
    FiPlus,
    FiRefreshCw,
    FiSave,
    FiSidebar,
    FiSliders,
    FiStar,
    FiSun,
    FiTrash2,
    FiNavigation,
    FiGrid,
} from 'react-icons/fi';
import { calculateColorShades } from 'src/lib/utils/colors';
import {
    DEFAULT_CARD_STYLES,
    DEFAULT_DESIGN_TOKENS,
    normalizePuckData,
    PuckDataShape,
    ThemeCardRecord,
    ThemeCardStyles,
    ThemeDesignTokens,
    ThemeImageRecord,
    ThemePageRecord,
    ThemeSurface,
} from 'src/lib/themes/types';
import { buildDefaultCardPuckData, getCardColumnsForKey, getCardSchemaSpec, WEBSITE_CARD_SCHEMAS } from 'src/lib/themes/cardSchemas';
import { migrateLegacyZonesToSlots } from 'src/lib/themes/puckMigrate';
import { THEME_STARTER_BLUEPRINTS } from 'src/lib/themes/presets';
import { getApiSourceSpec, TENANT_API_DATA_SOURCES } from 'src/lib/themes/apiDataSources';
import { TenantThemeContext, TenantThemeContextValue } from './TenantThemeContext';
import { CardRecordContext } from './CardRecordContext';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { FULL_THEME_PUCK_CONFIG, getPuckConfigForSurface, PUCK_RESPONSIVE_VIEWPORTS } from './puckConfig';
import { PuckPageRenderer } from './ThemeRenderer';
import useTranslation from 'next-translate/useTranslation';

interface StudioProps {
    mode: 'developer' | 'creator';
    themeId: number;
    creatorId?: string | number;
    backHref: string;
    canEdit?: boolean;
}

const SURFACE_TABS: Array<{ id: ThemeSurface; label: string; icon: any }> = [
    { id: 'pages', label: 'Pages', icon: FiLayout },
    { id: 'navbar', label: 'Navbar', icon: FiNavigation },
    { id: 'footer', label: 'Footer', icon: FiGrid },
    { id: 'sidebar', label: 'Sidebar', icon: FiSidebar },
    { id: 'cards', label: 'Cards & Tokens', icon: FiSliders },
];

function findZoneArrayInData(data: any, zoneKey: string): any[] | null {
    if (!data) return null;
    if (!zoneKey || zoneKey === 'default-zone' || zoneKey === 'root:default-zone') {
        return Array.isArray(data.content) ? data.content : [];
    }
    if (data.zones && Array.isArray(data.zones[zoneKey])) {
        return data.zones[zoneKey];
    }
    const colonIdx = zoneKey.indexOf(':');
    if (colonIdx > 0) {
        const parentId = zoneKey.slice(0, colonIdx);
        const slotName = zoneKey.slice(colonIdx + 1);
        const searchNodes = (items: any[]): any[] | null => {
            if (!Array.isArray(items)) return null;
            for (const item of items) {
                if (!item || typeof item !== 'object') continue;
                if (item.props?.id === parentId && Array.isArray(item.props?.[slotName])) {
                    return item.props[slotName];
                }
                for (const v of Object.values(item.props || {})) {
                    if (Array.isArray(v)) {
                        const found = searchNodes(v);
                        if (found) return found;
                    }
                }
            }
            return null;
        };
        const fromContent = searchNodes(data.content || []);
        if (fromContent) return fromContent;
        for (const zArr of Object.values(data.zones || {})) {
            if (Array.isArray(zArr)) {
                const found = searchNodes(zArr);
                if (found) return found;
            }
        }
    }
    return null;
}

function StudioActionBar({ label, children, parentAction, dragHandle }: any) {
    const getPuck = useGetPuck();

    const handleStep = (delta: -1 | 1) => {
        const store = getPuck();
        const selector = store.appState.ui.itemSelector;
        if (!selector) return;
        const zoneKey = selector.zone || 'default-zone';
        const zoneList = findZoneArrayInData(store.appState.data, zoneKey);
        const total = zoneList ? zoneList.length : 0;
        const nextIdx = selector.index + delta;
        if (nextIdx < 0 || nextIdx >= total) return;
        store.dispatch({
            type: 'reorder',
            sourceIndex: selector.index,
            destinationIndex: nextIdx,
            destinationZone: zoneKey,
        });
    };

    const handleQuickAlign = (align: 'left' | 'center' | 'right') => {
        const store = getPuck();
        const selector = store.appState.ui.itemSelector;
        const item = store.selectedItem;
        if (!selector || !item) return;
        const zoneKey = selector.zone || 'default-zone';
        const textCls = align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';
        const selfCls = align === 'center' ? 'self-center mx-auto' : align === 'right' ? 'self-end ml-auto' : 'self-start mr-auto';
        const flexJustify = align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start';
        const nextProps: Record<string, any> = {
            ...(item.props || {}),
            textAlignClass: textCls,
            selfAlignClass: selfCls,
        };
        if ('justifyContent' in nextProps) nextProps.justifyContent = flexJustify;
        if ('alignment' in nextProps) {
            const cur = String(nextProps.alignment || '');
            nextProps.alignment = cur.includes('justify-')
                ? flexJustify
                : cur.includes('text-')
                    ? textCls
                    : align;
        }
        store.dispatch({
            type: 'replace',
            destinationIndex: selector.index,
            destinationZone: zoneKey,
            data: { ...item, props: { ...nextProps, id: item.props?.id || String(selector.index) } },
        });
    };

    return (
        <ActionBar>
            <ActionBar.Group>
                {dragHandle}
                {parentAction}
                {label && <ActionBar.Label label={label} />}
            </ActionBar.Group>
            <ActionBar.Group>
                <ActionBar.Action label="Move Up" onClick={() => handleStep(-1)}>
                    <FiArrowUp className="w-3.5 h-3.5" />
                </ActionBar.Action>
                <ActionBar.Action label="Move Down" onClick={() => handleStep(1)}>
                    <FiArrowDown className="w-3.5 h-3.5" />
                </ActionBar.Action>
            </ActionBar.Group>
            <ActionBar.Group>
                <ActionBar.Action label="Align Left" onClick={() => handleQuickAlign('left')}>
                    <FiAlignLeft className="w-3.5 h-3.5" />
                </ActionBar.Action>
                <ActionBar.Action label="Align Center" onClick={() => handleQuickAlign('center')}>
                    <FiAlignCenter className="w-3.5 h-3.5" />
                </ActionBar.Action>
                <ActionBar.Action label="Align Right" onClick={() => handleQuickAlign('right')}>
                    <FiAlignRight className="w-3.5 h-3.5" />
                </ActionBar.Action>
            </ActionBar.Group>
            <ActionBar.Group>{children}</ActionBar.Group>
        </ActionBar>
    );
}

export default function PuckThemeStudio({
    mode,
    themeId,
    creatorId,
    backHref,
    canEdit = true,
}: StudioProps) {
  const { t: __t } = useTranslation('common');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const [themeName, setThemeName] = useState('');
    const [themeSlug, setThemeSlug] = useState('');
    const [themeCategory, setThemeCategory] = useState('Academic');
    const [themeDescription, setThemeDescription] = useState('');
    const [themeImage, setThemeImage] = useState('');
    const [themeImageId, setThemeImageId] = useState('');
    const [uploadingCover, setUploadingCover] = useState(false);
    const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft');
    const [isPublished, setIsPublished] = useState(false);
    const [isDefault, setIsDefault] = useState(false);

    const [designTokens, setDesignTokens] = useState<ThemeDesignTokens>(DEFAULT_DESIGN_TOKENS);
    const [cardStyles, setCardStyles] = useState<ThemeCardStyles>(DEFAULT_CARD_STYLES);
    const [navbarData, setNavbarData] = useState<PuckDataShape>(normalizePuckData(null));
    const [footerData, setFooterData] = useState<PuckDataShape>(normalizePuckData(null));
    const [sidebarData, setSidebarData] = useState<PuckDataShape>(normalizePuckData(null));

    const [pages, setPages] = useState<ThemePageRecord[]>([]);
    const [selectedPageId, setSelectedPageId] = useState<number | null>(null);
    const [cards, setCards] = useState<ThemeCardRecord[]>([]);
    const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
    const [activeSurface, setActiveSurface] = useState<ThemeSurface>('pages');

    // Creator specific website assignment
    const [websites, setWebsites] = useState<any[]>([]);
    const [selectedWebsiteId, setSelectedWebsiteId] = useState<string>('');
    const [isAppliedToWebsite, setIsAppliedToWebsite] = useState(false);

    // Inline page / card creation panels (no popup modals)
    const [showNewPageBar, setShowNewPageBar] = useState(false);
    const [newPageTitle, setNewPageTitle] = useState('');
    const [newPageSlug, setNewPageSlug] = useState('');
    const [newPageType, setNewPageType] = useState('page');

    const [showNewCardBar, setShowNewCardBar] = useState(false);
    const [newCardTitle, setNewCardTitle] = useState('');
    const [newCardKey, setNewCardKey] = useState('notice');
    const [newCardTable, setNewCardTable] = useState('website_notices');
    const [seedingCards, setSeedingCards] = useState(false);
    const [showTokensBar, setShowTokensBar] = useState(false);
    const [showImagesBar, setShowImagesBar] = useState(false);
    const [imagesFilterMode, setImagesFilterMode] = useState<'all' | 'unused'>('all');
    const [themeImages, setThemeImages] = useState<ThemeImageRecord[]>([]);
    const [newAssetTitle, setNewAssetTitle] = useState('');
    const [uploadingAsset, setUploadingAsset] = useState(false);
    const [canvasRevision, setCanvasRevision] = useState(0);

    // Inline starter preset selector & DB API Explorer drawer
    const [showStarterBar, setShowStarterBar] = useState(false);
    const [showApiExplorer, setShowApiExplorer] = useState(false);
    const [previewDarkMode, setPreviewDarkMode] = useState(false);
    const [previewLanguage, setPreviewLanguage] = useState('en');
    const [previewDomainInput, setPreviewDomainInput] = useState('');
    const [selectedApiKey, setSelectedApiKey] = useState(TENANT_API_DATA_SOURCES[0].key);
    const [apiExplorerLoading, setApiExplorerLoading] = useState(false);
    const [apiExplorerData, setApiExplorerData] = useState<any>(null);
    const [apiExplorerError, setApiExplorerError] = useState('');
    const [seedingPages, setSeedingPages] = useState(false);

    const apiBase = mode === 'developer'
        ? `/api/developer/themes/${themeId}`
        : `/api/creator/themes/${themeId}`;

    const pagesApiBase = `${apiBase}/pages`;
    const cardsApiBase = `${apiBase}/cards`;

    const flash = (msg: string, isErr = false) => {
        if (isErr) {
            setError(msg);
            setNotice('');
        } else {
            setNotice(msg);
            setError('');
            setTimeout(() => setNotice(''), 4000);
        }
    };

    const loadTheme = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const res = await fetch(apiBase, { cache: 'no-store' });
            const json = await res.json();
            if (!res.ok || !json.success || !json.theme) {
                throw new Error(json?.error || 'Failed to load theme');
            }
            const t = json.theme;
            setThemeName(t.name || '');
            setThemeSlug(t.slug || '');
            setThemeCategory(t.category || 'Academic');
            setThemeDescription(t.description || '');
            setThemeImage(t.cover_image || t.image || '');
            setThemeImageId(t.image_id || '');
            setStatus(t.status || (t.is_published ? 'published' : 'draft'));
            setIsPublished(Boolean(t.is_published));
            setIsDefault(Boolean(t.is_default));
            setDesignTokens({ ...DEFAULT_DESIGN_TOKENS, ...(t.design_tokens || {}) });
            setCardStyles({ ...DEFAULT_CARD_STYLES, ...(t.card_styles || {}) });
            setNavbarData(migrateLegacyZonesToSlots(t.navbar_data));
            setFooterData(migrateLegacyZonesToSlots(t.footer_data));
            setSidebarData(migrateLegacyZonesToSlots(t.sidebar_data));
            const loadedPages: ThemePageRecord[] = Array.isArray(t.pages)
                ? t.pages.map((pg: ThemePageRecord) => ({ ...pg, puck_data: migrateLegacyZonesToSlots(pg.puck_data) }))
                : [];
            setPages(loadedPages);
            setThemeImages(Array.isArray(t.images) ? t.images : []);
            if (loadedPages.length > 0) {
                const home = loadedPages.find((p) => p.is_homepage) || loadedPages[0];
                setSelectedPageId(home.id);
            }
            const loadedCards: ThemeCardRecord[] = Array.isArray(t.cards)
                ? t.cards.map((cd: ThemeCardRecord) => ({ ...cd, puck_data: migrateLegacyZonesToSlots(cd.puck_data) }))
                : [];
            setCards(loadedCards);
            if (loadedCards.length > 0) {
                setSelectedCardId(loadedCards[0].id);
            }
            if (mode === 'creator') {
                setSelectedWebsiteId(t.website_id ? String(t.website_id) : '');
                setIsAppliedToWebsite(Boolean(t.is_active));
            }
            if (Array.isArray(json.websites)) {
                setWebsites(json.websites);
                const matchedSite = json.websites.find((w: any) => String(w.id) === String(t.website_id)) || json.websites[0];
                if (matchedSite && !previewDomainInput) {
                    setPreviewDomainInput(matchedSite.domain || matchedSite.slug || '');
                }
            }
        } catch (err: any) {
            setError(err.message || 'Unable to load theme');
        } finally {
            setLoading(false);
        }
    }, [apiBase, mode]);

    useEffect(() => {
        loadTheme();
    }, [loadTheme]);

    useEffect(() => {
        const onImgUpdated = (ev: any) => {
            const img = ev?.detail;
            if (img && img.id) {
                setThemeImages((prev) =>
                    prev.some((x) => Number(x.id) === Number(img.id)) ? prev : [img, ...prev]
                );
            }
        };
        window.addEventListener('theme-images-updated', onImgUpdated);
        return () => window.removeEventListener('theme-images-updated', onImgUpdated);
    }, []);

    const activePage = useMemo(
        () => pages.find((p) => Number(p.id) === Number(selectedPageId)) || null,
        [pages, selectedPageId]
    );

    const activeCard = useMemo(
        () => cards.find((c) => Number(c.id) === Number(selectedCardId)) || cards[0] || null,
        [cards, selectedCardId]
    );

    const saveCardPuckData = async (card: ThemeCardRecord, data: PuckDataShape, customMsg?: string) => {
        if (!canEdit) {
            flash('Read-only access: edit permission required.', true);
            return;
        }
        try {
            setSaving(true);
            const normalized = normalizePuckData(data);
            const res = await fetch(cardsApiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: card.id,
                    title: card.title,
                    card_key: card.card_key,
                    source_table: card.source_table,
                    description: card.description,
                    puck_data: normalized,
                    is_active: card.is_active !== false,
                    sort_order: card.sort_order,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json?.error || 'Failed to save card');
            }
            setCards((prev) => prev.map((c) => (Number(c.id) === Number(card.id) ? json.card : c)));
            flash(customMsg || `Saved card layout "${card.title}".`);
        } catch (err: any) {
            flash(err.message || 'Failed to save card', true);
        } finally {
            setSaving(false);
        }
    };

    const handleCreateCard = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCardTitle.trim()) return;
        try {
            setSaving(true);
            const schema = getCardSchemaSpec(newCardKey);
            const starterData = schema
                ? buildDefaultCardPuckData(schema)
                : { root: { props: { title: newCardTitle.trim() } }, content: [{ type: 'CardContainerBlock', props: { id: `card-${Date.now().toString(36)}` } }], zones: {} };
            const res = await fetch(cardsApiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newCardTitle.trim(),
                    card_key: newCardKey,
                    source_table: newCardTable || schema?.sourceTable || 'website_notices',
                    puck_data: starterData,
                    is_active: true,
                    sort_order: cards.length,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to create card');
            setCards((prev) => {
                const exists = prev.some((c) => Number(c.id) === Number(json.card.id));
                return exists
                    ? prev.map((c) => (Number(c.id) === Number(json.card.id) ? json.card : c))
                    : [...prev, json.card];
            });
            setSelectedCardId(json.card.id);
            setNewCardTitle('');
            setShowNewCardBar(false);
            setCanvasRevision((v) => v + 1);
            flash(`Card "${json.card.title}" saved in theme cards table.`);
        } catch (err: any) {
            flash(err.message || 'Failed to add card', true);
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteCard = async (card: ThemeCardRecord) => {
        try {
            setSaving(true);
            const res = await fetch(`${cardsApiBase}?cardId=${card.id}`, { method: 'DELETE' });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to delete card');
            const remaining = cards.filter((c) => Number(c.id) !== Number(card.id));
            setCards(remaining);
            setSelectedCardId(remaining[0]?.id || null);
            flash(`Deleted card "${card.title}".`);
        } catch (err: any) {
            flash(err.message || 'Failed to delete card', true);
        } finally {
            setSaving(false);
        }
    };

    const handleSeedAllCards = async () => {
        if (!canEdit) return;
        setSeedingCards(true);
        try {
            const res = await fetch(cardsApiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'seed_cards' }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to seed cards');
            if (Array.isArray(json.cards)) {
                setCards(json.cards);
                if (!selectedCardId && json.cards[0]) setSelectedCardId(json.cards[0].id);
            }
            setCanvasRevision((v) => v + 1);
            flash(`Synchronized schema cards from website_tables.psql (${json.added || 0} newly added).`);
        } catch (err: any) {
            flash(err.message || 'Failed to seed cards', true);
        } finally {
            setSeedingCards(false);
        }
    };

    const handleInsertCardField = (colKey: string, colType: string) => {
        if (!activeCard) {
            flash('Create or sync card templates first.', true);
            return;
        }
        const current = normalizePuckData(activeCard.puck_data);
        const newBlockId = `cf-${colKey}-${Date.now().toString(36)}`;
        const newBlock = colType === 'image'
            ? {
                type: 'CardDataImageBlock',
                props: { id: newBlockId, imageField: colKey, aspectClass: 'aspect-[16/9]', showPlaceholderIfEmpty: true },
            }
            : colType === 'badge' || colType === 'boolean'
                ? {
                    type: 'CardDataBadgeBlock',
                    props: { id: newBlockId, fieldKey: colKey, booleanTrueLabel: colKey === 'is_pinned' ? 'Pinned' : 'Active', tone: 'primary-tint' },
                }
                : {
                    type: 'CardDataTextBlock',
                    props: {
                        id: newBlockId,
                        fieldKey: colKey,
                        formatType: colType === 'date' ? 'date' : colType === 'number' ? 'number' : 'strip_html',
                        tag: colKey === 'title' || colKey === 'name' ? 'h3' : colType === 'longtext' ? 'p' : 'span',
                        fontSizeClass: colType === 'longtext' ? 'text-xs' : 'text-xs font-medium',
                        tailwindClasses: 'text-fg-muted',
                    },
                };

        const nextContent = [...(current.content || [])];
        const firstShellIdx = nextContent.findIndex((b) => b.type === 'CardContainerBlock');
        if (firstShellIdx >= 0) {
            const shell = nextContent[firstShellIdx];
            const inner = Array.isArray(shell.props?.content) ? [...shell.props.content] : [];
            inner.push(newBlock);
            nextContent[firstShellIdx] = { ...shell, props: { ...shell.props, content: inner } };
        } else {
            nextContent.push(newBlock);
        }

        const updated = { ...current, content: nextContent };
        setCards((prev) => prev.map((c) => (Number(c.id) === Number(activeCard.id) ? { ...c, puck_data: updated } : c)));
        setCanvasRevision((v) => v + 1);
        flash(`Added "${colKey}" field block into "${activeCard.title}".`);
    };

    const saveThemePayload = async (override: Record<string, any> = {}, message = 'Theme saved successfully.') => {
        if (!canEdit) {
            flash('Read-only access: you do not have permission to save edits.', true);
            return;
        }
        try {
            setSaving(true);
            const res = await fetch(apiBase, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: themeName,
                    slug: themeSlug.trim() || undefined,
                    category: themeCategory,
                    description: themeDescription,
                    image: themeImage || null,
                    image_id: themeImageId || null,
                    design_tokens: designTokens,
                    card_styles: cardStyles,
                    navbar_data: navbarData,
                    footer_data: footerData,
                    sidebar_data: sidebarData,
                    ...override,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json?.error || 'Failed to save theme');
            }
            if (json.theme) {
                setStatus(json.theme.status || status);
                setIsPublished(Boolean(json.theme.is_published));
                setIsDefault(Boolean(json.theme.is_default));
                if (mode === 'creator') {
                    setIsAppliedToWebsite(Boolean(json.theme.is_active));
                }
            }
            flash(message);
        } catch (err: any) {
            flash(err.message || 'Save failed', true);
        } finally {
            setSaving(false);
        }
    };

    const savePagePuckData = async (page: ThemePageRecord, data: PuckDataShape, customMsg?: string) => {
        if (!canEdit) {
            flash('Read-only access: edit permission required.', true);
            return;
        }
        try {
            setSaving(true);
            const normalized = normalizePuckData(data);
            const res = await fetch(pagesApiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: page.id,
                    title: page.title,
                    slug: page.slug,
                    page_type: page.page_type,
                    puck_data: normalized,
                    is_homepage: page.is_homepage,
                    is_published: page.is_published,
                    sort_order: page.sort_order,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json?.error || 'Failed to save page');
            }
            setPages((prev) => prev.map((p) => (Number(p.id) === Number(page.id) ? json.page : p)));
            flash(customMsg || `Saved page "${page.title}".`);
        } catch (err: any) {
            flash(err.message || 'Failed to save page', true);
        } finally {
            setSaving(false);
        }
    };

    const handleCreatePage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newPageTitle.trim()) return;
        try {
            setSaving(true);
            const res = await fetch(pagesApiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: newPageTitle.trim(),
                    slug: newPageSlug.trim() || undefined,
                    page_type: newPageType,
                    puck_data: { root: { props: { title: newPageTitle.trim() } }, content: [], zones: {} },
                    is_homepage: pages.length === 0,
                    is_published: true,
                    sort_order: pages.length,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to create page');
            setPages((prev) => [...prev, json.page]);
            setSelectedPageId(json.page.id);
            setNewPageTitle('');
            setNewPageSlug('');
            setShowNewPageBar(false);
            flash(`Page "${json.page.title}" added.`);
        } catch (err: any) {
            flash(err.message || 'Failed to add page', true);
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePage = async (page: ThemePageRecord) => {
        if (pages.length <= 1) {
            flash('A theme must keep at least one page.', true);
            return;
        }
        try {
            setSaving(true);
            const res = await fetch(`${pagesApiBase}?pageId=${page.id}`, { method: 'DELETE' });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to delete page');
            const remaining = pages.filter((p) => Number(p.id) !== Number(page.id));
            setPages(remaining);
            if (remaining.length > 0) setSelectedPageId(remaining[0].id);
            flash(`Deleted page "${page.title}".`);
        } catch (err: any) {
            flash(err.message || 'Failed to delete page', true);
        } finally {
            setSaving(false);
        }
    };

    const handleSetHomepage = async (page: ThemePageRecord) => {
        await savePagePuckData({ ...page, is_homepage: true }, page.puck_data, `"${page.title}" set as homepage.`);
        setPages((prev) =>
            prev.map((p) => ({
                ...p,
                is_homepage: Number(p.id) === Number(page.id),
            }))
        );
    };

    const handleApplyStarterBlueprint = async (blueprintKey: string) => {
        const bp = THEME_STARTER_BLUEPRINTS.find((b) => b.key === blueprintKey);
        if (!bp) return;
        setDesignTokens(bp.design_tokens);
        setCardStyles(bp.card_styles);
        setNavbarData(bp.navbar_data);
        setFooterData(bp.footer_data);
        setSidebarData(bp.sidebar_data);
        setShowStarterBar(false);
        await saveThemePayload(
            {
                design_tokens: bp.design_tokens,
                card_styles: bp.card_styles,
                navbar_data: bp.navbar_data,
                footer_data: bp.footer_data,
                sidebar_data: bp.sidebar_data,
            },
            `Loaded "${bp.label}" tokens, navbar, footer, sidebar, and cards.`
        );
    };

    const handleApplyToWebsite = async () => {
        if (mode !== 'creator' || !selectedWebsiteId) {
            flash('Please select a target website first.', true);
            return;
        }
        try {
            setSaving(true);
            const res = await fetch('/api/creator/themes', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'apply_to_website',
                    creator_theme_id: themeId,
                    website_id: Number(selectedWebsiteId),
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to apply theme');
            setIsAppliedToWebsite(true);
            flash('Custom theme activated on selected tenant website frontend!');
        } catch (err: any) {
            flash(err.message || 'Failed to apply theme', true);
        } finally {
            setSaving(false);
        }
    };

    const activePreviewDomain = useMemo(() => {
        if (previewDomainInput.trim()) return previewDomainInput.trim();
        const siteObj = websites.find((w) => String(w.id) === String(selectedWebsiteId)) || websites[0];
        return siteObj?.domain || siteObj?.slug || '';
    }, [previewDomainInput, websites, selectedWebsiteId]);

    const handleFetchApiExplorer = useCallback(async (sourceKey = selectedApiKey, domainOverride = activePreviewDomain) => {
        const spec = getApiSourceSpec(sourceKey);
        if (!spec) return;
        const dom = String(domainOverride || '').trim();
        if (!dom) {
            setApiExplorerData({ sample: true, items: spec.sampleItems, fields: spec.availableFields });
            setApiExplorerError('Select or enter a tenant website domain/slug to inspect live DB rows (showing schema preview below).');
            return;
        }
        setApiExplorerLoading(true);
        setApiExplorerError('');
        try {
            const url = `/api/${encodeURIComponent(dom)}/${spec.endpoint.replace(/^\/+/, '')}`;
            const res = await fetch(url, { cache: 'no-store' });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json?.error || `HTTP ${res.status}`);
            }
            setApiExplorerData(json);
        } catch (err: any) {
            setApiExplorerError(err?.message || 'Failed to fetch live DB data');
            setApiExplorerData(null);
        } finally {
            setApiExplorerLoading(false);
        }
    }, [selectedApiKey, activePreviewDomain]);

    const handleInsertApiBlockToActivePage = (sourceKey: string, useModularSlot = false) => {
        if (!activePage || activeSurface !== 'pages') {
            flash('Switch to Pages view first to insert a DB API block.', true);
            return;
        }
        const spec = getApiSourceSpec(sourceKey);
        if (!spec) return;
        const current = normalizePuckData(activePage.puck_data);
        const uid = Date.now().toString(36);
        const titleField = spec.defaultTitleField || 'title';
        const descField = spec.defaultDescriptionField || '';
        const badgeField = spec.defaultBadgeField || spec.defaultSubtitleField || '';
        const slugField = spec.defaultLinkSlugField || 'slug';
        const linkHref = spec.defaultLinkPrefix
            ? `${spec.defaultLinkPrefix.replace(/\/$/, '')}/{{${slugField}}}`
            : '/';

        const slotItemChildren = useModularSlot
            ? [
                  {
                      type: 'TailwindCardBox',
                      props: {
                          id: `card-${uid}`,
                          content: [
                              ...(spec.defaultImageField
                                  ? [
                                        {
                                            type: 'TailwindMediaBox',
                                            props: {
                                                id: `img-${uid}`,
                                                imageUrl: `{{${spec.defaultImageField}}}`,
                                                alt: `{{${titleField}}}`,
                                                aspectClass: 'aspect-[16/9]',
                                            },
                                        },
                                    ]
                                  : []),
                              ...(badgeField
                                  ? [
                                        {
                                            type: 'TailwindBadgePill',
                                            props: {
                                                id: `badge-${uid}`,
                                                text: `{{${badgeField}}}`,
                                                variant: 'primary-tint',
                                            },
                                        },
                                    ]
                                  : []),
                              {
                                  type: 'TailwindHeadingText',
                                  props: {
                                      id: `hd-${uid}`,
                                      tag: 'h3',
                                      text: `{{${titleField}}}`,
                                      fontFamilyClass: 'font-sans',
                                      fontSizeClass: 'text-base sm:text-lg',
                                      fontWeightClass: 'font-semibold',
                                      paddingClass: 'p-0',
                                  },
                              },
                              ...(descField
                                  ? [
                                        {
                                            type: 'TailwindTextBlock',
                                            props: {
                                                id: `txt-${uid}`,
                                                text: `{{${descField}}}`,
                                                fontFamilyClass: 'font-sans',
                                                paddingClass: 'p-0',
                                            },
                                        },
                                    ]
                                  : []),
                              ...(spec.defaultLinkPrefix
                                  ? [
                                        {
                                            type: 'TailwindButton',
                                            props: {
                                                id: `btn-${uid}`,
                                                label: 'View Details',
                                                href: linkHref,
                                                variant: 'outline',
                                                size: 'sm',
                                                showArrow: true,
                                            },
                                        },
                                    ]
                                  : []),
                          ],
                      },
                  },
              ]
            : [];

        const newBlock = {
            type: 'DynamicApiCollectionBlock',
            props: {
                id: `api-${spec.key}-${uid}`,
                sourceKey: spec.key,
                eyebrow: spec.category,
                heading: spec.label,
                subheading: spec.description,
                layoutMode: useModularSlot
                    ? 'slot'
                    : spec.key === 'faqs'
                      ? 'accordion'
                      : spec.key === 'notices'
                        ? 'list'
                        : 'grid',
                itemTemplate: slotItemChildren,
                limit: 9,
                enableSearch: true,
                columnsDesktop: useModularSlot ? 3 : spec.key === 'notices' ? 1 : 3,
                columnsTablet: 2,
                columnsMobile: 1,
                linkPrefix: spec.defaultLinkPrefix || '',
                linkSlugField: slugField,
                ctaLabel: 'View Details',
            },
        };
        const updated = {
            ...current,
            content: [...(current.content || []), newBlock],
        };
        setPages((prev) =>
            prev.map((p) => (Number(p.id) === Number(activePage.id) ? { ...p, puck_data: updated } : p))
        );
        setCanvasRevision((v) => v + 1);
        flash(
            `Inserted ${useModularSlot ? 'Modular Repeater Slot' : 'Live Data'} block for "${spec.label}" onto "${activePage.title}". Click Save to persist.`
        );
    };

    const handleInsertThemeImageToActivePage = (imgRecord: ThemeImageRecord) => {
        if (!activePage || activeSurface !== 'pages') {
            flash('Switch to Pages view first to insert an image layer.', true);
            return;
        }
        const current = normalizePuckData(activePage.puck_data);
        const uid = Date.now().toString(36);
        const newBlock = {
            type: 'TailwindMediaBox',
            props: {
                id: `media-${uid}`,
                imageUrl: imgRecord.image,
                alt: imgRecord.title || 'Theme Image',
                caption: '',
                aspectClass: 'aspect-[16/9]',
                objectFitClass: 'object-cover',
                widthSpanClass: 'w-full',
                borderRadiusClass: 'rounded-2xl',
            },
        };
        const updated = {
            ...current,
            content: [...(current.content || []), newBlock],
        };
        setPages((prev) =>
            prev.map((p) => (Number(p.id) === Number(activePage.id) ? { ...p, puck_data: updated } : p))
        );
        setCanvasRevision((v) => v + 1);
        flash(`Inserted "${imgRecord.title || 'Theme Image'}" onto "${activePage.title}". Click Save to persist.`);
    };

    const handleUploadThemeAsset = async (file: File) => {
        if (mode !== 'developer') {
            flash('Theme asset library uploads are managed by developers.', true);
            return;
        }
        try {
            setUploadingAsset(true);
            const fd = new FormData();
            fd.append('file', file);
            fd.append('title', newAssetTitle.trim() || file.name.replace(/\.[^.]+$/, ''));
            const res = await fetch(`/api/developer/themes/${themeId}/images`, {
                method: 'POST',
                body: fd,
            });
            const json = await res.json();
            if (!res.ok || !json?.success || !json.image) {
                throw new Error(json?.error || 'Theme image upload failed');
            }
            setThemeImages((prev) => [json.image, ...prev]);
            setNewAssetTitle('');
            flash(`Uploaded "${json.image.title || 'Image'}" to website_theme_images via Cloudinary.`);
        } catch (err: any) {
            flash(err?.message || 'Failed to upload theme image', true);
        } finally {
            setUploadingAsset(false);
        }
    };

    const handleDeleteThemeAsset = async (asset: ThemeImageRecord, force = false) => {
        if (mode !== 'developer') return;
        try {
            const url = `/api/developer/themes/${themeId}/images?imageId=${asset.id}${force ? '&force=1' : ''}`;
            const res = await fetch(url, { method: 'DELETE' });
            const json = await res.json();
            if (res.status === 409 && json?.in_use && !force) {
                const ok = typeof window !== 'undefined'
                    ? window.confirm(`${json.error || 'This image is currently in use.'}\n\nDelete anyway?`)
                    : false;
                if (ok) {
                    return handleDeleteThemeAsset(asset, true);
                }
                return;
            }
            if (!res.ok || !json?.success) {
                throw new Error(json?.error || 'Failed to delete theme image');
            }
            setThemeImages((prev) => prev.filter((item) => Number(item.id) !== Number(asset.id)));
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('theme-images-updated', { detail: { deletedId: asset.id } }));
            }
            flash(`Removed "${asset.title || 'Image'}" from website_theme_images.`);
        } catch (err: any) {
            flash(err?.message || 'Failed to delete theme image', true);
        }
    };

    const handleSeedAllHomePages = async () => {
        if (!canEdit) return;
        setSeedingPages(true);
        try {
            const res = await fetch(pagesApiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'seed_home_pages' }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json?.error || 'Failed to seed theme pages');
            if (Array.isArray(json.pages)) {
                setPages(json.pages);
                if (!selectedPageId && json.pages[0]) setSelectedPageId(json.pages[0].id);
            }
            flash(`Synchronized all [domain]/(home) theme pages (${json.added || 0} newly added).`);
        } catch (err: any) {
            flash(err.message || 'Failed to seed theme pages', true);
        } finally {
            setSeedingPages(false);
        }
    };

    const previewWebsiteCtx = useMemo(() => {
        const siteObj = websites.find((w) => String(w.id) === String(selectedWebsiteId))
            || websites.find((w) => w.domain === activePreviewDomain || w.slug === activePreviewDomain);
        const domSlug = activePreviewDomain;
        return {
            website: siteObj || {
                name: themeName || 'Campus Portal Preview',
                slug: domSlug,
                domain: domSlug,
                institution_type: 'Educational Institution',
                primary_color: designTokens.primaryColor || '#1e40af',
                secondary_color: designTokens.secondaryColor || '#0f172a',
                contact_phone: '+880 1700-000000',
                contact_email: 'admissions@campus.edu',
                address: 'Academic Boulevard, Education City',
            },
            websiteSettings: {
                school_name: siteObj?.name || themeName || 'Campus Portal Preview',
            },
            tenantUrl: (p: string) => p || '/',
            getApiEndpoint: domSlug
                ? (ep: string) => `/api/${encodeURIComponent(domSlug)}/${String(ep || '').replace(/^\/+/, '')}`
                : undefined,
            primaryColor: designTokens.primaryColor || '#1e3a8a',
            secondaryColor: designTokens.secondaryColor || '#0f172a',
            isDark: previewDarkMode,
            toggleTheme: () => setPreviewDarkMode((v) => !v),
            language: previewLanguage,
            setLanguage: (lng: string) => setPreviewLanguage(String(lng || 'en').toLowerCase()),
            sidebar: false,
            setSidebar: () => {},
            departments: [
                { id: 1, name: 'Science & Technology', slug: 'science' },
                { id: 2, name: 'Commerce & Economics', slug: 'commerce' },
            ],
            clubs: [{ id: 1, name: 'Robotics Club', slug: 'robotics' }],
        };
    }, [websites, selectedWebsiteId, activePreviewDomain, themeName, designTokens.primaryColor, designTokens.secondaryColor, previewDarkMode, previewLanguage]);

    const computedPrimaryShades = useMemo(() => calculateColorShades(designTokens.primaryColor, '#1e3a8a'), [designTokens.primaryColor]);
    const computedSecondaryShades = useMemo(() => calculateColorShades(designTokens.secondaryColor, '#0f172a'), [designTokens.secondaryColor]);

    const previewThemeCtx = useMemo<TenantThemeContextValue>(
        () => ({
            activeTheme: {
                id: themeId,
                creator_id: Number(creatorId || 0),
                name: themeName,
                slug: 'preview',
                category: themeCategory,
                design_tokens: designTokens,
                card_styles: cardStyles,
                navbar_data: navbarData,
                footer_data: footerData,
                sidebar_data: sidebarData,
                is_active: true,
                pages,
                images: themeImages,
            },
            hasCustomTheme: true,
            designTokens,
            cardStyles,
            pages,
            findPageBySlug: (s) => pages.find((p) => p.slug === s) || null,
            cards,
            findCardByKey: (ck) => cards.find((c) => c.card_key === ck && c.is_active !== false) || null,
            images: themeImages,
            homepage: pages.find((p) => p.is_homepage) || pages[0] || null,
            refreshTheme: async () => { await loadTheme(); },
            previewDarkMode,
        }),
        [themeId, creatorId, themeName, themeCategory, designTokens, cardStyles, navbarData, footerData, sidebarData, pages, cards, themeImages, previewDarkMode, loadTheme]
    );

    const activeCardSchema = useMemo(
        () => getCardSchemaSpec(activeCard?.card_key || newCardKey),
        [activeCard, newCardKey]
    );

    const activeCardPreviewCtx = useMemo(() => {
        const schema = activeCardSchema;
        return {
            cardKey: activeCard?.card_key || 'notice',
            record: schema?.sampleRecord || { id: 1, title: 'Sample Card Title', description: 'Preview sample description.' },
            isSamplePreview: true,
        };
    }, [activeCard, activeCardSchema]);

    const surfacePuckData = useMemo(() => {
        if (activeSurface === 'navbar') return migrateLegacyZonesToSlots(navbarData);
        if (activeSurface === 'footer') return migrateLegacyZonesToSlots(footerData);
        if (activeSurface === 'sidebar') return migrateLegacyZonesToSlots(sidebarData);
        if (activeSurface === 'cards') return migrateLegacyZonesToSlots(activeCard?.puck_data || null);
        return migrateLegacyZonesToSlots(activePage?.puck_data || null);
    }, [activeSurface, navbarData, footerData, sidebarData, activeCard, activePage]);

    const surfacePuckConfig = useMemo(() => getPuckConfigForSurface(activeSurface, { editorPreview: true }), [activeSurface]);

    const handlePuckPublishOrSave = async (data: any) => {
        const clean = normalizePuckData(data);
        if (activeSurface === 'pages' && activePage) {
            await savePagePuckData(activePage, clean);
        } else if (activeSurface === 'cards' && activeCard) {
            await saveCardPuckData(activeCard, clean);
        } else if (activeSurface === 'navbar') {
            setNavbarData(clean);
            await saveThemePayload({ navbar_data: clean }, 'Responsive Navbar design saved.');
        } else if (activeSurface === 'footer') {
            setFooterData(clean);
            await saveThemePayload({ footer_data: clean }, 'Responsive Footer design saved.');
        } else if (activeSurface === 'sidebar') {
            setSidebarData(clean);
            await saveThemePayload({ sidebar_data: clean }, 'Responsive Sidebar design saved.');
        }
    };

    if (loading) {
        return (
            <div className="h-screen w-screen flex items-center justify-center bg-bg text-fg-muted text-xs">
                {__t("Loading Responsive Puck Theme Studio...")}</div>
        );
    }

    return (
        <TenantWebsiteContext.Provider value={previewWebsiteCtx}>
            <TenantThemeContext.Provider value={previewThemeCtx}>
                <div className="h-screen w-screen flex flex-col bg-bg text-fg overflow-hidden">
                    {/* Top Studio Header Bar */}
                    <div className="min-h-12 py-1.5 px-3 bg-surface border-b border-border flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0 overflow-x-auto">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <Link
                                href={backHref}
                                className="magic-btn-secondary px-2.5 py-1.5 text-xs font-medium shrink-0"
                            >
                                <FiArrowLeft className="w-3.5 h-3.5" />
                                <span>{__t("Back")}</span>
                            </Link>

                            <input
                                type="text"
                                value={themeName}
                                onChange={(e) => setThemeName(e.target.value)}
                                disabled={!canEdit}
                                className="input-style py-1 px-2.5 text-xs font-semibold w-44 sm:w-56"
                                placeholder={__t("Theme Name")}
                            />

                            {mode === 'developer' ? (
                                <span
                                    className={`magic-pill text-[10px] uppercase font-bold shrink-0 ${
                                        isPublished
                                            ? 'magic-pill-secondary'
                                            : 'magic-pill-primary'
                                    }`}
                                >
                                    {isPublished ? 'Published' : 'Draft'}
                                </span>
                            ) : (
                                <span className="magic-pill magic-pill-primary text-[10px] uppercase font-bold shrink-0">
                                    {__t("Creator Copy")}</span>
                            )}
                        </div>

                        {/* Surface Switcher */}
                        <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-md border border-border shrink-0">
                            {SURFACE_TABS.map((tab) => {
                                const Icon = tab.icon;
                                const active = activeSurface === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveSurface(tab.id)}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                                            active
                                                ? 'bg-primary text-light'
                                                : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
                                        }`}
                                    >
                                        <Icon className="w-3.5 h-3.5" />
                                        <span>{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Right Controls */}
                        <div className="flex items-center gap-2 shrink-0">
                            <div className="hidden xl:flex items-center gap-1 bg-surface-muted border border-border rounded-md px-2 py-1 text-[11px]">
                                <span className="text-fg-muted">{__t("Preview Site")}{":"}</span>
                                {websites.length > 0 ? (
                                    <select
                                        value={previewDomainInput}
                                        onChange={(e) => setPreviewDomainInput(e.target.value)}
                                        className="bg-transparent text-primary font-mono focus:outline-none max-w-[130px]"
                                    >
                                        <option value="" className="bg-surface text-fg">{__t("Sample Data")}</option>
                                        {websites.map((w) => (
                                            <option key={w.id} value={w.domain || w.slug} className="bg-surface text-fg">
                                                {w.slug || w.domain}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        value={previewDomainInput}
                                        onChange={(e) => setPreviewDomainInput(e.target.value)}
                                        placeholder={__t("domain slug")}
                                        className="bg-transparent text-primary font-mono w-24 focus:outline-none"
                                    />
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowImagesBar((v) => !v)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                    showImagesBar
                                        ? 'bg-primary border-primary text-light'
                                        : 'border-border bg-surface hover:bg-surface-hover text-fg'
                                }`}
                                title={__t('Manage Cloudinary Theme Images (website_theme_images)')}
                            >
                                <FiImage className="w-3.5 h-3.5" />
                                <span>{__t('Theme Images')} ({themeImages.length})</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowTokensBar((v) => !v)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                    showTokensBar
                                        ? 'bg-primary border-primary text-light'
                                        : 'border-border bg-surface hover:bg-surface-hover text-fg'
                                }`}
                                title={__t('Theme Metadata, Cover Image & Global Colors')}
                            >
                                <FiSliders className="w-3.5 h-3.5" />
                                <span>{__t('Tokens')}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    const next = !showApiExplorer;
                                    setShowApiExplorer(next);
                                    if (next) handleFetchApiExplorer(selectedApiKey, activePreviewDomain);
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                    showApiExplorer
                                        ? 'bg-secondary border-secondary text-light'
                                        : 'border-border bg-surface hover:bg-surface-hover text-fg'
                                }`}
                            >
                                <FiDatabase className="w-3.5 h-3.5" />
                                <span>{__t("DB API Data")}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setPreviewDarkMode((v) => !v)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                                    previewDarkMode
                                        ? 'bg-fg text-bg border-fg'
                                        : 'border-border bg-surface hover:bg-surface-hover text-fg'
                                }`}
                                title={__t("Toggle Light/Dark Canvas Preview Mode")}
                            >
                                {previewDarkMode ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
                                <span>{previewDarkMode ? 'Light' : 'Dark'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowStarterBar((v) => !v)}
                                className="magic-btn-secondary px-2.5 py-1.5 text-xs cursor-pointer"
                            >
                                {__t("Presets")}</button>

                            <button
                                type="button"
                                disabled={saving || !canEdit}
                                onClick={() => {
                                    if (activeSurface === 'pages' && activePage) {
                                        savePagePuckData(activePage, activePage.puck_data);
                                    } else if (activeSurface === 'cards' && activeCard) {
                                        saveCardPuckData(activeCard, activeCard.puck_data);
                                    } else {
                                        saveThemePayload();
                                    }
                                }}
                                className="magic-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                                <FiSave className="w-3.5 h-3.5" />
                                <span>{saving ? 'Saving...' : 'Save'}</span>
                            </button>

                            {mode === 'developer' && canEdit && (
                                <>
                                    <button
                                        type="button"
                                        disabled={saving || isDefault}
                                        onClick={() =>
                                            saveThemePayload(
                                                { is_default: true, status: 'published', is_published: true },
                                                `"${themeName}" is now the platform Default Theme.`
                                            )
                                        }
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border shrink-0 transition-colors ${
                                            isDefault
                                                ? 'bg-primary-soft border-primary-border text-primary cursor-default'
                                                : 'bg-surface hover:bg-surface-hover border-border text-fg cursor-pointer'
                                        }`}
                                        title={__t("Keep one theme as default in DB for tenant websites")}
                                    >
                                        <FiStar className="w-3.5 h-3.5" />
                                        <span>{isDefault ? 'Default Theme' : 'Set Default'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() =>
                                            saveThemePayload(
                                                { status: isPublished ? 'draft' : 'published', is_published: !isPublished },
                                                isPublished ? 'Theme moved to Draft.' : 'Theme published to Creator Library!'
                                            )
                                        }
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                                            isPublished
                                                ? 'bg-primary-soft border border-primary-border text-primary hover:bg-primary hover:text-light'
                                                : 'bg-secondary hover:bg-secondary-dark text-light'
                                        }`}
                                    >
                                        <FiGlobe className="w-3.5 h-3.5" />
                                        <span>{isPublished ? 'Unpublish' : 'Publish Theme'}</span>
                                    </button>
                                </>
                            )}

                            {mode === 'creator' && (
                                <div className="flex items-center gap-1.5">
                                    <select
                                        value={selectedWebsiteId}
                                        onChange={(e) => setSelectedWebsiteId(e.target.value)}
                                        className="input-style py-1 px-2 text-xs max-w-[140px]"
                                    >
                                        <option value="">{__t("Select Website")}</option>
                                        {websites.map((w) => (
                                            <option key={w.id} value={String(w.id)}>
                                                {w.name} ({w.slug})
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        disabled={saving || !selectedWebsiteId}
                                        onClick={handleApplyToWebsite}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                                    >
                                        <FiCheck className="w-3.5 h-3.5" />
                                        <span>{isAppliedToWebsite ? 'Re-Apply Live' : 'Apply Live'}</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Feedback Banner */}
                    {(error || notice) && (
                        <div className={`px-4 py-1.5 text-xs font-medium flex items-center justify-between border-b shrink-0 ${
                            error
                                ? 'bg-primary-soft border-primary-border text-primary'
                                : 'bg-secondary-soft border-secondary-border text-secondary'
                        }`}>
                            <span>{error || notice}</span>
                            <button type="button" onClick={() => { setError(''); setNotice(''); }} className="underline text-[11px] cursor-pointer">
                                {__t("Dismiss")}</button>
                        </div>
                    )}

                    {/* Inline Starter Presets Strip */}
                    {showStarterBar && (
                        <div className="px-4 py-2.5 bg-bg-subtle border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                            <span className="text-fg-muted font-medium">Load Starter Layout Tokens (updates Navbar, Footer, Sidebar, Cards):</span>
                            <div className="flex flex-wrap items-center gap-2">
                                {THEME_STARTER_BLUEPRINTS.map((bp) => (
                                    <button
                                        key={bp.key}
                                        type="button"
                                        onClick={() => handleApplyStarterBlueprint(bp.key)}
                                        className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer"
                                    >
                                        {bp.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Inline DB API Data Explorer Drawer (No Popup Modal) */}
                    {showApiExplorer && (
                        <div className="px-4 py-3 bg-bg-subtle border-b border-border text-xs shrink-0 space-y-2.5 max-h-72 overflow-y-auto">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-secondary uppercase tracking-wider text-[11px] flex items-center gap-1">
                                        <FiDatabase className="w-3.5 h-3.5" /> {__t("Live DB API Data Explorer")}</span>
                                    <select
                                        value={selectedApiKey}
                                        onChange={(e) => {
                                            setSelectedApiKey(e.target.value);
                                            handleFetchApiExplorer(e.target.value, activePreviewDomain);
                                        }}
                                        className="input-style w-auto px-2.5 py-1 text-xs"
                                    >
                                        {TENANT_API_DATA_SOURCES.map((s) => (
                                            <option key={s.key} value={s.key}>
                                                {s.label} {"— /"}{__t("api/[domain")}{"]/"}{s.endpoint}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="text"
                                        value={previewDomainInput}
                                        onChange={(e) => setPreviewDomainInput(e.target.value)}
                                        placeholder={__t("Tenant slug (e.g. alpha)")}
                                        className="input-style px-2.5 py-1 text-primary font-mono w-40 text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => handleFetchApiExplorer(selectedApiKey, activePreviewDomain)}
                                        disabled={apiExplorerLoading}
                                        className="magic-btn-primary px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                        <FiRefreshCw className={`w-3 h-3 ${apiExplorerLoading ? 'animate-spin' : ''}`} />
                                        <span>{__t("Fetch DB Data")}</span>
                                    </button>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap">
                                    {activeSurface === 'pages' && activePage && canEdit && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => handleInsertApiBlockToActivePage(selectedApiKey, false)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary hover:bg-secondary-dark text-light font-semibold cursor-pointer transition-colors"
                                            >
                                                <FiPlus className="w-3.5 h-3.5" />
                                                <span>{__t("Add Live Data Grid")}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleInsertApiBlockToActivePage(selectedApiKey, true)}
                                                className="magic-btn-primary px-2.5 py-1 text-xs font-semibold cursor-pointer"
                                                title={__t("Insert a modular card repeater where every inner layer can be moved and edited")}
                                            >
                                                <FiLayers className="w-3.5 h-3.5" />
                                                <span>{__t("Add Modular API Template")}</span>
                                            </button>
                                        </>
                                    )}
                                    <button type="button" onClick={() => setShowApiExplorer(false)} className="text-fg-muted hover:text-fg underline cursor-pointer">
                                        {__t("Close")}</button>
                                </div>
                            </div>

                            {(() => {
                                const spec = getApiSourceSpec(selectedApiKey);
                                return spec ? (
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                        <div className="bg-surface border border-border rounded-lg p-2.5 space-y-2">
                                            <div className="text-[11px] text-fg-muted">
                                                Available Field Tokens (click to copy for DynamicApiCollectionBlock mappings):
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                {spec.availableFields.map((field) => (
                                                    <button
                                                        key={field}
                                                        type="button"
                                                        onClick={() => {
                                                            navigator.clipboard?.writeText(`{{${field}}}`);
                                                            flash(`Copied {{${field}}} token`);
                                                        }}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-muted hover:bg-primary-soft border border-border hover:border-primary-border font-mono text-[11px] text-primary cursor-pointer transition-colors"
                                                    >
                                                        <FiCopy className="w-2.5 h-2.5" />
                                                        <span>{`{{${field}}}`}</span>
                                                    </button>
                                                ))}
                                            </div>
                                            {apiExplorerError && (
                                                <div className="text-[11px] text-primary">{apiExplorerError}</div>
                                            )}
                                        </div>

                                        <pre className="bg-surface border border-border rounded-lg p-2.5 text-[10.5px] font-mono text-secondary overflow-auto max-h-40">
                                            {JSON.stringify(apiExplorerData || spec.sampleItems, null, 2)}
                                        </pre>
                                    </div>
                                ) : null;
                            })()}
                        </div>
                    )}

                    {/* Inline Theme Images Drawer (website_theme_images + Cloudinary) */}
                    {showImagesBar && (
                        <div className="px-4 py-3 bg-bg-subtle border-b border-border text-xs shrink-0 space-y-3 max-h-80 overflow-y-auto">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-primary uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                        <FiImage className="w-3.5 h-3.5" />
                                        <span>Theme Images Library (website_theme_images)</span>
                                    </span>
                                    <div className="inline-flex rounded border border-border overflow-hidden text-[11px]">
                                        <button
                                            type="button"
                                            onClick={() => setImagesFilterMode('all')}
                                            className={`px-2 py-0.5 cursor-pointer ${imagesFilterMode === 'all' ? 'bg-primary text-light font-semibold' : 'bg-surface text-fg-muted'}`}
                                        >
                                            All ({themeImages.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setImagesFilterMode('unused')}
                                            className={`px-2 py-0.5 cursor-pointer ${imagesFilterMode === 'unused' ? 'bg-secondary text-light font-semibold' : 'bg-surface text-fg-muted'}`}
                                        >
                                            Unused Only ({themeImages.filter((i: any) => !i.is_used).length})
                                        </button>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    {mode === 'developer' && canEdit && (
                                        <>
                                            <input
                                                type="text"
                                                value={newAssetTitle}
                                                onChange={(e) => setNewAssetTitle(e.target.value)}
                                                placeholder="Image Title (optional)"
                                                className="input-style px-2.5 py-1 text-xs w-44"
                                            />
                                            <label className="magic-btn-primary px-3 py-1 text-xs font-semibold cursor-pointer">
                                                <FiPlus className="w-3.5 h-3.5" />
                                                <span>{uploadingAsset ? 'Uploading...' : 'Upload Theme Image (Cloudinary)'}</span>
                                                <input
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                                    className="hidden"
                                                    disabled={uploadingAsset}
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) handleUploadThemeAsset(file);
                                                        e.target.value = '';
                                                    }}
                                                />
                                            </label>
                                        </>
                                    )}
                                    <button type="button" onClick={() => setShowImagesBar(false)} className="text-fg-muted hover:text-fg underline cursor-pointer">
                                        {__t('Close')}
                                    </button>
                                </div>
                            </div>

                            {themeImages.length === 0 ? (
                                <div className="py-4 text-center text-fg-muted border border-dashed border-border rounded-lg">
                                    No custom theme images uploaded yet. Upload images here or directly from any Image Block inspector — saved separately in website_theme_images via Cloudinary.
                                </div>
                            ) : (() => {
                                const visibleImages = imagesFilterMode === 'unused'
                                    ? themeImages.filter((img: any) => !img.is_used)
                                    : themeImages;
                                return visibleImages.length === 0 ? (
                                    <div className="py-4 text-center text-fg-muted border border-dashed border-border rounded-lg">
                                        All uploaded theme images are currently used in this theme!
                                    </div>
                                ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                                    {visibleImages.map((img: any) => (
                                        <div key={img.id} className="bg-surface border border-border rounded-lg overflow-hidden flex flex-col">
                                            <div className="relative h-20 bg-surface-muted overflow-hidden">
                                                <img src={img.image} alt={img.title || 'Theme asset'} className="w-full h-full object-cover" />
                                                <span
                                                    className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                                        img.is_used
                                                            ? 'bg-dark/75 text-light'
                                                            : 'bg-secondary text-light'
                                                    }`}
                                                    title={Array.isArray(img.used_in) && img.used_in.length > 0 ? img.used_in.join(', ') : 'Not placed yet'}
                                                >
                                                    {img.is_used ? `In use (${img.usage_count || 1})` : 'Unused — Rec'}
                                                </span>
                                            </div>
                                            <div className="p-2 space-y-1.5 flex-1 flex flex-col justify-between">
                                                <div className="text-[11px] font-medium text-fg truncate" title={img.title}>
                                                    {img.title || `Image #${img.id}`}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            navigator.clipboard?.writeText(img.image);
                                                            flash('Copied theme image URL.');
                                                        }}
                                                        className="flex-1 px-1.5 py-0.5 rounded bg-surface-muted hover:bg-surface-hover border border-border text-primary text-[10px] cursor-pointer"
                                                    >
                                                        Copy
                                                    </button>
                                                    {activeSurface === 'pages' && activePage && canEdit && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleInsertThemeImageToActivePage(img)}
                                                            className="flex-1 px-1.5 py-0.5 rounded bg-secondary hover:bg-secondary-dark text-light text-[10px] cursor-pointer"
                                                        >
                                                            + Page
                                                        </button>
                                                    )}
                                                    {mode === 'developer' && canEdit && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteThemeAsset(img)}
                                                            className="px-1.5 py-0.5 rounded bg-primary-soft hover:bg-primary text-primary hover:text-light border border-primary-border text-[10px] cursor-pointer transition-colors"
                                                            title="Delete from DB & Cloudinary"
                                                        >
                                                            <FiTrash2 className="w-2.5 h-2.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                );
                            })()}
                        </div>
                    )}

                    {/* Global Theme Info, Cover Image & Color Tokens Drawer (All Surfaces) */}
                    {showTokensBar && (
                        <div className="px-4 py-3 bg-bg-subtle border-b border-border flex flex-wrap items-center gap-3 text-xs shrink-0">
                            <label className="flex items-center gap-1.5">
                                <span className="text-fg-muted">Slug:</span>
                                <input
                                    type="text"
                                    value={themeSlug}
                                    onChange={(e) => setThemeSlug(e.target.value)}
                                    className="input-style px-2 py-1 text-xs font-mono w-32"
                                />
                            </label>
                            <label className="flex items-center gap-1.5">
                                <span className="text-fg-muted">Category:</span>
                                <input
                                    type="text"
                                    value={themeCategory}
                                    onChange={(e) => setThemeCategory(e.target.value)}
                                    className="input-style px-2 py-1 text-xs w-28"
                                />
                            </label>
                            <label className="flex items-center gap-1.5">
                                <span className="text-fg-muted">Description:</span>
                                <input
                                    type="text"
                                    value={themeDescription}
                                    onChange={(e) => setThemeDescription(e.target.value)}
                                    placeholder="Theme summary"
                                    className="input-style px-2 py-1 text-xs w-56"
                                />
                            </label>
                            <label className="flex items-center gap-2">
                                <span className="text-fg">{__t("Primary")}{":"}</span>
                                <input
                                    type="color"
                                    value={designTokens.primaryColor || '#1e40af'}
                                    onChange={(e) => setDesignTokens({ ...designTokens, primaryColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-border cursor-pointer"
                                />
                                <span className="font-mono text-fg-muted">{designTokens.primaryColor}</span>
                            </label>
                            <label className="flex items-center gap-2">
                                <span className="text-fg">{__t("Secondary")}{":"}</span>
                                <input
                                    type="color"
                                    value={designTokens.secondaryColor || '#0f172a'}
                                    onChange={(e) => setDesignTokens({ ...designTokens, secondaryColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-border cursor-pointer"
                                />
                                <span className="font-mono text-fg-muted">{designTokens.secondaryColor}</span>
                            </label>
                            <label className="flex items-center gap-2">
                                <span className="text-fg">Font:</span>
                                <select
                                    value={designTokens.bodyFont === 'mono' ? 'mono' : 'sans'}
                                    onChange={(e) =>
                                        setDesignTokens({
                                            ...designTokens,
                                            bodyFont: e.target.value,
                                            headingFont: e.target.value,
                                        })
                                    }
                                    className="input-style w-auto px-2 py-1 text-xs"
                                >
                                    <option value="sans">Normal System Sans (Standard)</option>
                                    <option value="mono">Monospace</option>
                                </select>
                            </label>
                            <label className="flex items-center gap-2">
                                <span className="text-fg">{__t("Card Box Radius")}{":"}</span>
                                <select
                                    value={cardStyles.borderRadius || '16px'}
                                    onChange={(e) => setCardStyles({ ...cardStyles, borderRadius: e.target.value })}
                                    className="input-style w-auto px-2 py-1 text-xs"
                                >
                                    <option value="0px">Sharp (0px)</option>
                                    <option value="6px">Small (6px)</option>
                                    <option value="12px">Medium (12px)</option>
                                    <option value="16px">Large (16px)</option>
                                    <option value="24px">XL (24px)</option>
                                </select>
                            </label>
                            <label className="flex items-center gap-2">
                                <span className="text-fg">{__t("Card Bg")}{":"}</span>
                                <input
                                    type="color"
                                    value={/^#[0-9a-fA-F]{6}$/.test(cardStyles.backgroundColor || '') ? cardStyles.backgroundColor : '#ffffff'}
                                    onChange={(e) => setCardStyles({ ...cardStyles, backgroundColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-border cursor-pointer"
                                />
                                <button
                                    type="button"
                                    onClick={() => setCardStyles({ ...cardStyles, backgroundColor: '' })}
                                    className="magic-btn-secondary text-[10px] px-1.5 py-0.5 cursor-pointer"
                                >
                                    {__t("Reset")}
                                </button>
                            </label>
                            <label className="flex items-center gap-2">
                                <span className="text-fg">{__t("Card Border")}{":"}</span>
                                <input
                                    type="color"
                                    value={/^#[0-9a-fA-F]{6}$/.test(cardStyles.borderColor || '') ? cardStyles.borderColor : '#cbd5e1'}
                                    onChange={(e) => setCardStyles({ ...cardStyles, borderColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-border cursor-pointer"
                                />
                                <button
                                    type="button"
                                    onClick={() => setCardStyles({ ...cardStyles, borderColor: '' })}
                                    className="magic-btn-secondary text-[10px] px-1.5 py-0.5 cursor-pointer"
                                >
                                    {__t("Reset")}
                                </button>
                            </label>
                            <div className="flex items-center gap-2">
                                <span className="text-fg">{__t("Cover Image")}{":"}</span>
                                {themeImage && (
                                    <img
                                        src={themeImage}
                                        alt="Cover"
                                        className="w-10 h-7 object-cover rounded border border-border"
                                    />
                                )}
                                <label className="magic-btn-secondary px-2 py-1 text-xs cursor-pointer">
                                    {uploadingCover ? __t('Uploading...') : themeImage ? __t('Change Cover') : __t('Upload Cover')}
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                                        className="hidden"
                                        disabled={uploadingCover || !canEdit}
                                        onChange={async (e) => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            try {
                                                setUploadingCover(true);
                                                const fd = new FormData();
                                                fd.append('file', file);
                                                if (themeImageId) fd.append('old_image_id', themeImageId);
                                                const endpoint = mode === 'developer'
                                                    ? '/api/developer/themes/upload'
                                                    : '/api/creator/themes/upload';
                                                const upRes = await fetch(endpoint, { method: 'POST', body: fd });
                                                const upJson = await upRes.json();
                                                if (!upRes.ok || !upJson.success) {
                                                    throw new Error(upJson?.error || 'Upload failed');
                                                }
                                                setThemeImage(upJson.image);
                                                setThemeImageId(upJson.image_id);
                                                await saveThemePayload(
                                                    { image: upJson.image, image_id: upJson.image_id },
                                                    'Cover image uploaded and saved.'
                                                );
                                            } catch (err: any) {
                                                flash(err?.message || 'Cover upload failed', true);
                                            } finally {
                                                setUploadingCover(false);
                                            }
                                        }}
                                    />
                                </label>
                                {themeImage && canEdit && (
                                    <button
                                        type="button"
                                        disabled={saving || uploadingCover}
                                        onClick={async () => {
                                            setThemeImage('');
                                            setThemeImageId('');
                                            await saveThemePayload(
                                                { image: null, image_id: null },
                                                'Cover image removed from theme.'
                                            );
                                        }}
                                        className="inline-flex items-center px-2 py-1 rounded border border-primary-border bg-primary-soft text-primary text-xs cursor-pointer"
                                    >
                                        {__t("Remove")}
                                    </button>
                                )}
                            </div>
                            <button
                                type="button"
                                disabled={saving || !canEdit}
                                onClick={() => saveThemePayload({}, 'Theme metadata, cover, colors & settings saved.')}
                                className="inline-flex items-center px-3 py-1 rounded-md bg-secondary hover:bg-secondary-dark text-light font-semibold cursor-pointer transition-colors"
                            >
                                {__t("Save Settings")}
                            </button>
                        </div>
                    )}
                    {activeSurface === 'pages' && (
                        <div className="px-3 py-2 bg-surface border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] uppercase tracking-wider text-fg-muted font-semibold">
                                    <FiLayers className="inline w-3.5 h-3.5 mr-1" />
                                    Page ({pages.length}):
                                </span>
                                <select
                                    value={selectedPageId ? String(selectedPageId) : ''}
                                    onChange={(e) => setSelectedPageId(Number(e.target.value))}
                                    className="input-style w-auto px-2.5 py-1 text-xs font-medium max-w-xs"
                                >
                                    {pages.map((pg) => (
                                        <option key={pg.id} value={String(pg.id)}>
                                            {pg.title} — /{pg.slug}{pg.is_homepage ? ' (Homepage)' : ''}
                                        </option>
                                    ))}
                                </select>
                                {canEdit && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => setShowNewPageBar((v) => !v)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary-soft border border-primary-border text-primary hover:bg-primary hover:text-light transition-colors cursor-pointer"
                                        >
                                            <FiPlus className="w-3.5 h-3.5" />
                                            <span>{__t("Add Page")}</span>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={seedingPages}
                                            onClick={handleSeedAllHomePages}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary-soft border border-secondary-border text-secondary hover:bg-secondary hover:text-light transition-colors cursor-pointer disabled:opacity-50"
                                            title={__t("Populate any missing (home) route pages into this theme")}
                                        >
                                            <FiRefreshCw className={`w-3 h-3 ${seedingPages ? 'animate-spin' : ''}`} />
                                            <span>{seedingPages ? 'Syncing...' : 'Sync All 58 Pages'}</span>
                                        </button>
                                    </>
                                )}
                            </div>

                            {activePage && canEdit && (
                                <div className="flex items-center gap-2">
                                    {!activePage.is_homepage && (
                                        <button
                                            type="button"
                                            onClick={() => handleSetHomepage(activePage)}
                                            className="magic-btn-secondary px-2 py-1 text-xs cursor-pointer"
                                        >
                                            {__t("Set as Homepage")}</button>
                                    )}
                                    {pages.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => handleDeletePage(activePage)}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary-soft border border-primary-border text-primary hover:bg-primary hover:text-light transition-colors cursor-pointer"
                                        >
                                            <FiTrash2 className="w-3 h-3" />
                                            <span>{__t("Delete Page")}</span>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Inline New Page Form (No Popup Modals) */}
                    {activeSurface === 'pages' && showNewPageBar && (
                        <form onSubmit={handleCreatePage} className="px-4 py-2.5 bg-bg-subtle border-b border-border flex flex-wrap items-center gap-2 text-xs shrink-0">
                            <input
                                type="text"
                                value={newPageTitle}
                                onChange={(e) => setNewPageTitle(e.target.value)}
                                placeholder={__t("Page Title (e.g. Scholarships)")}
                                required
                                className="input-style px-2.5 py-1.5 text-xs w-48"
                            />
                            <input
                                type="text"
                                value={newPageSlug}
                                onChange={(e) => setNewPageSlug(e.target.value)}
                                placeholder={__t("Slug (e.g. scholarships)")}
                                className="input-style px-2.5 py-1.5 text-xs w-44 font-mono"
                            />
                            <select
                                value={newPageType}
                                onChange={(e) => setNewPageType(e.target.value)}
                                className="input-style w-auto px-2.5 py-1.5 text-xs"
                            >
                                <option value="page">{__t("Custom Page")}</option>
                                <option value="home">{__t("Home Page")}</option>
                                <option value="about">{__t("About Page")}</option>
                                <option value="admission">{__t("Admission Page")}</option>
                                <option value="notices">{__t("Notices Page")}</option>
                                <option value="courses">{__t("Courses Page")}</option>
                            </select>
                            <button type="submit" disabled={saving} className="magic-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer">
                                {__t("Create Page")}</button>
                            <button type="button" onClick={() => setShowNewPageBar(false)} className="magic-btn-secondary px-2.5 py-1.5 text-xs cursor-pointer">
                                {__t("Cancel")}</button>
                        </form>
                    )}

                    {/* Cards & Tokens Sub-bar when Cards Surface is Active */}
                    {activeSurface === 'cards' && (
                        <div className="bg-surface border-b border-border text-xs shrink-0">
                            <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[11px] uppercase tracking-wider text-fg-muted font-semibold">
                                        <FiGrid className="inline w-3.5 h-3.5 mr-1" />
                                        Card ({cards.length}):
                                    </span>
                                    <select
                                        value={activeCard ? String(activeCard.id) : ''}
                                        onChange={(e) => setSelectedCardId(Number(e.target.value))}
                                        className="input-style w-auto px-2.5 py-1 text-xs font-medium max-w-xs"
                                    >
                                        {cards.length === 0 && <option value="">{__t("No cards stored — click Sync Schema Cards")}</option>}
                                        {cards.map((cd) => (
                                            <option key={cd.id} value={String(cd.id)}>
                                                {cd.title} ({cd.card_key}) — {cd.source_table}
                                            </option>
                                        ))}
                                    </select>
                                    {canEdit && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setShowNewCardBar((v) => !v)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary-soft border border-primary-border text-primary hover:bg-primary hover:text-light transition-colors cursor-pointer"
                                            >
                                                <FiPlus className="w-3.5 h-3.5" />
                                                <span>{__t("Add Card")}</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={seedingCards}
                                                onClick={handleSeedAllCards}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-secondary-soft border border-secondary-border text-secondary hover:bg-secondary hover:text-light transition-colors cursor-pointer disabled:opacity-50"
                                                title={__t("Populate card layouts linked to website_tables.psql schemas")}
                                            >
                                                <FiRefreshCw className={`w-3 h-3 ${seedingCards ? 'animate-spin' : ''}`} />
                                                <span>{seedingCards ? 'Syncing...' : 'Sync Schema Cards'}</span>
                                            </button>
                                        </>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setShowTokensBar((v) => !v)}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border cursor-pointer transition-colors ${
                                            showTokensBar
                                                ? 'bg-primary text-light border-primary'
                                                : 'bg-surface border-border text-fg hover:bg-surface-hover'
                                        }`}
                                    >
                                        <FiSliders className="w-3 h-3" />
                                        <span>{__t("Global Tokens")}</span>
                                    </button>
                                </div>

                                {activeCard && canEdit && (
                                    <div className="flex items-center gap-2">
                                        <span className="magic-pill magic-pill-secondary font-mono text-[11px]">
                                            {__t("Table")}{":"}{' '}{activeCard.source_table}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteCard(activeCard)}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary-soft border border-primary-border text-primary hover:bg-primary hover:text-light transition-colors cursor-pointer"
                                        >
                                            <FiTrash2 className="w-3 h-3" />
                                            <span>{__t("Delete Card")}</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {activeCard && canEdit && (
                                <div className="px-3 py-1.5 bg-bg-subtle border-t border-border flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[10px] uppercase tracking-wider text-fg-muted font-semibold mr-1">
                                        Add Schema Data ({activeCard.source_table}):
                                    </span>
                                    {getCardColumnsForKey(activeCard.card_key).map((col) => (
                                        <button
                                            key={col.key}
                                            type="button"
                                            onClick={() => handleInsertCardField(col.key, col.type)}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface hover:bg-primary border border-border hover:border-primary text-[10.5px] font-mono text-primary hover:text-light cursor-pointer transition-colors"
                                            title={`Click to add ${col.label} (${col.key}) into this card`}
                                        >
                                            <FiPlus className="w-2.5 h-2.5" />
                                            <span>{col.key}</span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {showNewCardBar && (
                                <form onSubmit={handleCreateCard} className="px-4 py-2.5 bg-bg-subtle border-t border-border flex flex-wrap items-center gap-2 text-xs">
                                    <input
                                        type="text"
                                        value={newCardTitle}
                                        onChange={(e) => setNewCardTitle(e.target.value)}
                                        placeholder={__t("Card Title (e.g. Custom Event Card)")}
                                        required
                                        className="input-style px-2.5 py-1.5 text-xs w-48"
                                    />
                                    <select
                                        value={newCardKey}
                                        onChange={(e) => {
                                            const k = e.target.value;
                                            setNewCardKey(k);
                                            const spec = getCardSchemaSpec(k);
                                            if (spec) setNewCardTable(spec.sourceTable);
                                        }}
                                        className="input-style w-auto px-2.5 py-1.5 text-xs"
                                    >
                                        {WEBSITE_CARD_SCHEMAS.map((s) => (
                                            <option key={s.cardKey} value={s.cardKey}>
                                                {s.cardKey} ({s.sourceTable})
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="text"
                                        value={newCardTable}
                                        onChange={(e) => setNewCardTable(e.target.value)}
                                        placeholder={__t("Source DB Table")}
                                        className="input-style px-2.5 py-1.5 text-primary font-mono w-44 text-xs"
                                    />
                                    <button type="submit" disabled={saving} className="magic-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer">
                                        {__t("Create Card")}</button>
                                    <button type="button" onClick={() => setShowNewCardBar(false)} className="magic-btn-secondary px-2.5 py-1.5 text-xs cursor-pointer">
                                        {__t("Cancel")}</button>
                                </form>
                            )}
                        </div>
                    )}

                    {/* Main Interactive Puck Canvas Workspace (All Surfaces: Pages, Navbar, Footer, Sidebar, Cards) */}
                    <div
                        className="flex-1 min-h-0 overflow-hidden bg-surface text-fg"
                        style={{
                            ['--primary' as any]: computedPrimaryShades.base,
                            ['--primary-light' as any]: computedPrimaryShades.light,
                            ['--primary-dark' as any]: computedPrimaryShades.dark,
                            ['--secondary' as any]: computedSecondaryShades.base,
                            ['--secondary-light' as any]: computedSecondaryShades.light,
                            ['--secondary-dark' as any]: computedSecondaryShades.dark,
                        }}
                    >
                        <CardRecordContext.Provider value={activeCardPreviewCtx}>
                            <Puck
                                key={`${activeSurface}-${activeSurface === 'pages' ? selectedPageId : activeSurface === 'cards' ? activeCard?.id : 'chrome'}-${canvasRevision}`}
                                config={surfacePuckConfig || FULL_THEME_PUCK_CONFIG}
                                data={surfacePuckData}
                                viewports={PUCK_RESPONSIVE_VIEWPORTS}
                                dnd={{ behavior: 'auto', enableDragHandle: true }}
                                overrides={{ actionBar: StudioActionBar }}
                                iframe={{ enabled: true, waitForStyles: true }}
                                height="100%"
                                headerTitle={
                                    activeSurface === 'pages'
                                        ? activePage?.title || 'Page'
                                        : activeSurface === 'cards'
                                            ? activeCard?.title || 'Card'
                                            : activeSurface.toUpperCase()
                                }
                                onChange={(nextData) => {
                                    const normalized = normalizePuckData(nextData);
                                    if (activeSurface === 'navbar') setNavbarData(normalized);
                                    else if (activeSurface === 'footer') setFooterData(normalized);
                                    else if (activeSurface === 'sidebar') setSidebarData(normalized);
                                    else if (activeSurface === 'cards' && activeCard) {
                                        setCards((prev) =>
                                            prev.map((c) =>
                                                Number(c.id) === Number(activeCard.id)
                                                    ? { ...c, puck_data: normalized }
                                                    : c
                                            )
                                        );
                                    } else if (activeSurface === 'pages' && activePage) {
                                        setPages((prev) =>
                                            prev.map((p) =>
                                                Number(p.id) === Number(activePage.id)
                                                    ? { ...p, puck_data: normalized }
                                                    : p
                                            )
                                        );
                                    }
                                }}
                                onPublish={handlePuckPublishOrSave}
                            />
                        </CardRecordContext.Provider>
                    </div>
                </div>
            </TenantThemeContext.Provider>
        </TenantWebsiteContext.Provider>
    );
}
