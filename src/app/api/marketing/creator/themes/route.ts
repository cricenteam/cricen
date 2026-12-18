import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    applyCreatorThemeToWebsite,
    deleteCreatorTheme,
    detachWebsiteTheme,
    extractDeveloperThemeForCreator,
    listCreatorThemes,
    listPublishedThemesForCreator,
} from 'src/lib/themes/themeService';

export async function GET(request: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Creator login required' }, { status: 401 });
        }

        const [publishedThemes, myThemes, websitesRes] = await Promise.all([
            listPublishedThemesForCreator(),
            listCreatorThemes(Number(creator.id)),
            queryDb(
                `SELECT id, name, slug, theme_id, active_custom_theme_id, primary_color, secondary_color, status
                 FROM websites
                 WHERE creator_id = $1
                 ORDER BY id ASC`,
                [creator.id]
            ),
        ]);

        return NextResponse.json({
            success: true,
            publishedThemes,
            myThemes,
            websites: websitesRes.rows || [],
        });
    } catch (error: any) {
        console.error('Creator themes GET error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch creator themes' }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Creator login required' }, { status: 401 });
        }
        const body = await request.json();
        const sourceThemeId = Number(body.source_theme_id || body.theme_id);
        if (!sourceThemeId) {
            return NextResponse.json({ success: false, error: 'source_theme_id is required' }, { status: 400 });
        }
        const websiteId = body.website_id ? Number(body.website_id) : null;
        const extracted = await extractDeveloperThemeForCreator({
            creatorId: Number(creator.id),
            sourceThemeId,
            websiteId,
            customName: body.name,
            applyImmediately: Boolean(websiteId && body.apply_immediately),
        });
        if (websiteId && body.apply_immediately && body.sync_website_colors && extracted?.design_tokens) {
            const pCol = extracted.design_tokens.primaryColor;
            const sCol = extracted.design_tokens.secondaryColor;
            if (pCol || sCol) {
                await queryDb(
                    `UPDATE websites
                     SET primary_color = COALESCE($1, primary_color),
                         secondary_color = COALESCE($2, secondary_color),
                         updated_at = CURRENT_TIMESTAMP
                     WHERE id = $3 AND creator_id = $4`,
                    [pCol || null, sCol || null, websiteId, Number(creator.id)]
                ).catch(() => {});
            }
        }
        return NextResponse.json({ success: true, theme: extracted }, { status: 201 });
    } catch (error: any) {
        console.error('Creator themes POST (extract) error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to extract theme' }, { status: 500 });
    }
}

export async function PATCH(request: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const body = await request.json();
        const action = body.action || 'apply_to_website';

        if (action === 'detach_from_website') {
            const websiteId = Number(body.website_id);
            if (!websiteId) {
                return NextResponse.json({ success: false, error: 'website_id is required' }, { status: 400 });
            }
            await detachWebsiteTheme(Number(creator.id), websiteId);
            return NextResponse.json({ success: true, website_id: websiteId });
        }

        const creatorThemeId = Number(body.creator_theme_id || body.id);
        const websiteId = Number(body.website_id);
        if (!creatorThemeId || !websiteId) {
            return NextResponse.json({ success: false, error: 'creator_theme_id and website_id are required' }, { status: 400 });
        }
        const applied = await applyCreatorThemeToWebsite({
            creatorId: Number(creator.id),
            creatorThemeId,
            websiteId,
        });
        return NextResponse.json({ success: true, theme: applied });
    } catch (error: any) {
        console.error('Creator themes PATCH error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to apply theme' }, { status: 500 });
    }
}

export async function DELETE(request: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        const creatorThemeId = Number(searchParams.get('id'));
        if (!creatorThemeId) {
            return NextResponse.json({ success: false, error: 'Theme id is required' }, { status: 400 });
        }
        const ok = await deleteCreatorTheme(creatorThemeId, Number(creator.id));
        if (!ok) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, id: creatorThemeId });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete creator theme' }, { status: 500 });
    }
}
