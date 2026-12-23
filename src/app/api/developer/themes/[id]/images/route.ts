import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { CLOUDINARY_FOLDERS, deleteImage, uploadImage } from 'src/lib/database/cloudinary';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { invalidatePublicThemesShowcaseCache } from 'src/lib/redis/redisClient';

const ALLOWED_IMAGE_MIME = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/avif',
]);
const MAX_THEME_IMAGE_BYTES = 5 * 1024 * 1024;

function buildSerializedReferenceSources(theme: any, pages: any[], files: any[]) {
    const sources: Array<{ label: string; haystack: string }> = [];
    if (theme) {
        sources.push({ label: 'Cover Image', haystack: `${theme.image || ''} ${theme.image_id || ''}` });
        if (theme.navbar_data) sources.push({ label: 'Navbar', haystack: JSON.stringify(theme.navbar_data) });
        if (theme.sidebar_data) sources.push({ label: 'Sidebar', haystack: JSON.stringify(theme.sidebar_data) });
        if (theme.footer_data) sources.push({ label: 'Footer', haystack: JSON.stringify(theme.footer_data) });
        if (theme.card_styles) sources.push({ label: 'Card Styles', haystack: JSON.stringify(theme.card_styles) });
        if (theme.announcement_card) sources.push({ label: 'Announcement Card', haystack: JSON.stringify(theme.announcement_card) });
    }
    for (const p of pages || []) {
        sources.push({
            label: `Page: ${p.title || p.slug || p.id}`,
            haystack: typeof p.puck_data === 'string' ? p.puck_data : JSON.stringify(p.puck_data || {}),
        });
    }
    for (const f of files || []) {
        sources.push({
            label: `File: ${f.file_name || f.id}`,
            haystack: String(f.content || ''),
        });
    }
    return sources;
}

function scanImageUsage(
    img: { image?: string | null; image_id?: string | null },
    themeCoverImageId: string | null | undefined,
    sources: Array<{ label: string; haystack: string }>
) {
    const url = String(img.image || '').trim();
    const pid = String(img.image_id || '').trim();
    const isCover = Boolean(pid && themeCoverImageId && pid === String(themeCoverImageId).trim());
    const usedIn: string[] = [];
    for (const src of sources) {
        if ((url && src.haystack.includes(url)) || (pid && src.haystack.includes(pid))) {
            usedIn.push(src.label);
        }
    }
    return {
        is_cover: isCover,
        is_used: usedIn.length > 0 || isCover,
        usage_count: usedIn.length,
        used_in: usedIn,
    };
}

export async function GET(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }

        const params = await context.params;
        const themeId = Number(params?.id);
        if (!themeId || Number.isNaN(themeId)) {
            return NextResponse.json({ success: false, error: 'Invalid theme ID' }, { status: 400 });
        }

        const [themeRes, pagesRes, filesRes, imgRes] = await Promise.all([
            queryDb(
                `SELECT id, image, image_id, navbar_data, sidebar_data, footer_data, card_styles, announcement_card
                 FROM website_themes WHERE id = $1 LIMIT 1`,
                [themeId]
            ),
            queryDb(`SELECT id, title, slug, puck_data FROM themes_pages WHERE theme_id = $1`, [themeId]),
            queryDb(`SELECT id, file_name, content FROM theme_files WHERE theme_id = $1`, [themeId]).catch(() => ({ rows: [] })),
            queryDb(
                `SELECT id, theme_id, title, image, image_id, created_by_developer_id, created_at, updated_at
                 FROM website_theme_images
                 WHERE theme_id = $1
                 ORDER BY id DESC`,
                [themeId]
            ),
        ]);

        if (!themeRes.rows.length) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }

        const themeRow = themeRes.rows[0];
        const sources = buildSerializedReferenceSources(themeRow, pagesRes.rows, filesRes.rows);
        const enrichedImages = imgRes.rows.map((img: any) => ({
            ...img,
            ...scanImageUsage(img, themeRow.image_id, sources),
        }));

        return NextResponse.json({
            success: true,
            images: enrichedImages,
            unusedCount: enrichedImages.filter((i: any) => !i.is_used).length,
            usedCount: enrichedImages.filter((i: any) => i.is_used).length,
        });
    } catch (error: any) {
        console.error('Developer theme images GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to load theme images' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        let auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            auth = await hasModulePermission(request, 'themes', 'create');
        }
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }

        const params = await context.params;
        const themeId = Number(params?.id);
        if (!themeId || Number.isNaN(themeId)) {
            return NextResponse.json({ success: false, error: 'Invalid theme ID' }, { status: 400 });
        }

        const themeCheck = await queryDb(`SELECT id FROM website_themes WHERE id = $1 LIMIT 1`, [themeId]);
        if (!themeCheck.rows.length) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }

        const contentType = String(request.headers.get('content-type') || '').toLowerCase();
        let fileInput: any = null;
        let title = '';

        if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            const file = formData.get('file') || formData.get('image');
            title = String(formData.get('title') || '').trim();
            if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
                return NextResponse.json({ success: false, error: 'Image file is required' }, { status: 400 });
            }
            const mime = String(file.type || '').toLowerCase();
            if (!ALLOWED_IMAGE_MIME.has(mime)) {
                return NextResponse.json({ success: false, error: 'Unsupported image format. Use PNG, JPG, WEBP, GIF, or AVIF.' }, { status: 400 });
            }
            if (Number(file.size || 0) > MAX_THEME_IMAGE_BYTES) {
                return NextResponse.json({ success: false, error: 'Image must be 5MB or smaller.' }, { status: 400 });
            }
            if (!title && file.name) {
                title = String(file.name).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
            }
            fileInput = file;
        } else {
            const body = await request.json().catch(() => ({}));
            const rawImage = String(body.image || body.file || body.data || '').trim();
            title = String(body.title || '').trim();
            if (!rawImage || !rawImage.startsWith('data:image/')) {
                return NextResponse.json({ success: false, error: 'Valid image file or data URI is required' }, { status: 400 });
            }
            const mimeMatch = rawImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
            if (!mimeMatch || !ALLOWED_IMAGE_MIME.has(mimeMatch[1].toLowerCase())) {
                return NextResponse.json({ success: false, error: 'Unsupported image format. Use PNG, JPG, WEBP, GIF, or AVIF.' }, { status: 400 });
            }
            const approxBytes = Math.ceil((rawImage.length - rawImage.indexOf(',') - 1) * 0.75);
            if (approxBytes > MAX_THEME_IMAGE_BYTES) {
                return NextResponse.json({ success: false, error: 'Image must be 5MB or smaller.' }, { status: 400 });
            }
            fileInput = rawImage;
        }

        const uploaded = await uploadImage(fileInput, CLOUDINARY_FOLDERS.platform.themeImages, { resource_type: 'image' });
        const imageUrl = uploaded?.secure_url || uploaded?.url || '';
        const imageId = uploaded?.publicId || uploaded?.id || '';

        if (!imageUrl || !imageId) {
            return NextResponse.json({ success: false, error: 'Cloudinary did not return an image URL and ID' }, { status: 500 });
        }

        const insertRes = await queryDb(
            `INSERT INTO website_theme_images (theme_id, title, image, image_id, created_by_developer_id)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, theme_id, title, image, image_id, created_by_developer_id, created_at, updated_at`,
            [themeId, (title || 'Theme Image').slice(0, 255), imageUrl, imageId, auth.user?.id || null]
        );

        await invalidateWebsiteCache().catch(() => {});
        await invalidatePublicThemesShowcaseCache().catch(() => {});

        return NextResponse.json({
            success: true,
            image: { ...insertRes.rows[0], is_used: false, usage_count: 0, used_in: [], is_cover: false },
            message: 'Theme image uploaded and saved cleanly.',
        });
    } catch (error: any) {
        console.error('Developer theme images POST error:', error);
        return NextResponse.json({ success: false, error: error?.message || 'Failed to upload theme image' }, { status: 500 });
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
        if (!themeId || Number.isNaN(themeId)) {
            return NextResponse.json({ success: false, error: 'Invalid theme ID' }, { status: 400 });
        }

        const { searchParams } = new URL(request.url);
        const body = await request.json().catch(() => ({}));
        const recordId = Number(searchParams.get('imageId') ?? body?.imageId ?? body?.id);
        const forceDelete = searchParams.get('force') === '1' || body?.force === true;

        if (!recordId || Number.isNaN(recordId)) {
            return NextResponse.json({ success: false, error: 'imageId is required' }, { status: 400 });
        }

        const imgCheck = await queryDb(
            `SELECT id, image, image_id FROM website_theme_images WHERE id = $1 AND theme_id = $2 LIMIT 1`,
            [recordId, themeId]
        );
        if (!imgCheck.rows.length) {
            return NextResponse.json({ success: false, error: 'Theme image not found' }, { status: 404 });
        }
        const targetImg = imgCheck.rows[0];

        const [themeRes, pagesRes, filesRes] = await Promise.all([
            queryDb(
                `SELECT id, image, image_id, navbar_data, sidebar_data, footer_data, card_styles, announcement_card
                 FROM website_themes WHERE id = $1 LIMIT 1`,
                [themeId]
            ),
            queryDb(`SELECT id, title, slug, puck_data FROM themes_pages WHERE theme_id = $1`, [themeId]),
            queryDb(`SELECT id, file_name, content FROM theme_files WHERE theme_id = $1`, [themeId]).catch(() => ({ rows: [] })),
        ]);

        const themeRow = themeRes.rows[0];
        const sources = buildSerializedReferenceSources(themeRow, pagesRes.rows, filesRes.rows);
        const usage = scanImageUsage(targetImg, themeRow?.image_id, sources);

        if (usage.is_cover) {
            return NextResponse.json(
                {
                    success: false,
                    is_cover: true,
                    used_in: usage.used_in,
                    error: 'This image is currently set as the active theme cover image. Update the theme cover before deleting it.',
                },
                { status: 409 }
            );
        }

        if (usage.is_used && !forceDelete) {
            return NextResponse.json(
                {
                    success: false,
                    in_use: true,
                    usage_count: usage.usage_count,
                    used_in: usage.used_in,
                    error: `Image is currently referenced in ${usage.used_in.join(', ')}. Confirm force delete to remove anyway.`,
                },
                { status: 409 }
            );
        }

        const delRes = await queryDb(
            `DELETE FROM website_theme_images
             WHERE id = $1 AND theme_id = $2
             RETURNING id, image_id`,
            [recordId, themeId]
        );
        if (!delRes.rows.length) {
            return NextResponse.json({ success: false, error: 'Theme image not found' }, { status: 404 });
        }

        const cloudinaryId = delRes.rows[0].image_id;
        if (cloudinaryId) {
            await deleteImage(cloudinaryId).catch(() => {});
        }
        await invalidateWebsiteCache().catch(() => {});
        await invalidatePublicThemesShowcaseCache().catch(() => {});

        return NextResponse.json({ success: true, id: recordId });
    } catch (error: any) {
        console.error('Developer theme images DELETE error:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete theme image' }, { status: 500 });
    }
}
