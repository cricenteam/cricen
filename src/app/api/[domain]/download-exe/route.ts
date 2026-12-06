import { NextRequest, NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import {
    buildTenantWebViewExeBuffer,
    resolveTenantExeTargetUrl,
    sanitizeExeFileName,
} from 'src/lib/desktop/exeBuilder';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }

        const searchParams = request.nextUrl?.searchParams;
        const overrideUrl = searchParams?.get('url') || null;
        const overrideName = searchParams?.get('name') || null;
        const infoOnly = searchParams?.get('info') === '1' || searchParams?.get('info') === 'true';

        const targetUrl = resolveTenantExeTargetUrl(website, request, overrideUrl);
        const appName = (overrideName || website.name || website.slug || 'Campus WebView').trim();
        const fileName = sanitizeExeFileName(website.slug || website.subdomain || website.name || 'campus');

        if (infoOnly) {
            return NextResponse.json({
                success: true,
                appName,
                fileName,
                targetUrl,
                customDomain: website.custom_domain || null,
                subdomain: website.subdomain || website.slug || null,
            });
        }

        const exeBuffer = buildTenantWebViewExeBuffer({
            url: targetUrl,
            title: appName,
            slug: String(website.slug || website.subdomain || website.id || 'campus'),
            primaryColor: website.primary_color || '#1e3a8a',
        });

        return new NextResponse(new Uint8Array(exeBuffer), {
            status: 200,
            headers: {
                'Content-Type': 'application/vnd.microsoft.portable-executable',
                'Content-Disposition': `attachment; filename="${fileName}"`,
                'Content-Length': String(exeBuffer.length),
                'Cache-Control': 'no-store, no-cache, must-revalidate',
                'X-Content-Type-Options': 'nosniff',
            },
        });
    } catch (error: any) {
        console.error('Tenant WebView EXE download error:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to generate WebView executable' },
            { status: 500 }
        );
    }
}
