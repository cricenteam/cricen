import { NextResponse } from 'next/server';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { queryDb } from 'src/lib/database/db';
import { getCreatorThemeWithPages } from 'src/lib/themes/themeService';
import {
    createCreatorThemeFile,
    listCreatorThemeFiles,
} from 'src/lib/themes/engine/themeFilesService';
import { resolveDynamicBindings } from 'src/lib/themes/engine/dynamicDataBinder';
import { renderModularPage } from 'src/lib/themes/engine/templateEngine';
import { ModularFileCreateSchema, ThemeFileRecord } from 'src/lib/themes/engine/types';

export async function GET(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid custom theme id is required' }, { status: 400 });
        }
        const files = await listCreatorThemeFiles(themeId, Number(creator.id));
        if (!files) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, files });
    } catch (error) {
        console.error('Creator theme files GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to list creator theme files' }, { status: 500 });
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
        if (!Number.isInteger(themeId) || themeId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid custom theme id is required' }, { status: 400 });
        }
        const rawBody = await request.json().catch(() => null);
        if (!rawBody) {
            return NextResponse.json({ success: false, error: 'Invalid JSON payload' }, { status: 400 });
        }

        if (rawBody.action === 'preview') {
            const theme = await getCreatorThemeWithPages(themeId, Number(creator.id));
            if (!theme) {
                return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
            }
            const storedFiles = (await listCreatorThemeFiles(themeId, Number(creator.id))) || [];
            const draftFiles: ThemeFileRecord[] = Array.isArray(rawBody.allFiles) && rawBody.allFiles.length > 0
                ? rawBody.allFiles
                : storedFiles;
            const activeFile: ThemeFileRecord = rawBody.file || draftFiles.find((f) => f.is_homepage) || draftFiles[0];
            if (!activeFile) {
                return NextResponse.json({ success: true, html: '', css: '' });
            }

            let websiteObj: Record<string, any> = {
                id: theme.website_id || 0,
                name: theme.name,
                slug: theme.slug || '',
                contact_email: '',
                contact_phone: '',
                address: '',
                logo: theme.cover_image || '',
            };
            if (theme.website_id) {
                const wRes = await queryDb(
                    `SELECT w.id, w.name, w.slug,
                            COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS domain,
                            w.contact_email, w.contact_phone, w.address, w.logo
                     FROM websites w WHERE w.id = $1 AND w.creator_id = $2 LIMIT 1`,
                    [theme.website_id, creator.id]
                );
                if (wRes.rows[0]) {
                    websiteObj = wRes.rows[0];
                }
            }

            const data = await resolveDynamicBindings({
                website: websiteObj,
                pageFile: activeFile,
                allFiles: draftFiles,
                params: typeof rawBody.params === 'object' && rawBody.params ? rawBody.params : { slug: 'notice-1' },
                isPreview: !theme.website_id,
            });
            const rendered = renderModularPage({
                pageFile: activeFile,
                allFiles: draftFiles,
                data,
                website: websiteObj,
                params: typeof rawBody.params === 'object' && rawBody.params ? rawBody.params : {},
                designTokens: theme.design_tokens || {},
            });
            return NextResponse.json({ success: true, html: rendered.html, css: rendered.css });
        }

        const parsed = ModularFileCreateSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid file payload' },
                { status: 400 }
            );
        }
        const file = await createCreatorThemeFile(themeId, Number(creator.id), parsed.data);
        if (!file) {
            return NextResponse.json({ success: false, error: 'Creator theme not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, file });
    } catch (error) {
        console.error('Creator theme files POST error:', error);
        return NextResponse.json({ success: false, error: 'Failed to save creator theme file' }, { status: 500 });
    }
}
