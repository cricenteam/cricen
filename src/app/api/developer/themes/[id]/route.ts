import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { uploadImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    deleteDeveloperTheme,
    getDeveloperThemeWithPages,
    updateDeveloperTheme,
} from 'src/lib/themes/themeService';
import { ThemeUpdateSchema, sanitizePuckDataUrls } from 'src/lib/themes/validation';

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
        return NextResponse.json({ success: false, error: 'Failed to fetch theme' }, { status: 500 });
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
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Invalid theme id' }, { status: 400 });
        }
        let rawBody: any = null;
        let uploadedFile: any = null;
        const contentType = String(request.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('multipart/form-data')) {
            const fd = await request.formData();
            rawBody = {};
            for (const [k, v] of fd.entries()) {
                if (v && typeof v !== 'string' && typeof (v as any).arrayBuffer === 'function') {
                    if (k === 'file' || k === 'cover' || k === 'imageFile') uploadedFile = v;
                } else {
                    rawBody[k] = v;
                }
            }
            for (const boolKey of ['is_published', 'is_active', 'is_featured', 'is_default'] as const) {
                if (rawBody[boolKey] !== undefined) {
                    rawBody[boolKey] = rawBody[boolKey] === true || String(rawBody[boolKey]).toLowerCase() === 'true';
                }
            }
            for (const nullKey of ['image', 'image_id', 'description'] as const) {
                if (rawBody[nullKey] === '' || rawBody[nullKey] === 'null') {
                    rawBody[nullKey] = null;
                }
            }
        } else {
            rawBody = await request.json().catch(() => null);
        }

        const parsed = ThemeUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid theme payload' },
                { status: 400 }
            );
        }
        const body = parsed.data;
        let nextImage = body.image;
        let nextImageId = body.image_id;

        if (uploadedFile) {
            const up = await uploadImage(uploadedFile, CLOUDINARY_FOLDERS.platform.themeImages, { resource_type: 'image' });
            nextImage = up?.secure_url || up?.url || nextImage;
            nextImageId = up?.publicId || up?.id || nextImageId;
        } else if (typeof body.imageFile === 'string' && body.imageFile.startsWith('data:image/')) {
            const up = await uploadImage(body.imageFile, CLOUDINARY_FOLDERS.platform.themeImages, { resource_type: 'image' });
            nextImage = up?.secure_url || up?.url || nextImage;
            nextImageId = up?.publicId || up?.id || nextImageId;
        }

        const theme = await updateDeveloperTheme(themeId, {
            name: body.name,
            slug: body.slug,
            category: body.category,
            description: body.description !== undefined ? body.description : undefined,
            image: nextImage,
            image_id: nextImageId,
            status: body.status,
            is_published: body.is_published,
            is_active: body.is_active,
            is_featured: body.is_featured,
            is_default: body.is_default,
            design_tokens: body.design_tokens ? sanitizePuckDataUrls(body.design_tokens) : undefined,
            navbar_data: body.navbar_data ? sanitizePuckDataUrls(body.navbar_data) : undefined,
            footer_data: body.footer_data ? sanitizePuckDataUrls(body.footer_data) : undefined,
            sidebar_data: body.sidebar_data ? sanitizePuckDataUrls(body.sidebar_data) : undefined,
            card_styles: body.card_styles ? sanitizePuckDataUrls(body.card_styles) : undefined,
            announcement_card: body.announcement_card ? sanitizePuckDataUrls(body.announcement_card) : undefined,
            developerId: auth.user?.id || null,
        });
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, theme });
    } catch (error: any) {
        console.error('Developer theme PATCH error:', error);
        if (error?.statusCode === 409) {
            return NextResponse.json({ success: false, error: error.message }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: 'Failed to update theme' }, { status: 500 });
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
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Invalid theme id' }, { status: 400 });
        }
        const ok = await deleteDeveloperTheme(themeId);
        if (!ok) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, id: themeId });
    } catch (error: any) {
        console.error('Developer theme DELETE error:', error);
        const msg = error?.message?.includes('Cannot delete the default theme')
            ? error.message
            : 'Failed to delete theme';
        return NextResponse.json({ success: false, error: msg }, { status: 500 });
    }
}
