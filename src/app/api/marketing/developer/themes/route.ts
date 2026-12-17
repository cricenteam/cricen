import { NextResponse } from 'next/server';
import { uploadImage } from 'src/lib/database/cloudinary';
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
                preview_image: formData.get('preview_image'),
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

        let imageUrl = String(body.image || body.preview_image || '').trim();
        let imageId = String(body.image_id || '').trim();

        const rawBase64 = typeof body.imageFile === 'string' && body.imageFile.startsWith('data:image/')
            ? body.imageFile
            : (imageUrl.startsWith('data:image/') ? imageUrl : null);

        if (uploadedFile || rawBase64) {
            const up = await uploadImage(uploadedFile || rawBase64, 'saas/themes', { resource_type: 'image' });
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
            preview_image: imageUrl,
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
