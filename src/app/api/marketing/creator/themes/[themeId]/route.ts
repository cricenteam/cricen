import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    deleteCreatorTheme,
    getCreatorThemeWithPages,
    updateCreatorTheme,
} from 'src/lib/themes/themeService';

export async function GET(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const [theme, websitesRes] = await Promise.all([
            getCreatorThemeWithPages(themeId, Number(creator.id)),
            queryDb(`SELECT id, name, slug, primary_color, secondary_color FROM websites WHERE creator_id = $1 ORDER BY id ASC`, [creator.id]),
        ]);
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            theme,
            websites: websitesRes.rows || [],
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch creator theme' }, { status: 500 });
    }
}

export async function PATCH(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const body = await request.json();
        const theme = await updateCreatorTheme(themeId, Number(creator.id), {
            name: body.name,
            category: body.category,
            description: body.description,
            website_id: body.website_id !== undefined ? (body.website_id ? Number(body.website_id) : null) : undefined,
            design_tokens: body.design_tokens,
            navbar_data: body.navbar_data,
            footer_data: body.footer_data,
            sidebar_data: body.sidebar_data,
            card_styles: body.card_styles,
        });
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, theme });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to update creator theme' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const ok = await deleteCreatorTheme(themeId, Number(creator.id));
        if (!ok) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, id: themeId });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete creator theme' }, { status: 500 });
    }
}
