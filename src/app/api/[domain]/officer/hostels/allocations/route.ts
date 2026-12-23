import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, resolveHostelAdminActorId, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';
import {
  allocateVacantHostelSeat,
  confirmPendingAllocationInTx,
  unallocateHostelSeatTx,
} from 'src/lib/hostels/hostelEngine';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hostelId = searchParams.get('hostel_id') || '';
    const status = searchParams.get('status') || 'all';
    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const conditions = ['a.website_id = $1'];
    const values: any[] = [website.id];
    let pIdx = 2;
    if (hostelId) {
      conditions.push(`a.hostel_id = $${pIdx++}`);
      values.push(hostelId);
    }
    if (status && status !== 'all') {
      if (status === 'active') conditions.push(`a.status IN ('pending', 'allocated')`);
      else {
        conditions.push(`a.status = $${pIdx++}`);
        values.push(status);
      }
    }

    const res = await queryDb(
      `SELECT a.*, h.name AS hostel_name, h.gender AS hostel_gender, r.room_number, s.seat_number,
              stu.registration_no, stu.roll_no,
              COALESCE(info.name, info.data->>'name') AS student_name,
              COALESCE(info.number, info.phone, info.data->>'number') AS student_number
       FROM website_hostel_allocations a
       JOIN website_hostels h ON a.hostel_id = h.id
       JOIN website_hostel_rooms r ON a.room_id = r.id
       JOIN website_hostel_seats s ON a.seat_id = s.id
       JOIN website_students stu ON a.student_id = stu.id
       LEFT JOIN website_student_info info ON stu.id = info.student_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY CASE WHEN a.status = 'pending' THEN 0 WHEN a.status = 'allocated' THEN 1 ELSE 2 END, a.id DESC`,
      values
    );

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: { allocations: res.rows, currency, academicConfig, permissions },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to load allocations.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'create');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website, actor } = auth;
    const body = await request.json().catch(() => ({}));
    if (!body.seat_id || !body.student_id) return NextResponse.json({ success: false, error: 'Seat ID and Student ID are required.' }, { status: 400 });

    const result = await allocateVacantHostelSeat({
      websiteId: Number(website.id),
      seatId: Number(body.seat_id),
      studentId: Number(body.student_id),
      sessionId: body.session_id ? Number(body.session_id) : null,
      allocatedDate: body.allocated_date || new Date().toISOString().split('T')[0],
      endDate: body.end_date || null,
      feeMonthly: body.fee_monthly ?? null,
      remarks: body.remarks || null,
      actorType: auth.actor?.type === 'officer' ? 'officer' : 'admin',
      actorId: resolveHostelAdminActorId(auth),
      actorName: actor?.name || 'Officer',
      websiteCurrency: website.currency || 'BDT',
    });

    await invalidateHostelsCache(website.id);
    return NextResponse.json({
      success: true,
      message: result.requiresAdmissionPayment ? 'Seat reserved as PENDING; admission fee invoice issued.' : 'Seat allocated.',
      payload: { allocation: result.allocation, admissionInvoice: result.admissionInvoice },
    }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to allocate seat.' }, { status: error?.statusCode || 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'update');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website, actor } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, action, vacated_date, vacate_reason } = body;
    if (!id) return NextResponse.json({ success: false, error: 'Allocation ID is required.' }, { status: 400 });

    if (['vacate', 'disallocate', 'unallocate', 'cancel'].includes(action)) {
      const updated = await unallocateHostelSeatTx({
        websiteId: Number(website.id),
        allocationId: Number(id),
        vacatedDate: vacated_date || new Date().toISOString().split('T')[0],
        reason: vacate_reason || null,
        actorType: 'officer',
        cancelAction: action === 'cancel' ? 'cancelled' : 'vacated',
      });
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Seat unallocated.', payload: { allocation: updated } });
    }

    if (action === 'confirm_admission') {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `UPDATE website_hostel_fee_payments
           SET payment_status = 'paid', paid_amount = COALESCE(amount,0) + COALESCE(fine_amount,0),
               collection_channel = 'counter', paid_date = CURRENT_TIMESTAMP, received_by = $1
           WHERE website_id = $2 AND allocation_id = $3 AND fee_category = 'admission_fee' AND payment_status <> 'paid'`,
          [actor?.name || 'Officer', website.id, id]
        );
        const confirmed = await confirmPendingAllocationInTx(client, { websiteId: Number(website.id), allocationId: Number(id) });
        await client.query('COMMIT');
        await invalidateHostelsCache(website.id);
        return NextResponse.json({ success: true, message: 'Seat activated to allocated.', payload: { allocation: confirmed } });
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    }

    return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Update failed.' }, { status: error?.statusCode || 500 });
  }
}
