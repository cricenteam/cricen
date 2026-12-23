import { NextResponse } from 'next/server';
import { deleteImage, uploadImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { hasModulePermission } from 'src/lib/middleware/developer';

const ALLOWED_IMAGE_MIME = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/avif',
]);
const MAX_COVER_BYTES = 5 * 1024 * 1024;

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'create');
        if (!auth.success) {
            const editAuth = await hasModulePermission(request, 'themes', 'edit');
            if (!editAuth.success) {
                return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
            }
        }

        const contentType = String(request.headers.get('content-type') || '').toLowerCase();
        let fileInput: any = null;
        let oldImageId = '';

        if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            const file = formData.get('file') || formData.get('image');
            oldImageId = String(formData.get('old_image_id') || '').trim();
            if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
                return NextResponse.json({ success: false, error: 'Image file is required' }, { status: 400 });
            }
            const mime = String(file.type || '').toLowerCase();
            if (!ALLOWED_IMAGE_MIME.has(mime)) {
                return NextResponse.json({ success: false, error: 'Unsupported image format. Use PNG, JPG, WEBP, GIF, or AVIF.' }, { status: 400 });
            }
            if (Number(file.size || 0) > MAX_COVER_BYTES) {
                return NextResponse.json({ success: false, error: 'Cover image must be 5MB or smaller.' }, { status: 400 });
            }
            fileInput = file;
        } else {
            const body = await request.json().catch(() => ({}));
            const rawImage = String(body.image || body.file || body.data || '').trim();
            oldImageId = String(body.old_image_id || '').trim();
            if (!rawImage || !rawImage.startsWith('data:image/')) {
                return NextResponse.json({ success: false, error: 'Valid image file or data URI is required' }, { status: 400 });
            }
            const mimeMatch = rawImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
            if (!mimeMatch || !ALLOWED_IMAGE_MIME.has(mimeMatch[1].toLowerCase())) {
                return NextResponse.json({ success: false, error: 'Unsupported image format. Use PNG, JPG, WEBP, GIF, or AVIF.' }, { status: 400 });
            }
            const approxBytes = Math.ceil((rawImage.length - rawImage.indexOf(',') - 1) * 0.75);
            if (approxBytes > MAX_COVER_BYTES) {
                return NextResponse.json({ success: false, error: 'Cover image must be 5MB or smaller.' }, { status: 400 });
            }
            fileInput = rawImage;
        }

        const uploaded = await uploadImage(fileInput, CLOUDINARY_FOLDERS.platform.themeImages, { resource_type: 'image' });
        const imageUrl = uploaded?.secure_url || uploaded?.url || '';
        const imageId = uploaded?.publicId || uploaded?.id || '';

        if (!imageUrl || !imageId) {
            return NextResponse.json({ success: false, error: 'Cloudinary did not return an image URL and ID' }, { status: 500 });
        }

        if (oldImageId && oldImageId !== imageId) {
            await deleteImage(oldImageId).catch(() => {});
        }

        return NextResponse.json({
            success: true,
            image: imageUrl,
            image_id: imageId,
            url: imageUrl,
            publicId: imageId,
        });
    } catch (error: any) {
        console.error('Developer theme cover upload error:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to upload theme cover image' }, { status: 500 });
    }
}

export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        let imageId = String(searchParams.get('image_id') || '').trim();
        if (!imageId) {
            const body = await request.json().catch(() => ({}));
            imageId = String(body.image_id || '').trim();
        }
        if (!imageId) {
            return NextResponse.json({ success: false, error: 'image_id is required' }, { status: 400 });
        }
        await deleteImage(imageId).catch(() => {});
        return NextResponse.json({ success: true, image_id: imageId });
    } catch (error: any) {
        console.error('Developer theme cover delete error:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to delete cover image' }, { status: 500 });
    }
}
