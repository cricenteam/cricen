import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

const ALLOWED_ROOM_TYPES = new Set(['single', 'double', 'triple', 'quad', 'dormitory', 'standard']);

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const {
      hostel_id,
      room_number,
      floor_number = 1,
      room_type = 'standard',
      capacity = 4,
      rent_monthly,
      description,
      is_active = true,
      auto_generate_seats = true,
    } = body;

    if (!hostel_id) {
      return NextResponse.json({ success: false, error: 'Hostel ID is required.' }, { status: 400 });
    }
    const auth = await verifyTeacherProvostAccess(request, context, hostel_id);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;

    if (!room_number?.trim()) {
      return NextResponse.json({ success: false, error: 'Room number is required.' }, { status: 400 });
    }
    const cleanType = String(room_type || 'standard').toLowerCase().trim();
    if (!ALLOWED_ROOM_TYPES.has(cleanType)) {
      return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
    }

    const parsedCap = Math.min(Math.max(parseInt(capacity, 10) || 1, 1), 100);
    const parsedFloor = Math.max(parseInt(floor_number, 10) || 1, 0);
    const cleanRoomNo = room_number.trim();

    await client.query('BEGIN');

    const hostelRes = await client.query(
      `SELECT id, monthly_fee FROM website_hostels WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, hostel_id]
    );
    if (hostelRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Hostel not found.' }, { status: 404 });
    }

    const dup = await client.query(
      `SELECT id FROM website_hostel_rooms WHERE hostel_id = $1 AND LOWER(room_number) = LOWER($2) LIMIT 1`,
      [hostel_id, cleanRoomNo]
    );
    if (dup.rows.length > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Room "${cleanRoomNo}" already exists in this hostel.` }, { status: 409 });
    }

    const finalRent =
      rent_monthly !== undefined && rent_monthly !== '' && rent_monthly !== null
        ? Math.max(0, parseFloat(rent_monthly) || 0)
        : Math.max(0, parseFloat(hostelRes.rows[0].monthly_fee || 0));

    const roomIns = await client.query(
      `INSERT INTO website_hostel_rooms (
         website_id, hostel_id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [website.id, hostel_id, cleanRoomNo, parsedFloor, cleanType, parsedCap, finalRent, description?.trim() || null, Boolean(is_active)]
    );
    const room = roomIns.rows[0];

    let generated = 0;
    if (auto_generate_seats) {
      for (let i = 1; i <= parsedCap; i++) {
        const seatIns = await client.query(
          `INSERT INTO website_hostel_seats (website_id, hostel_id, room_id, seat_number, status, is_active)
           VALUES ($1, $2, $3, $4, 'vacant', TRUE)
           ON CONFLICT (room_id, seat_number) DO NOTHING`,
          [website.id, hostel_id, room.id, `${cleanRoomNo}-S${i}`]
        );
        if ((seatIns.rowCount || 0) > 0) generated++;
      }
    }

    await client.query('COMMIT');
    await invalidateHostelsCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Room "${cleanRoomNo}" created with ${generated} vacant seat(s).`,
      room,
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error in provost POST room:', error);
    return NextResponse.json({ success: false, error: 'Failed to create room.' }, { status: 500 });
  } finally {
    client.release();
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
    const { id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 AND hostel_id = ANY($3::bigint[]) LIMIT 1`,
      [website.id, id, provostHostelIds]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden: Room not found in your provost hostel(s).' }, { status: 403 });
    }
    const existing = existingRes.rows[0];

    const nextRoomNo = room_number !== undefined ? room_number.trim() : existing.room_number;
    const nextType = room_type !== undefined ? String(room_type).toLowerCase().trim() : existing.room_type;
    if (!ALLOWED_ROOM_TYPES.has(nextType)) {
      return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
    }

    const upd = await queryDb(
      `UPDATE website_hostel_rooms
       SET room_number = $1, floor_number = $2, room_type = $3, capacity = $4, rent_monthly = $5,
           description = $6, is_active = $7, updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 AND website_id = $9
       RETURNING *`,
      [
        nextRoomNo,
        floor_number !== undefined ? Math.max(0, parseInt(floor_number, 10) || 0) : existing.floor_number,
        nextType,
        capacity !== undefined ? Math.max(1, parseInt(capacity, 10) || 1) : existing.capacity,
        rent_monthly !== undefined ? Math.max(0, parseFloat(rent_monthly) || 0) : existing.rent_monthly,
        description !== undefined ? description?.trim() || null : existing.description,
        is_active !== undefined ? Boolean(is_active) : existing.is_active,
        id,
        website.id,
      ]
    );

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Room updated successfully.', room: upd.rows[0] });
  } catch (error: any) {
    console.error('Error in provost PUT room:', error);
    return NextResponse.json({ success: false, error: 'Failed to update room.' }, { status: 500 });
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
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }

    const activeCheck = await queryDb(
      `SELECT id FROM website_hostel_allocations WHERE website_id = $1 AND room_id = $2 AND status IN ('pending', 'allocated') LIMIT 1`,
      [website.id, id]
    );
    if (activeCheck.rows.length > 0) {
      return NextResponse.json({ success: false, error: 'Cannot delete room while student seats are pending or allocated.' }, { status: 409 });
    }

    const del = await queryDb(
      `DELETE FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 AND hostel_id = ANY($3::bigint[]) RETURNING id, room_number`,
      [website.id, id, provostHostelIds]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden or room not found.' }, { status: 403 });
    }

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: `Room "${del.rows[0].room_number}" deleted.` });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to delete room.' }, { status: 500 });
  }
}
