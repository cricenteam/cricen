import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    deleteDeveloperThemePage,
    getDeveloperThemeWithPages,
    seedMissingDeveloperThemePages,
    upsertDeveloperThemePage,
} from 'src/lib/themes/themeService';
import { ThemePageSaveSchema, sanitizePuckDataUrls } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        const theme = await getDeveloperThemeWithPages(themeId);
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, pages: theme.pages || [] });
    } catch (error: any) {
        console.error('Developer theme pages GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to list pages' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        const rawBody = await request.json().catch(() => null);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'themeId is required' }, { status: 400 });
        }
        if (rawBody?.action === 'seed_home_pages') {
            const added = await seedMissingDeveloperThemePages(themeId);
            const updated = await getDeveloperThemeWithPages(themeId);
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
        const page = await upsertDeveloperThemePage(themeId, {
            ...body,
            is_homepage: body.is_homepage ?? body.is_home,
            meta_description: body.meta_description ?? body.description,
            sort_order: body.sort_order ?? body.display_order,
            puck_data: parsedPuck ? sanitizePuckDataUrls(parsedPuck) : undefined,
        });
        return NextResponse.json({ success: true, page });
    } catch (error: any) {
        console.error('Developer theme pages POST error:', error);
        return NextResponse.json({ success: false, error: 'Failed to save theme page' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        const { searchParams } = new URL(request.url);
        const pageId = Number(searchParams.get('pageId') || searchParams.get('id'));
        if (!Number.isInteger(themeId) || themeId <= 0 || !Number.isInteger(pageId) || pageId <= 0) {
            return NextResponse.json({ success: false, error: 'themeId and pageId are required' }, { status: 400 });
        }
        const deleted = await deleteDeveloperThemePage(themeId, pageId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Page not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, pageId });
    } catch (error: any) {
        console.error('Developer theme pages DELETE error:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete page' }, { status: 500 });
    }
}
