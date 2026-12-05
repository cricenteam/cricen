import { NextResponse } from 'next/server';
import { listPublishedThemesForCreator } from 'src/lib/themes/themeService';

export async function GET(request: any) {
    try {
        const { searchParams } = new URL(request.url);
        const search = (searchParams.get('search') || '').trim().toLowerCase();
        const category = (searchParams.get('category') || '').trim().toLowerCase();

        let themes = await listPublishedThemesForCreator();
        if (search) {
            themes = themes.filter(
                (t) =>
                    String(t.name || '').toLowerCase().includes(search) ||
                    String(t.category || '').toLowerCase().includes(search) ||
                    String(t.description || '').toLowerCase().includes(search)
            );
        }
        if (category && category !== 'all') {
            themes = themes.filter((t) => String(t.category || '').toLowerCase() === category);
        }

        return NextResponse.json({
            success: true,
            themes,
            total: themes.length,
        });
    } catch (error: any) {
        console.error('Public marketing themes GET error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to load themes' }, { status: 500 });
    }
}
