import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { uploadImage } from 'src/lib/database/cloudinary';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    deleteDeveloperTheme,
    getDeveloperThemeWithPages,
    updateDeveloperTheme,
} from 'src/lib/themes/themeService';

export async function GET(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        if (!themeId) {
            return NextResponse.json({ success: false, error: 'Invalid theme id' }, { status: 400 });
        }
        const theme = await getDeveloperThemeWithPages(themeId);
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        let websites: any[] = [];
        try {
            const wRes = await queryDb(
                `SELECT w.id, w.name, w.slug,
                        COALESCE(
                            (SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1),
                            w.slug
                        ) AS domain
                 FROM websites w
                 ORDER BY w.updated_at DESC, w.id DESC LIMIT 25`
            );
            websites = wRes.rows || [];
        } catch {
            websites = [];
        }
        return NextResponse.json({ success: true, theme, websites });
    } catch (error: any) {
        console.error('Developer theme GET error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch theme' }, { status: 500 });
    }
}

export async function PATCH(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        if (!themeId) {
            return NextResponse.json({ success: false, error: 'Invalid theme id' }, { status: 400 });
        }
        const body = await request.json();
        let nextImage = body.image !== undefined ? body.image : body.preview_image;
        let nextImageId = body.image_id;

        if (typeof body.imageFile === 'string' && body.imageFile.startsWith('data:image/')) {
            const up = await uploadImage(body.imageFile, 'saas/themes', { resource_type: 'image' });
            nextImage = up?.secure_url || up?.url || nextImage;
            nextImageId = up?.publicId || up?.id || nextImageId;
        }

        const theme = await updateDeveloperTheme(themeId, {
            name: body.name,
            category: body.category,
            description: body.description,
            image: nextImage,
            image_id: nextImageId,
            preview_image: nextImage,
            status: body.status,
            is_published: body.is_published,
            is_active: body.is_active,
            is_featured: body.is_featured,
            is_default: body.is_default,
            design_tokens: body.design_tokens,
            navbar_data: body.navbar_data,
            footer_data: body.footer_data,
            sidebar_data: body.sidebar_data,
            card_styles: body.card_styles,
            developerId: auth.user?.id || null,
        });
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, theme });
    } catch (error: any) {
        console.error('Developer theme PATCH error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to update theme' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        if (!themeId) {
            return NextResponse.json({ success: false, error: 'Invalid theme id' }, { status: 400 });
        }
        const ok = await deleteDeveloperTheme(themeId);
        if (!ok) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, id: themeId });
    } catch (error: any) {
        console.error('Developer theme DELETE error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete theme' }, { status: 500 });
    }
}
