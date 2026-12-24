import { NextResponse } from 'next/server';
import { z } from 'zod';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
  createDatabaseBackupStream,
  getDatabaseBackupManifest,
} from 'src/lib/developer/databaseBackup';

export const dynamic = 'force-dynamic';

const BackupDownloadSchema = z.object({
  format: z.enum(['sql', 'json']).default('sql'),
  includeEmptyTables: z.boolean().optional().default(true),
  includeSessionTables: z.boolean().optional().default(true),
});

export async function GET(request: Request) {
  try {
    const auth = await hasModulePermission(request, 'database-backup', 'view');
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.message || 'Forbidden: database-backup permission required.' },
        { status: auth.status || 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const url = new URL(request.url);
    const downloadFormat = url.searchParams.get('download');

    if (downloadFormat === 'sql' || downloadFormat === 'json') {
      const exportAuth = await hasModulePermission(request, 'database-backup', 'create');
      if (!exportAuth.success) {
        return NextResponse.json(
          { success: false, error: exportAuth.message || 'Forbidden: create/export privilege required for database-backup.' },
          { status: exportAuth.status || 403, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const includeEmptyTables = url.searchParams.get('includeEmptyTables') !== 'false';
      const includeSessionTables = url.searchParams.get('includeSessionTables') !== 'false';

      const { stream, filename, contentType } = await createDatabaseBackupStream({
        format: downloadFormat,
        includeEmptyTables,
        includeSessionTables,
      });

      return new Response(stream, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
          Pragma: 'no-cache',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const exactCounts = url.searchParams.get('exact') === 'true';
    const manifest = await getDatabaseBackupManifest(exactCounts);

    return NextResponse.json(
      {
        success: true,
        permissions: {
          canView: Boolean(auth.canView),
          canExport: Boolean(auth.isOwner || auth.canCreate || auth.canEdit),
        },
        manifest,
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' } }
    );
  } catch (err: any) {
    console.error('[Database Backup GET Error]:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to inspect database backup manifest.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await hasModulePermission(request, 'database-backup', 'create');
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.message || 'Forbidden: database-backup export permission required.' },
        { status: auth.status || 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = BackupDownloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid backup configuration payload.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { stream, filename, contentType } = await createDatabaseBackupStream(parsed.data);

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        Pragma: 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err: any) {
    console.error('[Database Backup POST Error]:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to generate database backup.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
