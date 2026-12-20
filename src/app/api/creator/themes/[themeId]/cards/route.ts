import { NextResponse } from 'next/server';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    deleteCreatorThemeCard,
    getCreatorThemeWithPages,
    seedMissingCreatorThemeCards,
    upsertCreatorThemeCard,
} from 'src/lib/themes/themeService';
import { ThemeCardSaveSchema, sanitizePuckDataUrls } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const theme = await getCreatorThemeWithPages(themeId, Number(creator.id));
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, cards: theme.cards || [] });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch cards' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const rawBody = await request.json().catch(() => null);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'themeId is required' }, { status: 400 });
        }
        if (rawBody?.action === 'seed_cards') {
            const added = await seedMissingCreatorThemeCards(themeId, Number(creator.id));
            const updated = await getCreatorThemeWithPages(themeId, Number(creator.id));
            return NextResponse.json({ success: true, added, cards: updated?.cards || [] });
        }
        const parsed = ThemeCardSaveSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid card payload' },
                { status: 400 }
            );
        }
        const body = parsed.data;
        const parsedPuck = typeof body.puck_data === 'string' ? JSON.parse(body.puck_data) : body.puck_data;
        const card = await upsertCreatorThemeCard(themeId, Number(creator.id), {
            ...body,
            puck_data: parsedPuck ? sanitizePuckDataUrls(parsedPuck) : undefined,
        });
        return NextResponse.json({ success: true, card });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to save creator theme card' }, { status: 500 });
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
        const { searchParams } = new URL(request.url);
        const cardId = Number(searchParams.get('cardId') || searchParams.get('id'));
        if (!themeId || !cardId) {
            return NextResponse.json({ success: false, error: 'themeId and cardId are required' }, { status: 400 });
        }
        const deleted = await deleteCreatorThemeCard(themeId, Number(creator.id), cardId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Card not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, cardId });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete card' }, { status: 500 });
    }
}
