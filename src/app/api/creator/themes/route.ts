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
import { CreatorThemeExtractSchema, CreatorThemePatchSchema } from 'src/lib/themes/validation';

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
            themes: publishedThemes,
            publishedThemes,
            myThemes,
            websites: websitesRes.rows || [],
        });
    } catch (error: any) {
        console.error('Creator themes GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch creator themes' }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Creator login required' }, { status: 401 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = CreatorThemeExtractSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid extraction request' },
                { status: 400 }
            );
        }
        const body = parsed.data;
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
            preserveContent: Boolean(body.preserve_content),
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
        const safeErr =
            error?.message === 'Published website theme not found' ||
            error?.message === 'Website not owned by creator' ||
            error?.message?.includes('required')
                ? error.message
                : 'Failed to extract theme';
        return NextResponse.json({ success: false, error: safeErr }, { status: error?.message === 'Website not owned by creator' ? 403 : 500 });
    }
}

export async function PATCH(request: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = CreatorThemePatchSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid theme action payload' },
                { status: 400 }
            );
        }
        const body = parsed.data;
        const websiteId = Number(body.website_id);

        if (body.action === 'detach_from_website') {
            await detachWebsiteTheme(Number(creator.id), websiteId);
            return NextResponse.json({ success: true, website_id: websiteId });
        }

        const creatorThemeId = Number(body.creator_theme_id || body.theme_id);
        if (!creatorThemeId) {
            return NextResponse.json({ success: false, error: 'creator_theme_id and website_id are required' }, { status: 400 });
        }
        const applied = await applyCreatorThemeToWebsite({
            creatorId: Number(creator.id),
            creatorThemeId,
            websiteId,
            preserveContent: Boolean(body.preserve_content),
        });
        return NextResponse.json({ success: true, theme: applied });
    } catch (error: any) {
        console.error('Creator themes PATCH error:', error);
        const safeErr =
            error?.message === 'Custom theme not found' ||
            error?.message === 'Website not owned by creator'
                ? error.message
                : 'Failed to apply theme';
        return NextResponse.json({ success: false, error: safeErr }, { status: error?.message === 'Website not owned by creator' ? 403 : 500 });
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
        if (!Number.isInteger(creatorThemeId) || creatorThemeId <= 0) {
            return NextResponse.json({ success: false, error: 'Theme id is required' }, { status: 400 });
        }
        const ok = await deleteCreatorTheme(creatorThemeId, Number(creator.id));
        if (!ok) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, id: creatorThemeId });
    } catch (error: any) {
        console.error('Creator themes DELETE error:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete creator theme' }, { status: 500 });
    }
}
