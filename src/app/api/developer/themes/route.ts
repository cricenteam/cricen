import { NextResponse } from 'next/server';
import { uploadImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    createDeveloperTheme,
    deleteDeveloperTheme,
    listDeveloperThemes,
    updateDeveloperTheme,
} from 'src/lib/themes/themeService';
import { ThemeUpdateSchema, sanitizePuckDataUrls } from 'src/lib/themes/validation';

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
        const contentType = String(request.headers.get('content-type') || '').toLowerCase();
        let body: any = {};
        let uploadedFile: any = null;

        if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            body = {
                name: formData.get('name'),
                slug: formData.get('slug'),
                category: formData.get('category'),
                description: formData.get('description'),
                starterKey: formData.get('starterKey'),
                image: formData.get('image'),
                image_id: formData.get('image_id'),
                cover_image: formData.get('cover_image'),
            };
            const maybeFile = formData.get('file') || formData.get('cover') || formData.get('imageFile');
            if (maybeFile && typeof maybeFile !== 'string' && typeof maybeFile.arrayBuffer === 'function') {
                uploadedFile = maybeFile;
            }
        } else {
            body = await request.json();
        }

        const name = String(body.name || '').trim();
        if (!name) {
            return NextResponse.json({ success: false, error: 'Theme name is required' }, { status: 400 });
        }

        let imageUrl = String(body.image || body.cover_image || '').trim();
        let imageId = String(body.image_id || '').trim();

        const rawBase64 = typeof body.imageFile === 'string' && body.imageFile.startsWith('data:image/')
            ? body.imageFile
            : (imageUrl.startsWith('data:image/') ? imageUrl : null);

        if (uploadedFile || rawBase64) {
            const up = await uploadImage(uploadedFile || rawBase64, CLOUDINARY_FOLDERS.platform.themeImages, { resource_type: 'image' });
            imageUrl = up?.secure_url || up?.url || '';
            imageId = up?.publicId || up?.id || '';
        }

        if (!imageUrl || !imageId) {
            return NextResponse.json(
                { success: false, error: 'Cover image and Cloudinary image_id are required to create a theme.' },
                { status: 400 }
            );
        }

        const created = await createDeveloperTheme({
            name,
            slug: body.slug ? String(body.slug) : undefined,
            category: body.category ? String(body.category) : undefined,
            description: body.description ? String(body.description) : undefined,
            image: imageUrl,
            image_id: imageId,
            announcement_card: body.announcement_card && typeof body.announcement_card === 'object' ? body.announcement_card : undefined,
            starterKey: body.starterKey ? String(body.starterKey) : undefined,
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
        const rawBody = await request.json().catch(() => null);
        const id = Number(rawBody?.id);
        if (!Number.isInteger(id) || id <= 0) {
            return NextResponse.json({ success: false, error: 'Theme id is required' }, { status: 400 });
        }
        const parsed = ThemeUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid theme update payload' },
                { status: 400 }
            );
        }
        const body = parsed.data;
        const updated = await updateDeveloperTheme(id, {
            ...body,
            design_tokens: body.design_tokens ? sanitizePuckDataUrls(body.design_tokens) : undefined,
            navbar_data: body.navbar_data ? sanitizePuckDataUrls(body.navbar_data) : undefined,
            footer_data: body.footer_data ? sanitizePuckDataUrls(body.footer_data) : undefined,
            sidebar_data: body.sidebar_data ? sanitizePuckDataUrls(body.sidebar_data) : undefined,
            card_styles: body.card_styles ? sanitizePuckDataUrls(body.card_styles) : undefined,
            developerId: auth.user?.id || null,
        });
        if (!updated) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, theme: updated });
    } catch (error: any) {
        console.error('Developer themes PATCH error:', error);
        return NextResponse.json({ success: false, error: 'Failed to update theme' }, { status: 500 });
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
