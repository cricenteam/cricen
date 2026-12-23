import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getStudentSession } from 'src/lib/middleware/students';
import { notifyAdminAllowed } from 'src/lib/notifications/service';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
    }

    const hasHostel =
      (await hasTenantModuleAllowance(website, 'hostels')) ||
      (await hasTenantModuleAllowance(website, 'hostel')) ||
      (await hasTenantModuleAllowance(website, 'management-hostels'));

    if (!hasHostel) {
      return NextResponse.json({
        success: false,
        error: 'The Hostels module is not active for this institution.',
      }, { status: 403 });
    }

    const studentId = session.id;
    let studentGender = 'Male';
    const stuRes = await queryDb(
      `SELECT COALESCE(i.gender, i.data->>'gender') AS gender
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`,
      [studentId, website.id]
    );
    if (stuRes.rows.length > 0 && stuRes.rows[0].gender) {
      studentGender = stuRes.rows[0].gender;
    }

    const [hostelsRes, allocRes, appRes] = await Promise.all([
      queryDb(
        `SELECT h.id, h.name, h.code,
                h.gender AS type,
                h.gender,
                h.provost_teacher_id,
                provost.name AS warden_name,
                COALESCE(h.contact_number, provost.phone, provost.number) AS warden_phone,
                h.location,
                h.monthly_fee,
                COUNT(DISTINCT r.id)::int AS total_rooms,
                GREATEST(COUNT(DISTINCT s.id)::int, h.capacity)::int AS capacity,
                COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
                COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS available_seats
         FROM website_hostels h
         LEFT JOIN website_teachers provost ON provost.id = h.provost_teacher_id AND provost.website_id = h.website_id
         LEFT JOIN website_hostel_rooms r ON r.hostel_id = h.id AND r.website_id = h.website_id AND r.is_active = TRUE
         LEFT JOIN website_hostel_seats s ON s.hostel_id = h.id AND s.website_id = h.website_id AND s.is_active = TRUE
         WHERE h.website_id = $1 AND h.is_active = TRUE
         GROUP BY h.id, provost.name, provost.phone, provost.number
         ORDER BY h.name ASC`,
        [website.id]
      ),
      queryDb(
        `SELECT a.id, a.allocated_date AS allocation_date, a.fee_monthly AS monthly_fee,
                a.status, a.admission_fee_paid, a.billing_started_at,
                h.id AS hostel_id, h.name AS hostel_name, h.gender AS hostel_type,
                provost.name AS warden_name, COALESCE(h.contact_number, provost.phone, provost.number) AS warden_phone,
                r.room_number, r.floor_number,
                s.seat_number, s.seat_number AS seat_code
         FROM website_hostel_allocations a
         JOIN website_hostels h ON h.id = a.hostel_id
         LEFT JOIN website_teachers provost ON provost.id = h.provost_teacher_id AND provost.website_id = h.website_id
         JOIN website_hostel_rooms r ON r.id = a.room_id
         JOIN website_hostel_seats s ON s.id = a.seat_id
         WHERE a.website_id = $1 AND a.student_id = $2 AND a.status IN ('pending', 'allocated')
         LIMIT 1`,
        [website.id, studentId]
      ),
      queryDb(
        `SELECT app.id,
                app.preferred_hostel_id,
                app.reason,
                app.status,
                app.admin_remarks,
                app.applied_date,
                app.created_at,
                h.name AS preferred_hostel_name
         FROM website_hostel_applications app
         LEFT JOIN website_hostels h ON h.id = app.preferred_hostel_id
         WHERE app.website_id = $1 AND app.student_id = $2
         ORDER BY app.created_at DESC`,
        [website.id, studentId]
      ),
    ]);

    const activeAllocation = allocRes.rows[0] || null;
    let pendingAdmissionInvoice: any = null;
    if (activeAllocation && activeAllocation.status === 'pending' && !activeAllocation.admission_fee_paid) {
      const admPay = await queryDb(
        `SELECT id, invoice_no, title, amount, fine_amount, paid_amount, currency, due_date, payment_status
         FROM website_hostel_fee_payments
         WHERE website_id = $1 AND allocation_id = $2 AND fee_category = 'admission_fee'
         LIMIT 1`,
        [website.id, activeAllocation.id]
      );
      pendingAdmissionInvoice = admPay.rows[0] || null;
    }

    const payload = {
      hostels: hostelsRes.rows,
      applications: appRes.rows,
      activeAllocation,
      pendingAdmissionInvoice,
      isAllocated: Boolean(activeAllocation),
      studentGender,
    };

    return NextResponse.json({
      success: true,
      ...payload,
      payload,
    });
  } catch (error: any) {
    console.error('Error in student hostels route:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
    }

    const hasHostel =
      (await hasTenantModuleAllowance(website, 'hostels')) ||
      (await hasTenantModuleAllowance(website, 'hostel')) ||
      (await hasTenantModuleAllowance(website, 'management-hostels'));

    if (!hasHostel) {
      return NextResponse.json({
        success: false,
        error: 'The Hostels module is not active for this institution.',
      }, { status: 403 });
    }

    const checkAlloc = await queryDb(
      `SELECT id, status FROM website_hostel_allocations
       WHERE website_id = $1 AND student_id = $2 AND status IN ('pending', 'allocated') LIMIT 1`,
      [website.id, session.id]
    );
    if (checkAlloc.rows.length > 0) {
      return NextResponse.json({
        success: false,
        error: `You already hold a ${checkAlloc.rows[0].status} hostel seat allocation.`,
      }, { status: 400 });
    }

    const checkPending = await queryDb(
      `SELECT id FROM website_hostel_applications WHERE website_id = $1 AND student_id = $2 AND status = 'pending' LIMIT 1`,
      [website.id, session.id]
    );
    if (checkPending.rows.length > 0) {
      return NextResponse.json({ success: false, error: 'You already have an accommodation application pending review.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const rawHostelId = body.preferred_hostel_id;
    const sanitizedReason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 1000) : '';

    if (!sanitizedReason) {
      return NextResponse.json({ success: false, error: 'Please provide a valid reason for hostel accommodation request.' }, { status: 400 });
    }

    const sanitizedHostelId = rawHostelId ? parseInt(rawHostelId, 10) : null;
    if (sanitizedHostelId) {
      const [hostelRes, stuRes] = await Promise.all([
        queryDb(`SELECT id, name, gender FROM website_hostels WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`, [sanitizedHostelId, website.id]),
        queryDb(`SELECT COALESCE(gender, data->>'gender') AS gender FROM website_student_info WHERE student_id = $1 LIMIT 1`, [session.id]),
      ]);
      if (hostelRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Selected hostel does not exist or is inactive.' }, { status: 404 });
      }
      const hostelGender = String(hostelRes.rows[0].gender || '').toLowerCase();
      const stuGender = String(stuRes.rows[0]?.gender || '').toLowerCase();
      if (hostelGender && hostelGender !== 'co-ed' && stuGender && hostelGender !== stuGender) {
        return NextResponse.json({
          success: false,
          error: `Gender mismatch: ${hostelRes.rows[0].name} is designated for ${hostelRes.rows[0].gender} students.`,
        }, { status: 400 });
      }
    }

    const newApp = await queryDb(
      `INSERT INTO website_hostel_applications (
         website_id, student_id, preferred_hostel_id, reason, status, applied_date
       ) VALUES ($1, $2, $3, $4, 'pending', CURRENT_TIMESTAMP)
       RETURNING *`,
      [website.id, session.id, sanitizedHostelId, sanitizedReason]
    );

    await invalidateHostelsCache(website.id);

    await notifyAdminAllowed({
      websiteId: website.id,
      moduleSlugs: ['hostels-applicants', 'hostels', 'management-hostels'],
      type: 'hostel_application',
      title: 'New Hostel Application',
      message: `${session.name || 'Student'} submitted a hostel seat application.`,
      link: '/admin-panel/hostels-applicants',
      referenceType: 'hostel_application',
      referenceId: newApp.rows[0]?.id,
    });

    return NextResponse.json({
      success: true,
      message: 'Hostel application submitted successfully! Administration will review your request.',
      application: newApp.rows[0],
    });
  } catch (error: any) {
    console.error('Error submitting hostel application:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}
