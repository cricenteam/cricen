import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { verifyResidenceStaffAccess } from 'src/lib/middleware/residence-auth';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyResidenceStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const hallId = searchParams.get('hall_id');
        const roomId = searchParams.get('room_id');
        const status = searchParams.get('status') || 'active';
        const search = searchParams.get('search')?.trim();
        const conditions = ['a.website_id = $1'];
        const values = [website.id];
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
            conditions.push(`(stu.registration_no ILIKE $${pIdx} OR stu.roll_no ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx} OR COALESCE(info.email, info.data->>'email', '') ILIKE $${pIdx} OR COALESCE(info.number, info.phone, info.data->>'number', '') ILIKE $${pIdx} OR r.room_number ILIKE $${pIdx} OR h.name ILIKE $${pIdx})`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = conditions.join(' AND ');
        const allocationsRes = await queryDb(`SELECT a.*,
              h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender,
              r.room_number, r.floor_number, r.room_type, r.rent_monthly,
              s.seat_number,
              stu.registration_no, stu.roll_no, stu.class_id,
              COALESCE(info.name, info.data->>'name') AS student_name,
              COALESCE(info.email, info.data->>'email') AS student_email,
              COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
              COALESCE(info.gender, info.data->>'gender') AS student_gender,
              COALESCE(info.blood_group, info.data->>'blood_group') AS blood_group,
              cls.name AS class_name,
              p.image_url AS student_photo_url
       FROM website_hall_seat_allocations a
       JOIN website_halls h ON a.hall_id = h.id
       JOIN website_hall_rooms r ON a.room_id = r.id
       JOIN website_hall_room_seats s ON a.seat_id = s.id
       JOIN website_students stu ON a.student_id = stu.id
       LEFT JOIN website_student_info info ON stu.id = info.student_id
       LEFT JOIN website_classes cls ON stu.class_id = cls.id
       LEFT JOIN LATERAL (
         SELECT image_url FROM website_student_pictures
         WHERE student_id = stu.id AND is_primary = TRUE
         LIMIT 1
       ) p ON TRUE
       WHERE ${whereClause}
       ORDER BY a.allocated_date DESC, a.id DESC`, values);
        const statsRes = await queryDb(`SELECT
         COUNT(CASE WHEN status = 'active' THEN 1 END)::int AS active_allocations,
         COUNT(CASE WHEN status = 'vacated' THEN 1 END)::int AS vacated_allocations,
         COUNT(DISTINCT student_id)::int AS total_students_served
       FROM website_hall_seat_allocations
       WHERE website_id = $1`, [website.id]);
        return NextResponse.json({
            success: true,
            payload: {
                allocations: allocationsRes.rows,
                stats: statsRes.rows[0] || {},
            },
        });
    }
    catch (error: any) {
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
        const { website, actor } = auth;
        const staffId = actor?.type === 'staff' ? actor.id : null;
        const body = await request.json();
        const { seat_id, student_id, session_id, allocated_date = new Date().toISOString().split('T')[0], end_date, fee_monthly, remarks, } = body;
        if (!seat_id) {
            return NextResponse.json({ success: false, error: 'Seat is required.' }, { status: 400 });
        }
        if (!student_id) {
            return NextResponse.json({ success: false, error: 'Student is required.' }, { status: 400 });
        }
        await client.query('BEGIN');
        const seatRes = await client.query(`SELECT s.id, s.seat_number, s.status, s.hall_id, s.room_id,
              r.room_number, r.rent_monthly, h.name AS hall_name, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee
       FROM website_hall_room_seats s
       JOIN website_hall_rooms r ON s.room_id = r.id
       JOIN website_halls h ON s.hall_id = h.id
       WHERE s.website_id = $1 AND s.id = $2
       FOR UPDATE OF s`, [website.id, seat_id]);
        if (seatRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ success: false, error: 'Seat not found.' }, { status: 404 });
        }
        const seat = seatRes.rows[0];
        if (seat.status !== 'available') {
            await client.query('ROLLBACK');
            return NextResponse.json({ success: false, error: `Seat "${seat.seat_number}" is currently "${seat.status}" and cannot be allocated.` }, { status: 409 });
        }
        const stuRes = await client.query(`SELECT s.id, s.registration_no,
              COALESCE(info.name, info.data->>'name') AS name,
              COALESCE(info.gender, info.data->>'gender') AS gender
       FROM website_students s
       LEFT JOIN website_student_info info ON s.id = info.student_id
       WHERE s.website_id = $1 AND s.id = $2
       LIMIT 1`, [website.id, student_id]);
        if (stuRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = stuRes.rows[0];
        const hallGender = String(seat.hall_gender || '').toLowerCase();
        const studentGender = String(student.gender || '').toLowerCase();
        if (hallGender && hallGender !== 'co-ed' && studentGender && hallGender !== studentGender) {
            await client.query('ROLLBACK');
            return NextResponse.json({
                success: false,
                error: `Gender restriction: ${student.name || student.registration_no} (${student.gender}) cannot be assigned to ${seat.hall_name} (${seat.hall_gender} residence).`,
            }, { status: 400 });
        }
        const existingActive = await client.query(`SELECT a.id, h.name AS hall_name, r.room_number, s.seat_number
       FROM website_hall_seat_allocations a
       JOIN website_halls h ON a.hall_id = h.id
       JOIN website_hall_rooms r ON a.room_id = r.id
       JOIN website_hall_room_seats s ON a.seat_id = s.id
       WHERE a.website_id = $1 AND a.student_id = $2 AND a.status = 'active'
       LIMIT 1`, [website.id, student_id]);
        if (existingActive.rows.length > 0) {
            await client.query('ROLLBACK');
            const prev = existingActive.rows[0];
            return NextResponse.json({
                success: false,
                error: `Student ${student.name || student.registration_no} already has an active seat: ${prev.hall_name}, Room ${prev.room_number}, Seat ${prev.seat_number}. Please vacate the existing seat before reallocating.`,
            }, { status: 409 });
        }
        const rawFee = fee_monthly !== undefined && fee_monthly !== '' && fee_monthly !== null
            ? parseFloat(fee_monthly)
            : (parseFloat(seat.rent_monthly || 0) || parseFloat(seat.hall_monthly_fee || 0));
        const finalFee = isNaN(rawFee) ? 0 : rawFee;
        const insertRes = await client.query(`INSERT INTO website_hall_seat_allocations (
          website_id, hall_id, room_id, seat_id, student_id, session_id,
          allocated_date, end_date, status, fee_monthly, remarks,
          allocated_by_staff_id, currency
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9, $10, $11, $12)
       RETURNING *`, [
            website.id,
            seat.hall_id,
            seat.room_id,
            seat.id,
            student_id,
            session_id || null,
            allocated_date || new Date().toISOString().split('T')[0],
            end_date || null,
            finalFee,
            remarks?.trim() || null,
            staffId,
            website.currency || 'BDT',
        ]);
        await client.query(`UPDATE website_hall_room_seats
       SET status = 'allocated', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`, [seat.id]);
        await client.query(`UPDATE website_hall_applications
       SET status = 'allocated', updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $1 AND student_id = $2 AND status IN ('pending', 'approved')`, [website.id, student_id]);
        await client.query('COMMIT');
        return NextResponse.json({
            success: true,
            message: `Successfully allocated ${seat.seat_number} in Room ${seat.room_number} (${seat.hall_name}) to ${student.name || student.registration_no}.`,
            payload: { allocation: insertRes.rows[0] },
        }, { status: 201 });
    }
    catch (error: any) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('Error allocating seat:', error);
        return NextResponse.json({ success: false, error: 'Failed to allocate seat.' }, { status: 500 });
    }
    finally {
        client.release();
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyResidenceStaffAccess(request, context, 'update');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, actor } = auth;
        const staffId = actor?.type === 'staff' ? actor.id : null;
        const body = await request.json();
        const { id, action, vacated_date = new Date().toISOString().split('T')[0], vacate_reason, fee_monthly, remarks, end_date, } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Allocation ID is required.' }, { status: 400 });
        }
        const allocRes = await queryDb(`SELECT a.*, s.seat_number, r.room_number, h.name AS hall_name
       FROM website_hall_seat_allocations a
       JOIN website_hall_room_seats s ON a.seat_id = s.id
       JOIN website_hall_rooms r ON a.room_id = r.id
       JOIN website_halls h ON a.hall_id = h.id
       WHERE a.website_id = $1 AND a.id = $2
       LIMIT 1`, [website.id, id]);
        if (allocRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Allocation record not found.' }, { status: 404 });
        }
        const allocation = allocRes.rows[0];
        if (action === 'vacate' || action === 'disallocate') {
            if (allocation.status !== 'active') {
                return NextResponse.json({ success: false, error: 'Allocation is already vacated or cancelled.' }, { status: 400 });
            }
            const updateAlloc = await queryDb(`UPDATE website_hall_seat_allocations
         SET status = 'vacated',
             vacated_date = $1,
             vacated_by_staff_id = $2,
             vacate_reason = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING *`, [
                vacated_date || new Date().toISOString().split('T')[0],
                staffId,
                vacate_reason?.trim() || 'Student vacated seat.',
                id,
            ]);
            await queryDb(`UPDATE website_hall_room_seats
         SET status = 'available', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`, [allocation.seat_id]);
            return NextResponse.json({
                success: true,
                message: `Seat ${allocation.seat_number} in Room ${allocation.room_number} has been vacated and is now available.`,
                payload: { allocation: updateAlloc.rows[0] },
            });
        }
        const updateRes = await queryDb(`UPDATE website_hall_seat_allocations
       SET fee_monthly = COALESCE($1, fee_monthly),
           remarks = COALESCE($2, remarks),
           end_date = COALESCE($3, end_date),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $4 AND id = $5
       RETURNING *`, [
            fee_monthly !== undefined ? parseFloat(fee_monthly) : null,
            remarks !== undefined ? remarks?.trim() || null : null,
            end_date || null,
            website.id,
            id,
        ]);
        return NextResponse.json({
            success: true,
            message: 'Allocation details updated successfully.',
            payload: { allocation: updateRes.rows[0] },
        });
    }
    catch (error: any) {
        console.error('Error updating allocation:', error);
        return NextResponse.json({ success: false, error: 'Failed to update allocation.' }, { status: 500 });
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
            return NextResponse.json({ success: false, error: 'Allocation ID is required.' }, { status: 400 });
        }
        const allocRes = await queryDb(`SELECT * FROM website_hall_seat_allocations WHERE website_id = $1 AND id = $2 LIMIT 1`, [website.id, id]);
        if (allocRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Allocation record not found.' }, { status: 404 });
        }
        const allocation = allocRes.rows[0];
        if (allocation.status === 'active') {
            await queryDb(`UPDATE website_hall_room_seats
         SET status = 'available', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`, [allocation.seat_id]);
        }
        await queryDb(`DELETE FROM website_hall_seat_allocations WHERE website_id = $1 AND id = $2`, [website.id, id]);
        return NextResponse.json({
            success: true,
            message: 'Allocation record deleted successfully.',
        });
    }
    catch (error: any) {
        console.error('Error deleting allocation:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete allocation.' }, { status: 500 });
    }
}
