import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPublicShowcaseThemeBySlugOrId } from 'src/lib/themes/themeService';

const ThemeParamSchema = z
    .string()
    .trim()
    .min(1)
    .max(150)
    .regex(/^[a-z0-9_-]+$/i, 'Invalid theme slug or ID');

export async function GET(_request: any, context: any) {
    try {
        const params = await context.params;
        const parsed = ThemeParamSchema.safeParse(String(params?.id || ''));
        if (!parsed.success) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }

        const theme = await getPublicShowcaseThemeBySlugOrId(parsed.data);
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Published theme not found' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            theme,
        });
    } catch (error: any) {
        console.error('Public marketing theme [id] GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to load theme preview' }, { status: 500 });
    }
}
