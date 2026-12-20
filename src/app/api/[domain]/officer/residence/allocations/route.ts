import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import {
  getResidenceActionPermissions,
  resolveResidenceStaffActorId,
  verifyResidenceStaffAccess,
} from 'src/lib/middleware/residence-auth';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchResidenceAllocationsCache, invalidateResidenceCache } from 'src/lib/redis/redisClient';

function normalizeGender(raw: any): 'male' | 'female' | 'co-ed' | '' {
  const g = String(raw || '').toLowerCase().trim();
  if (!g) return '';
  if (g === 'male' || g === 'm' || g === 'boy' || g === 'boys') return 'male';
  if (g === 'female' || g === 'f' || g === 'girl' || g === 'girls') return 'female';
  if (g === 'co-ed' || g === 'coed' || g === 'both' || g === 'mixed') return 'co-ed';
  return '';
}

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
    const status = searchParams.get('status') || 'active';
    const search = searchParams.get('search')?.trim() || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
    const permissions = getResidenceActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const cacheKey = `list:h=${hallId || 'all'}:r=${roomId || 'all'}:st=${status}:q=${search.toLowerCase()}`;
    const data = await fetchResidenceAllocationsCache(website.id, cacheKey, async () => {
      const conditions = ['a.website_id = $1'];
      const values: any[] = [website.id];
      let pIdx = 2;

      if (hallId) {
        conditions.push(`a.hall_id = $${pIdx++}`);
        values.push(hallId);
      }
      if (roomId) {
        conditions.push(`a.room_id = $${pIdx++}`);
        values.push(roomId);
      }
      if (status && status !== 'all') {
        conditions.push(`a.status = $${pIdx++}`);
        values.push(status);
      }
      if (search) {
        conditions.push(`(stu.registration_no ILIKE $${pIdx} OR COALESCE(stu.roll_no, '') ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx} OR COALESCE(info.email, info.data->>'email', '') ILIKE $${pIdx} OR COALESCE(info.number, info.phone, info.data->>'number', '') ILIKE $${pIdx} OR r.room_number ILIKE $${pIdx} OR h.name ILIKE $${pIdx})`);
        values.push(`%${search}%`);
        pIdx++;
      }

      const [allocationsRes, statsRes, sessionsRes] = await Promise.all([
        queryDb(
          `SELECT a.*,
                  h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender,
                  r.room_number, r.floor_number, r.room_type, r.rent_monthly,
                  s.seat_number,
                  stu.registration_no, stu.roll_no, stu.department_id, stu.class_id, stu.section_id, stu.session_id AS student_session_id,
                  COALESCE(info.name, info.data->>'name') AS student_name,
                  COALESCE(info.email, info.data->>'email') AS student_email,
                  COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                  COALESCE(info.gender, info.data->>'gender') AS student_gender,
                  COALESCE(info.blood_group, info.data->>'blood_group') AS blood_group,
                  dept.name AS department_name,
                  cls.name AS class_name,
                  sec.name AS section_name,
                  COALESCE(alloc_ses.name, stu_ses.name) AS session_name,
                  p.image_url AS student_photo_url
           FROM website_hall_seat_allocations a
           JOIN website_halls h ON a.hall_id = h.id
           JOIN website_hall_rooms r ON a.room_id = r.id
           JOIN website_hall_room_seats s ON a.seat_id = s.id
           JOIN website_students stu ON a.student_id = stu.id
           LEFT JOIN website_student_info info ON stu.id = info.student_id
           LEFT JOIN website_departments dept ON stu.department_id = dept.id
           LEFT JOIN website_classes cls ON stu.class_id = cls.id
           LEFT JOIN website_sections sec ON stu.section_id = sec.id
           LEFT JOIN website_sessions alloc_ses ON a.session_id = alloc_ses.id
           LEFT JOIN website_sessions stu_ses ON stu.session_id = stu_ses.id
           LEFT JOIN LATERAL (
             SELECT image_url FROM website_student_pictures
             WHERE student_id = stu.id AND is_primary = TRUE
             LIMIT 1
           ) p ON TRUE
           WHERE ${conditions.join(' AND ')}
           ORDER BY a.allocated_date DESC, a.id DESC`,
          values
        ),
        queryDb(
          `SELECT
             COUNT(CASE WHEN status = 'active' THEN 1 END)::int AS active_allocations,
             COUNT(CASE WHEN status = 'vacated' THEN 1 END)::int AS vacated_allocations,
             COUNT(DISTINCT student_id)::int AS total_students_served
           FROM website_hall_seat_allocations
           WHERE website_id = $1`,
          [website.id]
        ),
        academicConfig.use_session
          ? queryDb(
              `SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC, id DESC`,
              [website.id]
            )
          : Promise.resolve({ rows: [] }),
      ]);

      return {
        allocations: allocationsRes.rows,
        stats: statsRes.rows[0] || {},
        sessions: sessionsRes.rows || [],
      };
    });

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      enabledDimensions,
      permissions,
      payload: {
        ...data,
        currency,
        academicConfig,
        enabledDimensions,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching allocations:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch allocations.' }, { status: 500 });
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
    const staffId = resolveResidenceStaffActorId(auth);
    const body = await request.json().catch(() => ({}));
    const {
      seat_id,
      student_id,
      session_id,
      allocated_date = new Date().toISOString().split('T')[0],
      end_date,
      fee_monthly,
      remarks,
    } = body;

    if (!seat_id) {
      return NextResponse.json({ success: false, error: 'Seat is required.' }, { status: 400 });
    }
    if (!student_id) {
      return NextResponse.json({ success: false, error: 'Student is required.' }, { status: 400 });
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
    if (!seat.hall_active || !seat.room_active || !seat.seat_active) {
      await client.query('ROLLBACK');
      return NextResponse.json({
        success: false,
        error: 'Cannot allocate an inactive hall, room, or seat.',
      }, { status: 409 });
    }
    if (seat.status !== 'available') {
      await client.query('ROLLBACK');
      return NextResponse.json({
        success: false,
        error: `Seat "${seat.seat_number}" is currently "${seat.status}" and cannot be allocated.`,
      }, { status: 409 });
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
      return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
    }
    const student = stuRes.rows[0];

    const hallGender = normalizeGender(seat.hall_gender);
    const studentGender = normalizeGender(student.gender);
    if (hallGender && hallGender !== 'co-ed' && studentGender && hallGender !== studentGender) {
      await client.query('ROLLBACK');
      return NextResponse.json({
        success: false,
        error: `Gender restriction: ${student.name || student.registration_no} (${student.gender}) cannot be assigned to ${seat.hall_name} (${seat.hall_gender} residence).`,
      }, { status: 400 });
    }

    const existingActive = await client.query(
      `SELECT a.id, h.name AS hall_name, r.room_number, s.seat_number
       FROM website_hall_seat_allocations a
       JOIN website_halls h ON a.hall_id = h.id
       JOIN website_hall_rooms r ON a.room_id = r.id
       JOIN website_hall_room_seats s ON a.seat_id = s.id
       WHERE a.website_id = $1 AND a.student_id = $2 AND a.status = 'active'
       LIMIT 1`,
      [website.id, student_id]
    );
    if (existingActive.rows.length > 0) {
      await client.query('ROLLBACK');
      const prev = existingActive.rows[0];
      return NextResponse.json({
        success: false,
        error: `Student ${student.name || student.registration_no} already has an active seat: ${prev.hall_name}, Room ${prev.room_number}, Seat ${prev.seat_number}. Please vacate the existing seat before reallocating.`,
      }, { status: 409 });
    }

    const resolvedSessionId = session_id || student.session_id || null;
    const rawFee =
      fee_monthly !== undefined && fee_monthly !== '' && fee_monthly !== null
        ? parseFloat(fee_monthly)
        : (parseFloat(seat.rent_monthly || 0) || parseFloat(seat.hall_monthly_fee || 0));
    const finalFee = isNaN(rawFee) ? 0 : Math.max(0, rawFee);

    const insertRes = await client.query(
      `INSERT INTO website_hall_seat_allocations (
         website_id, hall_id, room_id, seat_id, student_id, session_id,
         allocated_date, end_date, status, fee_monthly, remarks,
         allocated_by_staff_id, currency
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9, $10, $11, $12)
       RETURNING *`,
      [
        website.id,
        seat.hall_id,
        seat.room_id,
        seat.id,
        student_id,
        resolvedSessionId,
        allocated_date || new Date().toISOString().split('T')[0],
        end_date || null,
        finalFee,
        remarks?.trim() || null,
        staffId,
        website.currency || 'BDT',
      ]
    );

    await client.query(
      `UPDATE website_hall_room_seats
       SET status = 'allocated', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2`,
      [seat.id, website.id]
    );

    await client.query(
      `UPDATE website_hall_applications
       SET status = 'allocated', updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $1 AND student_id = $2 AND status IN ('pending', 'approved')`,
      [website.id, student_id]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Successfully allocated ${seat.seat_number} in Room ${seat.room_number} (${seat.hall_name}) to ${student.name || student.registration_no}.`,
      payload: { allocation: insertRes.rows[0] },
    }, { status: 201 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error allocating seat:', error);
    return NextResponse.json({ success: false, error: 'Failed to allocate seat.' }, { status: 500 });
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
    const staffId = resolveResidenceStaffActorId(auth);
    const body = await request.json().catch(() => ({}));
    const {
      id,
      action,
      vacated_date = new Date().toISOString().split('T')[0],
      vacate_reason,
      new_seat_id,
      fee_monthly,
      remarks,
      end_date,
      session_id,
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
       JOIN website_hall_room_seats s ON a.seat_id = s.id
       JOIN website_hall_rooms r ON a.room_id = r.id
       JOIN website_halls h ON a.hall_id = h.id
       JOIN website_students stu ON a.student_id = stu.id
       LEFT JOIN website_student_info info ON stu.id = info.student_id
       WHERE a.website_id = $1 AND a.id = $2
       FOR UPDATE OF a`,
      [website.id, id]
    );
    if (allocRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Allocation record not found.' }, { status: 404 });
    }
    const allocation = allocRes.rows[0];

    if (action === 'vacate' || action === 'disallocate' || action === 'cancel') {
      if (allocation.status !== 'active') {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Allocation is already vacated or cancelled.' }, { status: 400 });
      }
      const nextStatus = action === 'cancel' ? 'cancelled' : 'vacated';
      const updateAlloc = await client.query(
        `UPDATE website_hall_seat_allocations
         SET status = $1,
             vacated_date = $2,
             vacated_by_staff_id = $3,
             vacate_reason = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND website_id = $6
         RETURNING *`,
        [
          nextStatus,
          vacated_date || new Date().toISOString().split('T')[0],
          staffId,
          vacate_reason?.trim() || 'Student vacated seat.',
          id,
          website.id,
        ]
      );
      await client.query(
        `UPDATE website_hall_room_seats
         SET status = 'available', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND website_id = $2`,
        [allocation.seat_id, website.id]
      );

      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);

      return NextResponse.json({
        success: true,
        message: `Seat ${allocation.seat_number} in Room ${allocation.room_number} has been vacated and is now available.`,
        payload: { allocation: updateAlloc.rows[0] },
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
         JOIN website_hall_rooms r ON s.room_id = r.id
         JOIN website_halls h ON s.hall_id = h.id
         WHERE s.website_id = $1 AND s.id = $2
         FOR UPDATE OF s`,
        [website.id, new_seat_id]
      );
      if (targetRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Target seat not found.' }, { status: 404 });
      }
      const targetSeat = targetRes.rows[0];
      if (!targetSeat.hall_active || !targetSeat.room_active || !targetSeat.seat_active || targetSeat.status !== 'available') {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: `Target seat "${targetSeat.seat_number}" is not available.` }, { status: 409 });
      }

      const hallGender = normalizeGender(targetSeat.hall_gender);
      const studentGender = normalizeGender(allocation.student_gender);
      if (hallGender && hallGender !== 'co-ed' && studentGender && hallGender !== studentGender) {
        await client.query('ROLLBACK');
        return NextResponse.json({
          success: false,
          error: `Gender restriction: ${allocation.student_name || allocation.registration_no} cannot transfer to ${targetSeat.hall_name} (${targetSeat.hall_gender}).`,
        }, { status: 400 });
      }

      await client.query(
        `UPDATE website_hall_room_seats SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
        [allocation.seat_id, website.id]
      );
      await client.query(
        `UPDATE website_hall_room_seats SET status = 'allocated', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
        [targetSeat.id, website.id]
      );

      const transferredFee =
        fee_monthly !== undefined && fee_monthly !== '' && fee_monthly !== null
          ? Math.max(0, parseFloat(fee_monthly) || 0)
          : (parseFloat(targetSeat.rent_monthly || 0) || parseFloat(targetSeat.hall_monthly_fee || 0) || parseFloat(allocation.fee_monthly || 0));

      const updTransfer = await client.query(
        `UPDATE website_hall_seat_allocations
         SET hall_id = $1, room_id = $2, seat_id = $3, fee_monthly = $4, remarks = COALESCE($5, remarks), updated_at = CURRENT_TIMESTAMP
         WHERE id = $6 AND website_id = $7
         RETURNING *`,
        [targetSeat.hall_id, targetSeat.room_id, targetSeat.id, transferredFee, remarks?.trim() || null, id, website.id]
      );

      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);

      return NextResponse.json({
        success: true,
        message: `Transferred ${allocation.student_name || allocation.registration_no} to ${targetSeat.hall_name}, Room ${targetSeat.room_number}, ${targetSeat.seat_number}.`,
        payload: { allocation: updTransfer.rows[0] },
      });
    }

    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    const updateRes = await client.query(
      `UPDATE website_hall_seat_allocations
       SET fee_monthly = COALESCE($1, fee_monthly),
           remarks = CASE WHEN $2 THEN $3 ELSE remarks END,
           end_date = CASE WHEN $4 THEN $5 ELSE end_date END,
           session_id = CASE WHEN $6 THEN $7 ELSE session_id END,
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $8 AND id = $9
       RETURNING *`,
      [
        has('fee_monthly') && fee_monthly !== '' && fee_monthly !== null ? Math.max(0, parseFloat(fee_monthly) || 0) : null,
        has('remarks'), remarks?.trim() || null,
        has('end_date'), end_date || null,
        has('session_id'), session_id || null,
        website.id,
        id,
      ]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Allocation details updated successfully.',
      payload: { allocation: updateRes.rows[0] },
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error updating allocation:', error);
    return NextResponse.json({ success: false, error: 'Failed to update allocation.' }, { status: 500 });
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
      return NextResponse.json({ success: false, error: 'Allocation ID is required.' }, { status: 400 });
    }

    await client.query('BEGIN');

    const allocRes = await client.query(
      `SELECT * FROM website_hall_seat_allocations WHERE website_id = $1 AND id = $2 FOR UPDATE`,
      [website.id, id]
    );
    if (allocRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Allocation record not found.' }, { status: 404 });
    }
    const allocation = allocRes.rows[0];
    if (allocation.status === 'active') {
      await client.query(
        `UPDATE website_hall_room_seats
         SET status = 'available', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND website_id = $2`,
        [allocation.seat_id, website.id]
      );
    }

    await client.query(
      `DELETE FROM website_hall_seat_allocations WHERE website_id = $1 AND id = $2`,
      [website.id, id]
    );

    await client.query('COMMIT');
    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Allocation record deleted successfully.',
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error deleting allocation:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete allocation.' }, { status: 500 });
  } finally {
    client.release();
  }
}
