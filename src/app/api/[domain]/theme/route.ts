import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getActiveTenantFrontendTheme } from 'src/lib/themes/themeService';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        const theme = await getActiveTenantFrontendTheme(Number(website.id));
        return NextResponse.json({
            success: true,
            theme,
        });
    } catch (error: any) {
        console.error('Public tenant theme GET error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to resolve theme' }, { status: 500 });
    }
}
