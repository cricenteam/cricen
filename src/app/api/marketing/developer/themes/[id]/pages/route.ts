import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    deleteDeveloperThemePage,
    getDeveloperThemeWithPages,
    seedMissingDeveloperThemePages,
    upsertDeveloperThemePage,
} from 'src/lib/themes/themeService';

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
        return NextResponse.json({ success: false, error: error.message || 'Failed to list pages' }, { status: 500 });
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
        const body = await request.json();
        if (!themeId) {
            return NextResponse.json({ success: false, error: 'themeId is required' }, { status: 400 });
        }
        if (body.action === 'seed_home_pages') {
            const added = await seedMissingDeveloperThemePages(themeId);
            const updated = await getDeveloperThemeWithPages(themeId);
            return NextResponse.json({ success: true, added, pages: updated?.pages || [] });
        }
        if (!body.title) {
            return NextResponse.json({ success: false, error: 'title is required' }, { status: 400 });
        }
        const page = await upsertDeveloperThemePage(themeId, body);
        return NextResponse.json({ success: true, page });
    } catch (error: any) {
        console.error('Developer theme pages POST error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to save theme page' }, { status: 500 });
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
        if (!themeId || !pageId) {
            return NextResponse.json({ success: false, error: 'themeId and pageId are required' }, { status: 400 });
        }
        const deleted = await deleteDeveloperThemePage(themeId, pageId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Page not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, pageId });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete page' }, { status: 500 });
    }
}
