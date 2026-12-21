import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getAdminSession } from 'src/lib/middleware/admin';
import { invalidateWebsiteThemeAndPagesCache } from 'src/lib/redis/redisClient';

async function verifyAdminAccess(request: any, context: any) {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404 };
    }
    const adminSession = await getAdminSession(request);
    if (!adminSession) {
        return { error: 'Unauthorized: Admin access required.', status: 401 };
    }
    const adminWebsiteId = adminSession?.website_id ||
        adminSession?.websiteId ||
        adminSession?.admin?.websiteId ||
        adminSession?.admin?.website_id;
    if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
        return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }
    return { website, adminSession };
}
function slugify(text: any) {
    return String(text || '')
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const websiteId = auth.website.id;
        const [activeThemeRes, stylesRes, navRes, sideRes, footRes, cardsRes, annRes, mediaRes] = await Promise.all([
            queryDb(`SELECT * FROM custom_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1`, [websiteId]),
            queryDb(`SELECT design_tokens, custom_css FROM website_theme_styles WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT navbar_data FROM website_theme_navbars WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT sidebar_data FROM website_theme_sidebars WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT footer_data FROM website_theme_footers WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT card_styles FROM website_theme_cards WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT announcement_card FROM website_theme_announcement_cards WHERE website_id = $1 LIMIT 1`, [websiteId]).catch(() => ({ rows: [] })),
            queryDb(`SELECT * FROM website_media_files WHERE website_id = $1 ORDER BY created_at DESC LIMIT 50`, [websiteId]),
        ]);
        const activeTheme: any = activeThemeRes.rows[0]
            ? {
                ...activeThemeRes.rows[0],
                design_tokens: stylesRes.rows[0]?.design_tokens ?? activeThemeRes.rows[0].design_tokens,
                custom_css: stylesRes.rows[0]?.custom_css ?? activeThemeRes.rows[0].custom_css,
                navbar_data: navRes.rows[0]?.navbar_data ?? activeThemeRes.rows[0].navbar_data,
                sidebar_data: sideRes.rows[0]?.sidebar_data ?? activeThemeRes.rows[0].sidebar_data,
                footer_data: footRes.rows[0]?.footer_data ?? activeThemeRes.rows[0].footer_data,
                card_styles: cardsRes.rows[0]?.card_styles ?? activeThemeRes.rows[0].card_styles,
                announcement_card: annRes.rows[0]?.announcement_card ?? activeThemeRes.rows[0].announcement_card,
            }
            : null;
        const pagesRes = activeTheme
            ? await queryDb(`SELECT * FROM custom_pages WHERE website_id = $1 AND custom_theme_id = $2 ORDER BY is_homepage DESC, updated_at DESC`, [websiteId, activeTheme.id])
            : { rows: [] };
        return NextResponse.json({
            success: true,
            pages: pagesRes.rows || [],
            theme: activeTheme,
            extracted_groups: activeTheme
                ? {
                    styles: { design_tokens: activeTheme.design_tokens, custom_css: activeTheme.custom_css },
                    navbar: activeTheme.navbar_data,
                    sidebar: activeTheme.sidebar_data,
                    footer: activeTheme.footer_data,
                    cards: activeTheme.card_styles,
                    announcement_card: activeTheme.announcement_card,
                }
                : null,
            global_blocks: [],
            menus: [],
            media_files: mediaRes.rows || [],
        });
    }
    catch (error: any) {
        console.error('Error in page-builder GET:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json();
        const { action } = body;
        const websiteId = auth.website.id;
        if (action === 'save_page') {
            const { id, title, slug, content, puck_data, meta_title, meta_description, is_published, is_homepage } = body;
            if (!title) {
                return NextResponse.json({ success: false, error: 'Page title is required' }, { status: 400 });
            }
            const pageSlug = slug ? slugify(slug) : slugify(title);
            const activeThemeRes = await queryDb(`SELECT id FROM custom_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1`, [websiteId]);
            const activeThemeId = activeThemeRes.rows[0]?.id;
            if (!activeThemeId) {
                return NextResponse.json({ success: false, error: 'No custom theme extracted for this website yet' }, { status: 400 });
            }
            const payloadJson = JSON.stringify(puck_data || { root: { props: { title } }, content: Array.isArray(content) ? content : [], zones: {} });
            if (id) {
                const updateRes = await queryDb(
                    `UPDATE custom_pages
                     SET title = $1, slug = $2, puck_data = $3::jsonb, meta_title = $4, meta_description = $5,
                         is_published = $6, is_homepage = $7, updated_at = CURRENT_TIMESTAMP
                     WHERE id = $8 AND website_id = $9
                     RETURNING *`,
                    [title, pageSlug, payloadJson, meta_title || null, meta_description || null, Boolean(is_published), Boolean(is_homepage), id, websiteId]
                );
                await invalidateWebsiteThemeAndPagesCache(websiteId, pageSlug).catch(() => {});
                return NextResponse.json({ success: true, message: 'Page updated successfully', page: updateRes.rows[0] });
            } else {
                const insertRes = await queryDb(
                    `INSERT INTO custom_pages (website_id, custom_theme_id, title, slug, puck_data, meta_title, meta_description, is_published, is_homepage)
                     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)
                     RETURNING *`,
                    [websiteId, activeThemeId, title, pageSlug, payloadJson, meta_title || null, meta_description || null, Boolean(is_published), Boolean(is_homepage)]
                );
                await invalidateWebsiteThemeAndPagesCache(websiteId, pageSlug).catch(() => {});
                return NextResponse.json({ success: true, message: 'Page created successfully', page: insertRes.rows[0] });
            }
        }
        if (action === 'update_theme') {
            const { design_tokens, navbar_data, sidebar_data, footer_data, card_styles, announcement_card, custom_css } = body;
            const res = await queryDb(
                `UPDATE custom_themes
                 SET design_tokens = COALESCE($1::jsonb, design_tokens),
                     navbar_data = COALESCE($2::jsonb, navbar_data),
                     sidebar_data = COALESCE($3::jsonb, sidebar_data),
                     footer_data = COALESCE($4::jsonb, footer_data),
                     card_styles = COALESCE($5::jsonb, card_styles),
                     announcement_card = COALESCE($6::jsonb, announcement_card),
                     custom_css = COALESCE($7, custom_css),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE website_id = $8 AND is_active = TRUE
                 RETURNING *`,
                [
                    design_tokens ? JSON.stringify(design_tokens) : null,
                    navbar_data ? JSON.stringify(navbar_data) : null,
                    sidebar_data ? JSON.stringify(sidebar_data) : null,
                    footer_data ? JSON.stringify(footer_data) : null,
                    card_styles ? JSON.stringify(card_styles) : null,
                    announcement_card ? JSON.stringify(announcement_card) : null,
                    custom_css ?? null,
                    websiteId,
                ]
            );
            const activeRow = res.rows[0] || null;
            const ctId = activeRow?.id || null;
            const srcId = activeRow?.theme_id || null;
            if (design_tokens || custom_css !== undefined) {
                await queryDb(
                    `INSERT INTO website_theme_styles (website_id, custom_theme_id, source_theme_id, design_tokens, custom_css)
                     VALUES ($1, $2, $3, $4::jsonb, $5)
                     ON CONFLICT (website_id) DO UPDATE SET
                       design_tokens = COALESCE($4::jsonb, website_theme_styles.design_tokens),
                       custom_css = COALESCE($5, website_theme_styles.custom_css),
                       updated_at = CURRENT_TIMESTAMP`,
                    [websiteId, ctId, srcId, design_tokens ? JSON.stringify(design_tokens) : JSON.stringify(activeRow?.design_tokens || {}), custom_css ?? activeRow?.custom_css ?? '']
                );
            }
            if (navbar_data) {
                await queryDb(
                    `INSERT INTO website_theme_navbars (website_id, custom_theme_id, source_theme_id, navbar_data)
                     VALUES ($1, $2, $3, $4::jsonb)
                     ON CONFLICT (website_id) DO UPDATE SET navbar_data = EXCLUDED.navbar_data, updated_at = CURRENT_TIMESTAMP`,
                    [websiteId, ctId, srcId, JSON.stringify(navbar_data)]
                );
            }
            if (sidebar_data) {
                await queryDb(
                    `INSERT INTO website_theme_sidebars (website_id, custom_theme_id, source_theme_id, sidebar_data)
                     VALUES ($1, $2, $3, $4::jsonb)
                     ON CONFLICT (website_id) DO UPDATE SET sidebar_data = EXCLUDED.sidebar_data, updated_at = CURRENT_TIMESTAMP`,
                    [websiteId, ctId, srcId, JSON.stringify(sidebar_data)]
                );
            }
            if (footer_data) {
                await queryDb(
                    `INSERT INTO website_theme_footers (website_id, custom_theme_id, source_theme_id, footer_data)
                     VALUES ($1, $2, $3, $4::jsonb)
                     ON CONFLICT (website_id) DO UPDATE SET footer_data = EXCLUDED.footer_data, updated_at = CURRENT_TIMESTAMP`,
                    [websiteId, ctId, srcId, JSON.stringify(footer_data)]
                );
            }
            if (card_styles) {
                await queryDb(
                    `INSERT INTO website_theme_cards (website_id, custom_theme_id, source_theme_id, card_styles)
                     VALUES ($1, $2, $3, $4::jsonb)
                     ON CONFLICT (website_id) DO UPDATE SET card_styles = EXCLUDED.card_styles, updated_at = CURRENT_TIMESTAMP`,
                    [websiteId, ctId, srcId, JSON.stringify(card_styles)]
                );
            }
            if (announcement_card) {
                await queryDb(
                    `INSERT INTO website_theme_announcement_cards (website_id, custom_theme_id, source_theme_id, announcement_card)
                     VALUES ($1, $2, $3, $4::jsonb)
                     ON CONFLICT (website_id) DO UPDATE SET announcement_card = EXCLUDED.announcement_card, updated_at = CURRENT_TIMESTAMP`,
                    [websiteId, ctId, srcId, JSON.stringify(announcement_card)]
                );
            }
            await invalidateWebsiteThemeAndPagesCache(websiteId).catch(() => {});
            return NextResponse.json({ success: true, message: 'Theme updated successfully', theme: activeRow });
        }
        return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in page-builder POST:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const pageId = searchParams.get('page_id');
        const websiteId = auth.website.id;
        if (pageId) {
            await queryDb(`DELETE FROM custom_pages WHERE id = $1 AND website_id = $2`, [pageId, websiteId]);
            return NextResponse.json({ success: true, message: 'Page deleted successfully' });
        }
        return NextResponse.json({ success: false, error: 'Target ID not provided' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in page-builder DELETE:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
