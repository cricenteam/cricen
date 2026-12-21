import { NextResponse } from 'next/server';
import { listPublicShowcaseThemes } from 'src/lib/themes/themeService';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getAdminSession } from 'src/lib/middleware/admin';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const adminSession = await getAdminSession(request);
        if (!adminSession) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Admin access required.' }, { status: 401 });
        }
        const adminWebsiteId =
            adminSession?.website_id ||
            adminSession?.websiteId ||
            adminSession?.admin?.websiteId ||
            adminSession?.admin?.website_id;
        if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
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
