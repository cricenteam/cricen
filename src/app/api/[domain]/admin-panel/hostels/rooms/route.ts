import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchHostelRoomsCache, invalidateHostelsCache } from 'src/lib/redis/redisClient';

const ALLOWED_ROOM_TYPES = new Set(['single', 'double', 'triple', 'quad', 'dormitory', 'standard']);

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hostelId = searchParams.get('hostel_id') || '';
    const roomId = searchParams.get('id') || '';
    const floor = searchParams.get('floor') || '';
    const roomType = searchParams.get('room_type') || '';
    const search = searchParams.get('search')?.trim() || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    if (roomId) {
      const detail = await fetchHostelRoomsCache(website.id, `detail:${roomId}`, async () => {
        const roomRes = await queryDb(
          `SELECT r.*,
                  h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee,
                  COUNT(s.id)::int AS total_seats,
                  COUNT(CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
                  COUNT(CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
                  COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                  COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                  COUNT(CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
           FROM website_hostel_rooms r
           JOIN website_hostels h ON r.hostel_id = h.id
           LEFT JOIN website_hostel_seats s ON r.id = s.room_id
           WHERE r.website_id = $1 AND r.id = $2
           GROUP BY r.id, h.name, h.code, h.gender, h.monthly_fee`,
          [website.id, roomId]
        );
        if (roomRes.rows.length === 0) return null;

        const seatsRes = await queryDb(
          `SELECT s.*,
                  a.id AS allocation_id, a.student_id, a.allocated_date, a.fee_monthly,
                  a.status AS allocation_status, a.admission_fee_paid,
                  stu.registration_no AS student_reg, stu.roll_no AS student_roll,
                  COALESCE(info.name, info.data->>'name') AS student_name,
                  COALESCE(info.email, info.data->>'email') AS student_email,
                  COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                  dept.name AS department_name,
                  cls.name AS class_name,
                  sec.name AS section_name,
                  ses.name AS session_name
           FROM website_hostel_seats s
           LEFT JOIN website_hostel_allocations a ON s.id = a.seat_id AND a.status IN ('pending', 'allocated')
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

    const cacheKey = `list:h=${hostelId || 'all'}:fl=${floor || 'all'}:rt=${roomType || 'all'}:q=${search.toLowerCase()}`;
    const rooms = await fetchHostelRoomsCache(website.id, cacheKey, async () => {
      const conditions = ['r.website_id = $1'];
      const values: any[] = [website.id];
      let pIdx = 2;
      if (hostelId) {
        conditions.push(`r.hostel_id = $${pIdx++}`);
        values.push(hostelId);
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
        conditions.push(`(r.room_number ILIKE $${pIdx} OR h.name ILIKE $${pIdx} OR COALESCE(r.description, '') ILIKE $${pIdx})`);
        values.push(`%${search}%`);
        pIdx++;
      }

      const roomsRes = await queryDb(
        `SELECT r.*,
                h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee,
                COUNT(s.id)::int AS total_seats,
                COUNT(CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
                COUNT(CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
                COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats
         FROM website_hostel_rooms r
         JOIN website_hostels h ON r.hostel_id = h.id
         LEFT JOIN website_hostel_seats s ON r.id = s.room_id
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
    console.error('Error fetching hostel rooms:', error);
    return NextResponse.json({ success: false, error: 'Failed to load rooms.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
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
    if (!room_number?.trim()) {
      return NextResponse.json({ success: false, error: 'Room number is required.' }, { status: 400 });
    }
    const cleanRoomType = String(room_type || 'standard').toLowerCase().trim();
    if (!ALLOWED_ROOM_TYPES.has(cleanRoomType)) {
      return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
    }

    const parsedCap = Math.min(Math.max(parseInt(capacity, 10) || 1, 1), 100);
    const parsedFloor = Math.max(parseInt(floor_number, 10) || 1, 0);
    const cleanRoomNo = room_number.trim();

    await client.query('BEGIN');

    const hostelCheck = await client.query(
      `SELECT id, monthly_fee FROM website_hostels WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, hostel_id]
    );
    if (hostelCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Hostel not found.' }, { status: 404 });
    }

    const dupCheck = await client.query(
      `SELECT id FROM website_hostel_rooms WHERE hostel_id = $1 AND LOWER(room_number) = LOWER($2) LIMIT 1`,
      [hostel_id, cleanRoomNo]
    );
    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Room "${cleanRoomNo}" already exists in this hostel.` }, { status: 409 });
    }

    const finalRent =
      rent_monthly !== undefined && rent_monthly !== '' && rent_monthly !== null
        ? Math.max(0, parseFloat(rent_monthly) || 0)
        : Math.max(0, parseFloat(hostelCheck.rows[0].monthly_fee || 0));

    const insertRoom = await client.query(
      `INSERT INTO website_hostel_rooms (
         website_id, hostel_id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [website.id, hostel_id, cleanRoomNo, parsedFloor, cleanRoomType, parsedCap, finalRent, description?.trim() || null, Boolean(is_active)]
    );
    const room = insertRoom.rows[0];

    let generatedSeats: any[] = [];
    if (auto_generate_seats) {
      for (let i = 1; i <= parsedCap; i++) {
        const seatLabel = `${cleanRoomNo}-S${i}`;
        const seatIns = await client.query(
          `INSERT INTO website_hostel_seats (website_id, hostel_id, room_id, seat_number, status, is_active)
           VALUES ($1, $2, $3, $4, 'vacant', TRUE)
           ON CONFLICT (room_id, seat_number) DO NOTHING
           RETURNING *`,
          [website.id, hostel_id, room.id, seatLabel]
        );
        if (seatIns.rows[0]) generatedSeats.push(seatIns.rows[0]);
      }
    }

    await client.query('COMMIT');
    await invalidateHostelsCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Room "${cleanRoomNo}" created with ${generatedSeats.length} vacant seat(s).`,
      payload: { room, seats: generatedSeats },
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
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'update');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, id]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    const nextRoomNo = room_number !== undefined ? room_number.trim() : existing.room_number;
    if (!nextRoomNo) {
      return NextResponse.json({ success: false, error: 'Room number cannot be empty.' }, { status: 400 });
    }

    const nextType = room_type !== undefined ? String(room_type).toLowerCase().trim() : existing.room_type;
    if (!ALLOWED_ROOM_TYPES.has(nextType)) {
      return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });
    }

    const dup = await queryDb(
      `SELECT id FROM website_hostel_rooms WHERE hostel_id = $1 AND LOWER(room_number) = LOWER($2) AND id <> $3 LIMIT 1`,
      [existing.hostel_id, nextRoomNo, id]
    );
    if (dup.rows.length > 0) {
      return NextResponse.json({ success: false, error: `Room "${nextRoomNo}" already exists in this hostel.` }, { status: 409 });
    }

    const upd = await queryDb(
      `UPDATE website_hostel_rooms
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

    return NextResponse.json({
      success: true,
      message: 'Room updated successfully.',
      payload: { room: upd.rows[0] },
    });
  } catch (error: any) {
    console.error('Error updating room:', error);
    return NextResponse.json({ success: false, error: 'Failed to update room.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }

    const activeCheck = await queryDb(
      `SELECT COUNT(*)::int AS cnt FROM website_hostel_allocations WHERE website_id = $1 AND room_id = $2 AND status IN ('pending', 'allocated')`,
      [website.id, id]
    );
    if ((activeCheck.rows[0]?.cnt || 0) > 0) {
      return NextResponse.json({
        success: false,
        error: 'Cannot delete room with pending or allocated student seats. Unallocate seats first.',
      }, { status: 409 });
    }

    const del = await queryDb(
      `DELETE FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 RETURNING id, room_number`,
      [website.id, id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: `Room "${del.rows[0].room_number}" deleted.` });
  } catch (error: any) {
    console.error('Error deleting room:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete room.' }, { status: 500 });
  }
}
