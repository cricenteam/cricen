import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { getDeveloperThemeWithPages } from 'src/lib/themes/themeService';
import {
    createDeveloperThemeFile,
    listDeveloperThemeFiles,
} from 'src/lib/themes/engine/themeFilesService';
import { resolveDynamicBindings } from 'src/lib/themes/engine/dynamicDataBinder';
import { renderModularPage } from 'src/lib/themes/engine/templateEngine';
import { ModularFileCreateSchema, ThemeFileRecord } from 'src/lib/themes/engine/types';

export async function GET(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'view');
        if (!auth.success) {
            return NextResponse.json(
                { success: false, error: auth.message || 'Unauthorized' },
                { status: auth.status || 401 }
            );
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid theme id is required' }, { status: 400 });
        }
        const theme = await getDeveloperThemeWithPages(themeId);
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        const files = await listDeveloperThemeFiles(themeId);
        return NextResponse.json({ success: true, files });
    } catch (error) {
        console.error('Developer theme files GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to list theme files' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const params = await context.params;
        const themeId = Number(params?.id);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid theme id is required' }, { status: 400 });
        }
        if (request?.signal?.aborted) {
            return new Response(null, { status: 499 });
        }
        const rawBody = await request.json().catch(() => null);
        if (request?.signal?.aborted) {
            return new Response(null, { status: 499 });
        }
        if (!rawBody) {
            return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
        }

        if (rawBody.action === 'preview') {
            const auth = await hasModulePermission(request, 'themes', 'view');
            if (!auth.success) {
                return NextResponse.json(
                    { success: false, error: auth.message || 'Unauthorized' },
                    { status: auth.status || 401 }
                );
            }
            const theme = await getDeveloperThemeWithPages(themeId);
            if (!theme) {
                return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
            }
            const storedFiles = await listDeveloperThemeFiles(themeId);
            const draftFiles: ThemeFileRecord[] = Array.isArray(rawBody.allFiles) && rawBody.allFiles.length > 0
                ? rawBody.allFiles
                : storedFiles;
            const activeFile: ThemeFileRecord = rawBody.file || draftFiles.find((f) => f.is_homepage) || draftFiles[0];
            if (!activeFile) {
                return NextResponse.json({ success: true, html: '', css: '' });
            }
            const previewWebsite = {
                id: 0,
                name: `${theme.name} Preview`,
                slug: theme.slug || 'preview',
                contact_email: 'admissions@campus-demo.edu',
                contact_phone: '+880 1700-000000',
                address: '72 Academic Avenue, Education Quarter',
                logo: theme.cover_image || '',
            };
            const data = await resolveDynamicBindings({
                website: previewWebsite,
                pageFile: activeFile,
                allFiles: draftFiles,
                params: typeof rawBody.params === 'object' && rawBody.params ? rawBody.params : { slug: 'notice-1' },
                isPreview: true,
            });
            const rendered = renderModularPage({
                pageFile: activeFile,
                allFiles: draftFiles,
                data,
                website: previewWebsite,
                params: typeof rawBody.params === 'object' && rawBody.params ? rawBody.params : {},
                designTokens: theme.design_tokens || {},
            });
            return NextResponse.json({ success: true, html: rendered.html, css: rendered.css });
        }

        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json(
                { success: false, error: auth.message || 'Forbidden' },
                { status: auth.status || 403 }
            );
        }
        const theme = await getDeveloperThemeWithPages(themeId);
        if (!theme) {
            return NextResponse.json({ success: false, error: 'Theme not found' }, { status: 404 });
        }
        const parsed = ModularFileCreateSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid file payload' },
                { status: 400 }
            );
        }
        const file = await createDeveloperThemeFile(themeId, parsed.data);
        return NextResponse.json({ success: true, file });
    } catch (error) {
        console.error('Developer theme files POST error:', error);
        if ((error as any)?.code === 'ECONNRESET' || request?.signal?.aborted) {
            return new Response(null, { status: 499 });
        }
        return NextResponse.json({ success: false, error: 'Failed to save theme file' }, { status: 500 });
    }
}
