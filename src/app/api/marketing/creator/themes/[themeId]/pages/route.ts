import { NextResponse } from 'next/server';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    deleteCreatorThemePage,
    getCreatorThemeWithPages,
    seedMissingCreatorThemePages,
    upsertCreatorThemePage,
} from 'src/lib/themes/themeService';

export async function GET(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const theme = await getCreatorThemeWithPages(themeId, Number(creator.id));
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, pages: theme.pages || [] });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch pages' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const body = await request.json();
        if (!themeId) {
            return NextResponse.json({ success: false, error: 'themeId is required' }, { status: 400 });
        }
        if (body.action === 'seed_home_pages') {
            const added = await seedMissingCreatorThemePages(themeId, Number(creator.id));
            const updated = await getCreatorThemeWithPages(themeId, Number(creator.id));
            return NextResponse.json({ success: true, added, pages: updated?.pages || [] });
        }
        if (!body.title) {
            return NextResponse.json({ success: false, error: 'title is required' }, { status: 400 });
        }
        const page = await upsertCreatorThemePage(themeId, Number(creator.id), body);
        return NextResponse.json({ success: true, page });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to save creator theme page' }, { status: 500 });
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
        const { searchParams } = new URL(request.url);
        const pageId = Number(searchParams.get('pageId') || searchParams.get('id'));
        if (!themeId || !pageId) {
            return NextResponse.json({ success: false, error: 'themeId and pageId are required' }, { status: 400 });
        }
        const deleted = await deleteCreatorThemePage(themeId, Number(creator.id), pageId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Page not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, pageId });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete page' }, { status: 500 });
    }
}
