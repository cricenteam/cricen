import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';
import {
  allocateVacantHostelSeat,
  confirmPendingAllocationInTx,
  normalizeHostelGender,
  unallocateHostelSeatTx,
} from 'src/lib/hostels/hostelEngine';

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, teacher, provostHostelIds } = auth;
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

    const seatScope = await queryDb(
      `SELECT hostel_id FROM website_hostel_seats WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, seat_id]
    );
    if (seatScope.rows.length === 0 || !provostHostelIds.includes(Number(seatScope.rows[0].hostel_id))) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Seat does not belong to your assigned provost hostel(s).' },
        { status: 403 }
      );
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
      actorType: 'teacher',
      actorId: Number(teacher.id),
      actorName: `Provost ${teacher.name}`,
      websiteCurrency: website.currency || 'BDT',
    });

    await invalidateHostelsCache(website.id);

    const message = result.requiresAdmissionPayment
      ? `Seat reserved as PENDING for ${result.student.name}. Hostel admission fee invoice (${result.admissionInvoice?.invoice_no}) created.`
      : `Seat allocated for ${result.student.name}.`;

    return NextResponse.json({
      success: true,
      message,
      allocation: result.allocation,
      admissionInvoice: result.admissionInvoice,
      requiresAdmissionPayment: result.requiresAdmissionPayment,
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error in provost allocate:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to allocate seat.' },
      { status: error?.statusCode || 500 }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, teacher, provostHostelIds } = auth;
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

    const scopeRes = await queryDb(
      `SELECT hostel_id FROM website_hostel_allocations WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, id]
    );
    if (scopeRes.rows.length === 0 || !provostHostelIds.includes(Number(scopeRes.rows[0].hostel_id))) {
      return NextResponse.json({ success: false, error: 'Forbidden: Allocation not in your provost hostel(s).' }, { status: 403 });
    }

    if (action === 'vacate' || action === 'disallocate' || action === 'unallocate' || action === 'cancel') {
      const updated = await unallocateHostelSeatTx({
        websiteId: Number(website.id),
        allocationId: Number(id),
        vacatedDate: vacated_date,
        reason: vacate_reason || null,
        actorType: 'teacher',
        actorId: Number(teacher.id),
        cancelAction: action === 'cancel' ? 'cancelled' : 'vacated',
      });
      await invalidateHostelsCache(website.id);
      return NextResponse.json({
        success: true,
        message: 'Student unallocated and seat returned to vacant.',
        allocation: updated,
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const allocRes = await client.query(
        `SELECT a.*, COALESCE(info.gender, info.data->>'gender') AS student_gender
         FROM website_hostel_allocations a
         LEFT JOIN website_student_info info ON a.student_id = info.student_id
         WHERE a.website_id = $1 AND a.id = $2 FOR UPDATE OF a`,
        [website.id, id]
      );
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
          [`Provost ${teacher.name}`, website.id, allocation.id]
        );
        const confirmed = await confirmPendingAllocationInTx(client, {
          websiteId: Number(website.id),
          allocationId: Number(allocation.id),
        });
        await client.query('COMMIT');
        await invalidateHostelsCache(website.id);
        return NextResponse.json({
          success: true,
          message: 'Admission fee marked paid; seat is now allocated.',
          allocation: confirmed,
        });
      }

      if (action === 'transfer' && new_seat_id) {
        const targetRes = await client.query(
          `SELECT s.*, r.rent_monthly, h.name AS hostel_name, h.gender AS hostel_gender
           FROM website_hostel_seats s
           JOIN website_hostel_rooms r ON r.id = s.room_id
           JOIN website_hostels h ON h.id = s.hostel_id
           WHERE s.website_id = $1 AND s.id = $2 AND s.hostel_id = ANY($3::bigint[])
           FOR UPDATE OF s`,
          [website.id, new_seat_id, provostHostelIds]
        );
        if (targetRes.rows.length === 0) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Forbidden: Target seat must be in your provost hostel(s).' }, { status: 403 });
        }
        const target = targetRes.rows[0];
        if (target.status !== 'vacant' || !target.is_active) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Target seat is not vacant.' }, { status: 409 });
        }
        const hg = normalizeHostelGender(target.hostel_gender);
        const sg = normalizeHostelGender(allocation.student_gender);
        if (hg && hg !== 'co-ed' && sg && hg !== sg) {
          await client.query('ROLLBACK');
          return NextResponse.json({ success: false, error: 'Gender mismatch for target hostel.' }, { status: 400 });
        }

        await client.query(`UPDATE website_hostel_seats SET status = 'vacant', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [allocation.seat_id]);
        await client.query(`UPDATE website_hostel_seats SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [allocation.status, target.id]);
        const upd = await client.query(
          `UPDATE website_hostel_allocations
           SET hostel_id = $1, room_id = $2, seat_id = $3,
               fee_monthly = COALESCE($4, fee_monthly),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 AND website_id = $6 RETURNING *`,
          [target.hostel_id, target.room_id, target.id, fee_monthly !== undefined && fee_monthly !== '' ? parseFloat(fee_monthly) : null, id, website.id]
        );
        await client.query('COMMIT');
        await invalidateHostelsCache(website.id);
        return NextResponse.json({ success: true, message: 'Seat transferred successfully.', allocation: upd.rows[0] });
      }

      const upd = await client.query(
        `UPDATE website_hostel_allocations
         SET fee_monthly = COALESCE($1, fee_monthly), remarks = COALESCE($2, remarks), updated_at = CURRENT_TIMESTAMP
         WHERE id = $3 AND website_id = $4 RETURNING *`,
        [fee_monthly !== undefined && fee_monthly !== '' ? parseFloat(fee_monthly) : null, remarks ?? null, id, website.id]
      );
      await client.query('COMMIT');
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Allocation updated.', allocation: upd.rows[0] });
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error in provost PUT allocation:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update allocation.' }, { status: error?.statusCode || 500 });
  }
}
