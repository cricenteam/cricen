import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getResidenceActionPermissions, verifyResidenceStaffAccess } from 'src/lib/middleware/residence-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchResidenceRoomsCache, invalidateResidenceCache } from 'src/lib/redis/redisClient';

const ALLOWED_ROOM_TYPES = new Set(['single', 'double', 'triple', 'quad', 'dormitory', 'standard']);

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hallId = searchParams.get('hall_id') || '';
    const roomId = searchParams.get('id') || '';
    const floor = searchParams.get('floor') || '';
    const roomType = searchParams.get('room_type') || '';
    const search = searchParams.get('search')?.trim() || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getResidenceActionPermissions(auth);
    const currency = website.currency || 'BDT';

    if (roomId) {
      const detail = await fetchResidenceRoomsCache(website.id, `detail:${roomId}`, async () => {
        const roomRes = await queryDb(
          `SELECT r.*,
                  h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee,
                  COUNT(s.id)::int AS total_seats,
                  COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                  COUNT(CASE WHEN s.status = 'available' THEN s.id END)::int AS available_seats,
                  COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                  COUNT(CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
           FROM website_hall_rooms r
           JOIN website_halls h ON r.hall_id = h.id
           LEFT JOIN website_hall_room_seats s ON r.id = s.room_id
           WHERE r.website_id = $1 AND r.id = $2
           GROUP BY r.id, h.name, h.code, h.gender, h.monthly_fee`,
          [website.id, roomId]
        );
        if (roomRes.rows.length === 0) return null;

        const seatsRes = await queryDb(
          `SELECT s.*,
                  a.id AS allocation_id, a.student_id, a.allocated_date, a.fee_monthly,
                  stu.registration_no AS student_reg, stu.roll_no AS student_roll,
                  COALESCE(info.name, info.data->>'name') AS student_name,
                  COALESCE(info.email, info.data->>'email') AS student_email,
                  COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                  dept.name AS department_name,
                  cls.name AS class_name,
                  sec.name AS section_name,
                  ses.name AS session_name
           FROM website_hall_room_seats s
           LEFT JOIN website_hall_seat_allocations a ON s.id = a.seat_id AND a.status = 'active'
           LEFT JOIN website_students stu ON a.student_id = stu.id
           LEFT JOIN website_student_info info ON stu.id = info.student_id
           LEFT JOIN website_departments dept ON stu.department_id = dept.id
           LEFT JOIN website_classes cls ON stu.class_id = cls.id
           LEFT JOIN website_sections sec ON stu.section_id = sec.id
           LEFT JOIN website_sessions ses ON stu.session_id = ses.id
           WHERE s.website_id = $1 AND s.room_id = $2
           ORDER BY s.id ASC, s.seat_number ASC`,
          [website.id, roomId]
        );
        return {
          room: roomRes.rows[0],
          seats: seatsRes.rows,
        };
      });

      if (!detail) {
        return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        currency,
        academicConfig,
        permissions,
        payload: { ...detail, currency, academicConfig, permissions },
      });
    }

    const cacheKey = `list:h=${hallId || 'all'}:fl=${floor || 'all'}:rt=${roomType || 'all'}:q=${search.toLowerCase()}`;
    const rooms = await fetchResidenceRoomsCache(website.id, cacheKey, async () => {
      const conditions = ['r.website_id = $1'];
      const values: any[] = [website.id];
      let pIdx = 2;
      if (hallId) {
        conditions.push(`r.hall_id = $${pIdx++}`);
        values.push(hallId);
      }
      if (floor && floor !== 'all') {
        const parsedFloor = parseInt(floor, 10);
        if (Number.isFinite(parsedFloor)) {
          conditions.push(`r.floor_number = $${pIdx++}`);
          values.push(parsedFloor);
        }
      }
      if (roomType && roomType !== 'all') {
        conditions.push(`r.room_type = $${pIdx++}`);
        values.push(roomType);
      }
      if (search) {
        conditions.push(`(r.room_number ILIKE $${pIdx} OR h.name ILIKE $${pIdx})`);
        values.push(`%${search}%`);
        pIdx++;
      }

      const roomsRes = await queryDb(
        `SELECT r.*,
                h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee,
                COUNT(s.id)::int AS total_seats,
                COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                COUNT(CASE WHEN s.status = 'available' THEN s.id END)::int AS available_seats,
                COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                COUNT(CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
         FROM website_hall_rooms r
         JOIN website_halls h ON r.hall_id = h.id
         LEFT JOIN website_hall_room_seats s ON r.id = s.room_id
         WHERE ${conditions.join(' AND ')}
         GROUP BY r.id, h.name, h.code, h.gender, h.monthly_fee
         ORDER BY h.name ASC, r.floor_number ASC, r.room_number ASC`,
        values
      );
      return roomsRes.rows;
    });

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: {
        rooms,
        currency,
        academicConfig,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching rooms:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch rooms.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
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
      return NextResponse.json({ success: false, error: 'Hall is required.' }, { status: 400 });
    }
    if (!room_number?.trim()) {
      return NextResponse.json({ success: false, error: 'Room number is required.' }, { status: 400 });
    }
    const cleanRoomType = String(room_type || 'standard').toLowerCase().trim();
    if (!ALLOWED_ROOM_TYPES.has(cleanRoomType)) {
      return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
    }

    const cleanRoomNo = room_number.trim();
    await client.query('BEGIN');

    const hallRes = await client.query(
      `SELECT id, name, monthly_fee FROM website_halls WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, hall_id]
    );
    if (hallRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Selected hall not found.' }, { status: 404 });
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
         website_id, hall_id, room_number, floor_number,
         room_type, capacity, rent_monthly, description, is_active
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
          `INSERT INTO website_hall_room_seats (
             website_id, hall_id, room_id, seat_number, status, is_active
           )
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
      message: `Room "${cleanRoomNo}" created successfully with ${auto_generate_seats ? numCapacity : 0} seats.`,
      payload: { room: newRoom },
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error creating room:', error);
    return NextResponse.json({ success: false, error: 'Failed to create room.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'update');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const {
      id,
      room_number,
      floor_number,
      room_type,
      capacity,
      rent_monthly,
      description,
      is_active,
      sync_seats = true,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }
    if (room_type !== undefined) {
      const cleanRoomType = String(room_type).toLowerCase().trim();
      if (!ALLOWED_ROOM_TYPES.has(cleanRoomType)) {
        return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
      }
    }

    await client.query('BEGIN');

    const roomCheck = await client.query(
      `SELECT id, hall_id, capacity FROM website_hall_rooms WHERE website_id = $1 AND id = $2 FOR UPDATE`,
      [website.id, id]
    );
    if (roomCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Room record not found.' }, { status: 404 });
    }
    const currentRoom = roomCheck.rows[0];

    if (room_number?.trim()) {
      const dupCheck = await client.query(
        `SELECT id FROM website_hall_rooms WHERE hall_id = $1 AND LOWER(room_number) = LOWER($2) AND id != $3 LIMIT 1`,
        [currentRoom.hall_id, room_number.trim(), id]
      );
      if (dupCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: `Room "${room_number.trim()}" already exists in this hall.` }, { status: 409 });
      }
    }

    const seatStatsRes = await client.query(
      `SELECT
         COUNT(*)::int AS total_seats,
         COUNT(*) FILTER (WHERE status = 'allocated')::int AS allocated_seats,
         ARRAY_AGG(seat_number) AS existing_numbers
       FROM website_hall_room_seats
       WHERE website_id = $1 AND room_id = $2`,
      [website.id, id]
    );
    const totalExistingSeats = seatStatsRes.rows[0]?.total_seats || 0;
    const allocatedSeats = seatStatsRes.rows[0]?.allocated_seats || 0;
    const existingSeatNames = new Set(
      (seatStatsRes.rows[0]?.existing_numbers || []).filter(Boolean).map((n: string) => String(n).toLowerCase())
    );

    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    const parsedCapacity =
      has('capacity') && capacity !== '' && capacity !== null
        ? Math.max(1, parseInt(capacity, 10) || 1)
        : null;

    if (parsedCapacity !== null && parsedCapacity < allocatedSeats) {
      await client.query('ROLLBACK');
      return NextResponse.json({
        success: false,
        error: `Cannot reduce room capacity below ${allocatedSeats} currently occupied seat(s).`,
      }, { status: 409 });
    }

    const updateRes = await client.query(
      `UPDATE website_hall_rooms
       SET room_number = COALESCE($1, room_number),
           floor_number = COALESCE($2, floor_number),
           room_type = COALESCE($3, room_type),
           capacity = COALESCE($4, capacity),
           rent_monthly = COALESCE($5, rent_monthly),
           description = CASE WHEN $6 THEN $7 ELSE description END,
           is_active = COALESCE($8, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $9 AND id = $10
       RETURNING *`,
      [
        room_number?.trim() || null,
        has('floor_number') && floor_number !== '' && floor_number !== null ? Math.max(1, parseInt(floor_number, 10) || 1) : null,
        room_type ? String(room_type).toLowerCase().trim() : null,
        parsedCapacity,
        has('rent_monthly') && rent_monthly !== '' && rent_monthly !== null ? Math.max(0, parseFloat(rent_monthly) || 0) : null,
        has('description'), description?.trim() || null,
        has('is_active') && is_active !== undefined ? Boolean(is_active) : null,
        website.id,
        id,
      ]
    );

    if (sync_seats && parsedCapacity !== null && parsedCapacity > totalExistingSeats) {
      let toAdd = parsedCapacity - totalExistingSeats;
      let counter = 1;
      while (toAdd > 0) {
        const candidate = `Seat-${counter++}`;
        if (!existingSeatNames.has(candidate.toLowerCase())) {
          await client.query(
            `INSERT INTO website_hall_room_seats (
               website_id, hall_id, room_id, seat_number, status, is_active
             ) VALUES ($1, $2, $3, $4, 'available', TRUE)
             ON CONFLICT DO NOTHING`,
            [website.id, currentRoom.hall_id, id, candidate]
          );
          existingSeatNames.add(candidate.toLowerCase());
          toAdd--;
        }
      }
    }

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Room updated successfully.',
      payload: { room: updateRes.rows[0] },
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error updating room:', error);
    return NextResponse.json({ success: false, error: 'Failed to update room.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }

    const activeAlloc = await queryDb(
      `SELECT id FROM website_hall_seat_allocations WHERE website_id = $1 AND room_id = $2 AND status = 'active' LIMIT 1`,
      [website.id, id]
    );
    if (activeAlloc.rows.length > 0) {
      return NextResponse.json({
        success: false,
        error: 'Cannot delete room with active seat allocations. Please vacate resident students first.',
      }, { status: 409 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_hall_rooms WHERE website_id = $1 AND id = $2 RETURNING id, room_number`,
      [website.id, id]
    );
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }

    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Room "${delRes.rows[0].room_number}" deleted successfully.`,
      payload: { deletedId: delRes.rows[0].id },
    });
  } catch (error: any) {
    console.error('Error deleting room:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete room.' }, { status: 500 });
  }
}
