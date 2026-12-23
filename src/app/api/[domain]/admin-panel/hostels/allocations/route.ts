import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import {
  getHostelActionPermissions,
  resolveHostelAdminActorId,
  verifyHostelAdminAccess,
} from 'src/lib/middleware/hostel-auth';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';
import {
  allocateVacantHostelSeat,
  confirmPendingAllocationInTx,
  normalizeHostelGender,
  unallocateHostelSeatTx,
} from 'src/lib/hostels/hostelEngine';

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
    const status = searchParams.get('status') || 'all';
    const search = searchParams.get('search')?.trim() || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const conditions = ['a.website_id = $1'];
    const values: any[] = [website.id];
    let pIdx = 2;

    if (hostelId) {
      conditions.push(`a.hostel_id = $${pIdx++}`);
      values.push(hostelId);
    }
    if (roomId) {
      conditions.push(`a.room_id = $${pIdx++}`);
      values.push(roomId);
    }
    if (status && status !== 'all') {
      if (status === 'active') {
        conditions.push(`a.status IN ('pending', 'allocated')`);
      } else {
        conditions.push(`a.status = $${pIdx++}`);
        values.push(status);
      }
    }
    if (search) {
      conditions.push(
        `(stu.registration_no ILIKE $${pIdx} OR COALESCE(stu.roll_no, '') ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx} OR COALESCE(info.email, info.data->>'email', '') ILIKE $${pIdx} OR COALESCE(info.number, info.phone, info.data->>'number', '') ILIKE $${pIdx} OR r.room_number ILIKE $${pIdx} OR h.name ILIKE $${pIdx})`
      );
      values.push(`%${search}%`);
      pIdx++;
    }

    const [allocationsRes, statsRes, sessionsRes, vacantSeatsRes, eligibleStudentsRes] = await Promise.all([
      queryDb(
        `SELECT a.*,
                h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender,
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
                p.image_url AS student_photo_url,
                adm_pay.id AS admission_payment_id,
                adm_pay.invoice_no AS admission_invoice_no,
                adm_pay.amount AS admission_fee_amount,
                adm_pay.payment_status AS admission_payment_status
         FROM website_hostel_allocations a
         JOIN website_hostels h ON a.hostel_id = h.id
         JOIN website_hostel_rooms r ON a.room_id = r.id
         JOIN website_hostel_seats s ON a.seat_id = s.id
         JOIN website_students stu ON a.student_id = stu.id
         LEFT JOIN website_student_info info ON stu.id = info.student_id
         LEFT JOIN website_departments dept ON stu.department_id = dept.id
         LEFT JOIN website_classes cls ON stu.class_id = cls.id
         LEFT JOIN website_sections sec ON stu.section_id = sec.id
         LEFT JOIN website_sessions alloc_ses ON a.session_id = alloc_ses.id
         LEFT JOIN website_sessions stu_ses ON stu.session_id = stu_ses.id
         LEFT JOIN website_hostel_fee_payments adm_pay
           ON adm_pay.allocation_id = a.id AND adm_pay.fee_category = 'admission_fee'
         LEFT JOIN LATERAL (
           SELECT image_url FROM website_student_pictures
           WHERE student_id = stu.id AND is_primary = TRUE
           LIMIT 1
         ) p ON TRUE
         WHERE ${conditions.join(' AND ')}
         ORDER BY CASE WHEN a.status = 'pending' THEN 0 WHEN a.status = 'allocated' THEN 1 ELSE 2 END, a.allocated_date DESC, a.id DESC`,
        values
      ),
      queryDb(
        `SELECT
           COUNT(CASE WHEN status = 'pending' THEN 1 END)::int AS pending_allocations,
           COUNT(CASE WHEN status = 'allocated' THEN 1 END)::int AS allocated_count,
           COUNT(CASE WHEN status IN ('pending', 'allocated') THEN 1 END)::int AS active_allocations,
           COUNT(CASE WHEN status = 'vacated' THEN 1 END)::int AS vacated_allocations,
           COUNT(DISTINCT student_id)::int AS total_students_served
         FROM website_hostel_allocations
         WHERE website_id = $1`,
        [website.id]
      ),
      academicConfig.use_session
        ? queryDb(
            `SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC, id DESC`,
            [website.id]
          )
        : Promise.resolve({ rows: [] }),
      queryDb(
        `SELECT s.id, s.seat_number, s.hostel_id, s.room_id, r.room_number, r.room_type, h.name AS hostel_name, h.gender AS hostel_gender
         FROM website_hostel_seats s
         JOIN website_hostel_rooms r ON r.id = s.room_id AND r.is_active = TRUE
         JOIN website_hostels h ON h.id = s.hostel_id AND h.is_active = TRUE
         WHERE s.website_id = $1 AND s.status = 'vacant' AND s.is_active = TRUE
         ORDER BY h.name ASC, r.room_number ASC, s.seat_number ASC`,
        [website.id]
      ),
      queryDb(
        `SELECT stu.id, stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS name,
                COALESCE(info.gender, info.data->>'gender') AS gender,
                cls.name AS class_name
         FROM website_students stu
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id
         WHERE stu.website_id = $1
           AND NOT EXISTS (
             SELECT 1 FROM website_hostel_allocations a
             WHERE a.website_id = stu.website_id AND a.student_id = stu.id AND a.status IN ('pending', 'allocated')
           )
         ORDER BY stu.id DESC
         LIMIT 200`,
        [website.id]
      ),
    ]);

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      enabledDimensions,
      permissions,
      payload: {
        allocations: allocationsRes.rows,
        stats: statsRes.rows[0] || {},
        sessions: sessionsRes.rows || [],
        vacantSeats: vacantSeatsRes.rows || [],
        eligibleStudents: eligibleStudentsRes.rows || [],
        currency,
        academicConfig,
        enabledDimensions,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching hostel allocations:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch allocations.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const adminId = resolveHostelAdminActorId(auth);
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

    if (!seat_id || !student_id) {
      return NextResponse.json({ success: false, error: 'Seat ID and Student ID are required.' }, { status: 400 });
    }

    const result = await allocateVacantHostelSeat({
      websiteId: Number(website.id),
      seatId: Number(seat_id),
      studentId: Number(student_id),
      sessionId: session_id ? Number(session_id) : null,
      allocatedDate: allocated_date,
      endDate: end_date || null,
      feeMonthly: fee_monthly ?? null,
      remarks: remarks || null,
      actorType: auth.actor?.type === 'admin' ? 'admin' : auth.actor?.type === 'officer' ? 'officer' : 'creator',
      actorId: adminId,
      actorName: actor?.name || 'Admin',
      websiteCurrency: website.currency || 'BDT',
    });

    await invalidateHostelsCache(website.id);

    const statusLabel = result.requiresAdmissionPayment
      ? `Seat reserved as PENDING for ${result.student.name}. Hostel admission fee invoice (${result.admissionInvoice?.invoice_no}) issued.`
      : `Seat allocated for ${result.student.name}.`;

    return NextResponse.json({
      success: true,
      message: statusLabel,
      payload: {
        allocation: result.allocation,
        admissionInvoice: result.admissionInvoice,
        requiresAdmissionPayment: result.requiresAdmissionPayment,
      },
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error allocating hostel seat:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to allocate seat.' },
      { status: error?.statusCode || 500 }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'update');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const adminId = resolveHostelAdminActorId(auth);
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
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Allocation ID is required.' }, { status: 400 });
    }

    if (action === 'vacate' || action === 'disallocate' || action === 'unallocate' || action === 'cancel') {
      const updated = await unallocateHostelSeatTx({
        websiteId: Number(website.id),
        allocationId: Number(id),
        vacatedDate: vacated_date,
        reason: vacate_reason || null,
        actorType: auth.actor?.type === 'admin' ? 'admin' : auth.actor?.type === 'officer' ? 'officer' : 'creator',
        actorId: adminId,
        cancelAction: action === 'cancel' ? 'cancelled' : 'vacated',
      });
      await invalidateHostelsCache(website.id);
      return NextResponse.json({
        success: true,
        message: 'Student unallocated and seat returned to vacant.',
        payload: { allocation: updated },
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const allocRes = await client.query(
        `SELECT a.*, s.seat_number, r.room_number, h.name AS hostel_name,
                COALESCE(info.gender, info.data->>'gender') AS student_gender
         FROM website_hostel_allocations a
         JOIN website_hostel_seats s ON a.seat_id = s.id
         JOIN website_hostel_rooms r ON a.room_id = r.id
         JOIN website_hostels h ON a.hostel_id = h.id
         LEFT JOIN website_student_info info ON a.student_id = info.student_id
         WHERE a.website_id = $1 AND a.id = $2
         FOR UPDATE OF a`,
        [website.id, id]
      );
      if (allocRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Allocation not found.' }, { status: 404 });
      }
      const allocation = allocRes.rows[0];

      if (action === 'confirm_admission') {
        await client.query(
          `UPDATE website_hostel_fee_payments
           SET payment_status = 'paid',
               paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
               payment_method = COALESCE(payment_method, 'cash'),
               collection_channel = 'counter',
               paid_date = COALESCE(paid_date, CURRENT_TIMESTAMP),
               received_by = $1,
               updated_at = CURRENT_TIMESTAMP
           WHERE website_id = $2 AND allocation_id = $3 AND fee_category = 'admission_fee' AND payment_status <> 'paid'`,
          [actor?.name || 'Admin', website.id, allocation.id]
        );
        const confirmed = await confirmPendingAllocationInTx(client, {
          websiteId: Number(website.id),
          allocationId: Number(allocation.id),
        });
        await client.query('COMMIT');
        await invalidateHostelsCache(website.id);
        return NextResponse.json({
          success: true,
          message: 'Admission fee confirmed; seat status transitioned from pending to allocated.',
          payload: { allocation: confirmed },
        });
      }

      if (action === 'transfer' && new_seat_id) {
        const newSeatRes = await client.query(
          `SELECT s.*, r.room_number, r.rent_monthly, h.name AS hostel_name, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee
           FROM website_hostel_seats s
           JOIN website_hostel_rooms r ON s.room_id = r.id
           JOIN website_hostels h ON s.hostel_id = h.id
           WHERE s.website_id = $1 AND s.id = $2
           FOR UPDATE OF s`,
          [website.id, new_seat_id]
        );
        if (newSeatRes.rows.length === 0) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Target seat not found.' }, { status: 404 });
        }
        const target = newSeatRes.rows[0];
        if (target.status !== 'vacant' || !target.is_active) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: `Target seat "${target.seat_number}" is not vacant.` }, { status: 409 });
        }
        const hg = normalizeHostelGender(target.hostel_gender);
        const sg = normalizeHostelGender(allocation.student_gender);
        if (hg && hg !== 'co-ed' && sg && hg !== sg) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: `Gender mismatch for target hostel ${target.hostel_name}.` }, { status: 400 });
        }

        await client.query(`UPDATE website_hostel_seats SET status = 'vacant', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [allocation.seat_id]);
        await client.query(`UPDATE website_hostel_seats SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [allocation.status, target.id]);
        const upd = await client.query(
          `UPDATE website_hostel_allocations
           SET hostel_id = $1, room_id = $2, seat_id = $3,
               fee_monthly = COALESCE($4, fee_monthly),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 AND website_id = $6
           RETURNING *`,
          [
            target.hostel_id,
            target.room_id,
            target.id,
            fee_monthly !== undefined && fee_monthly !== '' ? parseFloat(fee_monthly) : (parseFloat(target.rent_monthly || 0) || allocation.fee_monthly),
            id,
            website.id,
          ]
        );
        await client.query('COMMIT');
        await invalidateHostelsCache(website.id);
        return NextResponse.json({
          success: true,
          message: `Transferred student to ${target.seat_number} (${target.hostel_name}).`,
          payload: { allocation: upd.rows[0] },
        });
      }

      const upd = await client.query(
        `UPDATE website_hostel_allocations
         SET fee_monthly = COALESCE($1, fee_monthly),
             end_date = COALESCE($2, end_date),
             remarks = COALESCE($3, remarks),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4 AND website_id = $5
         RETURNING *`,
        [
          fee_monthly !== undefined && fee_monthly !== '' ? parseFloat(fee_monthly) : null,
          end_date || null,
          remarks !== undefined ? remarks : null,
          id,
          website.id,
        ]
      );
      await client.query('COMMIT');
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Allocation updated.', payload: { allocation: upd.rows[0] } });
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error updating hostel allocation:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update allocation.' },
      { status: error?.statusCode || 500 }
    );
  }
}
