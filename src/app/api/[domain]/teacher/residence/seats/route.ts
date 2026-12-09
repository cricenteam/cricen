import { NextResponse } from 'next/server';
import { pool } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateResidenceCache } from 'src/lib/redis/redisClient';

const ALLOWED_MANUAL_SEAT_STATUSES = new Set(['available', 'maintenance', 'reserved']);

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, provostHallIds } = auth;
    const body = await request.json().catch(() => ({}));
    const { room_id, seat_number, status = 'available', is_active = true, action } = body;

    if (!room_id) {
      return NextResponse.json({ success: false, error: 'Room selection is required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    const roomRes = await client.query(
      `SELECT id, hall_id, room_number, capacity FROM website_hall_rooms WHERE website_id = $1 AND id = $2 FOR UPDATE`,
      [website.id, room_id]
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

    if (action === 'generate_missing') {
      let createdCount = 0;
      for (let s = 1; s <= Math.max(1, room.capacity || 1); s++) {
        const res = await client.query(
          `INSERT INTO website_hall_room_seats (website_id, hall_id, room_id, seat_number, status, is_active)
           VALUES ($1, $2, $3, $4, 'available', TRUE)
           ON CONFLICT DO NOTHING
           RETURNING id`,
          [website.id, room.hall_id, room.id, `Seat-${s}`]
        );
        createdCount += res.rowCount || 0;
      }
      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);
      return NextResponse.json({
        success: true,
        createdCount,
        message:
          createdCount > 0
            ? `Generated ${createdCount} missing seat(s) for Room ${room.room_number}.`
            : `Room ${room.room_number} already has seats for its full capacity.`,
      });
    }

    if (!seat_number?.trim()) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Seat number is required.' }, { status: 400 });
    }
    const cleanStatus = String(status || 'available').toLowerCase().trim();
    if (!ALLOWED_MANUAL_SEAT_STATUSES.has(cleanStatus)) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: 'Initial status must be available, maintenance, or reserved.' },
        { status: 400 }
      );
    }

    const cleanSeatNo = seat_number.trim();
    const dupCheck = await client.query(
      `SELECT id FROM website_hall_room_seats WHERE room_id = $1 AND LOWER(seat_number) = LOWER($2) LIMIT 1`,
      [room_id, cleanSeatNo]
    );
    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Seat "${cleanSeatNo}" already exists in this room.` }, { status: 409 });
    }

    const ins = await client.query(
      `INSERT INTO website_hall_room_seats (website_id, hall_id, room_id, seat_number, status, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [website.id, room.hall_id, room_id, cleanSeatNo, cleanStatus, Boolean(is_active)]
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
      seat: ins.rows[0],
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error creating provost seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to create seat.' }, { status: 500 });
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
    const { id, seat_number, status, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    const seatRes = await client.query(
      `SELECT id, hall_id, room_id, seat_number, status, is_active
       FROM website_hall_room_seats
       WHERE website_id = $1 AND id = $2
       FOR UPDATE`,
      [website.id, id]
    );
    if (seatRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    }
    const existing = seatRes.rows[0];
    if (!provostHallIds.includes(Number(existing.hall_id))) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Forbidden: Not provost of this hall.' }, { status: 403 });
    }

    if (status && status !== existing.status) {
      if (existing.status === 'allocated') {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'Cannot change status of an allocated seat directly. Vacate the allocation first.' },
          { status: 409 }
        );
      }
      if (!ALLOWED_MANUAL_SEAT_STATUSES.has(String(status).toLowerCase())) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'Manual status must be available, maintenance, or reserved.' },
          { status: 400 }
        );
      }
    }

    const upd = await client.query(
      `UPDATE website_hall_room_seats
       SET seat_number = COALESCE($1, seat_number),
           status = COALESCE($2, status),
           is_active = COALESCE($3, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5
       RETURNING *`,
      [
        seat_number !== undefined && seat_number.trim() ? seat_number.trim() : null,
        status ? String(status).toLowerCase().trim() : null,
        is_active !== undefined ? Boolean(is_active) : null,
        id,
        website.id,
      ]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Seat updated successfully.',
      seat: upd.rows[0],
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error updating provost seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to update seat.' }, { status: 500 });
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
      return NextResponse.json({ success: false, error: 'Seat ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    const seatRes = await client.query(
      `SELECT id, hall_id, seat_number, status FROM website_hall_room_seats WHERE website_id = $1 AND id = $2 FOR UPDATE`,
      [website.id, id]
    );
    if (seatRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    }
    const seat = seatRes.rows[0];
    if (!provostHallIds.includes(Number(seat.hall_id))) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Forbidden: Not provost of this hall.' }, { status: 403 });
    }
    if (seat.status === 'allocated') {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: `Cannot delete allocated seat "${seat.seat_number}". Vacate the student first.` },
        { status: 409 }
      );
    }

    await client.query(`DELETE FROM website_hall_room_seats WHERE id = $1 AND website_id = $2`, [id, website.id]);
    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({ success: true, message: `Seat ${seat.seat_number} deleted successfully.` });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error deleting provost seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete seat.' }, { status: 500 });
  } finally {
    client.release();
  }
}
