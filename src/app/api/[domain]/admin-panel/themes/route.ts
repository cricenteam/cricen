import { NextResponse } from 'next/server';
import { listPublicShowcaseThemes } from 'src/lib/themes/themeService';
import { verifyAdminModuleAccess } from 'src/lib/middleware/admin';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminModuleAccess(request, context, ['website-builder', 'page-builder', 'system', 'themes'], 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { searchParams } = new URL(request.url);
        const search = (searchParams.get('search') || '').trim().toLowerCase();
        const category = (searchParams.get('category') || '').trim().toLowerCase();
        const sort = (searchParams.get('sort') || 'featured').trim().toLowerCase();

        let themes = await listPublicShowcaseThemes();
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
        if (sort === 'newest') {
            themes = [...themes].sort((a, b) => Number(b.id) - Number(a.id));
        } else if (sort === 'name') {
            themes = [...themes].sort((a, b) => a.name.localeCompare(b.name));
        }

        return NextResponse.json({
            success: true,
            themes,
            total: themes.length,
        });
    } catch (error: any) {
        console.error('Public marketing themes GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to load themes' }, { status: 500 });
    }
}
