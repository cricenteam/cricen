import { NextResponse } from 'next/server';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
    deleteCreatorThemeFile,
    updateCreatorThemeFile,
} from 'src/lib/themes/engine/themeFilesService';
import { ModularFileUpdateSchema } from 'src/lib/themes/engine/types';

export async function PATCH(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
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
        const updated = await updateCreatorThemeFile(themeId, Number(creator.id), fileId, parsed.data);
        if (!updated) {
            return NextResponse.json({ success: false, error: 'Creator theme file not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true, file: updated });
    } catch (error) {
        console.error('Creator theme file PATCH error:', error);
        return NextResponse.json({ success: false, error: 'Failed to update creator theme file' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const creator = await getCreatorSession(request);
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const params = await context.params;
        const themeId = Number(params?.themeId);
        const fileId = Number(params?.fileId);
        if (!Number.isInteger(themeId) || themeId <= 0 || !Number.isInteger(fileId) || fileId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid themeId and fileId are required' }, { status: 400 });
        }
        const deleted = await deleteCreatorThemeFile(themeId, Number(creator.id), fileId);
        if (!deleted) {
            return NextResponse.json({ success: false, error: 'Creator theme file not found' }, { status: 404 });
        }
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Creator theme file DELETE error:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete creator theme file' }, { status: 500 });
    }
}
