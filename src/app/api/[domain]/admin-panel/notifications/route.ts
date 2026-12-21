import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getAdminSession } from 'src/lib/middleware/admin';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { expandModuleKeys } from 'src/lib/modules/moduleMappings';
import { emitNotificationsSync } from 'src/lib/realtime/socketServer';

export const dynamic = 'force-dynamic';

async function resolveAdminActor(request: any, context: any) {
  const resolvedParams = await context?.params;
  const website = await resolveWebsiteFromRequest(request, { params: resolvedParams });
  if (!website) {
    return { error: 'Website not found', status: 404 };
  }

  const adminSession = await getAdminSession(request);
  if (adminSession && String(adminSession.websiteId || adminSession.website_id) === String(website.id)) {
    const allowedModules = Array.isArray(adminSession.allowedModules) ? adminSession.allowedModules : [];
    const expanded = new Set(expandModuleKeys(allowedModules));
    return {
      website,
      adminId: Number(adminSession.admin_id || adminSession.adminId || adminSession.admin?.id),
      isCreatorAdmin: false,
      allowedSet: expanded,
    };
  }

  const creatorSession = await getCreatorSession(request);
  if (creatorSession && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
    return {
      website,
      adminId: null,
      isCreatorAdmin: true,
      allowedSet: new Set<string>(['all']),
    };
  }

  return { error: 'Unauthorized', status: 401 };
}

export async function GET(request: any, context: any) {
  try {
    const actor = await resolveAdminActor(request, context);
    if ('error' in actor) {
      return NextResponse.json({ success: false, error: actor.error }, { status: actor.status });
    }

    const { searchParams } = new URL(request.url);
    const filter = String(searchParams.get('filter') || 'all').toLowerCase();
    const moduleFilter = String(searchParams.get('module') || '').toLowerCase().trim();
    const limit = Math.min(100, Math.max(10, parseInt(searchParams.get('limit') || '60', 10) || 60));

    const whereAdmin = actor.isCreatorAdmin ? 'admin_id IS NULL' : 'admin_id = $2';
    const queryParams = actor.isCreatorAdmin
      ? [Number(actor.website.id), limit]
      : [Number(actor.website.id), Number(actor.adminId), limit];

    const res = await queryDb(
      `SELECT id, website_id, admin_id, module_slug, type, title, message, link,
              reference_type, reference_id, metadata, is_read, read_at, created_at
       FROM admin_notifications
       WHERE website_id = $1 AND ${whereAdmin}
       ORDER BY created_at DESC, id DESC
       LIMIT $${queryParams.length}`,
      queryParams
    );

    const hasAll = actor.isCreatorAdmin || actor.allowedSet.has('all');
    const visibleRows = (res.rows || []).filter((row: any) => {
      if (hasAll) return true;
      const expandedRow = expandModuleKeys(String(row.module_slug || ''));
      return expandedRow.some((s) => actor.allowedSet.has(s));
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
    console.error('Admin notifications GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const actor = await resolveAdminActor(request, context);
    if ('error' in actor) {
      return NextResponse.json({ success: false, error: actor.error }, { status: actor.status });
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'mark_read').toLowerCase();
    const whereAdmin = actor.isCreatorAdmin ? 'admin_id IS NULL' : 'admin_id = $2';

    const adminRoom = actor.isCreatorAdmin
      ? `admin:${actor.website.id}:admin`
      : `admin:${actor.website.id}:${actor.adminId}`;

    if (action === 'mark_all_read') {
      const params = actor.isCreatorAdmin ? [Number(actor.website.id)] : [Number(actor.website.id), Number(actor.adminId)];
      await queryDb(
        `UPDATE admin_notifications
         SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $1 AND ${whereAdmin} AND is_read = FALSE`,
        params
      );
      emitNotificationsSync({
        room: adminRoom,
        event: 'admin:notification_sync',
        action: 'mark_all_read',
        unreadCount: 0,
      });
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    const notificationId = Number(body.id || body.notificationId);
    if (!notificationId) {
      return NextResponse.json({ success: false, error: 'Notification ID is required.' }, { status: 400 });
    }

    const updParams = actor.isCreatorAdmin
      ? [notificationId, Number(actor.website.id)]
      : [notificationId, Number(actor.website.id), Number(actor.adminId)];
    const updWhere = actor.isCreatorAdmin ? 'id = $1 AND website_id = $2 AND admin_id IS NULL' : 'id = $1 AND website_id = $2 AND admin_id = $3';

    await queryDb(
      `UPDATE admin_notifications
       SET is_read = TRUE, read_at = COALESCE(read_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
       WHERE ${updWhere}`,
      updParams
    );

    const cntParams = actor.isCreatorAdmin ? [Number(actor.website.id)] : [Number(actor.website.id), Number(actor.adminId)];
    const unreadRes = await queryDb(
      `SELECT COUNT(*)::int AS cnt FROM admin_notifications WHERE website_id = $1 AND ${whereAdmin} AND is_read = FALSE`,
      cntParams
    );
    const nextUnread = unreadRes.rows[0]?.cnt || 0;
    emitNotificationsSync({
      room: adminRoom,
      event: 'admin:notification_sync',
      action: 'mark_read',
      id: notificationId,
      unreadCount: nextUnread,
    });

    return NextResponse.json({
      success: true,
      unreadCount: nextUnread,
    });
  } catch (error: any) {
    console.error('Admin notifications POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export const PATCH = POST;

export async function DELETE(request: any, context: any) {
  try {
    const actor = await resolveAdminActor(request, context);
    if ('error' in actor) {
      return NextResponse.json({ success: false, error: actor.error }, { status: actor.status });
    }

    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get('id');
    const clearRead = searchParams.get('clearRead') === 'true';
    const adminRoom = actor.isCreatorAdmin
      ? `admin:${actor.website.id}:admin`
      : `admin:${actor.website.id}:${actor.adminId}`;

    if (clearRead) {
      const params = actor.isCreatorAdmin ? [Number(actor.website.id)] : [Number(actor.website.id), Number(actor.adminId)];
      const whereAdmin = actor.isCreatorAdmin ? 'admin_id IS NULL' : 'admin_id = $2';
      await queryDb(`DELETE FROM admin_notifications WHERE website_id = $1 AND ${whereAdmin} AND is_read = TRUE`, params);
      emitNotificationsSync({
        room: adminRoom,
        event: 'admin:notification_sync',
        action: 'clear_read',
      });
      return NextResponse.json({ success: true });
    }

    if (!idParam) {
      return NextResponse.json({ success: false, error: 'Notification ID is required.' }, { status: 400 });
    }

    const delParams = actor.isCreatorAdmin
      ? [Number(idParam), Number(actor.website.id)]
      : [Number(idParam), Number(actor.website.id), Number(actor.adminId)];
    const delWhere = actor.isCreatorAdmin ? 'id = $1 AND website_id = $2 AND admin_id IS NULL' : 'id = $1 AND website_id = $2 AND admin_id = $3';

    await queryDb(`DELETE FROM admin_notifications WHERE ${delWhere}`, delParams);
    const cntParams = actor.isCreatorAdmin ? [Number(actor.website.id)] : [Number(actor.website.id), Number(actor.adminId)];
    const whereAdmin = actor.isCreatorAdmin ? 'admin_id IS NULL' : 'admin_id = $2';
    const unreadRes = await queryDb(
      `SELECT COUNT(*)::int AS cnt FROM admin_notifications WHERE website_id = $1 AND ${whereAdmin} AND is_read = FALSE`,
      cntParams
    );
    emitNotificationsSync({
      room: adminRoom,
      event: 'admin:notification_sync',
      action: 'delete',
      id: Number(idParam),
      unreadCount: unreadRes.rows[0]?.cnt || 0,
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Admin notifications DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
