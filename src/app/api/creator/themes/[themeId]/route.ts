import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { uploadImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    deleteCreatorTheme,
    getCreatorThemeWithPages,
    updateCreatorTheme,
} from 'src/lib/themes/themeService';
import { ThemeUpdateSchema, sanitizePuckDataUrls } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const [theme, websitesRes] = await Promise.all([
            getCreatorThemeWithPages(themeId, Number(creator.id)),
            queryDb(`SELECT id, name, slug, primary_color, secondary_color FROM websites WHERE creator_id = $1 ORDER BY id ASC`, [creator.id]),
        ]);
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            theme,
            websites: websitesRes.rows || [],
        });
    } catch (error: any) {
        console.error('Creator theme GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch creator theme' }, { status: 500 });
    }
}

export async function PATCH(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Invalid themeId' }, { status: 400 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = ThemeUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid creator theme payload' },
                { status: 400 }
            );
        }
        const body = parsed.data;
        let nextImage = body.image;
        let nextImageId = body.image_id;

        if (typeof body.imageFile === 'string' && body.imageFile.startsWith('data:image/')) {
            const up = await uploadImage(body.imageFile, CLOUDINARY_FOLDERS.platform.creatorThemeImages(creator.id), { resource_type: 'image' });
            nextImage = up?.secure_url || up?.url || nextImage;
            nextImageId = up?.publicId || up?.id || nextImageId;
        }

        const theme = await updateCreatorTheme(themeId, Number(creator.id), {
            name: body.name,
            category: body.category,
            description: body.description ?? undefined,
            image: nextImage,
            image_id: nextImageId,
            website_id: body.website_id !== undefined ? (body.website_id ? Number(body.website_id) : null) : undefined,
            design_tokens: body.design_tokens ? sanitizePuckDataUrls(body.design_tokens) : undefined,
            navbar_data: body.navbar_data ? sanitizePuckDataUrls(body.navbar_data) : undefined,
            footer_data: body.footer_data ? sanitizePuckDataUrls(body.footer_data) : undefined,
            sidebar_data: body.sidebar_data ? sanitizePuckDataUrls(body.sidebar_data) : undefined,
            card_styles: body.card_styles ? sanitizePuckDataUrls(body.card_styles) : undefined,
            announcement_card: body.announcement_card ? sanitizePuckDataUrls(body.announcement_card) : undefined,
        });
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, theme });
    } catch (error: any) {
        console.error('Creator theme PATCH error:', error);
        return NextResponse.json({ success: false, error: 'Failed to update creator theme' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Invalid themeId' }, { status: 400 });
        }
        const ok = await deleteCreatorTheme(themeId, Number(creator.id));
        if (!ok) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, id: themeId });
    } catch (error: any) {
        console.error('Creator theme DELETE error:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete creator theme' }, { status: 500 });
    }
}
