import { NextResponse } from 'next/server';
import { pool } from 'src/lib/database/db';
import {
  normalizeResidenceGender,
  verifyTeacherProvostAccess,
} from 'src/lib/middleware/teacher_provost_auth';
import { invalidateResidenceCache } from 'src/lib/redis/redisClient';

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, teacher, provostHallIds } = auth;
    const body = await request.json().catch(() => ({}));
    const {
      seat_id,
      student_id,
      allocated_date = new Date().toISOString().split('T')[0],
      end_date,
      fee_monthly,
      remarks,
    } = body;

    if (!seat_id || !student_id) {
      return NextResponse.json({ success: false, error: 'Seat and Student are required.' }, { status: 400 });
    }
    if (end_date && allocated_date && String(end_date) < String(allocated_date)) {
      return NextResponse.json({ success: false, error: 'End date cannot be earlier than allocation date.' }, { status: 400 });
    }

    await client.query('BEGIN');

    const seatRes = await client.query(
      `SELECT s.id, s.seat_number, s.status, s.is_active AS seat_active,
              s.hall_id, s.room_id,
              r.room_number, r.rent_monthly, r.is_active AS room_active,
              h.name AS hall_name, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee, h.is_active AS hall_active
       FROM website_hall_room_seats s
       JOIN website_hall_rooms r ON s.room_id = r.id
       JOIN website_halls h ON s.hall_id = h.id
       WHERE s.website_id = $1 AND s.id = $2
       FOR UPDATE OF s`,
      [website.id, seat_id]
    );
    if (seatRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
    }
    const seat = seatRes.rows[0];
    if (!provostHallIds.includes(Number(seat.hall_id))) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Forbidden: You are not provost of this hall.' }, { status: 403 });
    }
    if (!seat.hall_active || !seat.room_active || !seat.seat_active) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Cannot allocate an inactive hall, room, or seat.' }, { status: 409 });
    }
    if (seat.status !== 'available') {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: `Seat "${seat.seat_number}" is currently "${seat.status}".` }, { status: 409 });
    }

    const stuRes = await client.query(
      `SELECT s.id, s.registration_no, s.session_id,
              COALESCE(info.name, info.data->>'name') AS name,
              COALESCE(info.gender, info.data->>'gender') AS gender
       FROM website_students s
       LEFT JOIN website_student_info info ON s.id = info.student_id
       WHERE s.website_id = $1 AND s.id = $2
       LIMIT 1`,
      [website.id, student_id]
    );
    if (stuRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
    }
    const student = stuRes.rows[0];

    const hallGender = normalizeResidenceGender(seat.hall_gender);
    const studentGender = normalizeResidenceGender(student.gender);
    if (hallGender && hallGender !== 'co-ed' && studentGender && hallGender !== studentGender) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        {
          success: false,
          error: `Gender restriction: ${student.name || student.registration_no} (${student.gender}) cannot be assigned to ${seat.hall_name} (${seat.hall_gender}).`,
        },
        { status: 400 }
      );
    }

    const activeCheck = await client.query(
      `SELECT a.id, h.name AS hall_name, r.room_number, s.seat_number
       FROM website_hall_seat_allocations a
       JOIN website_halls h ON h.id = a.hall_id
       JOIN website_hall_rooms r ON r.id = a.room_id
       JOIN website_hall_room_seats s ON s.id = a.seat_id
       WHERE a.website_id = $1 AND a.student_id = $2 AND a.status = 'active'
       LIMIT 1`,
      [website.id, student_id]
    );
    if (activeCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      const prev = activeCheck.rows[0];
      return NextResponse.json(
        {
          success: false,
          error: `Student already holds an active seat in ${prev.hall_name}, Room ${prev.room_number}, Seat ${prev.seat_number}.`,
        },
        { status: 409 }
      );
    }

    const rawFee =
      fee_monthly !== undefined && fee_monthly !== '' && fee_monthly !== null
        ? parseFloat(fee_monthly)
        : parseFloat(seat.rent_monthly || 0) || parseFloat(seat.hall_monthly_fee || 0);
    const finalFee = isNaN(rawFee) ? 0 : Math.max(0, rawFee);

    const insertRes = await client.query(
      `INSERT INTO website_hall_seat_allocations (
         website_id, hall_id, room_id, seat_id, student_id, session_id,
         allocated_date, end_date, status, fee_monthly, remarks,
         allocated_by_teacher_id, currency
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9, $10, $11, $12)
       RETURNING *`,
      [
        website.id,
        seat.hall_id,
        seat.room_id,
        seat.id,
        student_id,
        student.session_id || null,
        allocated_date || new Date().toISOString().split('T')[0],
        end_date || null,
        finalFee,
        remarks?.trim() || null,
        teacher.id,
        website.currency || 'BDT',
      ]
    );

    await client.query(
      `UPDATE website_hall_room_seats SET status = 'allocated', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
      [seat.id, website.id]
    );

    await client.query(
      `UPDATE website_hall_applications
       SET status = 'allocated',
           reviewed_by_teacher_id = COALESCE(reviewed_by_teacher_id, $3),
           reviewed_at = COALESCE(reviewed_at, CURRENT_TIMESTAMP),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $1 AND student_id = $2 AND status IN ('pending', 'approved')`,
      [website.id, student_id, teacher.id]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Allocated ${seat.seat_number} (Room ${seat.room_number}) to ${student.name || student.registration_no}.`,
      allocation: insertRes.rows[0],
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error creating provost allocation:', error);
    return NextResponse.json({ success: false, error: 'Failed to allocate seat.' }, { status: 500 });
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

    const { website, teacher, provostHallIds } = auth;
    const body = await request.json().catch(() => ({}));
    const {
      id,
      action,
      vacated_date = new Date().toISOString().split('T')[0],
      vacate_reason,
      new_seat_id,
      fee_monthly,
      remarks,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Allocation ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');
    const allocRes = await client.query(
      `SELECT a.*, s.seat_number, r.room_number, h.name AS hall_name,
              COALESCE(info.name, info.data->>'name') AS student_name,
              COALESCE(info.gender, info.data->>'gender') AS student_gender,
              stu.registration_no
       FROM website_hall_seat_allocations a
       JOIN website_hall_room_seats s ON s.id = a.seat_id
       JOIN website_hall_rooms r ON r.id = a.room_id
       JOIN website_halls h ON h.id = a.hall_id
       JOIN website_students stu ON stu.id = a.student_id
       LEFT JOIN website_student_info info ON info.student_id = stu.id
       WHERE a.website_id = $1 AND a.id = $2
       FOR UPDATE OF a`,
      [website.id, id]
    );
    if (allocRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Allocation record not found.' }, { status: 404 });
    }
    const allocation = allocRes.rows[0];
    if (!provostHallIds.includes(Number(allocation.hall_id))) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Forbidden: Not provost of this hall.' }, { status: 403 });
    }

    if (action === 'vacate' || action === 'cancel') {
      if (allocation.status !== 'active') {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Allocation is not active.' }, { status: 400 });
      }
      const nextStatus = action === 'cancel' ? 'cancelled' : 'vacated';
      await client.query(
        `UPDATE website_hall_seat_allocations
         SET status = $1,
             vacated_date = $2,
             vacated_by_teacher_id = $3,
             vacate_reason = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND website_id = $6`,
        [
          nextStatus,
          vacated_date || new Date().toISOString().split('T')[0],
          teacher.id,
          vacate_reason?.trim() || 'Vacated by Hall Provost.',
          id,
          website.id,
        ]
      );
      await client.query(
        `UPDATE website_hall_room_seats SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
        [allocation.seat_id, website.id]
      );
      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);

      return NextResponse.json({
        success: true,
        message: `Seat ${allocation.seat_number} (Room ${allocation.room_number}) vacated and marked available.`,
      });
    }

    if (action === 'transfer') {
      if (allocation.status !== 'active') {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Only active allocations can be transferred.' }, { status: 400 });
      }
      if (!new_seat_id || String(new_seat_id) === String(allocation.seat_id)) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Please select a different available target seat.' }, { status: 400 });
      }

      const targetRes = await client.query(
        `SELECT s.id, s.seat_number, s.status, s.is_active AS seat_active,
                s.hall_id, s.room_id, r.room_number, r.rent_monthly, r.is_active AS room_active,
                h.name AS hall_name, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee, h.is_active AS hall_active
         FROM website_hall_room_seats s
         JOIN website_hall_rooms r ON r.id = s.room_id
         JOIN website_halls h ON h.id = s.hall_id
         WHERE s.website_id = $1 AND s.id = $2
         FOR UPDATE OF s`,
        [website.id, new_seat_id]
      );
      if (targetRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Target seat not found.' }, { status: 404 });
      }
      const targetSeat = targetRes.rows[0];
      if (!provostHallIds.includes(Number(targetSeat.hall_id))) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'You can only transfer students to seats inside your assigned hall(s).' }, { status: 403 });
      }
      if (!targetSeat.hall_active || !targetSeat.room_active || !targetSeat.seat_active || targetSeat.status !== 'available') {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: `Target seat "${targetSeat.seat_number}" is not available.` }, { status: 409 });
      }

      const hallGender = normalizeResidenceGender(targetSeat.hall_gender);
      const studentGender = normalizeResidenceGender(allocation.student_gender);
      if (hallGender && hallGender !== 'co-ed' && studentGender && hallGender !== studentGender) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: `Gender restriction on target hall ${targetSeat.hall_name}.` },
          { status: 400 }
        );
      }

      await client.query(
        `UPDATE website_hall_room_seats SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
        [allocation.seat_id, website.id]
      );
      await client.query(
        `UPDATE website_hall_room_seats SET status = 'allocated', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
        [targetSeat.id, website.id]
      );

      const newFee =
        fee_monthly !== undefined && fee_monthly !== ''
          ? Math.max(0, parseFloat(fee_monthly) || 0)
          : parseFloat(targetSeat.rent_monthly || 0) || parseFloat(targetSeat.hall_monthly_fee || 0);

      await client.query(
        `UPDATE website_hall_seat_allocations
         SET hall_id = $1, room_id = $2, seat_id = $3, fee_monthly = $4,
             remarks = COALESCE($5, remarks), updated_at = CURRENT_TIMESTAMP
         WHERE id = $6 AND website_id = $7`,
        [targetSeat.hall_id, targetSeat.room_id, targetSeat.id, newFee, remarks?.trim() || null, id, website.id]
      );

      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);

      return NextResponse.json({
        success: true,
        message: `Transferred student to ${targetSeat.hall_name}, Room ${targetSeat.room_number}, Seat ${targetSeat.seat_number}.`,
      });
    }

    await client.query('ROLLBACK');
    return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error updating provost allocation:', error);
    return NextResponse.json({ success: false, error: 'Failed to update allocation.' }, { status: 500 });
  } finally {
    client.release();
  }
}
