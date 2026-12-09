import { NextResponse } from 'next/server';
import { pool } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateResidenceCache } from 'src/lib/redis/redisClient';

const ALLOWED_ROOM_TYPES = new Set(['single', 'double', 'triple', 'quad', 'dormitory', 'standard']);

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const {
      hall_id,
      room_number,
      floor_number = 1,
      room_type = 'standard',
      capacity = 4,
      rent_monthly,
      description,
      is_active = true,
      auto_generate_seats = true,
    } = body;

    if (!hall_id) {
      return NextResponse.json({ success: false, error: 'Hall selection is required.' }, { status: 400 });
    }

    const auth = await verifyTeacherProvostAccess(request, context, hall_id);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    if (!room_number?.trim()) {
      return NextResponse.json({ success: false, error: 'Room number is required.' }, { status: 400 });
    }
    const cleanRoomType = String(room_type || 'standard').toLowerCase().trim();
    if (!ALLOWED_ROOM_TYPES.has(cleanRoomType)) {
      return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
    }

    const { website } = auth;
    const cleanRoomNo = room_number.trim();
    await client.query('BEGIN');

    const hallRes = await client.query(
      `SELECT id, name, monthly_fee FROM website_halls WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, hall_id]
    );
    if (hallRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Hall not found.' }, { status: 404 });
    }
    const hall = hallRes.rows[0];

    const dupCheck = await client.query(
      `SELECT id FROM website_hall_rooms WHERE hall_id = $1 AND LOWER(room_number) = LOWER($2) LIMIT 1`,
      [hall_id, cleanRoomNo]
    );
    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Room "${cleanRoomNo}" already exists in ${hall.name}.` }, { status: 409 });
    }

    const numCapacity = Math.max(1, parseInt(capacity, 10) || 4);
    const parsedFloor = Math.max(1, parseInt(floor_number, 10) || 1);
    const hasExplicitRent = rent_monthly !== undefined && rent_monthly !== null && rent_monthly !== '';
    const finalRent = Math.max(0, hasExplicitRent ? parseFloat(rent_monthly) || 0 : parseFloat(hall.monthly_fee || 0) || 0);

    const insertRoom = await client.query(
      `INSERT INTO website_hall_rooms (
         website_id, hall_id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        website.id,
        hall_id,
        cleanRoomNo,
        parsedFloor,
        cleanRoomType,
        numCapacity,
        finalRent,
        description?.trim() || null,
        Boolean(is_active),
      ]
    );
    const newRoom = insertRoom.rows[0];

    if (auto_generate_seats) {
      for (let s = 1; s <= numCapacity; s++) {
        await client.query(
          `INSERT INTO website_hall_room_seats (website_id, hall_id, room_id, seat_number, status, is_active)
           VALUES ($1, $2, $3, $4, 'available', TRUE)
           ON CONFLICT DO NOTHING`,
          [website.id, hall_id, newRoom.id, `Seat-${s}`]
        );
      }
    }

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Room ${cleanRoomNo} created successfully.`,
      room: newRoom,
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error creating provost room:', error);
    return NextResponse.json({ success: false, error: 'Failed to create room.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, provostHallIds } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    const existingRes = await client.query(
      `SELECT r.*,
              (SELECT COUNT(*)::int FROM website_hall_room_seats s WHERE s.room_id = r.id AND s.status = 'allocated') AS allocated_count
       FROM website_hall_rooms r
       WHERE r.website_id = $1 AND r.id = $2
       FOR UPDATE OF r`,
      [website.id, id]
    );
    if (existingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];
    if (!provostHallIds.includes(Number(existing.hall_id))) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Forbidden: Not provost of this hall.' }, { status: 403 });
    }

    const nextCapacity = capacity !== undefined ? Math.max(1, parseInt(capacity, 10) || 1) : existing.capacity;
    if (nextCapacity < (existing.allocated_count || 0)) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: `Capacity cannot be lower than currently allocated seats (${existing.allocated_count}).` },
        { status: 400 }
      );
    }

    const cleanRoomType = room_type ? String(room_type).toLowerCase().trim() : existing.room_type;
    if (!ALLOWED_ROOM_TYPES.has(cleanRoomType)) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
    }

    const cleanRoomNo = room_number !== undefined ? room_number.trim() : existing.room_number;
    if (!cleanRoomNo) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Room number cannot be empty.' }, { status: 400 });
    }

    const upd = await client.query(
      `UPDATE website_hall_rooms
       SET room_number = $1,
           floor_number = $2,
           room_type = $3,
           capacity = $4,
           rent_monthly = $5,
           description = $6,
           is_active = $7,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 AND website_id = $9
       RETURNING *`,
      [
        cleanRoomNo,
        floor_number !== undefined ? Math.max(1, parseInt(floor_number, 10) || 1) : existing.floor_number,
        cleanRoomType,
        nextCapacity,
        rent_monthly !== undefined && rent_monthly !== '' ? Math.max(0, parseFloat(rent_monthly) || 0) : existing.rent_monthly,
        description !== undefined ? description?.trim() || null : existing.description,
        is_active !== undefined ? Boolean(is_active) : existing.is_active,
        id,
        website.id,
      ]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Room updated successfully.',
      room: upd.rows[0],
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error updating provost room:', error);
    return NextResponse.json({ success: false, error: 'Failed to update room.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, provostHallIds } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    const roomRes = await client.query(
      `SELECT r.id, r.hall_id, r.room_number,
              (SELECT COUNT(*)::int FROM website_hall_room_seats s WHERE s.room_id = r.id AND s.status = 'allocated') AS allocated_count
       FROM website_hall_rooms r
       WHERE r.website_id = $1 AND r.id = $2
       FOR UPDATE OF r`,
      [website.id, id]
    );
    if (roomRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }
    const room = roomRes.rows[0];
    if (!provostHallIds.includes(Number(room.hall_id))) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Forbidden: Not provost of this hall.' }, { status: 403 });
    }
    if ((room.allocated_count || 0) > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: `Cannot delete Room ${room.room_number} because it has active seat allocations.` },
        { status: 409 }
      );
    }

    await client.query(`DELETE FROM website_hall_rooms WHERE id = $1 AND website_id = $2`, [id, website.id]);
    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({ success: true, message: `Room ${room.room_number} deleted successfully.` });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error deleting provost room:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete room.' }, { status: 500 });
  } finally {
    client.release();
  }
}
