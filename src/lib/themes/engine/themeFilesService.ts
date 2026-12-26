import { queryDb } from 'src/lib/database/db';
import {
    fetchWithCache,
    invalidatePublicThemesShowcaseCache,
    invalidateWebsiteThemeAndPagesCache,
} from 'src/lib/redis/redisClient';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { sanitizeCustomCss } from '../validation';
import { ThemeFileRecord } from './types';

function hydrateThemeFileRow(row: any): ThemeFileRecord {
    return {
        id: Number(row.id),
        theme_id: row.theme_id ? Number(row.theme_id) : undefined,
        website_id: row.website_id ? Number(row.website_id) : undefined,
        custom_theme_id: row.custom_theme_id ? Number(row.custom_theme_id) : undefined,
        source_file_id: row.source_file_id ? Number(row.source_file_id) : null,
        folder_path: String(row.folder_path || 'pages').trim(),
        file_name: String(row.file_name || '').trim(),
        file_kind: row.file_kind,
        route_path: row.route_path ?? null,
        layout_file_id: row.layout_file_id ? Number(row.layout_file_id) : null,
        data_bindings: Array.isArray(row.data_bindings) ? row.data_bindings : [],
        content: String(row.content || ''),
        meta_title: row.meta_title ?? null,
        meta_description: row.meta_description ?? null,
        is_homepage: Boolean(row.is_homepage),
        is_published: row.is_published !== false,
        sort_order: Number(row.sort_order || 0),
        created_at: row.created_at,
        updated_at: row.updated_at,
    };
}

function sanitizeFileContent(fileKind: string, rawContent: string): string {
    const content = String(rawContent || '');
    if (fileKind === 'style') {
        return sanitizeCustomCss(content);
    }
    return content;
}

export async function listDeveloperThemeFiles(themeId: number): Promise<ThemeFileRecord[]> {
    const res = await queryDb(
        `SELECT * FROM theme_files
         WHERE theme_id = $1
         ORDER BY folder_path ASC, sort_order ASC, id ASC`,
        [themeId]
    );
    return (res.rows || []).map(hydrateThemeFileRow);
}

export async function createDeveloperThemeFile(
    themeId: number,
    input: Partial<ThemeFileRecord> & { file_name: string; file_kind: string }
): Promise<ThemeFileRecord> {
    const folder = String(input.folder_path || 'pages').trim().replace(/^\/+|\/+$/g, '');
    const fileName = String(input.file_name || '').trim();
    const content = sanitizeFileContent(input.file_kind, input.content || '');
    const routePath = input.file_kind === 'page' && input.route_path ? input.route_path.trim() : null;

    if (input.is_homepage && input.file_kind === 'page') {
        await queryDb(`UPDATE theme_files SET is_homepage = FALSE WHERE theme_id = $1`, [themeId]);
    }

    const res = await queryDb(
        `INSERT INTO theme_files (
            theme_id, folder_path, file_name, file_kind, route_path,
            layout_file_id, data_bindings, content, meta_title, meta_description,
            is_homepage, is_published, sort_order
         ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (theme_id, folder_path, file_name) DO UPDATE SET
            file_kind = EXCLUDED.file_kind,
            route_path = EXCLUDED.route_path,
            layout_file_id = EXCLUDED.layout_file_id,
            data_bindings = EXCLUDED.data_bindings,
            content = EXCLUDED.content,
            meta_title = EXCLUDED.meta_title,
            meta_description = EXCLUDED.meta_description,
            is_homepage = EXCLUDED.is_homepage,
            is_published = EXCLUDED.is_published,
            sort_order = EXCLUDED.sort_order,
            updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
            themeId,
            folder,
            fileName,
            input.file_kind,
            routePath,
            input.layout_file_id ?? null,
            JSON.stringify(input.data_bindings || []),
            content,
            input.meta_title ?? null,
            input.meta_description ?? null,
            Boolean(input.is_homepage && input.file_kind === 'page'),
            input.is_published !== false,
            input.sort_order ?? 0,
        ]
    );
    await invalidateWebsiteCache().catch(() => {});
    await invalidateWebsiteThemeAndPagesCache().catch(() => {});
    await invalidatePublicThemesShowcaseCache().catch(() => {});
    return hydrateThemeFileRow(res.rows[0]);
}

export async function updateDeveloperThemeFile(
    themeId: number,
    fileId: number,
    updates: Partial<ThemeFileRecord>
): Promise<ThemeFileRecord | null> {
    const existingRes = await queryDb(
        `SELECT * FROM theme_files WHERE id = $1 AND theme_id = $2 LIMIT 1`,
        [fileId, themeId]
    );
    if (!existingRes.rows.length) return null;
    const prev = hydrateThemeFileRow(existingRes.rows[0]);

    const nextKind = updates.file_kind || prev.file_kind;
    if (updates.is_homepage === true && nextKind === 'page') {
        await queryDb(`UPDATE theme_files SET is_homepage = FALSE WHERE theme_id = $1 AND id != $2`, [themeId, fileId]);
    }

    const nextContent =
        updates.content !== undefined
            ? sanitizeFileContent(nextKind, updates.content)
            : prev.content;

    const res = await queryDb(
        `UPDATE theme_files
         SET folder_path = COALESCE($1, folder_path),
             file_name = COALESCE($2, file_name),
             file_kind = COALESCE($3, file_kind),
             route_path = $4,
             layout_file_id = $5,
             data_bindings = COALESCE($6::jsonb, data_bindings),
             content = $7,
             meta_title = $8,
             meta_description = $9,
             is_homepage = COALESCE($10, is_homepage),
             is_published = COALESCE($11, is_published),
             sort_order = COALESCE($12, sort_order),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $13 AND theme_id = $14
         RETURNING *`,
        [
            updates.folder_path !== undefined ? String(updates.folder_path).trim() : null,
            updates.file_name !== undefined ? String(updates.file_name).trim() : null,
            updates.file_kind ?? null,
            updates.route_path !== undefined ? updates.route_path : prev.route_path,
            updates.layout_file_id !== undefined ? updates.layout_file_id : prev.layout_file_id,
            updates.data_bindings !== undefined ? JSON.stringify(updates.data_bindings) : null,
            nextContent,
            updates.meta_title !== undefined ? updates.meta_title : prev.meta_title,
            updates.meta_description !== undefined ? updates.meta_description : prev.meta_description,
            updates.is_homepage ?? null,
            updates.is_published ?? null,
            updates.sort_order ?? null,
            fileId,
            themeId,
        ]
    );
    await invalidateWebsiteCache().catch(() => {});
    await invalidateWebsiteThemeAndPagesCache().catch(() => {});
    await invalidatePublicThemesShowcaseCache().catch(() => {});
    return res.rows[0] ? hydrateThemeFileRow(res.rows[0]) : null;
}

export async function deleteDeveloperThemeFile(themeId: number, fileId: number): Promise<boolean> {
    const res = await queryDb(
        `DELETE FROM theme_files WHERE id = $1 AND theme_id = $2 RETURNING id`,
        [fileId, themeId]
    );
    if (res.rows.length > 0) {
        await invalidateWebsiteCache().catch(() => {});
        await invalidateWebsiteThemeAndPagesCache().catch(() => {});
        await invalidatePublicThemesShowcaseCache().catch(() => {});
    }
    return res.rows.length > 0;
}

export async function listCreatorThemeFiles(
    customThemeId: number,
    creatorId: number
): Promise<ThemeFileRecord[] | null> {
    const ownerCheck = await queryDb(
        `SELECT id, website_id FROM custom_themes WHERE id = $1 AND creator_id = $2 LIMIT 1`,
        [customThemeId, creatorId]
    );
    if (!ownerCheck.rows.length) return null;

    const res = await queryDb(
        `SELECT * FROM custom_theme_files
         WHERE custom_theme_id = $1
         ORDER BY folder_path ASC, sort_order ASC, id ASC`,
        [customThemeId]
    );
    return (res.rows || []).map(hydrateThemeFileRow);
}

export async function createCreatorThemeFile(
    customThemeId: number,
    creatorId: number,
    input: Partial<ThemeFileRecord> & { file_name: string; file_kind: string }
): Promise<ThemeFileRecord | null> {
    const ownerCheck = await queryDb(
        `SELECT id, website_id, is_active FROM custom_themes WHERE id = $1 AND creator_id = $2 LIMIT 1`,
        [customThemeId, creatorId]
    );
    if (!ownerCheck.rows.length || !ownerCheck.rows[0].website_id) return null;
    const websiteId = Number(ownerCheck.rows[0].website_id);

    const folder = String(input.folder_path || 'pages').trim().replace(/^\/+|\/+$/g, '');
    const fileName = String(input.file_name || '').trim();
    const content = sanitizeFileContent(input.file_kind, input.content || '');
    const routePath = input.file_kind === 'page' && input.route_path ? input.route_path.trim() : null;

    if (input.is_homepage && input.file_kind === 'page') {
        await queryDb(`UPDATE custom_theme_files SET is_homepage = FALSE WHERE custom_theme_id = $1`, [customThemeId]);
    }

    const res = await queryDb(
        `INSERT INTO custom_theme_files (
            website_id, custom_theme_id, folder_path, file_name, file_kind, route_path,
            layout_file_id, data_bindings, content, meta_title, meta_description,
            is_homepage, is_published, sort_order
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (custom_theme_id, folder_path, file_name) DO UPDATE SET
            file_kind = EXCLUDED.file_kind,
            route_path = EXCLUDED.route_path,
            layout_file_id = EXCLUDED.layout_file_id,
            data_bindings = EXCLUDED.data_bindings,
            content = EXCLUDED.content,
            meta_title = EXCLUDED.meta_title,
            meta_description = EXCLUDED.meta_description,
            is_homepage = EXCLUDED.is_homepage,
            is_published = EXCLUDED.is_published,
            sort_order = EXCLUDED.sort_order,
            updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
            websiteId,
            customThemeId,
            folder,
            fileName,
            input.file_kind,
            routePath,
            input.layout_file_id ?? null,
            JSON.stringify(input.data_bindings || []),
            content,
            input.meta_title ?? null,
            input.meta_description ?? null,
            Boolean(input.is_homepage && input.file_kind === 'page'),
            input.is_published !== false,
            input.sort_order ?? 0,
        ]
    );
    await invalidateWebsiteThemeAndPagesCache(websiteId, routePath || undefined);
    return hydrateThemeFileRow(res.rows[0]);
}

export async function updateCreatorThemeFile(
    customThemeId: number,
    creatorId: number,
    fileId: number,
    updates: Partial<ThemeFileRecord>
): Promise<ThemeFileRecord | null> {
    const ownerCheck = await queryDb(
        `SELECT cf.*, ct.website_id AS ct_website_id
         FROM custom_theme_files cf
         JOIN custom_themes ct ON ct.id = cf.custom_theme_id
         WHERE cf.id = $1 AND cf.custom_theme_id = $2 AND ct.creator_id = $3
         LIMIT 1`,
        [fileId, customThemeId, creatorId]
    );
    if (!ownerCheck.rows.length) return null;
    const prev = hydrateThemeFileRow(ownerCheck.rows[0]);
    const websiteId = Number(ownerCheck.rows[0].ct_website_id || prev.website_id || 0);

    const nextKind = updates.file_kind || prev.file_kind;
    if (updates.is_homepage === true && nextKind === 'page') {
        await queryDb(`UPDATE custom_theme_files SET is_homepage = FALSE WHERE custom_theme_id = $1 AND id != $2`, [customThemeId, fileId]);
    }

    const nextContent =
        updates.content !== undefined
            ? sanitizeFileContent(nextKind, updates.content)
            : prev.content;

    const res = await queryDb(
        `UPDATE custom_theme_files
         SET folder_path = COALESCE($1, folder_path),
             file_name = COALESCE($2, file_name),
             file_kind = COALESCE($3, file_kind),
             route_path = $4,
             layout_file_id = $5,
             data_bindings = COALESCE($6::jsonb, data_bindings),
             content = $7,
             meta_title = $8,
             meta_description = $9,
             is_homepage = COALESCE($10, is_homepage),
             is_published = COALESCE($11, is_published),
             sort_order = COALESCE($12, sort_order),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $13 AND custom_theme_id = $14
         RETURNING *`,
        [
            updates.folder_path !== undefined ? String(updates.folder_path).trim() : null,
            updates.file_name !== undefined ? String(updates.file_name).trim() : null,
            updates.file_kind ?? null,
            updates.route_path !== undefined ? updates.route_path : prev.route_path,
            updates.layout_file_id !== undefined ? updates.layout_file_id : prev.layout_file_id,
            updates.data_bindings !== undefined ? JSON.stringify(updates.data_bindings) : null,
            nextContent,
            updates.meta_title !== undefined ? updates.meta_title : prev.meta_title,
            updates.meta_description !== undefined ? updates.meta_description : prev.meta_description,
            updates.is_homepage ?? null,
            updates.is_published ?? null,
            updates.sort_order ?? null,
            fileId,
            customThemeId,
        ]
    );
    if (websiteId) {
        await invalidateWebsiteThemeAndPagesCache(websiteId, prev.route_path || undefined);
    }
    return res.rows[0] ? hydrateThemeFileRow(res.rows[0]) : null;
}

export async function deleteCreatorThemeFile(
    customThemeId: number,
    creatorId: number,
    fileId: number
): Promise<boolean> {
    const res = await queryDb(
        `DELETE FROM custom_theme_files cf
         USING custom_themes ct
         WHERE cf.custom_theme_id = ct.id
           AND cf.id = $1
           AND cf.custom_theme_id = $2
           AND ct.creator_id = $3
         RETURNING cf.id, ct.website_id, cf.route_path`,
        [fileId, customThemeId, creatorId]
    );
    if (res.rows.length > 0 && res.rows[0].website_id) {
        await invalidateWebsiteThemeAndPagesCache(res.rows[0].website_id, res.rows[0].route_path || undefined);
    }
    return res.rows.length > 0;
}

/**
 * Fetches modular files (`custom_theme_files` or fallback `theme_files` from default theme)
 * cached under `website:${websiteId}:modular-files`.
 */
export async function getActiveTenantModularFiles(
    websiteId: number,
    activeCustomThemeId?: number | null,
    themeId?: number | null
): Promise<ThemeFileRecord[]> {
    return fetchWithCache(
        `website:${websiteId}:modular-files`,
        async () => {
            let ctId = activeCustomThemeId ? Number(activeCustomThemeId) : null;
            if (!ctId) {
                const wRes = await queryDb(
                    `SELECT active_custom_theme_id, theme_id FROM websites WHERE id = $1 LIMIT 1`,
                    [websiteId]
                );
                ctId = wRes.rows[0]?.active_custom_theme_id ? Number(wRes.rows[0].active_custom_theme_id) : null;
                if (!themeId && wRes.rows[0]?.theme_id) {
                    themeId = Number(wRes.rows[0].theme_id);
                }
            }

            if (ctId) {
                const customRes = await queryDb(
                    `SELECT * FROM custom_theme_files
                     WHERE website_id = $1 AND custom_theme_id = $2
                     ORDER BY folder_path ASC, sort_order ASC, id ASC`,
                    [websiteId, ctId]
                );
                if (customRes.rows.length > 0) {
                    return customRes.rows.map(hydrateThemeFileRow);
                }
            }

            let targetMasterThemeId = themeId ? Number(themeId) : null;
            if (!targetMasterThemeId) {
                const defRes = await queryDb(
                    `SELECT id FROM website_themes WHERE is_default = TRUE AND is_active = TRUE LIMIT 1`
                );
                targetMasterThemeId = defRes.rows[0]?.id ? Number(defRes.rows[0].id) : null;
            }
            if (!targetMasterThemeId) return [];

            const masterRes = await queryDb(
                `SELECT * FROM theme_files
                 WHERE theme_id = $1
                 ORDER BY folder_path ASC, sort_order ASC, id ASC`,
                [targetMasterThemeId]
            );
            return (masterRes.rows || []).map(hydrateThemeFileRow);
        },
        180
    );
}
