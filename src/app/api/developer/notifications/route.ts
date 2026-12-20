import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { expandModuleAliases, getDeveloperSession } from 'src/lib/middleware/developer';
import { emitNotificationsSync } from 'src/lib/realtime/socketServer';

export const dynamic = 'force-dynamic';

function getAllowedSet(dev: any): { isOwner: boolean; allowed: Set<string> } {
  const perms = Array.isArray(dev?.permissions) ? dev.permissions : [];
  const isOwner =
    Number(dev?.id) === 1 ||
    String(dev?.email || '').toLowerCase() === 'tanvir004006@gmail.com' ||
    perms.includes('*');
  const expanded = expandModuleAliases(perms.map((p: any) => String(p).toLowerCase().trim()));
  return { isOwner, allowed: new Set(expanded) };
}

export async function GET(request: any) {
  try {
    const dev = await getDeveloperSession(request);
    if (!dev || !dev.isActive) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const filter = String(searchParams.get('filter') || 'all').toLowerCase();
    const moduleFilter = String(searchParams.get('module') || '').toLowerCase().trim();
    const limit = Math.min(100, Math.max(10, parseInt(searchParams.get('limit') || '60', 10) || 60));

    const { isOwner, allowed } = getAllowedSet(dev);
    const res = await queryDb(
      `SELECT id, developer_id, module_slug, type, title, message, link,
              reference_type, reference_id, metadata, is_read, read_at, created_at
       FROM developer_notifications
       WHERE developer_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT $2`,
      [Number(dev.id), limit]
    );

    const visibleRows = (res.rows || []).filter((row: any) => {
      if (isOwner) return true;
      const slug = String(row.module_slug || '').toLowerCase().trim();
      const aliases = expandModuleAliases([slug]);
      return aliases.some((a) => allowed.has(a));
    });

    const filteredRows = visibleRows.filter((row: any) => {
      if (filter === 'unread' && row.is_read) return false;
      if (moduleFilter && moduleFilter !== 'all' && String(row.module_slug || '').toLowerCase() !== moduleFilter) {
        return false;
      }
      return true;
    });

    const unreadCount = visibleRows.filter((r: any) => !r.is_read).length;

    return NextResponse.json({
      success: true,
      notifications: filteredRows,
      unreadCount,
      total: visibleRows.length,
    });
  } catch (error: any) {
    console.error('Developer notifications GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any) {
  try {
    const dev = await getDeveloperSession(request);
    if (!dev || !dev.isActive) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'mark_read').toLowerCase();

    if (action === 'mark_all_read') {
      await queryDb(
        `UPDATE developer_notifications
         SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
         WHERE developer_id = $1 AND is_read = FALSE`,
        [Number(dev.id)]
      );
      emitNotificationsSync({
        room: `developer:${dev.id}`,
        event: 'developer:notification_sync',
        action: 'mark_all_read',
        unreadCount: 0,
      });
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    const notificationId = Number(body.id || body.notificationId);
    if (!notificationId) {
      return NextResponse.json({ success: false, error: 'Notification ID is required.' }, { status: 400 });
    }

    await queryDb(
      `UPDATE developer_notifications
       SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND developer_id = $2`,
      [notificationId, Number(dev.id)]
    );

    const unreadRes = await queryDb(
      `SELECT COUNT(*)::int AS cnt FROM developer_notifications WHERE developer_id = $1 AND is_read = FALSE`,
      [Number(dev.id)]
    );
    const nextUnread = unreadRes.rows[0]?.cnt || 0;
    emitNotificationsSync({
      room: `developer:${dev.id}`,
      event: 'developer:notification_sync',
      action: 'mark_read',
      id: notificationId,
      unreadCount: nextUnread,
    });

    return NextResponse.json({
      success: true,
      unreadCount: nextUnread,
    });
  } catch (error: any) {
    console.error('Developer notifications POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export const PATCH = POST;

export async function DELETE(request: any) {
  try {
    const dev = await getDeveloperSession(request);
    if (!dev || !dev.isActive) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');
    const clearRead = searchParams.get('clearRead') === 'true';

    if (clearRead) {
      await queryDb(`DELETE FROM developer_notifications WHERE developer_id = $1 AND is_read = TRUE`, [Number(dev.id)]);
      emitNotificationsSync({
        room: `developer:${dev.id}`,
        event: 'developer:notification_sync',
        action: 'clear_read',
      });
      return NextResponse.json({ success: true });
    }

    if (!idParam) {
      return NextResponse.json({ success: false, error: 'Notification ID is required.' }, { status: 400 });
    }

    await queryDb(`DELETE FROM developer_notifications WHERE id = $1 AND developer_id = $2`, [Number(idParam), Number(dev.id)]);
    const unreadRes = await queryDb(
      `SELECT COUNT(*)::int AS cnt FROM developer_notifications WHERE developer_id = $1 AND is_read = FALSE`,
      [Number(dev.id)]
    );
    emitNotificationsSync({
      room: `developer:${dev.id}`,
      event: 'developer:notification_sync',
      action: 'delete',
      id: Number(idParam),
      unreadCount: unreadRes.rows[0]?.cnt || 0,
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Developer notifications DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
