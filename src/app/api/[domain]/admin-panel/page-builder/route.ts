import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getAdminSession } from 'src/lib/middleware/admin';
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
        const activeThemeRes = await queryDb(`SELECT * FROM custom_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1`, [websiteId]);
        const activeTheme = activeThemeRes.rows[0] || null;
        const pagesRes = activeTheme
            ? await queryDb(`SELECT * FROM custom_pages WHERE website_id = $1 AND custom_theme_id = $2 ORDER BY is_homepage DESC, updated_at DESC`, [websiteId, activeTheme.id])
            : { rows: [] };
        const mediaRes = await queryDb(`SELECT * FROM website_media_files WHERE website_id = $1 ORDER BY created_at DESC LIMIT 50`, [websiteId]);
        return NextResponse.json({
            success: true,
            pages: pagesRes.rows || [],
            theme: activeTheme,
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
                return NextResponse.json({ success: true, message: 'Page updated successfully', page: updateRes.rows[0] });
            } else {
                const insertRes = await queryDb(
                    `INSERT INTO custom_pages (website_id, custom_theme_id, title, slug, puck_data, meta_title, meta_description, is_published, is_homepage)
                     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)
                     RETURNING *`,
                    [websiteId, activeThemeId, title, pageSlug, payloadJson, meta_title || null, meta_description || null, Boolean(is_published), Boolean(is_homepage)]
                );
                return NextResponse.json({ success: true, message: 'Page created successfully', page: insertRes.rows[0] });
            }
        }
        if (action === 'update_theme') {
            const { design_tokens, navbar_data, sidebar_data, footer_data, card_styles, custom_css } = body;
            const res = await queryDb(
                `UPDATE custom_themes
                 SET design_tokens = COALESCE($1::jsonb, design_tokens),
                     navbar_data = COALESCE($2::jsonb, navbar_data),
                     sidebar_data = COALESCE($3::jsonb, sidebar_data),
                     footer_data = COALESCE($4::jsonb, footer_data),
                     card_styles = COALESCE($5::jsonb, card_styles),
                     custom_css = COALESCE($6, custom_css),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE website_id = $7 AND is_active = TRUE
                 RETURNING *`,
                [
                    design_tokens ? JSON.stringify(design_tokens) : null,
                    navbar_data ? JSON.stringify(navbar_data) : null,
                    sidebar_data ? JSON.stringify(sidebar_data) : null,
                    footer_data ? JSON.stringify(footer_data) : null,
                    card_styles ? JSON.stringify(card_styles) : null,
                    custom_css ?? null,
                    websiteId,
                ]
            );
            return NextResponse.json({ success: true, message: 'Theme updated successfully', theme: res.rows[0] });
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
