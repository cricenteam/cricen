import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getStudentSession } from 'src/lib/middleware/students';
import { notifyStaffAllowed } from 'src/lib/notifications/service';
import { invalidateResidenceCache } from 'src/lib/redis/redisClient';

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

    const hasResidence =
      (await hasTenantModuleAllowance(website, 'hostel')) ||
      (await hasTenantModuleAllowance(website, 'residence')) ||
      (await hasTenantModuleAllowance(website, 'hall'));

    if (!hasResidence) {
      return NextResponse.json({
        success: false,
        error: 'The Residence & Hostel module is not active for this institution.',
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

    const [hallsRes, allocRes, appRes] = await Promise.all([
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
                COUNT(DISTINCT CASE WHEN s.status = 'available' THEN s.id END)::int AS available_seats
         FROM website_halls h
         LEFT JOIN website_teachers provost ON provost.id = h.provost_teacher_id AND provost.website_id = h.website_id
         LEFT JOIN website_hall_rooms r ON r.hall_id = h.id AND r.website_id = h.website_id AND r.is_active = TRUE
         LEFT JOIN website_hall_room_seats s ON s.hall_id = h.id AND s.website_id = h.website_id AND s.is_active = TRUE
         WHERE h.website_id = $1 AND h.is_active = TRUE
         GROUP BY h.id, provost.name, provost.phone, provost.number
         ORDER BY h.name ASC`,
        [website.id]
      ),
      queryDb(
        `SELECT a.id, a.allocated_date AS allocation_date, a.fee_monthly AS monthly_fee, a.status,
                h.id AS hall_id, h.name AS hostel_name, h.gender AS hostel_type,
                provost.name AS warden_name, COALESCE(h.contact_number, provost.phone, provost.number) AS warden_phone,
                r.room_number, r.floor_number,
                s.seat_number, s.seat_number AS seat_code
         FROM website_hall_seat_allocations a
         JOIN website_halls h ON h.id = a.hall_id
         LEFT JOIN website_teachers provost ON provost.id = h.provost_teacher_id AND provost.website_id = h.website_id
         JOIN website_hall_rooms r ON r.id = a.room_id
         JOIN website_hall_room_seats s ON s.id = a.seat_id
         WHERE a.website_id = $1 AND a.student_id = $2 AND a.status = 'active'
         LIMIT 1`,
        [website.id, studentId]
      ),
      queryDb(
        `SELECT app.id,
                app.preferred_hall_id AS preferred_hostel_id,
                app.reason,
                app.status,
                app.admin_remarks,
                app.applied_date,
                app.created_at,
                h.name AS preferred_hostel_name
         FROM website_hall_applications app
         LEFT JOIN website_halls h ON h.id = app.preferred_hall_id
         WHERE app.website_id = $1 AND app.student_id = $2
         ORDER BY app.created_at DESC`,
        [website.id, studentId]
      ),
    ]);

    const hostels = hallsRes.rows;
    const activeAllocation = allocRes.rows[0] || null;
    const applications = appRes.rows;

    const payload = {
      hostels,
      applications,
      activeAllocation,
      isAllocated: Boolean(activeAllocation),
      studentGender,
    };

    return NextResponse.json({
      success: true,
      ...payload,
      payload,
      paylod: payload,
    });
  } catch (error: any) {
    console.error('Error in student residence route:', error);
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

    const hasResidence =
      (await hasTenantModuleAllowance(website, 'hostel')) ||
      (await hasTenantModuleAllowance(website, 'residence')) ||
      (await hasTenantModuleAllowance(website, 'hall'));

    if (!hasResidence) {
      return NextResponse.json({
        success: false,
        error: 'The Residence & Hostel module is not active for this institution.',
      }, { status: 403 });
    }

    const checkAlloc = await queryDb(
      `SELECT id FROM website_hall_seat_allocations WHERE website_id = $1 AND student_id = $2 AND status = 'active' LIMIT 1`,
      [website.id, session.id]
    );
    if (checkAlloc.rows.length > 0) {
      return NextResponse.json({ success: false, error: 'You already hold an active hostel seat allocation.' }, { status: 400 });
    }

    const checkPending = await queryDb(
      `SELECT id FROM website_hall_applications WHERE website_id = $1 AND student_id = $2 AND status = 'pending' LIMIT 1`,
      [website.id, session.id]
    );
    if (checkPending.rows.length > 0) {
      return NextResponse.json({ success: false, error: 'You already have an accommodation application pending review.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const rawHallId = body.preferred_hall_id ?? body.preferred_hostel_id;
    const sanitizedReason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 1000) : '';

    if (!sanitizedReason) {
      return NextResponse.json({ success: false, error: 'Please provide a valid reason for accommodation request.' }, { status: 400 });
    }

    const sanitizedHallId = rawHallId ? parseInt(rawHallId, 10) : null;
    if (sanitizedHallId) {
      const [hallRes, stuRes] = await Promise.all([
        queryDb(`SELECT id, name, gender FROM website_halls WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`, [sanitizedHallId, website.id]),
        queryDb(`SELECT COALESCE(gender, data->>'gender') AS gender FROM website_student_info WHERE student_id = $1 LIMIT 1`, [session.id]),
      ]);
      if (hallRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Selected residence hall does not exist or is inactive.' }, { status: 404 });
      }
      const hallGender = String(hallRes.rows[0].gender || '').toLowerCase();
      const stuGender = String(stuRes.rows[0]?.gender || '').toLowerCase();
      if (hallGender && hallGender !== 'co-ed' && stuGender && hallGender !== stuGender) {
        return NextResponse.json({
          success: false,
          error: `Gender mismatch: ${hallRes.rows[0].name} is designated for ${hallRes.rows[0].gender} students.`,
        }, { status: 400 });
      }
    }

    const newApp = await queryDb(
      `INSERT INTO website_hall_applications (
         website_id, student_id, preferred_hall_id, reason, status, applied_date
       ) VALUES ($1, $2, $3, $4, 'pending', CURRENT_TIMESTAMP)
       RETURNING *`,
      [website.id, session.id, sanitizedHallId, sanitizedReason]
    );

    await invalidateResidenceCache(website.id);

    await notifyStaffAllowed({
      websiteId: website.id,
      moduleSlugs: ['residence-applicants', 'hostel', 'hall', 'management-hall'],
      type: 'residence_application',
      title: 'New Residence Application',
      message: `${session.name || 'Student'} submitted an accommodation application.`,
      link: '/staff-panel/residence-applicants',
      referenceType: 'hall_application',
      referenceId: newApp.rows[0]?.id,
    });

    return NextResponse.json({
      success: true,
      message: 'Hostel application submitted successfully! Hall administration will review your request.',
      application: newApp.rows[0],
    });
  } catch (error: any) {
    console.error('Error submitting hostel application:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}
