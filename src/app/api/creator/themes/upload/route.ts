import { NextResponse } from 'next/server';
import { uploadImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { getCreatorSession } from 'src/lib/middleware/creator';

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
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        const contentType = String(request.headers.get('content-type') || '').toLowerCase();
        let fileInput: any = null;

        if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            const file = formData.get('file') || formData.get('image');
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

        const uploaded = await uploadImage(fileInput, CLOUDINARY_FOLDERS.platform.creatorThemeImages(creator.id), { resource_type: 'image' });
        const imageUrl = uploaded?.secure_url || uploaded?.url || '';
        const imageId = uploaded?.publicId || uploaded?.id || '';

        if (!imageUrl || !imageId) {
            return NextResponse.json({ success: false, error: 'Cloudinary did not return an image URL and ID' }, { status: 500 });
        }

        return NextResponse.json({
            success: true,
            image: imageUrl,
            image_id: imageId,
            url: imageUrl,
            publicId: imageId,
        });
    } catch (error: any) {
        console.error('Creator theme cover upload error:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to upload cover image' }, { status: 500 });
    }
}
