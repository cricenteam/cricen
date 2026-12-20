import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getResidenceActionPermissions, verifyResidenceStaffAccess } from 'src/lib/middleware/residence-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchResidenceSeatsCache, invalidateResidenceCache } from 'src/lib/redis/redisClient';

const ALLOWED_MANUAL_SEAT_STATUSES = new Set(['available', 'maintenance', 'reserved']);

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hallId = searchParams.get('hall_id') || '';
    const roomId = searchParams.get('room_id') || '';
    const status = searchParams.get('status') || '';
    const search = searchParams.get('search')?.trim() || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getResidenceActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const cacheKey = `list:h=${hallId || 'all'}:r=${roomId || 'all'}:st=${status || 'all'}:q=${search.toLowerCase()}`;
    const seats = await fetchResidenceSeatsCache(website.id, cacheKey, async () => {
      const conditions = ['s.website_id = $1'];
      const values: any[] = [website.id];
      let pIdx = 2;
      if (hallId) {
        conditions.push(`s.hall_id = $${pIdx++}`);
        values.push(hallId);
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
                h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee, h.is_active AS hall_is_active,
                a.id AS allocation_id, a.student_id, a.allocated_date, a.fee_monthly,
                stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name') AS student_name,
                COALESCE(info.email, info.data->>'email') AS student_email,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                dept.name AS department_name,
                cls.name AS class_name,
                sec.name AS section_name,
                ses.name AS session_name
         FROM website_hall_room_seats s
         JOIN website_hall_rooms r ON s.room_id = r.id
         JOIN website_halls h ON s.hall_id = h.id
         LEFT JOIN website_hall_seat_allocations a ON s.id = a.seat_id AND a.status = 'active'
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
      return seatsRes.rows;
    });

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: {
        seats,
        currency,
        academicConfig,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching seats:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch seats.' }, { status: 500 });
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
    const { room_id, seat_number, status = 'available', is_active = true } = body;

    if (!room_id) {
      return NextResponse.json({ success: false, error: 'Room ID is required.' }, { status: 400 });
    }
    if (!seat_number?.trim()) {
      return NextResponse.json({ success: false, error: 'Seat number is required.' }, { status: 400 });
    }
    const cleanStatus = String(status || 'available').toLowerCase().trim();
    if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus)) {
      return NextResponse.json({
        success: false,
        error: 'Initial seat status must be available, maintenance, or reserved. Use the Allocation Desk to allocate a seat.',
      }, { status: 400 });
    }

    const cleanSeatNo = seat_number.trim();
    await client.query('BEGIN');

    const roomRes = await client.query(
      `SELECT id, hall_id FROM website_hall_rooms WHERE website_id = $1 AND id = $2 FOR UPDATE`,
      [website.id, room_id]
    );
    if (roomRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }
    const hallId = roomRes.rows[0].hall_id;

    const dupCheck = await client.query(
      `SELECT id FROM website_hall_room_seats WHERE room_id = $1 AND LOWER(seat_number) = LOWER($2) LIMIT 1`,
      [room_id, cleanSeatNo]
    );
    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Seat "${cleanSeatNo}" already exists in this room.` }, { status: 409 });
    }

    const insertRes = await client.query(
      `INSERT INTO website_hall_room_seats (
         website_id, hall_id, room_id, seat_number, status, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [website.id, hallId, room_id, cleanSeatNo, cleanStatus, Boolean(is_active)]
    );

    await client.query(
      `UPDATE website_hall_rooms
       SET capacity = GREATEST(capacity, (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE room_id = $1)),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [room_id]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Seat created successfully.',
      payload: { seat: insertRes.rows[0] },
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
  const client = await pool.connect();
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'update');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, seat_number, status, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');

    const seatCheck = await client.query(
      `SELECT id, room_id, status FROM website_hall_room_seats WHERE website_id = $1 AND id = $2 FOR UPDATE`,
      [website.id, id]
    );
    if (seatCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    }
    const currentSeat = seatCheck.rows[0];

    if (seat_number?.trim()) {
      const dupCheck = await client.query(
        `SELECT id FROM website_hall_room_seats WHERE room_id = $1 AND LOWER(seat_number) = LOWER($2) AND id != $3 LIMIT 1`,
        [currentSeat.room_id, seat_number.trim(), id]
      );
      if (dupCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: `Seat "${seat_number.trim()}" already exists in this room.` }, { status: 409 });
      }
    }

    const activeAlloc = await client.query(
      `SELECT id FROM website_hall_seat_allocations WHERE website_id = $1 AND seat_id = $2 AND status = 'active' LIMIT 1`,
      [website.id, id]
    );
    const hasActiveAlloc = activeAlloc.rows.length > 0;

    let cleanStatus: string | null = null;
    if (status !== undefined && status !== null && status !== '') {
      cleanStatus = String(status).toLowerCase().trim();
      if (cleanStatus === 'allocated' && !hasActiveAlloc) {
        await client.query('ROLLBACK');
        return NextResponse.json({
          success: false,
          error: 'Cannot manually set status to allocated without a student allocation record.',
        }, { status: 400 });
      }
      if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus) && cleanStatus !== 'allocated') {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Invalid seat status.' }, { status: 400 });
      }
      if (cleanStatus !== 'allocated' && hasActiveAlloc) {
        await client.query('ROLLBACK');
        return NextResponse.json({
          success: false,
          error: 'Cannot change status of an actively allocated seat. Please disallocate/vacate the student first.',
        }, { status: 409 });
      }
    }

    if (is_active === false && hasActiveAlloc) {
      await client.query('ROLLBACK');
      return NextResponse.json({
        success: false,
        error: 'Cannot deactivate an actively occupied seat. Please vacate the student first.',
      }, { status: 409 });
    }

    const updateRes = await client.query(
      `UPDATE website_hall_room_seats
       SET seat_number = COALESCE($1, seat_number),
           status = COALESCE($2, status),
           is_active = COALESCE($3, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $4 AND id = $5
       RETURNING *`,
      [
        seat_number?.trim() || null,
        cleanStatus,
        is_active !== undefined ? Boolean(is_active) : null,
        website.id,
        id,
      ]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Seat updated successfully.',
      payload: { seat: updateRes.rows[0] },
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error updating seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to update seat.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');

    const activeAlloc = await client.query(
      `SELECT id FROM website_hall_seat_allocations WHERE website_id = $1 AND seat_id = $2 AND status = 'active' LIMIT 1`,
      [website.id, id]
    );
    if (activeAlloc.rows.length > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Cannot delete actively allocated seat.' }, { status: 409 });
    }

    const delRes = await client.query(
      `DELETE FROM website_hall_room_seats WHERE website_id = $1 AND id = $2 RETURNING id, seat_number, room_id`,
      [website.id, id]
    );
    if (delRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    }

    const roomId = delRes.rows[0].room_id;
    await client.query(
      `UPDATE website_hall_rooms
       SET capacity = GREATEST(0, (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE room_id = $1)),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [roomId]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Seat "${delRes.rows[0].seat_number}" deleted successfully.`,
      payload: { deletedId: delRes.rows[0].id },
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error deleting seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete seat.' }, { status: 500 });
  } finally {
    client.release();
  }
}
