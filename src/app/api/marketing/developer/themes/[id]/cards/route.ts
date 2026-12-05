import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    deleteDeveloperThemeCard,
    getDeveloperThemeWithPages,
    seedMissingDeveloperThemeCards,
    upsertDeveloperThemeCard,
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
        return NextResponse.json({ success: true, cards: theme.cards || [] });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to list cards' }, { status: 500 });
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
        if (body.action === 'seed_cards') {
            const added = await seedMissingDeveloperThemeCards(themeId);
            const updated = await getDeveloperThemeWithPages(themeId);
            return NextResponse.json({ success: true, added, cards: updated?.cards || [] });
        }
        if (!body.title) {
            return NextResponse.json({ success: false, error: 'title is required' }, { status: 400 });
        }
        const card = await upsertDeveloperThemeCard(themeId, body);
        return NextResponse.json({ success: true, card });
    } catch (error: any) {
        console.error('Developer theme cards POST error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to save theme card' }, { status: 500 });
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
        const cardId = Number(searchParams.get('cardId') || searchParams.get('id'));
        if (!themeId || !cardId) {
            return NextResponse.json({ success: false, error: 'themeId and cardId are required' }, { status: 400 });
        }
        const deleted = await deleteDeveloperThemeCard(themeId, cardId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Card not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, cardId });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete card' }, { status: 500 });
    }
}
