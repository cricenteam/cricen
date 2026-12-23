import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

const ALLOWED_MANUAL_SEAT_STATUSES = new Set(['vacant', 'maintenance', 'reserved']);

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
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
      conditions.push(`(s.seat_number ILIKE $${pIdx} OR r.room_number ILIKE $${pIdx} OR h.name ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx} OR COALESCE(stu.registration_no, '') ILIKE $${pIdx})`);
      values.push(`%${search}%`);
      pIdx++;
    }

    const seatsRes = await queryDb(
      `SELECT s.*,
              r.room_number, r.floor_number, r.room_type, r.rent_monthly, r.is_active AS room_is_active,
              h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee, h.is_active AS hostel_is_active,
              a.id AS allocation_id, a.student_id, a.allocated_date, a.fee_monthly,
              a.status AS allocation_status, a.admission_fee_paid,
              stu.registration_no, stu.roll_no,
              COALESCE(info.name, info.data->>'name') AS student_name,
              COALESCE(info.email, info.data->>'email') AS student_email,
              COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
              dept.name AS department_name,
              cls.name AS class_name,
              sec.name AS section_name,
              ses.name AS session_name
       FROM website_hostel_seats s
       JOIN website_hostel_rooms r ON s.room_id = r.id
       JOIN website_hostels h ON s.hostel_id = h.id
       LEFT JOIN website_hostel_allocations a ON s.id = a.seat_id AND a.status IN ('pending', 'allocated')
       LEFT JOIN website_students stu ON a.student_id = stu.id
       LEFT JOIN website_student_info info ON stu.id = info.student_id
       LEFT JOIN website_departments dept ON stu.department_id = dept.id
       LEFT JOIN website_classes cls ON stu.class_id = cls.id
       LEFT JOIN website_sections sec ON stu.section_id = sec.id
       LEFT JOIN website_sessions ses ON stu.session_id = ses.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY h.name ASC, r.room_number ASC, s.id ASC, s.seat_number ASC`,
      values
    );

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: {
        seats: seatsRes.rows,
        currency,
        academicConfig,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching hostel seats:', error);
    return NextResponse.json({ success: false, error: 'Failed to load seats.' }, { status: 500 });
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
    const { room_id, seat_number, status = 'vacant', is_active = true } = body;

    if (!room_id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }
    if (!seat_number?.trim()) {
      return NextResponse.json({ success: false, error: 'Seat number is required.' }, { status: 400 });
    }
    const cleanStatus = String(status || 'vacant').toLowerCase().trim();
    if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus)) {
      return NextResponse.json({
        success: false,
        error: 'Initial seat status must be vacant, maintenance, or reserved. Use Seat Allocations to assign a student.',
      }, { status: 400 });
    }

    const cleanSeatNo = seat_number.trim();
    await client.query('BEGIN');

    const roomRes = await client.query(
      `SELECT id, hostel_id FROM website_hostel_rooms WHERE website_id = $1 AND id = $2 FOR UPDATE`,
      [website.id, room_id]
    );
    if (roomRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }
    const hostelId = roomRes.rows[0].hostel_id;

    const dup = await client.query(
      `SELECT id FROM website_hostel_seats WHERE room_id = $1 AND LOWER(seat_number) = LOWER($2) LIMIT 1`,
      [room_id, cleanSeatNo]
    );
    if (dup.rows.length > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Seat "${cleanSeatNo}" already exists in this room.` }, { status: 409 });
    }

    const ins = await client.query(
      `INSERT INTO website_hostel_seats (website_id, hostel_id, room_id, seat_number, status, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [website.id, hostelId, room_id, cleanSeatNo, cleanStatus, Boolean(is_active)]
    );

    await client.query('COMMIT');
    await invalidateHostelsCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Seat "${cleanSeatNo}" created.`,
      payload: { seat: ins.rows[0] },
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error creating seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to create seat.' }, { status: 500 });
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
    const { id, seat_number, status, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_hostel_seats WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, id]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    let nextStatus = existing.status;
    if (status !== undefined && status !== existing.status) {
      const cleanStatus = String(status).toLowerCase().trim();
      if (['pending', 'allocated'].includes(existing.status)) {
        return NextResponse.json({
          success: false,
          error: `Seat "${existing.seat_number}" has a "${existing.status}" allocation. Unallocate the student first before changing status.`,
        }, { status: 409 });
      }
      if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus)) {
        return NextResponse.json({
          success: false,
          error: 'Manual seat status can only be set to vacant, maintenance, or reserved.',
        }, { status: 400 });
      }
      nextStatus = cleanStatus;
    }

    const nextSeatNo = seat_number !== undefined ? seat_number.trim() : existing.seat_number;
    if (!nextSeatNo) {
      return NextResponse.json({ success: false, error: 'Seat number cannot be empty.' }, { status: 400 });
    }

    const dup = await queryDb(
      `SELECT id FROM website_hostel_seats WHERE room_id = $1 AND LOWER(seat_number) = LOWER($2) AND id <> $3 LIMIT 1`,
      [existing.room_id, nextSeatNo, id]
    );
    if (dup.rows.length > 0) {
      return NextResponse.json({ success: false, error: `Seat "${nextSeatNo}" already exists in this room.` }, { status: 409 });
    }

    const upd = await queryDb(
      `UPDATE website_hostel_seats
       SET seat_number = $1,
           status = $2,
           is_active = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5
       RETURNING *`,
      [nextSeatNo, nextStatus, is_active !== undefined ? Boolean(is_active) : existing.is_active, id, website.id]
    );

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Seat updated.', payload: { seat: upd.rows[0] } });
  } catch (error: any) {
    console.error('Error updating seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to update seat.' }, { status: 500 });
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
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    const activeCheck = await queryDb(
      `SELECT id FROM website_hostel_allocations WHERE website_id = $1 AND seat_id = $2 AND status IN ('pending', 'allocated') LIMIT 1`,
      [website.id, id]
    );
    if (activeCheck.rows.length > 0) {
      return NextResponse.json({
        success: false,
        error: 'Cannot delete seat with an active or pending allocation. Unallocate the student first.',
      }, { status: 409 });
    }

    const del = await queryDb(
      `DELETE FROM website_hostel_seats WHERE website_id = $1 AND id = $2 RETURNING id, seat_number`,
      [website.id, id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    }

    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: `Seat "${del.rows[0].seat_number}" deleted.` });
  } catch (error: any) {
    console.error('Error deleting seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete seat.' }, { status: 500 });
  }
}
