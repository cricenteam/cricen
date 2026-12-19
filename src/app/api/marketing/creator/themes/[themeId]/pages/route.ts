import { NextResponse } from 'next/server';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    deleteCreatorThemePage,
    getCreatorThemeWithPages,
    seedMissingCreatorThemePages,
    upsertCreatorThemePage,
} from 'src/lib/themes/themeService';
import { ThemePageSaveSchema, sanitizePuckDataUrls } from 'src/lib/themes/validation';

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
        console.error('Creator theme pages GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch pages' }, { status: 500 });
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
        const rawBody = await request.json().catch(() => null);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'themeId is required' }, { status: 400 });
        }
        if (rawBody?.action === 'seed_home_pages') {
            const added = await seedMissingCreatorThemePages(themeId, Number(creator.id));
            const updated = await getCreatorThemeWithPages(themeId, Number(creator.id));
            return NextResponse.json({ success: true, added, pages: updated?.pages || [] });
        }
        const parsed = ThemePageSaveSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid page payload' },
                { status: 400 }
            );
        }
        const body = parsed.data;
        const parsedPuck = typeof body.puck_data === 'string' ? JSON.parse(body.puck_data) : body.puck_data;
        const page = await upsertCreatorThemePage(themeId, Number(creator.id), {
            ...body,
            is_homepage: body.is_homepage ?? body.is_home,
            meta_description: body.meta_description ?? body.description,
            sort_order: body.sort_order ?? body.display_order,
            puck_data: parsedPuck ? sanitizePuckDataUrls(parsedPuck) : undefined,
        });
        return NextResponse.json({ success: true, page });
    } catch (error: any) {
        console.error('Creator theme pages POST error:', error);
        return NextResponse.json({ success: false, error: 'Failed to save creator theme page' }, { status: 500 });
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
        if (!Number.isInteger(themeId) || themeId <= 0 || !Number.isInteger(pageId) || pageId <= 0) {
            return NextResponse.json({ success: false, error: 'themeId and pageId are required' }, { status: 400 });
        }
        const deleted = await deleteCreatorThemePage(themeId, Number(creator.id), pageId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Page not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, pageId });
    } catch (error: any) {
        console.error('Creator theme pages DELETE error:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete page' }, { status: 500 });
    }
}
