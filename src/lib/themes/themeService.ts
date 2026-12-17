import pool, { queryDb } from '../database/db';
import { deleteImage } from '../database/cloudinary';
import { invalidateWebsiteCache } from '../middleware/websiteResolver';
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

export function slugifyTheme(text: string): string {
    return (text || '')
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `theme-${Date.now()}`;
}

/**
 * Normalizes a theme page slug while preserving nested path slashes (e.g. "about/board")
 * and dynamic route parameter brackets (e.g. "events/[slug]", "classes/[id]").
 */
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

function hydrateThemeRow(row: any): ThemeRecord {
    return {
        ...row,
        id: Number(row.id),
        created_by_developer_id: row.created_by_developer_id ? Number(row.created_by_developer_id) : null,
        updated_by_developer_id: row.updated_by_developer_id ? Number(row.updated_by_developer_id) : null,
        pages_count: row.pages_count !== undefined ? Number(row.pages_count) : undefined,
        design_tokens: { ...DEFAULT_DESIGN_TOKENS, ...(row.design_tokens || {}) },
        navbar_data: migrateLegacyZonesToSlots(row.navbar_data),
        footer_data: migrateLegacyZonesToSlots(row.footer_data),
        sidebar_data: migrateLegacyZonesToSlots(row.sidebar_data),
        card_styles: { ...DEFAULT_CARD_STYLES, ...(row.card_styles || {}) },
    };
}

function hydrateCreatorThemeRow(row: any): CreatorThemeRecord {
    return {
        ...row,
        id: Number(row.id),
        creator_id: Number(row.creator_id || 0),
        website_id: row.website_id ? Number(row.website_id) : null,
        source_theme_id: row.source_theme_id ? Number(row.source_theme_id) : null,
        pages_count: row.pages_count !== undefined ? Number(row.pages_count) : undefined,
        design_tokens: { ...DEFAULT_DESIGN_TOKENS, ...(row.design_tokens || {}) },
        navbar_data: migrateLegacyZonesToSlots(row.navbar_data),
        footer_data: migrateLegacyZonesToSlots(row.footer_data),
        sidebar_data: migrateLegacyZonesToSlots(row.sidebar_data),
        card_styles: { ...DEFAULT_CARD_STYLES, ...(row.card_styles || {}) },
    };
}

function hydratePageRow(row: any): ThemePageRecord {
    return {
        ...row,
        id: Number(row.id),
        theme_id: row.theme_id ? Number(row.theme_id) : undefined,
        creator_theme_id: row.creator_theme_id ? Number(row.creator_theme_id) : undefined,
        source_theme_page_id: row.source_theme_page_id ? Number(row.source_theme_page_id) : null,
        sort_order: Number(row.sort_order || 0),
        puck_data: migrateLegacyZonesToSlots(row.puck_data),
    };
}

function hydrateCardRow(row: any): ThemeCardRecord {
    return {
        ...row,
        id: Number(row.id),
        theme_id: row.theme_id ? Number(row.theme_id) : undefined,
        creator_theme_id: row.creator_theme_id ? Number(row.creator_theme_id) : undefined,
        source_theme_card_id: row.source_theme_card_id ? Number(row.source_theme_card_id) : null,
        sort_order: Number(row.sort_order || 0),
        is_active: row.is_active !== false,
        puck_data: migrateLegacyZonesToSlots(row.puck_data),
    };
}

export function normalizeCardKey(text: string): string {
    return (text || '')
        .toString()
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/(^_+|_+$)/g, '') || `card_${Date.now()}`;
}

// ---------------------------------------------------------------------------
// DEVELOPER THEME OPERATIONS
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
         FROM themes t
         LEFT JOIN developers d ON d.id = t.created_by_developer_id
         ${where}
         ORDER BY t.is_default DESC, t.is_featured DESC, t.updated_at DESC, t.id DESC`,
        params
    );
    return (res.rows || []).map(hydrateThemeRow);
}

export async function getDeveloperThemeWithPages(themeId: number): Promise<ThemeRecord | null> {
    const res = await queryDb(
        `SELECT t.*, d.name AS created_by_name
         FROM themes t
         LEFT JOIN developers d ON d.id = t.created_by_developer_id
         WHERE t.id = $1 LIMIT 1`,
        [themeId]
    );
    if (!res.rows.length) return null;
    const [pagesRes, cardsRes] = await Promise.all([
        queryDb(`SELECT * FROM themes_pages WHERE theme_id = $1 ORDER BY is_homepage DESC, sort_order ASC, id ASC`, [themeId]),
        queryDb(`SELECT * FROM themes_cards WHERE theme_id = $1 ORDER BY sort_order ASC, id ASC`, [themeId]).catch(() => ({ rows: [] })),
    ]);
    const theme = hydrateThemeRow(res.rows[0]);
    theme.pages = (pagesRes.rows || []).map(hydratePageRow);
    theme.pages_count = theme.pages.length;
    theme.cards = (cardsRes.rows || []).map(hydrateCardRow);
    theme.cards_count = theme.cards.length;
    return theme;
}

export async function createDeveloperTheme(input: {
    name: string;
    slug?: string;
    category?: string;
    description?: string;
    image?: string | null;
    image_id?: string | null;
    preview_image?: string | null;
    starterKey?: string;
    developerId?: number | null;
}): Promise<ThemeRecord> {
    const baseSlug = slugifyTheme(input.slug || input.name);
    let finalSlug = baseSlug;
    const dupCheck = await queryDb(`SELECT id FROM themes WHERE slug = $1 LIMIT 1`, [finalSlug]);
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
            `SELECT id FROM themes WHERE is_default = TRUE AND is_active = TRUE ORDER BY is_published DESC, id ASC LIMIT 1`
        );
        if (defRes.rows.length > 0) {
            defaultSourceTheme = await getDeveloperThemeWithPages(Number(defRes.rows[0].id));
        }
    }

    const fallbackBlueprint = THEME_STARTER_BLUEPRINTS[0];
    const sourceTemplate = explicitBlueprint || defaultSourceTheme || fallbackBlueprint;

    const designTokens = useBlank ? DEFAULT_DESIGN_TOKENS : sourceTemplate.design_tokens;
    const cardStyles = useBlank ? DEFAULT_CARD_STYLES : sourceTemplate.card_styles;
    const navbarData = useBlank ? DEFAULT_STARTER_NAVBAR_DATA : sourceTemplate.navbar_data;
    const footerData = useBlank ? DEFAULT_STARTER_FOOTER_DATA : sourceTemplate.footer_data;
    const sidebarData = useBlank ? DEFAULT_STARTER_SIDEBAR_DATA : sourceTemplate.sidebar_data;

    const coverImage = (input.image || input.preview_image || '').trim() || null;
    const coverImageId = (input.image_id || '').trim() || null;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const insertTheme = await client.query(
            `INSERT INTO themes (
                name, slug, category, description, image, image_id, preview_image,
                status, is_published, is_active, is_default,
                created_by_developer_id, updated_by_developer_id,
                design_tokens, navbar_data, footer_data, sidebar_data, card_styles
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,'draft',FALSE,TRUE,FALSE,$8,$8,$9,$10,$11,$12,$13)
            RETURNING *`,
            [
                input.name.trim(),
                finalSlug,
                (input.category || sourceTemplate.category || 'Academic').trim(),
                input.description?.trim() || sourceTemplate.description || '',
                coverImage,
                coverImageId,
                coverImage,
                input.developerId || null,
                JSON.stringify(designTokens),
                JSON.stringify(navbarData),
                JSON.stringify(footerData),
                JSON.stringify(sidebarData),
                JSON.stringify(cardStyles),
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

        const starterCards = useBlank
            ? []
            : (defaultSourceTheme?.cards && defaultSourceTheme.cards.length > 0
                ? defaultSourceTheme.cards
                : buildDefaultThemeCards());

        for (let i = 0; i < starterCards.length; i++) {
            const cd: any = starterCards[i];
            await client.query(
                `INSERT INTO themes_cards (theme_id, title, card_key, source_table, description, puck_data, is_active, sort_order)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                 ON CONFLICT (theme_id, card_key) DO NOTHING`,
                [
                    created.id,
                    cd.title,
                    normalizeCardKey(cd.card_key),
                    cd.source_table || 'website_notices',
                    cd.description ?? null,
                    JSON.stringify(migrateLegacyZonesToSlots(cd.puck_data)),
                    cd.is_active !== false,
                    cd.sort_order ?? i,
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
        category?: string;
        description?: string | null;
        image?: string | null;
        image_id?: string | null;
        preview_image?: string | null;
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
        developerId?: number | null;
    }
): Promise<ThemeRecord | null> {
    const prevRes = await queryDb(`SELECT image_id FROM themes WHERE id = $1 LIMIT 1`, [themeId]);
    const oldImageId: string | null = prevRes.rows[0]?.image_id || null;

    const fields: string[] = [];
    const values: any[] = [];
    const pushField = (col: string, val: any, json = false) => {
        values.push(json ? JSON.stringify(val) : val);
        fields.push(`${col} = $${values.length}`);
    };

    if (updates.name !== undefined) pushField('name', updates.name.trim());
    if (updates.category !== undefined) pushField('category', updates.category.trim());
    if (updates.description !== undefined) pushField('description', updates.description);
    const resolvedCover = updates.image !== undefined ? updates.image : updates.preview_image;
    if (resolvedCover !== undefined) {
        pushField('image', resolvedCover);
        pushField('preview_image', resolvedCover);
    }
    if (updates.image_id !== undefined) pushField('image_id', updates.image_id);
    if (updates.is_active !== undefined) pushField('is_active', Boolean(updates.is_active));
    if (updates.is_featured !== undefined) pushField('is_featured', Boolean(updates.is_featured));
    if (updates.design_tokens !== undefined) pushField('design_tokens', updates.design_tokens, true);
    if (updates.navbar_data !== undefined) pushField('navbar_data', migrateLegacyZonesToSlots(updates.navbar_data), true);
    if (updates.footer_data !== undefined) pushField('footer_data', migrateLegacyZonesToSlots(updates.footer_data), true);
    if (updates.sidebar_data !== undefined) pushField('sidebar_data', migrateLegacyZonesToSlots(updates.sidebar_data), true);
    if (updates.card_styles !== undefined) pushField('card_styles', updates.card_styles, true);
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
            await client.query(`UPDATE themes SET is_default = FALSE WHERE id != $1 AND is_default = TRUE`, [themeId]);
        }
        values.push(themeId);
        const res = await client.query(
            `UPDATE themes SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING id`,
            values
        );
        await client.query('COMMIT');
        if (!res.rows.length) return null;
        if (updates.image_id !== undefined && oldImageId && oldImageId !== updates.image_id) {
            const sharedCheck = await queryDb(`SELECT 1 FROM creator_themes WHERE image_id = $1 LIMIT 1`, [oldImageId]);
            if (!sharedCheck.rows.length) {
                await deleteImage(oldImageId).catch(() => {});
            }
        }
        await invalidateWebsiteCache().catch(() => {});
        return getDeveloperThemeWithPages(themeId);
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function deleteDeveloperTheme(themeId: number): Promise<boolean> {
    const checkRes = await queryDb(`SELECT id, is_default, image_id FROM themes WHERE id = $1 LIMIT 1`, [themeId]);
    if (!checkRes.rows.length) return false;
    if (checkRes.rows[0].is_default) {
        throw new Error('Cannot delete the default theme. Set another published theme as default first.');
    }
    const oldImageId: string | null = checkRes.rows[0].image_id || null;
    const res = await queryDb(`DELETE FROM themes WHERE id = $1 RETURNING id`, [themeId]);
    if (res.rows.length > 0 && oldImageId) {
        const sharedCheck = await queryDb(`SELECT 1 FROM creator_themes WHERE image_id = $1 LIMIT 1`, [oldImageId]);
        if (!sharedCheck.rows.length) {
            await deleteImage(oldImageId).catch(() => {});
        }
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
    const puckJson = JSON.stringify(normalizePuckData(page.puck_data));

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
    return hydratePageRow(res.rows[0]);
}

export async function deleteDeveloperThemePage(themeId: number, pageId: number): Promise<boolean> {
    const res = await queryDb(
        `DELETE FROM themes_pages WHERE id = $1 AND theme_id = $2 RETURNING id`,
        [pageId, themeId]
    );
    if (res.rows.length > 0) {
        await invalidateWebsiteCache().catch(() => {});
    }
    return res.rows.length > 0;
}

// ---------------------------------------------------------------------------
// CREATOR THEME EXTRACTION, CUSTOMIZATION & APPLICATION
// ---------------------------------------------------------------------------

export async function listPublishedThemesForCreator(): Promise<ThemeRecord[]> {
    const res = await queryDb(
        `SELECT t.*,
                d.name AS created_by_name,
                (SELECT COUNT(*)::int FROM themes_pages tp WHERE tp.theme_id = t.id AND tp.is_published = TRUE) AS pages_count
         FROM themes t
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
                (SELECT COUNT(*)::int FROM creator_theme_pages ctp WHERE ctp.creator_theme_id = ct.id) AS pages_count
         FROM creator_themes ct
         LEFT JOIN websites w ON w.id = ct.website_id
         LEFT JOIN themes st ON st.id = ct.source_theme_id
         WHERE ct.creator_id = $1
         ORDER BY ct.is_active DESC, ct.updated_at DESC, ct.id DESC`,
        [creatorId]
    );
    return (res.rows || []).map(hydrateCreatorThemeRow);
}

export async function getCreatorThemeWithPages(creatorThemeId: number, creatorId?: number): Promise<CreatorThemeRecord | null> {
    const params: any[] = [creatorThemeId];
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
         FROM creator_themes ct
         LEFT JOIN websites w ON w.id = ct.website_id
         LEFT JOIN themes st ON st.id = ct.source_theme_id
         WHERE ct.id = $1 ${ownerClause}
         LIMIT 1`,
        params
    );
    if (!res.rows.length) return null;

    const [pagesRes, cardsRes] = await Promise.all([
        queryDb(`SELECT * FROM creator_theme_pages WHERE creator_theme_id = $1 ORDER BY is_homepage DESC, sort_order ASC, id ASC`, [creatorThemeId]),
        queryDb(`SELECT * FROM creator_theme_cards WHERE creator_theme_id = $1 ORDER BY sort_order ASC, id ASC`, [creatorThemeId]).catch(() => ({ rows: [] })),
    ]);
    const theme = hydrateCreatorThemeRow(res.rows[0]);
    theme.pages = (pagesRes.rows || []).map(hydratePageRow);
    theme.pages_count = theme.pages.length;
    theme.cards = (cardsRes.rows || []).map(hydrateCardRow);
    theme.cards_count = theme.cards.length;
    return theme;
}

/**
 * Extract (clone) a published developer theme and all of its themes_pages
 * into a Creator's own independent copy in creator_themes & creator_theme_pages.
 */
export async function extractDeveloperThemeForCreator(params: {
    creatorId: number;
    sourceThemeId: number;
    websiteId?: number | null;
    customName?: string;
    applyImmediately?: boolean;
}): Promise<CreatorThemeRecord> {
    const source = await getDeveloperThemeWithPages(params.sourceThemeId);
    if (!source || !source.is_published || source.status !== 'published') {
        throw new Error('Published developer theme not found');
    }

    if (params.websiteId) {
        const wCheck = await queryDb(
            `SELECT id FROM websites WHERE id = $1 AND creator_id = $2 LIMIT 1`,
            [params.websiteId, params.creatorId]
        );
        if (!wCheck.rows.length) {
            throw new Error('Website not owned by creator');
        }
    }

    const themeName = (params.customName || `${source.name}`).trim();
    const slug = `${slugifyTheme(themeName)}-${Date.now().toString(36).slice(-4)}`;
    const shouldActivate = Boolean(params.websiteId && params.applyImmediately);

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        if (shouldActivate && params.websiteId) {
            await client.query(
                `UPDATE creator_themes SET is_active = FALSE WHERE creator_id = $1 AND website_id = $2`,
                [params.creatorId, params.websiteId]
            );
        }

        const insertRes = await client.query(
            `INSERT INTO creator_themes (
                creator_id, website_id, source_theme_id,
                name, slug, category, description, image, image_id, preview_image,
                design_tokens, navbar_data, footer_data, sidebar_data, card_styles,
                is_active
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
            RETURNING id`,
            [
                params.creatorId,
                params.websiteId || null,
                source.id,
                themeName,
                slug,
                source.category || 'Academic',
                source.description || '',
                source.image || source.preview_image || null,
                source.image_id || null,
                source.image || source.preview_image || null,
                JSON.stringify(source.design_tokens || DEFAULT_DESIGN_TOKENS),
                JSON.stringify(normalizePuckData(source.navbar_data)),
                JSON.stringify(normalizePuckData(source.footer_data)),
                JSON.stringify(normalizePuckData(source.sidebar_data)),
                JSON.stringify(source.card_styles || DEFAULT_CARD_STYLES),
                shouldActivate,
            ]
        );

        const newId = Number(insertRes.rows[0].id);
        const sourcePages = source.pages || [];
        for (let i = 0; i < sourcePages.length; i++) {
            const sp = sourcePages[i];
            await client.query(
                `INSERT INTO creator_theme_pages (
                    creator_theme_id, source_theme_page_id,
                    title, slug, page_type, puck_data, meta_title, meta_description,
                    is_homepage, is_published, sort_order
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
                [
                    newId,
                    sp.id,
                    sp.title,
                    sp.slug,
                    sp.page_type,
                    JSON.stringify(normalizePuckData(sp.puck_data)),
                    sp.meta_title ?? null,
                    sp.meta_description ?? null,
                    Boolean(sp.is_homepage),
                    sp.is_published !== false,
                    sp.sort_order ?? i,
                ]
            );
        }

        const sourceCards = source.cards && source.cards.length > 0 ? source.cards : buildDefaultThemeCards();
        for (let i = 0; i < sourceCards.length; i++) {
            const sc: any = sourceCards[i];
            await client.query(
                `INSERT INTO creator_theme_cards (
                    creator_theme_id, source_theme_card_id,
                    title, card_key, source_table, description, puck_data, is_active, sort_order
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                ON CONFLICT (creator_theme_id, card_key) DO NOTHING`,
                [
                    newId,
                    sc.id || null,
                    sc.title,
                    normalizeCardKey(sc.card_key),
                    sc.source_table || 'website_notices',
                    sc.description ?? null,
                    JSON.stringify(normalizePuckData(sc.puck_data)),
                    sc.is_active !== false,
                    sc.sort_order ?? i,
                ]
            );
        }

        if (shouldActivate && params.websiteId) {
            await client.query(
                `UPDATE websites SET active_creator_theme_id = $1, theme = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
                [newId, slug, params.websiteId]
            );
        }

        await client.query('COMMIT');

        if (shouldActivate && params.websiteId) {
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

export async function updateCreatorTheme(
    creatorThemeId: number,
    creatorId: number,
    updates: {
        name?: string;
        category?: string;
        description?: string | null;
        image?: string | null;
        image_id?: string | null;
        preview_image?: string | null;
        website_id?: number | null;
        design_tokens?: ThemeDesignTokens;
        navbar_data?: any;
        footer_data?: any;
        sidebar_data?: any;
        card_styles?: ThemeCardStyles;
    }
): Promise<CreatorThemeRecord | null> {
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) return null;

    const fields: string[] = [];
    const values: any[] = [];
    const pushField = (col: string, val: any, json = false) => {
        values.push(json ? JSON.stringify(val) : val);
        fields.push(`${col} = $${values.length}`);
    };

    if (updates.name !== undefined) pushField('name', updates.name.trim());
    if (updates.category !== undefined) pushField('category', updates.category.trim());
    if (updates.description !== undefined) pushField('description', updates.description);
    const resolvedCover = updates.image !== undefined ? updates.image : updates.preview_image;
    if (resolvedCover !== undefined) {
        pushField('image', resolvedCover);
        pushField('preview_image', resolvedCover);
    }
    if (updates.image_id !== undefined) pushField('image_id', updates.image_id);
    if (updates.website_id !== undefined) pushField('website_id', updates.website_id);
    if (updates.design_tokens !== undefined) pushField('design_tokens', updates.design_tokens, true);
    if (updates.navbar_data !== undefined) pushField('navbar_data', normalizePuckData(updates.navbar_data), true);
    if (updates.footer_data !== undefined) pushField('footer_data', normalizePuckData(updates.footer_data), true);
    if (updates.sidebar_data !== undefined) pushField('sidebar_data', normalizePuckData(updates.sidebar_data), true);
    if (updates.card_styles !== undefined) pushField('card_styles', updates.card_styles, true);

    if (fields.length > 0) {
        values.push(creatorThemeId, creatorId);
        await queryDb(
            `UPDATE creator_themes SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length - 1} AND creator_id = $${values.length}`,
            values
        );
        if (updates.image_id !== undefined && existing.image_id && existing.image_id !== updates.image_id) {
            const [tRef, cRef] = await Promise.all([
                queryDb(`SELECT 1 FROM themes WHERE image_id = $1 LIMIT 1`, [existing.image_id]),
                queryDb(`SELECT 1 FROM creator_themes WHERE image_id = $1 AND id != $2 LIMIT 1`, [existing.image_id, creatorThemeId]),
            ]);
            if (!tRef.rows.length && !cRef.rows.length) {
                await deleteImage(existing.image_id).catch(() => {});
            }
        }
    }

    if (existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return getCreatorThemeWithPages(creatorThemeId, creatorId);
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
    creatorThemeId: number,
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
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) throw new Error('Creator theme not found or unauthorized');

    const cleanSlug = normalizeThemePageSlug(page.slug || page.title);
    const puckJson = JSON.stringify(normalizePuckData(page.puck_data));

    if (page.is_homepage) {
        await queryDb(`UPDATE creator_theme_pages SET is_homepage = FALSE WHERE creator_theme_id = $1`, [creatorThemeId]);
    }

    let saved: any;
    if (page.id) {
        const res = await queryDb(
            `UPDATE creator_theme_pages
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
             WHERE id = $10 AND creator_theme_id = $11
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
                creatorThemeId,
            ]
        );
        if (!res.rows.length) throw new Error('Creator theme page not found');
        saved = hydratePageRow(res.rows[0]);
    } else {
        const res = await queryDb(
            `INSERT INTO creator_theme_pages (creator_theme_id, title, slug, page_type, puck_data, meta_title, meta_description, is_homepage, is_published, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
             ON CONFLICT (creator_theme_id, slug) DO UPDATE SET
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
                creatorThemeId,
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
    }
    return saved;
}

export async function seedMissingCreatorThemePages(creatorThemeId: number, creatorId: number): Promise<number> {
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) throw new Error('Creator theme not found or unauthorized');
    let added = 0;
    for (let i = 0; i < ALL_HOME_PAGE_BLUEPRINTS.length; i++) {
        const bp = ALL_HOME_PAGE_BLUEPRINTS[i];
        const res = await queryDb(
            `INSERT INTO creator_theme_pages (creator_theme_id, title, slug, page_type, puck_data, meta_title, meta_description, is_homepage, is_published, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9)
             ON CONFLICT (creator_theme_id, slug) DO NOTHING
             RETURNING id`,
            [
                creatorThemeId,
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

export async function deleteCreatorThemePage(creatorThemeId: number, creatorId: number, pageId: number): Promise<boolean> {
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) return false;
    const res = await queryDb(
        `DELETE FROM creator_theme_pages WHERE id = $1 AND creator_theme_id = $2 RETURNING id`,
        [pageId, creatorThemeId]
    );
    if (res.rows.length > 0 && existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return res.rows.length > 0;
}

export async function applyCreatorThemeToWebsite(params: {
    creatorId: number;
    creatorThemeId: number;
    websiteId: number;
}): Promise<CreatorThemeRecord> {
    const wCheck = await queryDb(
        `SELECT id FROM websites WHERE id = $1 AND creator_id = $2 LIMIT 1`,
        [params.websiteId, params.creatorId]
    );
    if (!wCheck.rows.length) {
        throw new Error('Website not owned by creator');
    }

    const theme = await getCreatorThemeWithPages(params.creatorThemeId, params.creatorId);
    if (!theme) {
        throw new Error('Creator theme not found');
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(
            `UPDATE creator_themes SET is_active = FALSE WHERE creator_id = $1 AND website_id = $2`,
            [params.creatorId, params.websiteId]
        );
        await client.query(
            `UPDATE creator_themes SET website_id = $1, is_active = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND creator_id = $3`,
            [params.websiteId, params.creatorThemeId, params.creatorId]
        );
        await client.query(
            `UPDATE websites SET active_creator_theme_id = $1, theme = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
            [params.creatorThemeId, theme.slug, params.websiteId]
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
    await queryDb(`UPDATE creator_themes SET is_active = FALSE WHERE creator_id = $1 AND website_id = $2`, [creatorId, websiteId]);
    await queryDb(`UPDATE websites SET active_creator_theme_id = NULL, theme = 'default', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [websiteId]);
    await invalidateWebsiteCache(websiteId);
}

export async function deleteCreatorTheme(creatorThemeId: number, creatorId: number): Promise<boolean> {
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) return false;
    if (existing.website_id && existing.is_active) {
        await queryDb(
            `UPDATE websites SET active_creator_theme_id = NULL, theme = 'default' WHERE id = $1 AND active_creator_theme_id = $2`,
            [existing.website_id, creatorThemeId]
        );
        await invalidateWebsiteCache(existing.website_id);
    }
    const res = await queryDb(`DELETE FROM creator_themes WHERE id = $1 AND creator_id = $2 RETURNING id`, [creatorThemeId, creatorId]);
    if (res.rows.length > 0 && existing.image_id) {
        const [tRef, cRef] = await Promise.all([
            queryDb(`SELECT 1 FROM themes WHERE image_id = $1 LIMIT 1`, [existing.image_id]),
            queryDb(`SELECT 1 FROM creator_themes WHERE image_id = $1 LIMIT 1`, [existing.image_id]),
        ]);
        if (!tRef.rows.length && !cRef.rows.length) {
            await deleteImage(existing.image_id).catch(() => {});
        }
    }
    return res.rows.length > 0;
}

// ---------------------------------------------------------------------------
// PUBLIC TENANT FRONTEND RESOLUTION (USED EXCLUSIVELY BY [domain]/(home))
// ---------------------------------------------------------------------------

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
    const cleanKey = normalizeCardKey(card.card_key || card.title);
    const schema = getCardSchemaSpec(cleanKey);
    const puckJson = JSON.stringify(migrateLegacyZonesToSlots(card.puck_data));
    const sourceTable = (card.source_table || schema?.sourceTable || 'website_notices').trim();

    if (card.id) {
        const res = await queryDb(
            `UPDATE themes_cards
             SET title = COALESCE($1, title),
                 card_key = $2,
                 source_table = COALESCE($3, source_table),
                 description = $4,
                 puck_data = $5,
                 is_active = COALESCE($6, is_active),
                 sort_order = COALESCE($7, sort_order),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $8 AND theme_id = $9
             RETURNING *`,
            [
                card.title.trim(),
                cleanKey,
                sourceTable,
                card.description ?? null,
                puckJson,
                card.is_active ?? true,
                card.sort_order ?? 0,
                card.id,
                themeId,
            ]
        );
        if (!res.rows.length) throw new Error('Theme card not found');
        await invalidateWebsiteCache().catch(() => {});
        return hydrateCardRow(res.rows[0]);
    }

    const res = await queryDb(
        `INSERT INTO themes_cards (theme_id, title, card_key, source_table, description, puck_data, is_active, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (theme_id, card_key) DO UPDATE SET
           title = EXCLUDED.title,
           source_table = EXCLUDED.source_table,
           description = EXCLUDED.description,
           puck_data = EXCLUDED.puck_data,
           is_active = EXCLUDED.is_active,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
            themeId,
            card.title.trim(),
            cleanKey,
            sourceTable,
            card.description ?? null,
            puckJson,
            card.is_active !== false,
            card.sort_order ?? 0,
        ]
    );
    await invalidateWebsiteCache().catch(() => {});
    return hydrateCardRow(res.rows[0]);
}

export async function deleteDeveloperThemeCard(themeId: number, cardId: number): Promise<boolean> {
    const res = await queryDb(
        `DELETE FROM themes_cards WHERE id = $1 AND theme_id = $2 RETURNING id`,
        [cardId, themeId]
    );
    if (res.rows.length > 0) await invalidateWebsiteCache().catch(() => {});
    return res.rows.length > 0;
}

export async function seedMissingDeveloperThemeCards(themeId: number): Promise<number> {
    const defaults = buildDefaultThemeCards();
    let added = 0;
    for (let i = 0; i < defaults.length; i++) {
        const cd = defaults[i];
        const res = await queryDb(
            `INSERT INTO themes_cards (theme_id, title, card_key, source_table, description, puck_data, is_active, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7)
             ON CONFLICT (theme_id, card_key) DO NOTHING
             RETURNING id`,
            [
                themeId,
                cd.title,
                cd.card_key,
                cd.source_table,
                cd.description,
                JSON.stringify(cd.puck_data),
                cd.sort_order,
            ]
        );
        if (res.rows.length > 0) added++;
    }
    return added;
}

export async function upsertCreatorThemeCard(
    creatorThemeId: number,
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
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) throw new Error('Creator theme not found or unauthorized');

    const cleanKey = normalizeCardKey(card.card_key || card.title);
    const schema = getCardSchemaSpec(cleanKey);
    const puckJson = JSON.stringify(migrateLegacyZonesToSlots(card.puck_data));
    const sourceTable = (card.source_table || schema?.sourceTable || 'website_notices').trim();

    let saved: any;
    if (card.id) {
        const res = await queryDb(
            `UPDATE creator_theme_cards
             SET title = COALESCE($1, title),
                 card_key = $2,
                 source_table = COALESCE($3, source_table),
                 description = $4,
                 puck_data = $5,
                 is_active = COALESCE($6, is_active),
                 sort_order = COALESCE($7, sort_order),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $8 AND creator_theme_id = $9
             RETURNING *`,
            [
                card.title.trim(),
                cleanKey,
                sourceTable,
                card.description ?? null,
                puckJson,
                card.is_active ?? true,
                card.sort_order ?? 0,
                card.id,
                creatorThemeId,
            ]
        );
        if (!res.rows.length) throw new Error('Creator theme card not found');
        saved = hydrateCardRow(res.rows[0]);
    } else {
        const res = await queryDb(
            `INSERT INTO creator_theme_cards (creator_theme_id, title, card_key, source_table, description, puck_data, is_active, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
             ON CONFLICT (creator_theme_id, card_key) DO UPDATE SET
               title = EXCLUDED.title,
               source_table = EXCLUDED.source_table,
               description = EXCLUDED.description,
               puck_data = EXCLUDED.puck_data,
               is_active = EXCLUDED.is_active,
               updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [
                creatorThemeId,
                card.title.trim(),
                cleanKey,
                sourceTable,
                card.description ?? null,
                puckJson,
                card.is_active !== false,
                card.sort_order ?? 0,
            ]
        );
        saved = hydrateCardRow(res.rows[0]);
    }
    if (existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return saved;
}

export async function deleteCreatorThemeCard(creatorThemeId: number, creatorId: number, cardId: number): Promise<boolean> {
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) return false;
    const res = await queryDb(
        `DELETE FROM creator_theme_cards WHERE id = $1 AND creator_theme_id = $2 RETURNING id`,
        [cardId, creatorThemeId]
    );
    if (res.rows.length > 0 && existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return res.rows.length > 0;
}

export async function seedMissingCreatorThemeCards(creatorThemeId: number, creatorId: number): Promise<number> {
    const existing = await getCreatorThemeWithPages(creatorThemeId, creatorId);
    if (!existing) throw new Error('Creator theme not found or unauthorized');
    const defaults = buildDefaultThemeCards();
    let added = 0;
    for (let i = 0; i < defaults.length; i++) {
        const cd = defaults[i];
        const res = await queryDb(
            `INSERT INTO creator_theme_cards (creator_theme_id, title, card_key, source_table, description, puck_data, is_active, sort_order)
             VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7)
             ON CONFLICT (creator_theme_id, card_key) DO NOTHING
             RETURNING id`,
            [
                creatorThemeId,
                cd.title,
                cd.card_key,
                cd.source_table,
                cd.description,
                JSON.stringify(cd.puck_data),
                cd.sort_order,
            ]
        );
        if (res.rows.length > 0) added++;
    }
    if (added > 0 && existing.is_active && existing.website_id) {
        await invalidateWebsiteCache(existing.website_id);
    }
    return added;
}

export async function getDefaultDeveloperThemeForWebsite(websiteId?: number): Promise<CreatorThemeRecord | null> {
    const defRes = await queryDb(
        `SELECT * FROM themes
         WHERE is_default = TRUE AND is_active = TRUE
         ORDER BY is_published DESC, id ASC
         LIMIT 1`
    );
    let defRow = defRes.rows[0];
    if (!defRow) {
        const pubRes = await queryDb(
            `SELECT * FROM themes
             WHERE is_published = TRUE AND status = 'published' AND is_active = TRUE
             ORDER BY is_featured DESC, id ASC
             LIMIT 1`
        );
        defRow = pubRes.rows[0];
    }
    if (!defRow) return null;

    const [pagesRes, cardsRes] = await Promise.all([
        queryDb(
            `SELECT * FROM themes_pages
             WHERE theme_id = $1 AND is_published = TRUE
             ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
            [defRow.id]
        ),
        queryDb(
            `SELECT * FROM themes_cards
             WHERE theme_id = $1 AND is_active = TRUE
             ORDER BY sort_order ASC, id ASC`,
            [defRow.id]
        ).catch(() => ({ rows: [] })),
    ]);
    const hydrated = hydrateCreatorThemeRow({
        ...defRow,
        creator_id: 0,
        website_id: websiteId || null,
        source_theme_id: defRow.id,
        source_theme_name: defRow.name,
        is_active: true,
    });
    hydrated.is_default_theme = true;
    hydrated.pages = (pagesRes.rows || []).map(hydratePageRow);
    hydrated.pages_count = hydrated.pages.length;
    hydrated.cards = (cardsRes.rows || []).map(hydrateCardRow);
    hydrated.cards_count = hydrated.cards.length;
    return hydrated;
}

export async function getActiveTenantFrontendTheme(websiteId: number): Promise<CreatorThemeRecord | null> {
    const res = await queryDb(
        `SELECT ct.*
         FROM websites w
         JOIN creator_themes ct ON ct.id = w.active_creator_theme_id
         WHERE w.id = $1
         LIMIT 1`,
        [websiteId]
    );
    let row = res.rows[0];
    if (!row) {
        const fallbackRes = await queryDb(
            `SELECT * FROM creator_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY updated_at DESC LIMIT 1`,
            [websiteId]
        );
        row = fallbackRes.rows[0];
    }

    if (!row) {
        return getDefaultDeveloperThemeForWebsite(websiteId);
    }

    const [pagesRes, cardsRes] = await Promise.all([
        queryDb(
            `SELECT * FROM creator_theme_pages WHERE creator_theme_id = $1 AND is_published = TRUE ORDER BY is_homepage DESC, sort_order ASC, id ASC`,
            [row.id]
        ),
        queryDb(
            `SELECT * FROM creator_theme_cards WHERE creator_theme_id = $1 AND is_active = TRUE ORDER BY sort_order ASC, id ASC`,
            [row.id]
        ).catch(() => ({ rows: [] })),
    ]);
    const theme = hydrateCreatorThemeRow(row);
    theme.pages = (pagesRes.rows || []).map(hydratePageRow);
    theme.pages_count = theme.pages.length;
    theme.cards = (cardsRes.rows || []).map(hydrateCardRow);
    theme.cards_count = theme.cards.length;
    return theme;
}
