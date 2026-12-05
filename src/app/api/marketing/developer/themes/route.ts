import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    createDeveloperTheme,
    deleteDeveloperTheme,
    listDeveloperThemes,
    updateDeveloperTheme,
} from 'src/lib/themes/themeService';

export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const { searchParams } = new URL(request.url);
        const status = searchParams.get('status') || 'ALL';
        const search = searchParams.get('search') || '';
        const themes = await listDeveloperThemes({ status, search });
        return NextResponse.json({
            success: true,
            themes,
            total: themes.length,
        });
    } catch (error: any) {
        console.error('Developer themes GET error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to load themes' }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const name = (body.name || '').trim();
        if (!name) {
            return NextResponse.json({ success: false, error: 'Theme name is required' }, { status: 400 });
        }
        const created = await createDeveloperTheme({
            name,
            slug: body.slug,
            category: body.category,
            description: body.description,
            preview_image: body.preview_image,
            starterKey: body.starterKey,
            developerId: auth.user?.id || null,
        });
        return NextResponse.json({ success: true, theme: created }, { status: 201 });
    } catch (error: any) {
        console.error('Developer themes POST error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to create theme' }, { status: 500 });
    }
}

export async function PATCH(request: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const id = Number(body.id);
        if (!id) {
            return NextResponse.json({ success: false, error: 'Theme id is required' }, { status: 400 });
        }
        const updated = await updateDeveloperTheme(id, {
            ...body,
            developerId: auth.user?.id || null,
        });
        if (!updated) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, theme: updated });
    } catch (error: any) {
        console.error('Developer themes PATCH error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to update theme' }, { status: 500 });
    }
}

export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        let id = Number(searchParams.get('id'));
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = Number(body.id);
        }
        if (!id) {
            return NextResponse.json({ success: false, error: 'Theme id is required' }, { status: 400 });
        }
        const deleted = await deleteDeveloperTheme(id);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, id });
    } catch (error: any) {
        console.error('Developer themes DELETE error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete theme' }, { status: 500 });
    }
}
