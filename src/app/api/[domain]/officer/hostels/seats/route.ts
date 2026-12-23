import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

const ALLOWED_MANUAL_SEAT_STATUSES = new Set(['vacant', 'maintenance', 'reserved']);

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hostelId = searchParams.get('hostel_id') || '';
    const roomId = searchParams.get('room_id') || '';
    const status = searchParams.get('status') || '';
    const search = searchParams.get('search')?.trim() || '';
    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const conditions = ['s.website_id = $1'];
    const values: any[] = [website.id];
    let pIdx = 2;
    if (hostelId) {
      conditions.push(`s.hostel_id = $${pIdx++}`);
      values.push(hostelId);
    }
    if (roomId) {
      conditions.push(`s.room_id = $${pIdx++}`);
      values.push(roomId);
    }
    if (status && status !== 'all') {
      conditions.push(`s.status = $${pIdx++}`);
      values.push(status);
    }
    if (search) {
      conditions.push(`(s.seat_number ILIKE $${pIdx} OR r.room_number ILIKE $${pIdx} OR h.name ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx})`);
      values.push(`%${search}%`);
      pIdx++;
    }

    const seatsRes = await queryDb(
      `SELECT s.*, r.room_number, r.floor_number, r.room_type, r.rent_monthly,
              h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee,
              a.id AS allocation_id, a.student_id, a.allocated_date, a.fee_monthly, a.status AS allocation_status, a.admission_fee_paid,
              stu.registration_no, stu.roll_no,
              COALESCE(info.name, info.data->>'name') AS student_name,
              COALESCE(info.number, info.phone, info.data->>'number') AS student_number
       FROM website_hostel_seats s
       JOIN website_hostel_rooms r ON s.room_id = r.id
       JOIN website_hostels h ON s.hostel_id = h.id
       LEFT JOIN website_hostel_allocations a ON s.id = a.seat_id AND a.status IN ('pending', 'allocated')
       LEFT JOIN website_students stu ON a.student_id = stu.id
       LEFT JOIN website_student_info info ON stu.id = info.student_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY h.name ASC, r.room_number ASC, s.id ASC`,
      values
    );

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: { seats: seatsRes.rows, currency, academicConfig, permissions },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to load seats.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'create');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const { room_id, seat_number, status = 'vacant', is_active = true } = body;
    if (!room_id || !seat_number?.trim()) return NextResponse.json({ success: false, error: 'Room ID and seat number are required.' }, { status: 400 });
    const cleanStatus = String(status || 'vacant').toLowerCase().trim();
    if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus)) return NextResponse.json({ success: false, error: 'Initial status must be vacant, maintenance, or reserved.' }, { status: 400 });

    const roomRes = await queryDb(`SELECT id, hostel_id FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 LIMIT 1`, [website.id, room_id]);
    if (roomRes.rows.length === 0) return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });

    const ins = await queryDb(
      `INSERT INTO website_hostel_seats (website_id, hostel_id, room_id, seat_number, status, is_active) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [website.id, roomRes.rows[0].hostel_id, room_id, seat_number.trim(), cleanStatus, Boolean(is_active)]
    );
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Seat created.', payload: { seat: ins.rows[0] } }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to create seat.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'update');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, seat_number, status, is_active } = body;
    if (!id) return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });

    const exRes = await queryDb(`SELECT * FROM website_hostel_seats WHERE website_id = $1 AND id = $2 LIMIT 1`, [website.id, id]);
    if (exRes.rows.length === 0) return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    const ex = exRes.rows[0];
    let nextStatus = ex.status;
    if (status !== undefined && status !== ex.status) {
      if (['pending', 'allocated'].includes(ex.status)) return NextResponse.json({ success: false, error: 'Unallocate student first.' }, { status: 409 });
      const clean = String(status).toLowerCase().trim();
      if (!ALLOWED_MANUAL_SEAT_STATUSES.has(clean)) return NextResponse.json({ success: false, error: 'Invalid status.' }, { status: 400 });
      nextStatus = clean;
    }

    const upd = await queryDb(
      `UPDATE website_hostel_seats SET seat_number = $1, status = $2, is_active = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4 AND website_id = $5 RETURNING *`,
      [seat_number?.trim() || ex.seat_number, nextStatus, is_active !== undefined ? Boolean(is_active) : ex.is_active, id, website.id]
    );
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Seat updated.', payload: { seat: upd.rows[0] } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to update seat.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'delete');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    const active = await queryDb(`SELECT id FROM website_hostel_allocations WHERE website_id = $1 AND seat_id = $2 AND status IN ('pending', 'allocated') LIMIT 1`, [website.id, id]);
    if (active.rows.length > 0) return NextResponse.json({ success: false, error: 'Cannot delete allocated/pending seat.' }, { status: 409 });
    await queryDb(`DELETE FROM website_hostel_seats WHERE website_id = $1 AND id = $2`, [website.id, id]);
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Seat deleted.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to delete seat.' }, { status: 500 });
  }
}
