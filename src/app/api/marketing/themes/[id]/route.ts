import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getDeveloperThemeWithPages } from 'src/lib/themes/themeService';

export async function GET(_request: any, context: any) {
    try {
        const params = await context.params;
        const rawId = String(params?.id || '').trim();
        let themeId = Number(rawId);

        if (!themeId || Number.isNaN(themeId)) {
            const bySlug = await queryDb(
                `SELECT id FROM website_themes WHERE slug = $1 AND is_published = TRUE AND status = 'published' AND is_active = TRUE LIMIT 1`,
                [rawId]
            );
            if (bySlug.rows.length > 0) {
                themeId = Number(bySlug.rows[0].id);
            }
        }

        if (!themeId || Number.isNaN(themeId)) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }

        const theme = await getDeveloperThemeWithPages(themeId);
        if (!theme || !theme.is_published || theme.status !== 'published' || !theme.is_active) {
            return NextResponse.json({ success: false, error: 'Published theme not found' }, { status: 404 });
        }

        const {
            created_by_developer_id: _cdev,
            updated_by_developer_id: _udev,
            created_by_name: _cname,
            ...publicTheme
        } = theme as any;

        return NextResponse.json({
            success: true,
            theme: {
                ...publicTheme,
                pages: (theme.pages || []).filter((p) => p.is_published !== false),
            },
        });
    } catch (error: any) {
        console.error('Public marketing theme [id] GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to load theme preview' }, { status: 500 });
    }
}
