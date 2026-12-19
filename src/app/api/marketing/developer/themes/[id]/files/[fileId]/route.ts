import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    deleteDeveloperThemeFile,
    updateDeveloperThemeFile,
} from 'src/lib/themes/engine/themeFilesService';
import { ModularFileUpdateSchema } from 'src/lib/themes/engine/types';

export async function PATCH(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json(
                { success: false, error: auth.message || 'Forbidden' },
                { status: auth.status || 403 }
            );
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        const fileId = Number(params?.fileId);
        if (!Number.isInteger(themeId) || themeId <= 0 || !Number.isInteger(fileId) || fileId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid themeId and fileId are required' }, { status: 400 });
        }
        const rawBody = await request.json().catch(() => null);
        const parsed = ModularFileUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { success: false, error: parsed.error.issues[0]?.message || 'Invalid update payload' },
                { status: 400 }
            );
        }
        const updated = await updateDeveloperThemeFile(themeId, fileId, parsed.data);
        if (!updated) {
            return NextResponse.json({ success: false, error: 'Theme file not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, file: updated });
    } catch (error) {
        console.error('Developer theme file PATCH error:', error);
        return NextResponse.json({ success: false, error: 'Failed to update theme file' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await hasModulePermission(request, 'themes', 'edit');
        if (!auth.success) {
            return NextResponse.json(
                { success: false, error: auth.message || 'Forbidden' },
                { status: auth.status || 403 }
            );
        }
        const params = await context.params;
        const themeId = Number(params?.id);
        const fileId = Number(params?.fileId);
        if (!Number.isInteger(themeId) || themeId <= 0 || !Number.isInteger(fileId) || fileId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid themeId and fileId are required' }, { status: 400 });
        }
        const deleted = await deleteDeveloperThemeFile(themeId, fileId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Theme file not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Developer theme file DELETE error:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete theme file' }, { status: 500 });
    }
}
