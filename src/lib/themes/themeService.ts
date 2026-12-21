import pool, { queryDb } from '../database/db';
import { deleteImage } from '../database/cloudinary';
import { invalidateWebsiteCache } from '../middleware/websiteResolver';
import {
    fetchWebsiteThemeCache,
    invalidateWebsiteThemeAndPagesCache,
    fetchPublicThemesShowcaseCache,
    invalidatePublicThemesShowcaseCache,
} from '../redis/redisClient';
import {
    DEFAULT_CARD_STYLES,
    DEFAULT_DESIGN_TOKENS,
    normalizePuckData,
    ThemeCardRecord,
    ThemeCardStyles,
    ThemeDesignTokens,
    ThemeRecord,
    ThemePageRecord,
    CreatorThemeRecord,
    ThemeImageRecord,
} from './types';
import {
    buildDefaultThemeCards,
    getCardSchemaSpec,
} from './cardSchemas';
import {
    DEFAULT_STARTER_FOOTER_DATA,
    DEFAULT_STARTER_NAVBAR_DATA,
    DEFAULT_STARTER_SIDEBAR_DATA,
    THEME_STARTER_BLUEPRINTS,
} from './presets';
import { ALL_HOME_PAGE_BLUEPRINTS } from './homePagesPreset';
import { migrateLegacyZonesToSlots } from './puckMigrate';
import { sanitizeCustomCss, sanitizePuckDataUrls, sanitizeSafeUrl } from './validation';

export function slugifyTheme(text: string): string {
    return (text || '')
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `theme-${Date.now()}`;
}

export function normalizeThemePageSlug(text: string): string {
    const cleaned = (text || '')
        .toString()
        .trim()
        .toLowerCase()
        .replace(/^\/+|\/+$/g, '')
        .split('/')
        .map((seg) => {
            const trimmed = seg.trim();
            if (/^\[[a-z0-9_]+\]$/.test(trimmed)) return trimmed;
            return trimmed.replace(/[^a-z0-9-]+/g, '-').replace(/(^-|-$)/g, '');
        })
        .filter(Boolean)
        .join('/');
    return cleaned || `page-${Date.now()}`;
}

export function normalizeCardKey(text: string): string {
    return (text || '')
        .toString()
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/(^_+|_+$)/g, '') || `card_${Date.now()}`;
}

function hydrateCardList(rawCards: any): ThemeCardRecord[] {
    if (!Array.isArray(rawCards)) return [];
    return rawCards
        .map((cd: any, idx: number) => ({
            id: Number(cd.id || idx + 1),
            theme_id: cd.theme_id ? Number(cd.theme_id) : undefined,
            creator_theme_id: cd.creator_theme_id ? Number(cd.creator_theme_id) : undefined,
            source_theme_card_id: cd.source_theme_card_id ? Number(cd.source_theme_card_id) : null,
            title: String(cd.title || cd.card_key || `Card ${idx + 1}`),
            card_key: normalizeCardKey(cd.card_key || cd.title),
            source_table: String(cd.source_table || 'website_notices'),
            description: cd.description ?? null,
            puck_data: migrateLegacyZonesToSlots(cd.puck_data),
            is_active: cd.is_active !== false,
            sort_order: Number(cd.sort_order ?? idx),
        }))
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

function hydrateThemeRow(row: any): ThemeRecord {
    const rawCardStyles = row.card_styles && typeof row.card_styles === 'object' ? row.card_styles : {};
    const coverImg = row.cover_image || row.image || null;
    const coverImgId = row.cover_image_id || row.image_id || null;
    const cards = hydrateCardList(rawCardStyles.cards);
    return {
        ...row,
        id: Number(row.id),
        cover_image: coverImg,
        cover_image_id: coverImgId,
        image: coverImg,
        image_id: coverImgId,
        created_by_developer_id: row.created_by_developer_id ? Number(row.created_by_developer_id) : null,
        updated_by_developer_id: row.updated_by_developer_id ? Number(row.updated_by_developer_id) : null,
        pages_count: row.pages_count !== undefined ? Number(row.pages_count) : undefined,
        design_tokens: { ...DEFAULT_DESIGN_TOKENS, ...(row.design_tokens || {}) },
        navbar_data: migrateLegacyZonesToSlots(row.navbar_data),
        footer_data: migrateLegacyZonesToSlots(row.footer_data),
        sidebar_data: migrateLegacyZonesToSlots(row.sidebar_data),
        card_styles: { ...DEFAULT_CARD_STYLES, ...rawCardStyles },
        announcement_card: row.announcement_card && typeof row.announcement_card === 'object' ? row.announcement_card : {},
        cards,
        cards_count: cards.length,
    };
}

function hydrateCreatorThemeRow(row: any): CreatorThemeRecord {
    const rawCardStyles = row.card_styles && typeof row.card_styles === 'object' ? row.card_styles : {};
    const coverImg = row.cover_image || row.image || null;
    const coverImgId = row.cover_image_id || row.image_id || null;
    const srcThemeId = row.theme_id ? Number(row.theme_id) : (row.source_theme_id ? Number(row.source_theme_id) : null);
    const cards = hydrateCardList(rawCardStyles.cards);
    return {
        ...row,
        id: Number(row.id),
        creator_id: Number(row.creator_id || 0),
        website_id: row.website_id ? Number(row.website_id) : null,
        theme_id: srcThemeId,
        source_theme_id: srcThemeId,
        cover_image: coverImg,
        cover_image_id: coverImgId,
        image: coverImg,
        image_id: coverImgId,
        pages_count: row.pages_count !== undefined ? Number(row.pages_count) : undefined,
        design_tokens: { ...DEFAULT_DESIGN_TOKENS, ...(row.design_tokens || {}) },
        navbar_data: migrateLegacyZonesToSlots(row.navbar_data),
        footer_data: migrateLegacyZonesToSlots(row.footer_data),
        sidebar_data: migrateLegacyZonesToSlots(row.sidebar_data),
        card_styles: { ...DEFAULT_CARD_STYLES, ...rawCardStyles },
        announcement_card: row.announcement_card && typeof row.announcement_card === 'object' ? row.announcement_card : {},
        cards,
        cards_count: cards.length,
    };
}

async function clearWebsiteExtractedThemeTables(txQuery: any, websiteId: number) {
    await Promise.all([
        txQuery(`DELETE FROM website_theme_styles WHERE website_id = $1`, [websiteId]),
        txQuery(`DELETE FROM website_theme_navbars WHERE website_id = $1`, [websiteId]),
        txQuery(`DELETE FROM website_theme_sidebars WHERE website_id = $1`, [websiteId]),
        txQuery(`DELETE FROM website_theme_footers WHERE website_id = $1`, [websiteId]),
        txQuery(`DELETE FROM website_theme_cards WHERE website_id = $1`, [websiteId]),
        txQuery(`DELETE FROM website_theme_announcement_cards WHERE website_id = $1`, [websiteId]),
    ]);
}

async function syncWebsiteExtractedThemeTables(
    txQuery: any,
    params: {
        websiteId: number;
        customThemeId?: number | null;
        sourceThemeId?: number | null;
        designTokens: any;
        customCss?: string | null;
        navbarData: any;
        sidebarData: any;
        footerData: any;
        cardStyles: any;
        announcementCard: any;
    }
) {
    const {
        websiteId,
        customThemeId = null,
        sourceThemeId = null,
        designTokens,
        customCss = '',
        navbarData,
        sidebarData,
        footerData,
        cardStyles,
        announcementCard,
    } = params;

    await Promise.all([
        txQuery(
            `INSERT INTO website_theme_styles (website_id, custom_theme_id, source_theme_id, design_tokens, custom_css)
             VALUES ($1, $2, $3, $4::jsonb, $5)
             ON CONFLICT (website_id) DO UPDATE SET
               custom_theme_id = EXCLUDED.custom_theme_id,
               source_theme_id = EXCLUDED.source_theme_id,
               design_tokens = EXCLUDED.design_tokens,
               custom_css = COALESCE(EXCLUDED.custom_css, website_theme_styles.custom_css),
               updated_at = CURRENT_TIMESTAMP`,
            [websiteId, customThemeId, sourceThemeId, JSON.stringify(designTokens || {}), customCss || '']
        ),
        txQuery(
            `INSERT INTO website_theme_navbars (website_id, custom_theme_id, source_theme_id, navbar_data)
             VALUES ($1, $2, $3, $4::jsonb)
             ON CONFLICT (website_id) DO UPDATE SET
               custom_theme_id = EXCLUDED.custom_theme_id,
               source_theme_id = EXCLUDED.source_theme_id,
               navbar_data = EXCLUDED.navbar_data,
               updated_at = CURRENT_TIMESTAMP`,
            [websiteId, customThemeId, sourceThemeId, JSON.stringify(navbarData || {})]
        ),
        txQuery(
            `INSERT INTO website_theme_sidebars (website_id, custom_theme_id, source_theme_id, sidebar_data)
             VALUES ($1, $2, $3, $4::jsonb)
             ON CONFLICT (website_id) DO UPDATE SET
               custom_theme_id = EXCLUDED.custom_theme_id,
               source_theme_id = EXCLUDED.source_theme_id,
               sidebar_data = EXCLUDED.sidebar_data,
               updated_at = CURRENT_TIMESTAMP`,
            [websiteId, customThemeId, sourceThemeId, JSON.stringify(sidebarData || {})]
        ),
        txQuery(
            `INSERT INTO website_theme_footers (website_id, custom_theme_id, source_theme_id, footer_data)
             VALUES ($1, $2, $3, $4::jsonb)
             ON CONFLICT (website_id) DO UPDATE SET
               custom_theme_id = EXCLUDED.custom_theme_id,
               source_theme_id = EXCLUDED.source_theme_id,
               footer_data = EXCLUDED.footer_data,
               updated_at = CURRENT_TIMESTAMP`,
            [websiteId, customThemeId, sourceThemeId, JSON.stringify(footerData || {})]
        ),
        txQuery(
            `INSERT INTO website_theme_cards (website_id, custom_theme_id, source_theme_id, card_styles)
             VALUES ($1, $2, $3, $4::jsonb)
             ON CONFLICT (website_id) DO UPDATE SET
               custom_theme_id = EXCLUDED.custom_theme_id,
               source_theme_id = EXCLUDED.source_theme_id,
               card_styles = EXCLUDED.card_styles,
               updated_at = CURRENT_TIMESTAMP`,
            [websiteId, customThemeId, sourceThemeId, JSON.stringify(cardStyles || {})]
        ),
        txQuery(
            `INSERT INTO website_theme_announcement_cards (website_id, custom_theme_id, source_theme_id, announcement_card)
             VALUES ($1, $2, $3, $4::jsonb)
             ON CONFLICT (website_id) DO UPDATE SET
               custom_theme_id = EXCLUDED.custom_theme_id,
               source_theme_id = EXCLUDED.source_theme_id,
               announcement_card = EXCLUDED.announcement_card,
               updated_at = CURRENT_TIMESTAMP`,
            [websiteId, customThemeId, sourceThemeId, JSON.stringify(announcementCard || {})]
        ),
    ]);
}

function hydratePageRow(row: any): ThemePageRecord {
    const ctId = row.custom_theme_id ? Number(row.custom_theme_id) : (row.creator_theme_id ? Number(row.creator_theme_id) : undefined);
    return {
        ...row,
        id: Number(row.id),
        website_id: row.website_id ? Number(row.website_id) : undefined,
        theme_id: row.theme_id ? Number(row.theme_id) : undefined,
        custom_theme_id: ctId,
        creator_theme_id: ctId,
        source_theme_page_id: row.source_theme_page_id ? Number(row.source_theme_page_id) : null,
        sort_order: Number(row.sort_order || 0),
        puck_data: migrateLegacyZonesToSlots(row.puck_data),
    };
}

// ---------------------------------------------------------------------------
// MASTER WEBSITE THEMES OPERATIONS (website_themes & themes_pages)
// ---------------------------------------------------------------------------

export async function listDeveloperThemes(filters: { status?: string; search?: string } = {}): Promise<ThemeRecord[]> {
    const conditions: string[] = [];
    const params: any[] = [];
    if (filters.status && filters.status !== 'ALL') {
        params.push(filters.status.toLowerCase());
        conditions.push(`t.status = $${params.length}`);
    }
    if (filters.search?.trim()) {
        params.push(`%${filters.search.trim()}%`);
        conditions.push(`(t.name ILIKE $${params.length} OR t.slug ILIKE $${params.length} OR t.category ILIKE $${params.length} OR COALESCE(t.description,'') ILIKE $${params.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await queryDb(
        `SELECT t.*,
                d.name AS created_by_name,
                (SELECT COUNT(*)::int FROM themes_pages tp WHERE tp.theme_id = t.id) AS pages_count
         FROM website_themes t
         LEFT JOIN developers d ON d.id = t.created_by_developer_id
         ${where}
         ORDER BY t.is_default DESC, t.is_featured DESC, t.updated_at DESC, t.id DESC`,
        params
    );
    return (res.rows || []).map(hydrateThemeRow);
}

async function listThemeImagesByThemeId(themeId: number): Promise<ThemeImageRecord[]> {
    if (!themeId) return [];
    const res = await queryDb(
        `SELECT id, theme_id, title, image, image_id, created_by_developer_id, created_at, updated_at
         FROM website_theme_images
         WHERE theme_id = $1
         ORDER BY id DESC`,
        [themeId]
    );
    return (res.rows || []).map((r: any) => ({
        ...r,
        id: Number(r.id),
        theme_id: Number(r.theme_id),
        created_by_developer_id: r.created_by_developer_id ? Number(r.created_by_developer_id) : null,
    }));
}

export async function getDeveloperThemeWithPages(themeId: number): Promise<ThemeRecord | null> {
    const res = await queryDb(
        `SELECT t.*, d.name AS created_by_name
         FROM website_themes t
         LEFT JOIN developers d ON d.id = t.created_by_developer_id
         WHERE t.id = $1 LIMIT 1`,
        [themeId]
    );
    if (!res.rows.length) return null;
    const [pagesRes, images] = await Promise.all([
        queryDb(
            `SELECT * FROM themes_pages WHERE theme_id = $1 ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
            [themeId]
        ),
        listThemeImagesByThemeId(themeId),
    ]);
    const theme = hydrateThemeRow(res.rows[0]);
    theme.pages = (pagesRes.rows || []).map(hydratePageRow);
    theme.pages_count = theme.pages.length;
    theme.images = images;
    return theme;
}

export async function createDeveloperTheme(input: {
    name: string;
    slug?: string;
    category?: string;
    description?: string;
    cover_image?: string | null;
    cover_image_id?: string | null;
    image?: string | null;
    image_id?: string | null;
    announcement_card?: Record<string, any> | null;
    starterKey?: string;
    developerId?: number | null;
}): Promise<ThemeRecord> {
    const baseSlug = slugifyTheme(input.slug || input.name);
    let finalSlug = baseSlug;
    const dupCheck = await queryDb(`SELECT id FROM website_themes WHERE slug = $1 LIMIT 1`, [finalSlug]);
    if (dupCheck.rows.length > 0) {
        finalSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const useBlank = input.starterKey === 'blank';
    const explicitBlueprint = input.starterKey && input.starterKey !== 'default' && input.starterKey !== 'blank'
        ? THEME_STARTER_BLUEPRINTS.find((b) => b.key === input.starterKey) || null
        : null;

    let defaultSourceTheme: ThemeRecord | null = null;
    if (!useBlank && !explicitBlueprint) {
        const defRes = await queryDb(
            `SELECT id FROM website_themes WHERE is_default = TRUE AND is_active = TRUE ORDER BY is_published DESC, id ASC LIMIT 1`
        );
        if (defRes.rows.length > 0) {
            defaultSourceTheme = await getDeveloperThemeWithPages(Number(defRes.rows[0].id));
        }
    }

    const fallbackBlueprint = THEME_STARTER_BLUEPRINTS[0];
    const sourceTemplate = explicitBlueprint || defaultSourceTheme || fallbackBlueprint;

    const designTokens = useBlank ? DEFAULT_DESIGN_TOKENS : sourceTemplate.design_tokens;
    const starterCards = useBlank
        ? []
        : (defaultSourceTheme?.cards && defaultSourceTheme.cards.length > 0
            ? defaultSourceTheme.cards
            : buildDefaultThemeCards());
    const cardStyles: ThemeCardStyles = {
        ...(useBlank ? DEFAULT_CARD_STYLES : sourceTemplate.card_styles),
        cards: starterCards.map((cd: any, i: number) => ({
            id: i + 1,
            title: cd.title,
            card_key: normalizeCardKey(cd.card_key || cd.title),
            source_table: cd.source_table || 'website_notices',
            description: cd.description ?? null,
            puck_data: migrateLegacyZonesToSlots(cd.puck_data),
            is_active: cd.is_active !== false,
            sort_order: cd.sort_order ?? i,
        })),
    };
    const navbarData = useBlank ? DEFAULT_STARTER_NAVBAR_DATA : sourceTemplate.navbar_data;
    const footerData = useBlank ? DEFAULT_STARTER_FOOTER_DATA : sourceTemplate.footer_data;
    const sidebarData = useBlank ? DEFAULT_STARTER_SIDEBAR_DATA : sourceTemplate.sidebar_data;

    const coverImage = (input.cover_image || input.image || '').trim() || null;
    const coverImageId = (input.cover_image_id || input.image_id || '').trim() || null;
    const announcementCard = input.announcement_card && typeof input.announcement_card === 'object'
        ? input.announcement_card
        : (defaultSourceTheme?.announcement_card || {});

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const insertTheme = await client.query(
            `INSERT INTO website_themes (
                name, slug, category, description, cover_image, cover_image_id,
                status, is_published, is_active, is_default,
                created_by_developer_id, updated_by_developer_id,
                design_tokens, navbar_data, footer_data, sidebar_data, card_styles, announcement_card
            ) VALUES ($1,$2,$3,$4,$5,$6,'draft',FALSE,TRUE,FALSE,$7,$7,$8,$9,$10,$11,$12,$13)
            RETURNING *`,
            [
                input.name.trim(),
                finalSlug,
                (input.category || sourceTemplate.category || 'Academic').trim(),
                input.description?.trim() || sourceTemplate.description || '',
                coverImage,
                coverImageId,
                input.developerId || null,
                JSON.stringify(designTokens),
                JSON.stringify(navbarData),
                JSON.stringify(footerData),
                JSON.stringify(sidebarData),
                JSON.stringify(cardStyles),
                JSON.stringify(announcementCard),
            ]
        );
        const created = insertTheme.rows[0];
        const starterPages = useBlank
            ? [
                {
                    title: 'Home Page',
                    slug: 'home',
                    page_type: 'home',
                    is_homepage: true,
                    puck_data: { root: { props: { title: 'Home Page' } }, content: [], zones: {} },
                },
            ]
            : (sourceTemplate.pages || fallbackBlueprint.pages);

        for (let i = 0; i < starterPages.length; i++) {
            const pg: any = starterPages[i];
            await client.query(
                `INSERT INTO themes_pages (theme_id, title, slug, page_type, puck_data, meta_title, meta_description, is_homepage, is_published, sort_order)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9)`,
                [
                    created.id,
                    pg.title,
                    pg.slug,
                    pg.page_type || 'page',
                    JSON.stringify(migrateLegacyZonesToSlots(pg.puck_data)),
                    pg.meta_title ?? pg.title,
                    pg.meta_description ?? null,
                    Boolean(pg.is_homepage),
                    pg.sort_order ?? i,
                ]
            );
        }

        await client.query('COMMIT');
        return (await getDeveloperThemeWithPages(Number(created.id)))!;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function updateDeveloperTheme(
    themeId: number,
    updates: {
        name?: string;
        slug?: string;
        category?: string;
        description?: string | null;
        cover_image?: string | null;
        cover_image_id?: string | null;
        image?: string | null;
        image_id?: string | null;
        status?: 'draft' | 'published' | 'archived';
        is_published?: boolean;
        is_active?: boolean;
        is_featured?: boolean;
        is_default?: boolean;
        design_tokens?: ThemeDesignTokens;
        navbar_data?: any;
        footer_data?: any;
        sidebar_data?: any;
        card_styles?: ThemeCardStyles;
        announcement_card?: Record<string, any>;
        developerId?: number | null;
    }
): Promise<ThemeRecord | null> {
    const prevRes = await queryDb(`SELECT cover_image_id, card_styles FROM website_themes WHERE id = $1 LIMIT 1`, [themeId]);
    const oldImageId: string | null = prevRes.rows[0]?.cover_image_id || null;
    const prevCardStyles = prevRes.rows[0]?.card_styles && typeof prevRes.rows[0].card_styles === 'object' ? prevRes.rows[0].card_styles : {};

    const fields: string[] = [];
    const values: any[] = [];
    const pushField = (col: string, val: any, json = false) => {
        values.push(json ? JSON.stringify(val) : val);
        fields.push(`${col} = $${values.length}`);
    };

    if (updates.name !== undefined) pushField('name', updates.name.trim());
    if (updates.slug !== undefined && updates.slug.trim()) {
        const cleanSlug = slugifyTheme(updates.slug);
        if (cleanSlug) {
            const dup = await queryDb(
                `SELECT id FROM website_themes WHERE LOWER(slug) = LOWER($1) AND id <> $2 LIMIT 1`,
                [cleanSlug, themeId]
            );
            if (dup.rows.length > 0) {
                const err: any = new Error('Another theme already uses this slug.');
                err.statusCode = 409;
                throw err;
            }
            pushField('slug', cleanSlug);
        }
    }
    if (updates.category !== undefined) pushField('category', updates.category.trim());
    if (updates.description !== undefined) pushField('description', updates.description);
    const resolvedCover = updates.cover_image !== undefined
        ? updates.cover_image
        : updates.image;
    if (resolvedCover !== undefined) {
        pushField('cover_image', resolvedCover);
    }
    const resolvedCoverId = updates.cover_image_id !== undefined ? updates.cover_image_id : updates.image_id;
    if (resolvedCoverId !== undefined) pushField('cover_image_id', resolvedCoverId);
    if (updates.is_active !== undefined) pushField('is_active', Boolean(updates.is_active));
    if (updates.is_featured !== undefined) pushField('is_featured', Boolean(updates.is_featured));
    if (updates.design_tokens !== undefined) pushField('design_tokens', sanitizePuckDataUrls(updates.design_tokens), true);
    if (updates.navbar_data !== undefined) pushField('navbar_data', sanitizePuckDataUrls(migrateLegacyZonesToSlots(updates.navbar_data)), true);
    if (updates.footer_data !== undefined) pushField('footer_data', sanitizePuckDataUrls(migrateLegacyZonesToSlots(updates.footer_data)), true);
    if (updates.sidebar_data !== undefined) pushField('sidebar_data', sanitizePuckDataUrls(migrateLegacyZonesToSlots(updates.sidebar_data)), true);
    if (updates.card_styles !== undefined) {
        const mergedCards = updates.card_styles.cards !== undefined ? updates.card_styles.cards : prevCardStyles.cards;
        pushField('card_styles', sanitizePuckDataUrls({ ...updates.card_styles, ...(mergedCards ? { cards: mergedCards } : {}) }), true);
    }
    if (updates.announcement_card !== undefined) {
        pushField('announcement_card', sanitizePuckDataUrls(updates.announcement_card), true);
    }
    if (updates.developerId) pushField('updated_by_developer_id', updates.developerId);

    if (updates.is_default === true) {
        pushField('is_default', true);
        pushField('is_active', true);
        pushField('is_published', true);
        pushField('status', 'published');
        fields.push(`published_at = COALESCE(published_at, CURRENT_TIMESTAMP)`);
    } else if (updates.is_default === false) {
        pushField('is_default', false);
    }

    if (updates.is_default !== true) {
        if (updates.status !== undefined) {
            pushField('status', updates.status);
            pushField('is_published', updates.status === 'published');
            if (updates.status === 'published') {
                fields.push(`published_at = COALESCE(published_at, CURRENT_TIMESTAMP)`);
            }
        } else if (updates.is_published !== undefined) {
            pushField('is_published', Boolean(updates.is_published));
            pushField('status', updates.is_published ? 'published' : 'draft');
            if (updates.is_published) {
                fields.push(`published_at = COALESCE(published_at, CURRENT_TIMESTAMP)`);
            }
        }
    }

    if (fields.length === 0) {
        return getDeveloperThemeWithPages(themeId);
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        if (updates.is_default === true) {
            await client.query(`UPDATE website_themes SET is_default = FALSE WHERE id != $1 AND is_default = TRUE`, [themeId]);
        }
        values.push(themeId);
        const res = await client.query(
            `UPDATE website_themes SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING id`,
            values
        );
        await client.query('COMMIT');
        if (!res.rows.length) return null;
        if (resolvedCoverId !== undefined && oldImageId && oldImageId !== resolvedCoverId) {
            const sharedCheck = await queryDb(`SELECT 1 FROM custom_themes WHERE cover_image_id = $1 LIMIT 1`, [oldImageId]);
            if (!sharedCheck.rows.length) {
                await deleteImage(oldImageId).catch(() => {});
            }
        }
        await invalidateWebsiteCache().catch(() => {});
        await invalidatePublicThemesShowcaseCache().catch(() => {});
        return getDeveloperThemeWithPages(themeId);
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function deleteDeveloperTheme(themeId: number): Promise<boolean> {
    const checkRes = await queryDb(`SELECT id, is_default, cover_image_id FROM website_themes WHERE id = $1 LIMIT 1`, [themeId]);
    if (!checkRes.rows.length) return false;
    if (checkRes.rows[0].is_default) {
        throw new Error('Cannot delete the default theme. Set another published theme as default first.');
    }
    const oldImageId: string | null = checkRes.rows[0].cover_image_id || null;
    const themeAssetRes = await queryDb(`SELECT image_id FROM website_theme_images WHERE theme_id = $1`, [themeId]);
    const res = await queryDb(`DELETE FROM website_themes WHERE id = $1 RETURNING id`, [themeId]);
    if (res.rows.length > 0) {
        for (const assetRow of themeAssetRes.rows || []) {
            if (assetRow.image_id) {
                await deleteImage(assetRow.image_id).catch(() => {});
            }
        }
        if (oldImageId) {
            const sharedCheck = await queryDb(`SELECT 1 FROM custom_themes WHERE cover_image_id = $1 LIMIT 1`, [oldImageId]);
            if (!sharedCheck.rows.length) {
                await deleteImage(oldImageId).catch(() => {});
            }
        }
        await invalidatePublicThemesShowcaseCache().catch(() => {});
    }
    return res.rows.length > 0;
}

export async function upsertDeveloperThemePage(
    themeId: number,
    page: {
        id?: number;
        title: string;
        slug?: string;
        page_type?: string;
        puck_data?: any;
        meta_title?: string | null;
        meta_description?: string | null;
        is_homepage?: boolean;
        is_published?: boolean;
        sort_order?: number;
    }
): Promise<ThemePageRecord> {
    const cleanSlug = normalizeThemePageSlug(page.slug || page.title);
    const puckJson = JSON.stringify(sanitizePuckDataUrls(normalizePuckData(page.puck_data)));

    if (page.is_homepage) {
        await queryDb(`UPDATE themes_pages SET is_homepage = FALSE WHERE theme_id = $1`, [themeId]);
    }

    if (page.id) {
        const res = await queryDb(
            `UPDATE themes_pages
             SET title = COALESCE($1, title),
                 slug = $2,
                 page_type = COALESCE($3, page_type),
                 puck_data = $4,
                 meta_title = $5,
                 meta_description = $6,
                 is_homepage = COALESCE($7, is_homepage),
                 is_published = COALESCE($8, is_published),
                 sort_order = COALESCE($9, sort_order),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $10 AND theme_id = $11
             RETURNING *`,
            [
                page.title.trim(),
                cleanSlug,
                page.page_type || 'page',
                puckJson,
                page.meta_title ?? null,
                page.meta_description ?? null,
                page.is_homepage ?? false,
                page.is_published ?? true,
                page.sort_order ?? 0,
                page.id,
                themeId,
            ]
        );
        if (!res.rows.length) throw new Error('Theme page not found');
        await invalidateWebsiteCache().catch(() => {});
        return hydratePageRow(res.rows[0]);
    }

    const res = await queryDb(
        `INSERT INTO themes_pages (theme_id, title, slug, page_type, puck_data, meta_title, meta_description, is_homepage, is_published, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (theme_id, slug) DO UPDATE SET
           title = EXCLUDED.title,
           page_type = EXCLUDED.page_type,
           puck_data = EXCLUDED.puck_data,
           meta_title = EXCLUDED.meta_title,
           meta_description = EXCLUDED.meta_description,
           is_homepage = EXCLUDED.is_homepage,
           is_published = EXCLUDED.is_published,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
            themeId,
            page.title.trim(),
            cleanSlug,
            page.page_type || 'page',
            puckJson,
            page.meta_title ?? null,
            page.meta_description ?? null,
            Boolean(page.is_homepage),
            page.is_published !== false,
            page.sort_order ?? 0,
        ]
    );
    await invalidateWebsiteCache().catch(() => {});
    await invalidatePublicThemesShowcaseCache().catch(() => {});
    return hydratePageRow(res.rows[0]);
}

export async function deleteDeveloperThemePage(themeId: number, pageId: number): Promise<boolean> {
    const res = await queryDb(
        `DELETE FROM themes_pages WHERE id = $1 AND theme_id = $2 RETURNING id`,
        [pageId, themeId]
    );
    if (res.rows.length > 0) {
        await invalidateWebsiteCache().catch(() => {});
        await invalidatePublicThemesShowcaseCache().catch(() => {});
    }
    return res.rows.length > 0;
}

// ---------------------------------------------------------------------------
// WEBSITE CUSTOM THEME EXTRACTION, CUSTOMIZATION & APPLICATION (custom_themes & custom_pages)
// ---------------------------------------------------------------------------

export async function listPublishedThemesForCreator(): Promise<ThemeRecord[]> {
    const res = await queryDb(
        `SELECT t.*,
                d.name AS created_by_name,
                (SELECT COUNT(*)::int FROM themes_pages tp WHERE tp.theme_id = t.id AND tp.is_published = TRUE) AS pages_count
         FROM website_themes t
         LEFT JOIN developers d ON d.id = t.created_by_developer_id
         WHERE t.is_published = TRUE AND t.status = 'published' AND t.is_active = TRUE
         ORDER BY t.is_default DESC, t.is_featured DESC, t.published_at DESC, t.id DESC`
    );
    return (res.rows || []).map(hydrateThemeRow);
}

export async function listCreatorThemes(creatorId: number): Promise<CreatorThemeRecord[]> {
    const res = await queryDb(
        `SELECT ct.*,
                w.name AS website_name,
                w.slug AS website_slug,
                st.name AS source_theme_name,
                (SELECT COUNT(*)::int FROM custom_pages cp WHERE cp.custom_theme_id = ct.id) AS pages_count
         FROM custom_themes ct
         LEFT JOIN websites w ON w.id = ct.website_id
         LEFT JOIN website_themes st ON st.id = ct.theme_id
         WHERE ct.creator_id = $1
         ORDER BY ct.is_active DESC, ct.updated_at DESC, ct.id DESC`,
        [creatorId]
    );
    return (res.rows || []).map(hydrateCreatorThemeRow);
}

export async function getCreatorThemeWithPages(customThemeId: number, creatorId?: number): Promise<CreatorThemeRecord | null> {
    const params: any[] = [customThemeId];
    let ownerClause = '';
    if (creatorId) {
        params.push(creatorId);
        ownerClause = `AND ct.creator_id = $${params.length}`;
    }
    const res = await queryDb(
        `SELECT ct.*,
                w.name AS website_name,
                w.slug AS website_slug,
                st.name AS source_theme_name
         FROM custom_themes ct
         LEFT JOIN websites w ON w.id = ct.website_id
         LEFT JOIN website_themes st ON st.id = ct.theme_id
         WHERE ct.id = $1 ${ownerClause}
         LIMIT 1`,
        params
    );
    if (!res.rows.length) return null;

    const pagesRes = await queryDb(
        `SELECT * FROM custom_pages WHERE custom_theme_id = $1 ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
        [customThemeId]
    );
    const theme = hydrateCreatorThemeRow(res.rows[0]);
    theme.pages = (pagesRes.rows || []).map(hydratePageRow);
    theme.pages_count = theme.pages.length;
    theme.images = theme.theme_id ? await listThemeImagesByThemeId(theme.theme_id) : [];
    return theme;
}

/**
 * Extract (clone) a published website_themes record and all of its themes_pages
 * into a website's independent copy in custom_themes & custom_pages.
 */
export async function extractDeveloperThemeForCreator(params: {
    creatorId: number;
    sourceThemeId: number;
    websiteId?: number | null;
    customName?: string;
    applyImmediately?: boolean;
    preserveContent?: boolean;
}): Promise<CreatorThemeRecord> {
    const source = await getDeveloperThemeWithPages(params.sourceThemeId);
    if (!source || !source.is_active || (!source.is_published && !source.is_default)) {
        throw new Error('Published website theme not found');
    }
    if (!params.websiteId) {
        throw new Error('website_id is required to extract theme into custom_themes and custom_pages');
    }

    const themeName = (params.customName || `${source.name}`).trim();
    const slug = `${slugifyTheme(themeName)}-${Date.now().toString(36).slice(-4)}`;
    const shouldActivate = params.applyImmediately !== false;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Row-level lock on websites prevents concurrent Apply/Clone races
        const wLockRes = await client.query(
            `SELECT id, creator_id, active_custom_theme_id, theme_id
             FROM websites
             WHERE id = $1 AND creator_id = $2
             FOR UPDATE`,
            [params.websiteId, params.creatorId]
        );
        if (!wLockRes.rows.length) {
            throw new Error('Website not owned by creator');
        }
        const previousActiveCustomThemeId = wLockRes.rows[0].active_custom_theme_id
            ? Number(wLockRes.rows[0].active_custom_theme_id)
            : null;

        const preservedBySlug = new Map<string, any>();
        if (params.preserveContent && previousActiveCustomThemeId) {
            const existingPagesRes = await client.query(
                `SELECT * FROM custom_pages
                 WHERE website_id = $1 AND custom_theme_id = $2
                 ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
                [params.websiteId, previousActiveCustomThemeId]
            );
            for (const row of existingPagesRes.rows || []) {
                const key = normalizeThemePageSlug(row.slug || row.title);
                if (key) preservedBySlug.set(key, row);
            }
        }

        if (shouldActivate) {
            await clearWebsiteExtractedThemeTables(client.query.bind(client), params.websiteId);
            await client.query(
                `UPDATE custom_themes SET is_active = FALSE WHERE creator_id = $1 AND website_id = $2`,
                [params.creatorId, params.websiteId]
            );
        }

        const coverImg = source.cover_image || source.image || null;
        const coverImgId = source.cover_image_id || source.image_id || null;
        const mergedCards = source.cards && source.cards.length > 0 ? source.cards : buildDefaultThemeCards();
        const cardStyles = sanitizePuckDataUrls({
            ...(source.card_styles || DEFAULT_CARD_STYLES),
            cards: mergedCards.map((sc: any, idx: number) => ({
                id: idx + 1,
                source_theme_card_id: sc.id || null,
                title: sc.title,
                card_key: normalizeCardKey(sc.card_key || sc.title),
                source_table: sc.source_table || 'website_notices',
                description: sc.description ?? null,
                puck_data: normalizePuckData(sc.puck_data),
                is_active: sc.is_active !== false,
                sort_order: sc.sort_order ?? idx,
            })),
        });
        const designTokensPayload = sanitizePuckDataUrls(source.design_tokens || DEFAULT_DESIGN_TOKENS);
        const navbarPayload = sanitizePuckDataUrls(normalizePuckData(source.navbar_data));
        const footerPayload = sanitizePuckDataUrls(normalizePuckData(source.footer_data));
        const sidebarPayload = sanitizePuckDataUrls(normalizePuckData(source.sidebar_data));
        const announcementCardPayload = sanitizePuckDataUrls(source.announcement_card || {});

        const insertRes = await client.query(
            `INSERT INTO custom_themes (
                creator_id, website_id, theme_id,
                name, slug, category, description, cover_image, cover_image_id,
                design_tokens, navbar_data, footer_data, sidebar_data, card_styles, announcement_card,
                is_active
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
            RETURNING id`,
            [
                params.creatorId,
                params.websiteId,
                source.id,
                themeName,
                slug,
                source.category || 'Academic',
                source.description || '',
                coverImg,
                coverImgId,
                JSON.stringify(designTokensPayload),
                JSON.stringify(navbarPayload),
                JSON.stringify(footerPayload),
                JSON.stringify(sidebarPayload),
                JSON.stringify(cardStyles),
                JSON.stringify(announcementCardPayload),
                shouldActivate,
            ]
        );

        const newId = Number(insertRes.rows[0].id);

        if (shouldActivate) {
            await syncWebsiteExtractedThemeTables(client.query.bind(client), {
                websiteId: params.websiteId,
                customThemeId: newId,
                sourceThemeId: source.id,
                designTokens: designTokensPayload,
                customCss: designTokensPayload?.customCss || '',
                navbarData: navbarPayload,
                sidebarData: sidebarPayload,
                footerData: footerPayload,
                cardStyles,
                announcementCard: announcementCardPayload,
            });
        }
        const sourcePages = source.pages || [];
        const insertedSlugs = new Set<string>();
        for (let i = 0; i < sourcePages.length; i++) {
            const sp = sourcePages[i];
            const slugKey = normalizeThemePageSlug(sp.slug || sp.title);
            const preserved = params.preserveContent ? preservedBySlug.get(slugKey) : null;
            insertedSlugs.add(slugKey);

            await client.query(
                `INSERT INTO custom_pages (
                    website_id, custom_theme_id, source_theme_page_id,
                    title, slug, page_type, puck_data, meta_title, meta_description,
                    is_homepage, is_published, sort_order
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
                [
                    params.websiteId,
                    newId,
                    sp.id,
                    preserved?.title || sp.title,
                    sp.slug,
                    preserved?.page_type || sp.page_type,
                    JSON.stringify(
                        sanitizePuckDataUrls(normalizePuckData(preserved?.puck_data ?? sp.puck_data))
                    ),
                    preserved?.meta_title ?? sp.meta_title ?? null,
                    preserved?.meta_description ?? sp.meta_description ?? null,
                    Boolean(sp.is_homepage),
                    preserved ? preserved.is_published !== false : sp.is_published !== false,
                    sp.sort_order ?? i,
                ]
            );
        }

        if (params.preserveContent && preservedBySlug.size > 0) {
            let extraOrder = sourcePages.length;
            for (const [slugKey, customPg] of preservedBySlug.entries()) {
                if (insertedSlugs.has(slugKey)) continue;
                await client.query(
                    `INSERT INTO custom_pages (
                        website_id, custom_theme_id, source_theme_page_id,
                        title, slug, page_type, puck_data, meta_title, meta_description,
                        is_homepage, is_published, sort_order
                    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
                    ON CONFLICT (custom_theme_id, slug) DO NOTHING`,
                    [
                        params.websiteId,
                        newId,
                        customPg.source_theme_page_id ?? null,
                        customPg.title,
                        customPg.slug,
                        customPg.page_type || 'page',
                        JSON.stringify(sanitizePuckDataUrls(normalizePuckData(customPg.puck_data))),
                        customPg.meta_title ?? null,
                        customPg.meta_description ?? null,
                        false,
                        customPg.is_published !== false,
                        extraOrder++,
                    ]
                );
            }
        }

        // Atomically clone modular theme_files -> custom_theme_files with 2-pass layout_file_id remapping
        const preservedFilesByKey = new Map<string, any>();
        const preservedFilesByRoute = new Map<string, any>();
        if (params.preserveContent && previousActiveCustomThemeId) {
            const prevFilesRes = await client.query(
                `SELECT * FROM custom_theme_files
                 WHERE website_id = $1 AND custom_theme_id = $2
                 ORDER BY sort_order ASC, id ASC`,
                [params.websiteId, previousActiveCustomThemeId]
            );
            for (const pf of prevFilesRes.rows || []) {
                const fileKey = `${pf.folder_path || 'pages'}::${pf.file_name}`;
                preservedFilesByKey.set(fileKey, pf);
                if (pf.route_path) {
                    preservedFilesByRoute.set(String(pf.route_path), pf);
                }
            }
        }

        const sourceFilesRes = await client.query(
            `SELECT * FROM theme_files WHERE theme_id = $1 ORDER BY sort_order ASC, id ASC`,
            [source.id]
        );
        const sourceFileIdToCustomFileId = new Map<number, number>();
        const pendingLayoutRemaps: Array<{ customFileId: number; sourceLayoutFileId: number }> = [];
        const insertedFileKeys = new Set<string>();

        for (const tf of sourceFilesRes.rows || []) {
            const fileKey = `${tf.folder_path || 'pages'}::${tf.file_name}`;
            insertedFileKeys.add(fileKey);
            const isContentPreservable = tf.file_kind === 'page' || tf.file_kind === 'partial';
            const preserved =
                params.preserveContent && isContentPreservable
                    ? preservedFilesByKey.get(fileKey) ||
                      (tf.route_path ? preservedFilesByRoute.get(String(tf.route_path)) : null)
                    : null;

            const insertedFileRes = await client.query(
                `INSERT INTO custom_theme_files (
                    website_id, custom_theme_id, source_file_id,
                    folder_path, file_name, file_kind, route_path,
                    content, data_bindings, layout_file_id,
                    meta_title, meta_description, is_homepage, is_published, sort_order
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15)
                RETURNING id`,
                [
                    params.websiteId,
                    newId,
                    tf.id,
                    tf.folder_path,
                    tf.file_name,
                    tf.file_kind,
                    tf.route_path ?? null,
                    preserved ? preserved.content : tf.content || '',
                    JSON.stringify(preserved ? preserved.data_bindings || [] : tf.data_bindings || []),
                    null,
                    preserved?.meta_title ?? tf.meta_title ?? null,
                    preserved?.meta_description ?? tf.meta_description ?? null,
                    Boolean(tf.is_homepage),
                    preserved ? preserved.is_published !== false : tf.is_published !== false,
                    Number(tf.sort_order ?? 0),
                ]
            );
            const newCustomFileId = Number(insertedFileRes.rows[0].id);
            sourceFileIdToCustomFileId.set(Number(tf.id), newCustomFileId);
            if (tf.layout_file_id) {
                pendingLayoutRemaps.push({
                    customFileId: newCustomFileId,
                    sourceLayoutFileId: Number(tf.layout_file_id),
                });
            }
        }

        for (const remap of pendingLayoutRemaps) {
            const targetCustomLayoutId = sourceFileIdToCustomFileId.get(remap.sourceLayoutFileId) || null;
            if (targetCustomLayoutId) {
                await client.query(
                    `UPDATE custom_theme_files SET layout_file_id = $1 WHERE id = $2 AND website_id = $3`,
                    [targetCustomLayoutId, remap.customFileId, params.websiteId]
                );
            }
        }

        if (params.preserveContent && preservedFilesByKey.size > 0) {
            let extraFileOrder = (sourceFilesRes.rows || []).length;
            const defaultMainLayoutId = (() => {
                const match = (sourceFilesRes.rows || []).find(
                    (r: any) => r.file_kind === 'layout' && r.file_name === 'main.tpl'
                );
                return match ? sourceFileIdToCustomFileId.get(Number(match.id)) || null : null;
            })();

            for (const [fileKey, prevFile] of preservedFilesByKey.entries()) {
                if (insertedFileKeys.has(fileKey)) continue;
                if (prevFile.file_kind !== 'page' && prevFile.file_kind !== 'partial') continue;
                await client.query(
                    `INSERT INTO custom_theme_files (
                        website_id, custom_theme_id, source_file_id,
                        folder_path, file_name, file_kind, route_path,
                        content, data_bindings, layout_file_id,
                        meta_title, meta_description, is_homepage, is_published, sort_order
                    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15)
                    ON CONFLICT (custom_theme_id, folder_path, file_name) DO NOTHING`,
                    [
                        params.websiteId,
                        newId,
                        null,
                        prevFile.folder_path,
                        prevFile.file_name,
                        prevFile.file_kind,
                        prevFile.route_path ?? null,
                        prevFile.content || '',
                        JSON.stringify(prevFile.data_bindings || []),
                        prevFile.file_kind === 'page' ? defaultMainLayoutId : null,
                        prevFile.meta_title ?? null,
                        prevFile.meta_description ?? null,
                        false,
                        prevFile.is_published !== false,
                        extraFileOrder++,
                    ]
                );
            }
        }

        if (shouldActivate) {
            if (!params.preserveContent && previousActiveCustomThemeId && previousActiveCustomThemeId !== newId) {
                await client.query(`DELETE FROM custom_pages WHERE website_id = $1 AND custom_theme_id = $2`, [params.websiteId, previousActiveCustomThemeId]);
                await client.query(`DELETE FROM custom_theme_files WHERE website_id = $1 AND custom_theme_id = $2`, [params.websiteId, previousActiveCustomThemeId]);
            }
            await client.query(
                `UPDATE websites SET theme_id = $1, active_custom_theme_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
                [source.id, newId, params.websiteId]
            );
        }

        await client.query('COMMIT');

        if (shouldActivate) {
            await invalidateWebsiteCache(params.websiteId);
        }
        return (await getCreatorThemeWithPages(newId, params.creatorId))!;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function cloneThemeForWebsite(
    websiteId: number,
    themeId: number,
    options?: { creatorId?: number; preserveContent?: boolean; applyImmediately?: boolean; customName?: string }
): Promise<CreatorThemeRecord> {
    let resolvedCreatorId = options?.creatorId;
    if (!resolvedCreatorId) {
        const ownerRes = await queryDb(`SELECT creator_id FROM websites WHERE id = $1 LIMIT 1`, [websiteId]);
        if (!ownerRes.rows.length) {
            throw new Error('Website not found');
        }
        resolvedCreatorId = Number(ownerRes.rows[0].creator_id);
    }
    return extractDeveloperThemeForCreator({
        creatorId: resolvedCreatorId,
        sourceThemeId: themeId,
        websiteId,
        customName: options?.customName,
        applyImmediately: options?.applyImmediately ?? true,
        preserveContent: options?.preserveContent ?? false,
    });
}

export async function ensureWebsiteCustomThemeExtracted(params: {
    websiteId: number;
    creatorId: number;
    themeId?: number | null;
    syncColors?: boolean;
}): Promise<CreatorThemeRecord | null> {
    let targetThemeId = params.themeId ? Number(params.themeId) : null;
    if (!targetThemeId) {
        const defRes = await queryDb(
            `SELECT id FROM website_themes WHERE is_active = TRUE ORDER BY is_default DESC, is_published DESC, id ASC LIMIT 1`
        );
        targetThemeId = defRes.rows[0]?.id ? Number(defRes.rows[0].id) : null;
    }
    if (!targetThemeId) return null;

    // Check if an extracted copy for this theme already exists for this website
    const existingRes = await queryDb(
        `SELECT id FROM custom_themes WHERE website_id = $1 AND creator_id = $2 AND theme_id = $3 ORDER BY is_active DESC, id DESC LIMIT 1`,
        [params.websiteId, params.creatorId, targetThemeId]
    );
    if (existingRes.rows.length > 0) {
        const customThemeId = Number(existingRes.rows[0].id);
        return applyCreatorThemeToWebsite({
            creatorId: params.creatorId,
            creatorThemeId: customThemeId,
            websiteId: params.websiteId,
        });
    }

    const extracted = await extractDeveloperThemeForCreator({
        creatorId: params.creatorId,
        sourceThemeId: targetThemeId,
        websiteId: params.websiteId,
        applyImmediately: true,
    });
    if (params.syncColors && extracted?.design_tokens) {
        const pCol = extracted.design_tokens.primaryColor;
        const sCol = extracted.design_tokens.secondaryColor;
        if (pCol || sCol) {
            await queryDb(
                `UPDATE websites
                 SET primary_color = COALESCE($1, primary_color),
                     secondary_color = COALESCE($2, secondary_color),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $3 AND creator_id = $4`,
                [pCol || null, sCol || null, params.websiteId, params.creatorId]
            ).catch(() => {});
        }
    }
    return extracted;
}

export async function updateCreatorTheme(
    customThemeId: number,
    creatorId: number,
    updates: {
        name?: string;
        slug?: string;
        category?: string;
        description?: string | null;
        cover_image?: string | null;
        cover_image_id?: string | null;
        image?: string | null;
        image_id?: string | null;
        website_id?: number | null;
        design_tokens?: ThemeDesignTokens;
        navbar_data?: any;
        footer_data?: any;
        sidebar_data?: any;
        card_styles?: ThemeCardStyles;
        announcement_card?: Record<string, any>;
    }
): Promise<CreatorThemeRecord | null> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing) return null;

    const fields: string[] = [];
    const values: any[] = [];
    const pushField = (col: string, val: any, json = false) => {
        values.push(json ? JSON.stringify(val) : val);
        fields.push(`${col} = $${values.length}`);
    };

    if (updates.name !== undefined) pushField('name', updates.name.trim());
    if (updates.slug !== undefined && updates.slug.trim()) {
        const cleanSlug = slugifyTheme(updates.slug);
        if (cleanSlug) {
            const dup = await queryDb(
                `SELECT id FROM custom_themes WHERE LOWER(slug) = LOWER($1) AND id <> $2 AND creator_id = $3 LIMIT 1`,
                [cleanSlug, customThemeId, creatorId]
            );
            if (dup.rows.length > 0) {
                const err: any = new Error('Another theme already uses this slug.');
                err.statusCode = 409;
                throw err;
            }
            pushField('slug', cleanSlug);
        }
    }
    if (updates.category !== undefined) pushField('category', updates.category.trim());
    if (updates.description !== undefined) pushField('description', updates.description);
    const resolvedCover = updates.cover_image !== undefined
        ? updates.cover_image
        : updates.image;
    if (resolvedCover !== undefined) {
        pushField('cover_image', resolvedCover);
    }
    const resolvedCoverId = updates.cover_image_id !== undefined ? updates.cover_image_id : updates.image_id;
    if (resolvedCoverId !== undefined) pushField('cover_image_id', resolvedCoverId);
    if (updates.website_id !== undefined) pushField('website_id', updates.website_id);
    if (updates.design_tokens !== undefined) pushField('design_tokens', sanitizePuckDataUrls(updates.design_tokens), true);
    if (updates.navbar_data !== undefined) pushField('navbar_data', sanitizePuckDataUrls(normalizePuckData(updates.navbar_data)), true);
    if (updates.footer_data !== undefined) pushField('footer_data', sanitizePuckDataUrls(normalizePuckData(updates.footer_data)), true);
    if (updates.sidebar_data !== undefined) pushField('sidebar_data', sanitizePuckDataUrls(normalizePuckData(updates.sidebar_data)), true);
    if (updates.card_styles !== undefined) {
        const prevCards = existing.card_styles?.cards;
        const nextCards = updates.card_styles.cards !== undefined ? updates.card_styles.cards : prevCards;
        pushField('card_styles', sanitizePuckDataUrls({ ...updates.card_styles, ...(nextCards ? { cards: nextCards } : {}) }), true);
    }
    if (updates.announcement_card !== undefined) {
        pushField('announcement_card', sanitizePuckDataUrls(updates.announcement_card), true);
    }

    if (fields.length > 0) {
        values.push(customThemeId, creatorId);
        await queryDb(
            `UPDATE custom_themes SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length - 1} AND creator_id = $${values.length}`,
            values
        );
        if (existing.is_active && existing.website_id) {
            const refreshed = await queryDb(`SELECT * FROM custom_themes WHERE id = $1 LIMIT 1`, [customThemeId]);
            const r = refreshed.rows[0];
            if (r) {
                await syncWebsiteExtractedThemeTables(queryDb, {
                    websiteId: Number(existing.website_id),
                    customThemeId,
                    sourceThemeId: r.theme_id ? Number(r.theme_id) : null,
                    designTokens: r.design_tokens,
                    customCss: r.custom_css || r.design_tokens?.customCss || '',
                    navbarData: r.navbar_data,
                    sidebarData: r.sidebar_data,
                    footerData: r.footer_data,
                    cardStyles: r.card_styles,
                    announcementCard: r.announcement_card,
                }).catch(() => {});
            }
        }
        const prevImgId = existing.cover_image_id || existing.image_id;
        if (resolvedCoverId !== undefined && prevImgId && prevImgId !== resolvedCoverId) {
            const [tRef, cRef] = await Promise.all([
                queryDb(`SELECT 1 FROM website_themes WHERE cover_image_id = $1 LIMIT 1`, [prevImgId]),
                queryDb(`SELECT 1 FROM custom_themes WHERE cover_image_id = $1 AND id != $2 LIMIT 1`, [prevImgId, customThemeId]),
            ]);
            if (!tRef.rows.length && !cRef.rows.length) {
                await deleteImage(prevImgId).catch(() => {});
            }
        }
    }

    if (existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return getCreatorThemeWithPages(customThemeId, creatorId);
}

export async function seedMissingDeveloperThemePages(themeId: number): Promise<number> {
    let added = 0;
    for (let i = 0; i < ALL_HOME_PAGE_BLUEPRINTS.length; i++) {
        const bp = ALL_HOME_PAGE_BLUEPRINTS[i];
        const res = await queryDb(
            `INSERT INTO themes_pages (theme_id, title, slug, page_type, puck_data, meta_title, meta_description, is_homepage, is_published, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9)
             ON CONFLICT (theme_id, slug) DO NOTHING
             RETURNING id`,
            [
                themeId,
                bp.title,
                bp.slug,
                bp.page_type,
                JSON.stringify(bp.puck_data),
                bp.meta_title ?? bp.title,
                bp.meta_description ?? null,
                Boolean(bp.is_homepage),
                i,
            ]
        );
        if (res.rows.length > 0) added++;
    }
    return added;
}

export async function upsertCreatorThemePage(
    customThemeId: number,
    creatorId: number,
    page: {
        id?: number;
        title: string;
        slug?: string;
        page_type?: string;
        puck_data?: any;
        meta_title?: string | null;
        meta_description?: string | null;
        is_homepage?: boolean;
        is_published?: boolean;
        sort_order?: number;
    }
): Promise<ThemePageRecord> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing || !existing.website_id) throw new Error('Custom theme not found or unauthorized');

    const cleanSlug = normalizeThemePageSlug(page.slug || page.title);
    const puckJson = JSON.stringify(sanitizePuckDataUrls(normalizePuckData(page.puck_data)));

    if (page.is_homepage) {
        await queryDb(`UPDATE custom_pages SET is_homepage = FALSE WHERE custom_theme_id = $1`, [customThemeId]);
    }

    let saved: any;
    if (page.id) {
        const res = await queryDb(
            `UPDATE custom_pages
             SET title = COALESCE($1, title),
                 slug = $2,
                 page_type = COALESCE($3, page_type),
                 puck_data = $4,
                 meta_title = $5,
                 meta_description = $6,
                 is_homepage = COALESCE($7, is_homepage),
                 is_published = COALESCE($8, is_published),
                 sort_order = COALESCE($9, sort_order),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $10 AND custom_theme_id = $11
             RETURNING *`,
            [
                page.title.trim(),
                cleanSlug,
                page.page_type || 'page',
                puckJson,
                page.meta_title ?? null,
                page.meta_description ?? null,
                page.is_homepage ?? false,
                page.is_published ?? true,
                page.sort_order ?? 0,
                page.id,
                customThemeId,
            ]
        );
        if (!res.rows.length) throw new Error('Custom page not found');
        saved = hydratePageRow(res.rows[0]);
    } else {
        const res = await queryDb(
            `INSERT INTO custom_pages (website_id, custom_theme_id, title, slug, page_type, puck_data, meta_title, meta_description, is_homepage, is_published, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
             ON CONFLICT (custom_theme_id, slug) DO UPDATE SET
               title = EXCLUDED.title,
               page_type = EXCLUDED.page_type,
               puck_data = EXCLUDED.puck_data,
               meta_title = EXCLUDED.meta_title,
               meta_description = EXCLUDED.meta_description,
               is_homepage = EXCLUDED.is_homepage,
               is_published = EXCLUDED.is_published,
               updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [
                existing.website_id,
                customThemeId,
                page.title.trim(),
                cleanSlug,
                page.page_type || 'page',
                puckJson,
                page.meta_title ?? null,
                page.meta_description ?? null,
                Boolean(page.is_homepage),
                page.is_published !== false,
                page.sort_order ?? 0,
            ]
        );
        saved = hydratePageRow(res.rows[0]);
    }

    if (existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
        await invalidateWebsiteThemeAndPagesCache(existing.website_id, cleanSlug);
    }
    return saved;
}

export async function seedMissingCreatorThemePages(customThemeId: number, creatorId: number): Promise<number> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing || !existing.website_id) throw new Error('Custom theme not found or unauthorized');
    let added = 0;
    for (let i = 0; i < ALL_HOME_PAGE_BLUEPRINTS.length; i++) {
        const bp = ALL_HOME_PAGE_BLUEPRINTS[i];
        const res = await queryDb(
            `INSERT INTO custom_pages (website_id, custom_theme_id, title, slug, page_type, puck_data, meta_title, meta_description, is_homepage, is_published, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,$10)
             ON CONFLICT (custom_theme_id, slug) DO NOTHING
             RETURNING id`,
            [
                existing.website_id,
                customThemeId,
                bp.title,
                bp.slug,
                bp.page_type,
                JSON.stringify(bp.puck_data),
                bp.meta_title ?? bp.title,
                bp.meta_description ?? null,
                Boolean(bp.is_homepage),
                i,
            ]
        );
        if (res.rows.length > 0) added++;
    }
    if (added > 0 && existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return added;
}

export async function deleteCreatorThemePage(customThemeId: number, creatorId: number, pageId: number): Promise<boolean> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing) return false;
    const res = await queryDb(
        `DELETE FROM custom_pages WHERE id = $1 AND custom_theme_id = $2 RETURNING id, slug`,
        [pageId, customThemeId]
    );
    if (res.rows.length > 0 && existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
        await invalidateWebsiteThemeAndPagesCache(existing.website_id, res.rows[0].slug);
    }
    return res.rows.length > 0;
}

export async function applyCreatorThemeToWebsite(params: {
    creatorId: number;
    creatorThemeId: number;
    websiteId: number;
    preserveContent?: boolean;
}): Promise<CreatorThemeRecord> {
    const theme = await getCreatorThemeWithPages(params.creatorThemeId, params.creatorId);
    if (!theme) {
        throw new Error('Custom theme not found');
    }
    if (theme.website_id && Number(theme.website_id) !== Number(params.websiteId)) {
        throw new Error('Cross-website theme assignment is not allowed.');
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const wLockRes = await client.query(
            `SELECT id, active_custom_theme_id
             FROM websites
             WHERE id = $1 AND creator_id = $2
             FOR UPDATE`,
            [params.websiteId, params.creatorId]
        );
        if (!wLockRes.rows.length) {
            throw new Error('Website not owned by creator');
        }
        const previousActiveCustomThemeId = wLockRes.rows[0].active_custom_theme_id
            ? Number(wLockRes.rows[0].active_custom_theme_id)
            : null;

        await clearWebsiteExtractedThemeTables(client.query.bind(client), params.websiteId);

        if (
            params.preserveContent &&
            previousActiveCustomThemeId &&
            previousActiveCustomThemeId !== params.creatorThemeId
        ) {
            const prevPagesRes = await client.query(
                `SELECT slug, title, page_type, puck_data, meta_title, meta_description, is_published
                 FROM custom_pages
                 WHERE website_id = $1 AND custom_theme_id = $2`,
                [params.websiteId, previousActiveCustomThemeId]
            );
            for (const prevPg of prevPagesRes.rows || []) {
                await client.query(
                    `UPDATE custom_pages
                     SET puck_data = $1,
                         title = COALESCE($2, title),
                         meta_title = COALESCE($3, meta_title),
                         meta_description = COALESCE($4, meta_description),
                         updated_at = CURRENT_TIMESTAMP
                     WHERE website_id = $5 AND custom_theme_id = $6 AND slug = $7`,
                    [
                        JSON.stringify(sanitizePuckDataUrls(normalizePuckData(prevPg.puck_data))),
                        prevPg.title,
                        prevPg.meta_title ?? null,
                        prevPg.meta_description ?? null,
                        params.websiteId,
                        params.creatorThemeId,
                        prevPg.slug,
                    ]
                );
            }

            const prevFilesRes = await client.query(
                `SELECT folder_path, file_name, file_kind, route_path, content, data_bindings, meta_title, meta_description
                 FROM custom_theme_files
                 WHERE website_id = $1 AND custom_theme_id = $2`,
                [params.websiteId, previousActiveCustomThemeId]
            );
            for (const prevFile of prevFilesRes.rows || []) {
                if (prevFile.file_kind !== 'page' && prevFile.file_kind !== 'partial') continue;
                await client.query(
                    `UPDATE custom_theme_files
                     SET content = $1,
                         data_bindings = $2::jsonb,
                         meta_title = COALESCE($3, meta_title),
                         meta_description = COALESCE($4, meta_description),
                         updated_at = CURRENT_TIMESTAMP
                     WHERE website_id = $5 AND custom_theme_id = $6 AND folder_path = $7 AND file_name = $8`,
                    [
                        prevFile.content || '',
                        JSON.stringify(prevFile.data_bindings || []),
                        prevFile.meta_title ?? null,
                        prevFile.meta_description ?? null,
                        params.websiteId,
                        params.creatorThemeId,
                        prevFile.folder_path,
                        prevFile.file_name,
                    ]
                );
            }
        }

        await client.query(
            `UPDATE custom_themes SET is_active = FALSE WHERE creator_id = $1 AND website_id = $2`,
            [params.creatorId, params.websiteId]
        );
        await client.query(
            `UPDATE custom_themes SET website_id = $1, is_active = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND creator_id = $3`,
            [params.websiteId, params.creatorThemeId, params.creatorId]
        );
        await syncWebsiteExtractedThemeTables(client.query.bind(client), {
            websiteId: params.websiteId,
            customThemeId: params.creatorThemeId,
            sourceThemeId: theme.theme_id || theme.source_theme_id || null,
            designTokens: theme.design_tokens || DEFAULT_DESIGN_TOKENS,
            customCss: theme.design_tokens?.customCss || '',
            navbarData: theme.navbar_data || DEFAULT_STARTER_NAVBAR_DATA,
            sidebarData: theme.sidebar_data || DEFAULT_STARTER_SIDEBAR_DATA,
            footerData: theme.footer_data || DEFAULT_STARTER_FOOTER_DATA,
            cardStyles: theme.card_styles || DEFAULT_CARD_STYLES,
            announcementCard: theme.announcement_card || {},
        });
        await client.query(
            `UPDATE websites
             SET active_custom_theme_id = $1,
                 theme_id = COALESCE($2, theme_id),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $3`,
            [params.creatorThemeId, theme.theme_id || theme.source_theme_id || null, params.websiteId]
        );
        await client.query('COMMIT');
        await invalidateWebsiteCache(params.websiteId);
        return (await getCreatorThemeWithPages(params.creatorThemeId, params.creatorId))!;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function detachWebsiteTheme(creatorId: number, websiteId: number): Promise<void> {
    const wCheck = await queryDb(`SELECT id FROM websites WHERE id = $1 AND creator_id = $2 LIMIT 1`, [websiteId, creatorId]);
    if (!wCheck.rows.length) throw new Error('Website not owned by creator');
    await queryDb(`UPDATE custom_themes SET is_active = FALSE WHERE creator_id = $1 AND website_id = $2`, [creatorId, websiteId]);
    await queryDb(`UPDATE websites SET active_custom_theme_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [websiteId]);
    await invalidateWebsiteCache(websiteId);
}

export async function deleteCreatorTheme(customThemeId: number, creatorId: number): Promise<boolean> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing) return false;
    if (existing.website_id && existing.is_active) {
        await queryDb(
            `UPDATE websites SET active_custom_theme_id = NULL WHERE id = $1 AND active_custom_theme_id = $2`,
            [existing.website_id, customThemeId]
        );
        await invalidateWebsiteCache(existing.website_id);
    }
    const res = await queryDb(`DELETE FROM custom_themes WHERE id = $1 AND creator_id = $2 RETURNING id`, [customThemeId, creatorId]);
    const prevImgId = existing.cover_image_id || existing.image_id;
    if (res.rows.length > 0 && prevImgId) {
        const [tRef, cRef] = await Promise.all([
            queryDb(`SELECT 1 FROM website_themes WHERE cover_image_id = $1 LIMIT 1`, [prevImgId]),
            queryDb(`SELECT 1 FROM custom_themes WHERE cover_image_id = $1 LIMIT 1`, [prevImgId]),
        ]);
        if (!tRef.rows.length && !cRef.rows.length) {
            await deleteImage(prevImgId).catch(() => {});
        }
    }
    return res.rows.length > 0;
}

// ---------------------------------------------------------------------------
// THEME CARD TEMPLATES (Stored inside card_styles.cards JSONB)
// ---------------------------------------------------------------------------

function upsertCardInList(currentCards: ThemeCardRecord[], card: any): { nextCards: ThemeCardRecord[]; saved: ThemeCardRecord } {
    const cleanKey = normalizeCardKey(card.card_key || card.title);
    const schema = getCardSchemaSpec(cleanKey);
    const puckData = sanitizePuckDataUrls(migrateLegacyZonesToSlots(card.puck_data));
    const sourceTable = (card.source_table || schema?.sourceTable || 'website_notices').trim();

    let nextCards = [...currentCards];
    let saved: ThemeCardRecord;

    const existingIdx = card.id
        ? nextCards.findIndex((c) => Number(c.id) === Number(card.id))
        : nextCards.findIndex((c) => normalizeCardKey(c.card_key) === cleanKey);

    if (existingIdx >= 0) {
        const prev = nextCards[existingIdx];
        saved = {
            ...prev,
            title: String(card.title || prev.title).trim(),
            card_key: cleanKey,
            source_table: sourceTable,
            description: card.description !== undefined ? card.description : prev.description,
            puck_data: puckData,
            is_active: card.is_active !== undefined ? Boolean(card.is_active) : prev.is_active,
            sort_order: card.sort_order !== undefined ? Number(card.sort_order) : prev.sort_order,
        };
        nextCards[existingIdx] = saved;
    } else {
        const nextId = nextCards.reduce((m, c) => Math.max(m, Number(c.id || 0)), 0) + 1;
        saved = {
            id: nextId,
            title: String(card.title).trim(),
            card_key: cleanKey,
            source_table: sourceTable,
            description: card.description ?? null,
            puck_data: puckData,
            is_active: card.is_active !== false,
            sort_order: Number(card.sort_order ?? nextCards.length),
        };
        nextCards.push(saved);
    }

    return { nextCards: hydrateCardList(nextCards), saved };
}

export async function upsertDeveloperThemeCard(
    themeId: number,
    card: {
        id?: number;
        title: string;
        card_key?: string;
        source_table?: string;
        description?: string | null;
        puck_data?: any;
        is_active?: boolean;
        sort_order?: number;
    }
): Promise<ThemeCardRecord> {
    const theme = await getDeveloperThemeWithPages(themeId);
    if (!theme) throw new Error('Theme not found');
    const { nextCards, saved } = upsertCardInList(theme.cards || [], card);
    await queryDb(
        `UPDATE website_themes
         SET card_styles = $1::jsonb, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [JSON.stringify({ ...(theme.card_styles || DEFAULT_CARD_STYLES), cards: nextCards }), themeId]
    );
    await invalidateWebsiteCache().catch(() => {});
    await invalidatePublicThemesShowcaseCache().catch(() => {});
    return saved;
}

export async function deleteDeveloperThemeCard(themeId: number, cardId: number): Promise<boolean> {
    const theme = await getDeveloperThemeWithPages(themeId);
    if (!theme) return false;
    const prevCards = theme.cards || [];
    const nextCards = prevCards.filter((c) => Number(c.id) !== Number(cardId));
    if (nextCards.length === prevCards.length) return false;
    await queryDb(
        `UPDATE website_themes
         SET card_styles = $1::jsonb, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [JSON.stringify({ ...(theme.card_styles || DEFAULT_CARD_STYLES), cards: nextCards }), themeId]
    );
    await invalidateWebsiteCache().catch(() => {});
    await invalidatePublicThemesShowcaseCache().catch(() => {});
    return true;
}

export async function seedMissingDeveloperThemeCards(themeId: number): Promise<number> {
    const theme = await getDeveloperThemeWithPages(themeId);
    if (!theme) return 0;
    const defaults = buildDefaultThemeCards();
    let cards = [...(theme.cards || [])];
    const existingKeys = new Set(cards.map((c) => normalizeCardKey(c.card_key)));
    let added = 0;
    for (const cd of defaults) {
        const k = normalizeCardKey(cd.card_key);
        if (!existingKeys.has(k)) {
            const res = upsertCardInList(cards, cd);
            cards = res.nextCards;
            existingKeys.add(k);
            added++;
        }
    }
    if (added > 0) {
        await queryDb(
            `UPDATE website_themes SET card_styles = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [JSON.stringify({ ...(theme.card_styles || DEFAULT_CARD_STYLES), cards }), themeId]
        );
    }
    return added;
}

export async function upsertCreatorThemeCard(
    customThemeId: number,
    creatorId: number,
    card: {
        id?: number;
        title: string;
        card_key?: string;
        source_table?: string;
        description?: string | null;
        puck_data?: any;
        is_active?: boolean;
        sort_order?: number;
    }
): Promise<ThemeCardRecord> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing) throw new Error('Custom theme not found or unauthorized');
    const { nextCards, saved } = upsertCardInList(existing.cards || [], card);
    await queryDb(
        `UPDATE custom_themes
         SET card_styles = $1::jsonb, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND creator_id = $3`,
        [JSON.stringify({ ...(existing.card_styles || DEFAULT_CARD_STYLES), cards: nextCards }), customThemeId, creatorId]
    );
    if (existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
        await invalidateWebsiteThemeAndPagesCache(existing.website_id);
    }
    return saved;
}

export async function deleteCreatorThemeCard(customThemeId: number, creatorId: number, cardId: number): Promise<boolean> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing) return false;
    const prevCards = existing.cards || [];
    const nextCards = prevCards.filter((c) => Number(c.id) !== Number(cardId));
    if (nextCards.length === prevCards.length) return false;
    await queryDb(
        `UPDATE custom_themes
         SET card_styles = $1::jsonb, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND creator_id = $3`,
        [JSON.stringify({ ...(existing.card_styles || DEFAULT_CARD_STYLES), cards: nextCards }), customThemeId, creatorId]
    );
    if (existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return true;
}

export async function seedMissingCreatorThemeCards(customThemeId: number, creatorId: number): Promise<number> {
    const existing = await getCreatorThemeWithPages(customThemeId, creatorId);
    if (!existing) throw new Error('Custom theme not found or unauthorized');
    const defaults = buildDefaultThemeCards();
    let cards = [...(existing.cards || [])];
    const existingKeys = new Set(cards.map((c) => normalizeCardKey(c.card_key)));
    let added = 0;
    for (const cd of defaults) {
        const k = normalizeCardKey(cd.card_key);
        if (!existingKeys.has(k)) {
            const res = upsertCardInList(cards, cd);
            cards = res.nextCards;
            existingKeys.add(k);
            added++;
        }
    }
    if (added > 0) {
        await queryDb(
            `UPDATE custom_themes SET card_styles = $1::jsonb, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND creator_id = $3`,
            [JSON.stringify({ ...(existing.card_styles || DEFAULT_CARD_STYLES), cards }), customThemeId, creatorId]
        );
        if (existing.is_active && existing.website_id) {
            await invalidateWebsiteCache(existing.website_id);
        }
    }
    return added;
}

export interface PublicShowcaseThemeSummary {
    id: number;
    name: string;
    slug: string;
    category: string;
    description: string;
    cover_image: string | null;
    is_featured: boolean;
    is_default: boolean;
    design_tokens: ThemeDesignTokens;
    card_styles: ThemeCardStyles;
    announcement_card: Record<string, any>;
    pages_count: number;
    created_at?: string;
    published_at?: string | null;
}

export interface PublicShowcaseThemeDetail extends PublicShowcaseThemeSummary {
    navbar_data: any;
    footer_data: any;
    sidebar_data: any;
    pages: ThemePageRecord[];
    images: ThemeImageRecord[];
}

function toPublicSanitizedTokens(rawTokens: any): ThemeDesignTokens {
    const sanitized = sanitizePuckDataUrls(rawTokens || DEFAULT_DESIGN_TOKENS);
    return {
        ...DEFAULT_DESIGN_TOKENS,
        ...sanitized,
        customCss: sanitized?.customCss ? sanitizeCustomCss(sanitized.customCss) : undefined,
    };
}

function toPublicSanitizedCardStyles(rawCardStyles: any): ThemeCardStyles {
    const sanitized = sanitizePuckDataUrls(rawCardStyles || DEFAULT_CARD_STYLES);
    return {
        ...DEFAULT_CARD_STYLES,
        ...sanitized,
        customCss: sanitized?.customCss ? sanitizeCustomCss(sanitized.customCss) : undefined,
    };
}

/**
 * Cached public showcase query: reads ONLY active, published rows from `website_themes`
 * (never customer `custom_themes` or `custom_pages`).
 */
export async function listPublicShowcaseThemes(): Promise<PublicShowcaseThemeSummary[]> {
    return fetchPublicThemesShowcaseCache('list', async () => {
        const res = await queryDb(
            `SELECT t.id, t.name, t.slug, t.category, t.description,
                    t.cover_image, t.is_featured, t.is_default,
                    t.design_tokens, t.card_styles, t.announcement_card, t.created_at, t.published_at,
                    (SELECT COUNT(*)::int FROM themes_pages tp WHERE tp.theme_id = t.id AND tp.is_published = TRUE) AS pages_count
             FROM website_themes t
             WHERE t.is_published = TRUE AND t.status = 'published' AND t.is_active = TRUE
             ORDER BY t.is_featured DESC, t.is_default DESC, t.published_at DESC NULLS LAST, t.id DESC`
        );
        return (res.rows || []).map((row: any) => {
            const rawThumb = row.cover_image || '';
            const safeThumb = rawThumb ? sanitizeSafeUrl(rawThumb, '', { allowDataImage: false }) || null : null;
            return {
                id: Number(row.id),
                name: String(row.name || ''),
                slug: String(row.slug || ''),
                category: String(row.category || 'Academic'),
                description: String(row.description || ''),
                cover_image: safeThumb,
                is_featured: Boolean(row.is_featured),
                is_default: Boolean(row.is_default),
                design_tokens: toPublicSanitizedTokens(row.design_tokens),
                card_styles: toPublicSanitizedCardStyles(row.card_styles),
                announcement_card: row.announcement_card && typeof row.announcement_card === 'object' ? row.announcement_card : {},
                pages_count: Number(row.pages_count || 0),
                created_at: row.created_at,
                published_at: row.published_at ?? null,
            };
        });
    }, 300);
}

/**
 * Cached single public theme showcase lookup by slug or numeric ID (`website_themes` + `themes_pages`).
 * Never exposes private developer IDs or inactive/draft themes.
 */
export async function getPublicShowcaseThemeBySlugOrId(slugOrId: string): Promise<PublicShowcaseThemeDetail | null> {
    const cleanKey = String(slugOrId || '').trim().toLowerCase();
    if (!cleanKey || !/^[a-z0-9_-]{1,150}$/i.test(cleanKey)) {
        return null;
    }

    return fetchPublicThemesShowcaseCache(`detail:${cleanKey}`, async () => {
        const isNum = /^\d+$/.test(cleanKey);
        const res = await queryDb(
            `SELECT t.id, t.name, t.slug, t.category, t.description,
                    t.cover_image, t.is_featured, t.is_default,
                    t.design_tokens, t.card_styles, t.announcement_card, t.navbar_data, t.footer_data, t.sidebar_data,
                    t.created_at, t.published_at
             FROM website_themes t
             WHERE (LOWER(t.slug) = $1 OR ($2 = TRUE AND t.id = $3::bigint))
               AND t.is_published = TRUE AND t.status = 'published' AND t.is_active = TRUE
             LIMIT 1`,
            [cleanKey, isNum, isNum ? Number(cleanKey) : -1]
        );
        if (!res.rows.length) return null;
        const row = res.rows[0];
        const themeId = Number(row.id);

        const [pagesRes, images] = await Promise.all([
            queryDb(
                `SELECT id, theme_id, title, slug, page_type, puck_data,
                        meta_title, meta_description, is_homepage, is_published, sort_order,
                        created_at, updated_at
                 FROM themes_pages
                 WHERE theme_id = $1 AND is_published = TRUE
                 ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
                [themeId]
            ),
            listThemeImagesByThemeId(themeId),
        ]);

        const rawThumb = row.cover_image || '';
        const safeThumb = rawThumb ? sanitizeSafeUrl(rawThumb, '', { allowDataImage: false }) || null : null;
        const hydratedPages = (pagesRes.rows || []).map((pRow: any) => {
            const hydrated = hydratePageRow(pRow);
            hydrated.puck_data = sanitizePuckDataUrls(hydrated.puck_data);
            return hydrated;
        });

        return {
            id: themeId,
            name: String(row.name || ''),
            slug: String(row.slug || ''),
            category: String(row.category || 'Academic'),
            description: String(row.description || ''),
            cover_image: safeThumb,
            is_featured: Boolean(row.is_featured),
            is_default: Boolean(row.is_default),
            design_tokens: toPublicSanitizedTokens(row.design_tokens),
            card_styles: toPublicSanitizedCardStyles(row.card_styles),
            announcement_card: row.announcement_card && typeof row.announcement_card === 'object' ? row.announcement_card : {},
            navbar_data: sanitizePuckDataUrls(migrateLegacyZonesToSlots(row.navbar_data || DEFAULT_STARTER_NAVBAR_DATA)),
            footer_data: sanitizePuckDataUrls(migrateLegacyZonesToSlots(row.footer_data || DEFAULT_STARTER_FOOTER_DATA)),
            sidebar_data: sanitizePuckDataUrls(migrateLegacyZonesToSlots(row.sidebar_data || DEFAULT_STARTER_SIDEBAR_DATA)),
            pages: hydratedPages,
            pages_count: hydratedPages.length,
            images: images.map((img) => ({
                ...img,
                image: sanitizeSafeUrl(img.image, '', { allowDataImage: false }),
            })),
            created_at: row.created_at,
            published_at: row.published_at ?? null,
        };
    }, 300);
}

// ---------------------------------------------------------------------------
// PUBLIC TENANT FRONTEND RESOLUTION ([domain]/(home))
// ---------------------------------------------------------------------------

export async function getDefaultDeveloperThemeForWebsite(websiteId?: number, preferredThemeId?: number | null): Promise<CreatorThemeRecord | null> {
    let defRow: any = null;
    if (preferredThemeId) {
        const prefRes = await queryDb(
            `SELECT * FROM website_themes WHERE id = $1 AND is_active = TRUE LIMIT 1`,
            [Number(preferredThemeId)]
        );
        defRow = prefRes.rows[0] || null;
    }
    if (!defRow) {
        const defRes = await queryDb(
            `SELECT * FROM website_themes
             WHERE is_default = TRUE AND is_active = TRUE
             ORDER BY is_published DESC, id ASC
             LIMIT 1`
        );
        defRow = defRes.rows[0] || null;
    }
    if (!defRow) {
        const pubRes = await queryDb(
            `SELECT * FROM website_themes
             WHERE is_published = TRUE AND status = 'published' AND is_active = TRUE
             ORDER BY is_featured DESC, id ASC
             LIMIT 1`
        );
        defRow = pubRes.rows[0] || null;
    }
    if (!defRow) return null;

    const [pagesRes, images] = await Promise.all([
        queryDb(
            `SELECT * FROM themes_pages
             WHERE theme_id = $1 AND is_published = TRUE
             ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
            [defRow.id]
        ),
        listThemeImagesByThemeId(Number(defRow.id)),
    ]);
    const hydrated = hydrateCreatorThemeRow({
        ...defRow,
        creator_id: 0,
        website_id: websiteId || null,
        theme_id: defRow.id,
        is_active: true,
    });
    hydrated.is_default_theme = !preferredThemeId;
    hydrated.pages = (pagesRes.rows || []).map(hydratePageRow);
    hydrated.pages_count = hydrated.pages.length;
    hydrated.images = images;
    return hydrated;
}

export async function getActiveTenantFrontendTheme(websiteId: number): Promise<CreatorThemeRecord | null> {
    return fetchWebsiteThemeCache(websiteId, async () => {
        const res = await queryDb(
            `SELECT ct.*
             FROM websites w
             JOIN custom_themes ct ON ct.id = w.active_custom_theme_id
             WHERE w.id = $1
             LIMIT 1`,
            [websiteId]
        );
        let row = res.rows[0];
        if (!row) {
            const fallbackRes = await queryDb(
                `SELECT * FROM custom_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY updated_at DESC, id DESC LIMIT 1`,
                [websiteId]
            );
            row = fallbackRes.rows[0];
        }

        if (!row) {
            const wRes = await queryDb(`SELECT creator_id, theme_id FROM websites WHERE id = $1 LIMIT 1`, [websiteId]);
            const wRow = wRes.rows[0];
            if (wRow?.theme_id && wRow?.creator_id) {
                const extracted = await ensureWebsiteCustomThemeExtracted({
                    websiteId,
                    creatorId: Number(wRow.creator_id),
                    themeId: Number(wRow.theme_id),
                }).catch(() => null);
                if (extracted) return extracted;
            }
            return getDefaultDeveloperThemeForWebsite(websiteId, wRow?.theme_id || null);
        }

        const [pagesRes, themeImages, stylesRes, navRes, sideRes, footRes, cardsRes, annCardRes] = await Promise.all([
            queryDb(
                `SELECT * FROM custom_pages WHERE custom_theme_id = $1 AND is_published = TRUE ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
                [row.id]
            ),
            row.theme_id ? listThemeImagesByThemeId(Number(row.theme_id)) : Promise.resolve([]),
            queryDb(`SELECT design_tokens, custom_css FROM website_theme_styles WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] as any[] })),
            queryDb(`SELECT navbar_data FROM website_theme_navbars WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] as any[] })),
            queryDb(`SELECT sidebar_data FROM website_theme_sidebars WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] as any[] })),
            queryDb(`SELECT footer_data FROM website_theme_footers WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] as any[] })),
            queryDb(`SELECT card_styles FROM website_theme_cards WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] as any[] })),
            queryDb(`SELECT announcement_card FROM website_theme_announcement_cards WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] as any[] })),
        ]);
        const mergedRow = {
            ...row,
            design_tokens: stylesRes.rows[0]?.design_tokens ?? row.design_tokens,
            custom_css: stylesRes.rows[0]?.custom_css ?? row.custom_css,
            navbar_data: navRes.rows[0]?.navbar_data ?? row.navbar_data,
            sidebar_data: sideRes.rows[0]?.sidebar_data ?? row.sidebar_data,
            footer_data: footRes.rows[0]?.footer_data ?? row.footer_data,
            card_styles: cardsRes.rows[0]?.card_styles ?? row.card_styles,
            announcement_card: annCardRes.rows[0]?.announcement_card ?? row.announcement_card,
        };
        const theme = hydrateCreatorThemeRow(mergedRow);
        theme.pages = (pagesRes.rows || []).map(hydratePageRow);
        theme.pages_count = theme.pages.length;
        theme.images = themeImages;
        return theme;
    }, 180);
}
