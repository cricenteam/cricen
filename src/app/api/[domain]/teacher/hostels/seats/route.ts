import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

const ALLOWED_MANUAL_SEAT_STATUSES = new Set(['vacant', 'maintenance', 'reserved']);

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, provostHostelIds } = auth;
    const body = await request.json().catch(() => ({}));
    const { room_id, seat_number, status = 'vacant', is_active = true } = body;

    if (!room_id || !seat_number?.trim()) {
      return NextResponse.json({ success: false, error: 'Room ID and seat number are required.' }, { status: 400 });
    }

    const roomRes = await queryDb(
      `SELECT id, hostel_id FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 AND hostel_id = ANY($3::bigint[]) LIMIT 1`,
      [website.id, room_id, provostHostelIds]
    );
    if (roomRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden: Room is not under your provost hostel(s).' }, { status: 403 });
    }

    const cleanStatus = String(status || 'vacant').toLowerCase().trim();
    if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus)) {
      return NextResponse.json({ success: false, error: 'Initial status must be vacant, maintenance, or reserved.' }, { status: 400 });
    }

    const dup = await queryDb(
      `SELECT id FROM website_hostel_seats WHERE room_id = $1 AND LOWER(seat_number) = LOWER($2) LIMIT 1`,
      [room_id, seat_number.trim()]
    );
    if (dup.rows.length > 0) {
      return NextResponse.json({ success: false, error: `Seat "${seat_number.trim()}" already exists.` }, { status: 409 });
    }

    const ins = await queryDb(
      `INSERT INTO website_hostel_seats (website_id, hostel_id, room_id, seat_number, status, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [website.id, roomRes.rows[0].hostel_id, room_id, seat_number.trim(), cleanStatus, Boolean(is_active)]
    );

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Seat created.', seat: ins.rows[0] }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to create seat.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, provostHostelIds } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, seat_number, status, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_hostel_seats WHERE website_id = $1 AND id = $2 AND hostel_id = ANY($3::bigint[]) LIMIT 1`,
      [website.id, id, provostHostelIds]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden: Seat not found in your provost hostel(s).' }, { status: 403 });
    }
    const existing = existingRes.rows[0];

    let nextStatus = existing.status;
    if (status !== undefined && status !== existing.status) {
      if (['pending', 'allocated'].includes(existing.status)) {
        return NextResponse.json({ success: false, error: `Seat has a "${existing.status}" student allocation. Unallocate first.` }, { status: 409 });
      }
      const cleanStatus = String(status).toLowerCase().trim();
      if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus)) {
        return NextResponse.json({ success: false, error: 'Manual status must be vacant, maintenance, or reserved.' }, { status: 400 });
      }
      nextStatus = cleanStatus;
    }

    const upd = await queryDb(
      `UPDATE website_hostel_seats
       SET seat_number = $1, status = $2, is_active = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5 RETURNING *`,
      [seat_number?.trim() || existing.seat_number, nextStatus, is_active !== undefined ? Boolean(is_active) : existing.is_active, id, website.id]
    );

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Seat updated.', seat: upd.rows[0] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to update seat.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, provostHostelIds } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    const activeCheck = await queryDb(
      `SELECT id FROM website_hostel_allocations WHERE website_id = $1 AND seat_id = $2 AND status IN ('pending', 'allocated') LIMIT 1`,
      [website.id, id]
    );
    if (activeCheck.rows.length > 0) {
      return NextResponse.json({ success: false, error: 'Cannot delete seat with an active or pending allocation.' }, { status: 409 });
    }

    const del = await queryDb(
      `DELETE FROM website_hostel_seats WHERE website_id = $1 AND id = $2 AND hostel_id = ANY($3::bigint[]) RETURNING id`,
      [website.id, id, provostHostelIds]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden or seat not found.' }, { status: 403 });
    }

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Seat deleted.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to delete seat.' }, { status: 500 });
  }
}
