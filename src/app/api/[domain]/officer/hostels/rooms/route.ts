import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchHostelRoomsCache, invalidateHostelsCache } from 'src/lib/redis/redisClient';

const ALLOWED_ROOM_TYPES = new Set(['single', 'double', 'triple', 'quad', 'dormitory', 'standard']);

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hostelId = searchParams.get('hostel_id') || '';
    const floor = searchParams.get('floor') || '';
    const roomType = searchParams.get('room_type') || '';
    const search = searchParams.get('search')?.trim() || '';
    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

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
        const pf = parseInt(floor, 10);
        if (Number.isFinite(pf)) {
          conditions.push(`r.floor_number = $${pIdx++}`);
          values.push(pf);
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

      const res = await queryDb(
        `SELECT r.*, h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee,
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
      return res.rows;
    });

    return NextResponse.json({ success: true, currency, academicConfig, permissions, payload: { rooms, currency, academicConfig, permissions } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to load rooms.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'create');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const { hostel_id, room_number, floor_number = 1, room_type = 'standard', capacity = 4, rent_monthly, description, is_active = true, auto_generate_seats = true } = body;
    if (!hostel_id || !room_number?.trim()) return NextResponse.json({ success: false, error: 'Hostel ID and room number are required.' }, { status: 400 });
    const cleanType = String(room_type || 'standard').toLowerCase().trim();
    if (!ALLOWED_ROOM_TYPES.has(cleanType)) return NextResponse.json({ success: false, error: 'Invalid room type.' }, { status: 400 });

    const parsedCap = Math.min(Math.max(parseInt(capacity, 10) || 1, 1), 100);
    const cleanRoomNo = room_number.trim();
    await client.query('BEGIN');

    const hostelCheck = await client.query(`SELECT id, monthly_fee FROM website_hostels WHERE website_id = $1 AND id = $2 LIMIT 1`, [website.id, hostel_id]);
    if (hostelCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Hostel not found.' }, { status: 404 });
    }
    const finalRent = rent_monthly !== undefined && rent_monthly !== '' ? Math.max(0, parseFloat(rent_monthly) || 0) : Math.max(0, parseFloat(hostelCheck.rows[0].monthly_fee || 0));

    const ins = await client.query(
      `INSERT INTO website_hostel_rooms (website_id, hostel_id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [website.id, hostel_id, cleanRoomNo, Math.max(0, parseInt(floor_number, 10) || 1), cleanType, parsedCap, finalRent, description?.trim() || null, Boolean(is_active)]
    );
    const room = ins.rows[0];
    if (auto_generate_seats) {
      for (let i = 1; i <= parsedCap; i++) {
        await client.query(
          `INSERT INTO website_hostel_seats (website_id, hostel_id, room_id, seat_number, status, is_active)
           VALUES ($1, $2, $3, $4, 'vacant', TRUE) ON CONFLICT (room_id, seat_number) DO NOTHING`,
          [website.id, hostel_id, room.id, `${cleanRoomNo}-S${i}`]
        );
      }
    }
    await client.query('COMMIT');
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Room created.', payload: { room } }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error?.message || 'Failed to create room.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'update');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, room_number, floor_number, room_type, capacity, rent_monthly, description, is_active } = body;
    if (!id) return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });

    const existingRes = await queryDb(`SELECT * FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 LIMIT 1`, [website.id, id]);
    if (existingRes.rows.length === 0) return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    const ex = existingRes.rows[0];
    const upd = await queryDb(
      `UPDATE website_hostel_rooms
       SET room_number = $1, floor_number = $2, room_type = $3, capacity = $4, rent_monthly = $5,
           description = $6, is_active = $7, updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 AND website_id = $9 RETURNING *`,
      [
        room_number?.trim() || ex.room_number,
        floor_number !== undefined ? Math.max(0, parseInt(floor_number, 10) || 0) : ex.floor_number,
        room_type ? String(room_type).toLowerCase() : ex.room_type,
        capacity !== undefined ? Math.max(1, parseInt(capacity, 10) || 1) : ex.capacity,
        rent_monthly !== undefined ? Math.max(0, parseFloat(rent_monthly) || 0) : ex.rent_monthly,
        description !== undefined ? description?.trim() || null : ex.description,
        is_active !== undefined ? Boolean(is_active) : ex.is_active,
        id,
        website.id,
      ]
    );
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Room updated.', payload: { room: upd.rows[0] } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to update room.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'delete');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    const activeCheck = await queryDb(`SELECT id FROM website_hostel_allocations WHERE website_id = $1 AND room_id = $2 AND status IN ('pending', 'allocated') LIMIT 1`, [website.id, id]);
    if (activeCheck.rows.length > 0) return NextResponse.json({ success: false, error: 'Room has active/pending allocations.' }, { status: 409 });
    await queryDb(`DELETE FROM website_hostel_rooms WHERE website_id = $1 AND id = $2`, [website.id, id]);
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Room deleted.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to delete room.' }, { status: 500 });
  }
}
