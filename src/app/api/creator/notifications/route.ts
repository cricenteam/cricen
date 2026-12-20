import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { emitNotificationsSync } from 'src/lib/realtime/socketServer';

export const dynamic = 'force-dynamic';

export async function GET(request: any) {
  try {
    const creator = await getCreatorSession(request);
    if (!creator || !creator.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const filter = String(searchParams.get('filter') || 'all').toLowerCase();
    const typeFilter = String(searchParams.get('type') || '').toLowerCase().trim();
    const limit = Math.min(100, Math.max(10, parseInt(searchParams.get('limit') || '60', 10) || 60));

    const res = await queryDb(
      `SELECT id, creator_id, website_id, type, title, message, link,
              reference_type, reference_id, metadata, is_read, read_at, created_at
       FROM creator_notifications
       WHERE creator_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT $2`,
      [Number(creator.id), limit]
    );

    const allRows = res.rows || [];
    const filteredRows = allRows.filter((row: any) => {
      if (filter === 'unread' && row.is_read) return false;
      if (typeFilter && typeFilter !== 'all' && String(row.type || '').toLowerCase() !== typeFilter) return false;
      return true;
    });
    const unreadCount = allRows.filter((r: any) => !r.is_read).length;

    return NextResponse.json({
      success: true,
      notifications: filteredRows,
      unreadCount,
      total: allRows.length,
    });
  } catch (error: any) {
    console.error('Creator notifications GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any) {
  try {
    const creator = await getCreatorSession(request);
    if (!creator || !creator.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'mark_read').toLowerCase();

    if (action === 'mark_all_read') {
      await queryDb(
        `UPDATE creator_notifications
         SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
         WHERE creator_id = $1 AND is_read = FALSE`,
        [Number(creator.id)]
      );
      emitNotificationsSync({
        room: `creator:${creator.id}`,
        event: 'creator:notification_sync',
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
      `UPDATE creator_notifications
       SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND creator_id = $2`,
      [notificationId, Number(creator.id)]
    );

    const unreadRes = await queryDb(
      `SELECT COUNT(*)::int AS cnt FROM creator_notifications WHERE creator_id = $1 AND is_read = FALSE`,
      [Number(creator.id)]
    );
    const nextUnread = unreadRes.rows[0]?.cnt || 0;
    emitNotificationsSync({
      room: `creator:${creator.id}`,
      event: 'creator:notification_sync',
      action: 'mark_read',
      id: notificationId,
      unreadCount: nextUnread,
    });

    return NextResponse.json({
      success: true,
      unreadCount: nextUnread,
    });
  } catch (error: any) {
    console.error('Creator notifications POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export const PATCH = POST;

export async function DELETE(request: any) {
  try {
    const creator = await getCreatorSession(request);
    if (!creator || !creator.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');
    const clearRead = searchParams.get('clearRead') === 'true';

    if (clearRead) {
      await queryDb(`DELETE FROM creator_notifications WHERE creator_id = $1 AND is_read = TRUE`, [Number(creator.id)]);
      emitNotificationsSync({
        room: `creator:${creator.id}`,
        event: 'creator:notification_sync',
        action: 'clear_read',
      });
      return NextResponse.json({ success: true });
    }

    if (!idParam) {
      return NextResponse.json({ success: false, error: 'Notification ID is required.' }, { status: 400 });
    }

    await queryDb(`DELETE FROM creator_notifications WHERE id = $1 AND creator_id = $2`, [Number(idParam), Number(creator.id)]);
    const unreadRes = await queryDb(
      `SELECT COUNT(*)::int AS cnt FROM creator_notifications WHERE creator_id = $1 AND is_read = FALSE`,
      [Number(creator.id)]
    );
    emitNotificationsSync({
      room: `creator:${creator.id}`,
      event: 'creator:notification_sync',
      action: 'delete',
      id: Number(idParam),
      unreadCount: unreadRes.rows[0]?.cnt || 0,
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Creator notifications DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
