import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

export async function GET(request: any, context: any) {
  try {
    const { searchParams } = new URL(request.url);
    const checkOnly = searchParams.get('check') === '1' || searchParams.get('check') === 'true';

    const auth = await verifyTeacherProvostAccess(request, context, null, checkOnly);
    if (auth.error) {
      return NextResponse.json(
        { success: false, isProvost: Boolean(auth.isProvost), error: auth.error },
        { status: auth.status }
      );
    }

    if (checkOnly) {
      return NextResponse.json({
        success: true,
        isProvost: auth.isProvost,
        halls: auth.halls,
        teacher: auth.teacher,
      });
    }

    const { website, teacher, halls, provostHallIds } = auth;
    const requestedHallId = searchParams.get('hall_id');
    const search = (searchParams.get('search') || '').trim();
    const targetHallIds =
      requestedHallId && provostHallIds.includes(Number(requestedHallId))
        ? [Number(requestedHallId)]
        : provostHallIds;

    const currency = website.currency || 'BDT';
    const academicConfig = await getWebsiteAcademicConfig(website.id);

    const [roomsRes, seatsRes, allocRes, appsRes, studentsRes] = await Promise.all([
      queryDb(
        `SELECT r.*,
                h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee,
                COUNT(s.id)::int AS total_seats,
                COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                COUNT(CASE WHEN s.status = 'available' AND s.is_active = TRUE THEN s.id END)::int AS available_seats,
                COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                COUNT(CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
         FROM website_hall_rooms r
         JOIN website_halls h ON h.id = r.hall_id
         LEFT JOIN website_hall_room_seats s ON s.room_id = r.id
         WHERE r.website_id = $1 AND r.hall_id = ANY($2::bigint[])
         GROUP BY r.id, h.name, h.code, h.gender, h.monthly_fee
         ORDER BY h.name ASC, r.floor_number ASC, r.room_number ASC`,
        [website.id, targetHallIds]
      ),
      queryDb(
        `SELECT s.*,
                r.room_number, r.floor_number, r.room_type, r.rent_monthly, r.is_active AS room_is_active,
                h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender, h.monthly_fee AS hall_monthly_fee,
                a.id AS allocation_id, a.student_id, a.allocated_date, a.fee_monthly,
                stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name') AS student_name,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                COALESCE(info.gender, info.data->>'gender') AS student_gender
         FROM website_hall_room_seats s
         JOIN website_hall_rooms r ON r.id = s.room_id
         JOIN website_halls h ON h.id = s.hall_id
         LEFT JOIN website_hall_seat_allocations a ON a.seat_id = s.id AND a.status = 'active'
         LEFT JOIN website_students stu ON stu.id = a.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         WHERE s.website_id = $1 AND s.hall_id = ANY($2::bigint[])
         ORDER BY h.name ASC, r.room_number ASC, s.id ASC`,
        [website.id, targetHallIds]
      ),
      queryDb(
        `SELECT a.*,
                h.name AS hall_name, h.code AS hall_code, h.gender AS hall_gender,
                r.room_number, r.floor_number, r.room_type,
                s.seat_number,
                stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                COALESCE(info.email, info.data->>'email') AS student_email,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                COALESCE(info.gender, info.data->>'gender') AS student_gender,
                dept.name AS department_name,
                cls.name AS class_name,
                sec.name AS section_name,
                ses.name AS session_name
         FROM website_hall_seat_allocations a
         JOIN website_halls h ON h.id = a.hall_id
         JOIN website_hall_rooms r ON r.id = a.room_id
         JOIN website_hall_room_seats s ON s.id = a.seat_id
         JOIN website_students stu ON stu.id = a.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_departments dept ON dept.id = stu.department_id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id
         LEFT JOIN website_sections sec ON sec.id = stu.section_id
         LEFT JOIN website_sessions ses ON ses.id = stu.session_id
         WHERE a.website_id = $1 AND a.hall_id = ANY($2::bigint[])
         ORDER BY CASE WHEN a.status = 'active' THEN 1 ELSE 2 END, a.allocated_date DESC, a.id DESC`,
        [website.id, targetHallIds]
      ),
      queryDb(
        `SELECT app.*,
                h.name AS preferred_hall_name, h.gender AS preferred_hall_gender,
                stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                COALESCE(info.email, info.data->>'email') AS student_email,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                COALESCE(info.gender, info.data->>'gender') AS student_gender,
                dept.name AS department_name,
                cls.name AS class_name,
                sec.name AS section_name,
                ses.name AS session_name,
                EXISTS (
                  SELECT 1 FROM website_hall_seat_allocations a
                  WHERE a.website_id = app.website_id AND a.student_id = app.student_id AND a.status = 'active'
                ) AS has_active_allocation
         FROM website_hall_applications app
         JOIN website_students stu ON stu.id = app.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_departments dept ON dept.id = stu.department_id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id
         LEFT JOIN website_sections sec ON sec.id = stu.section_id
         LEFT JOIN website_sessions ses ON ses.id = stu.session_id
         LEFT JOIN website_halls h ON h.id = app.preferred_hall_id
         WHERE app.website_id = $1
           AND (app.preferred_hall_id = ANY($2::bigint[]) OR app.preferred_hall_id IS NULL)
         ORDER BY
           CASE app.status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 WHEN 'allocated' THEN 3 ELSE 4 END,
           app.applied_date DESC, app.id DESC`,
        [website.id, targetHallIds]
      ),
      queryDb(
        `SELECT stu.id, stu.registration_no, stu.roll_no, stu.department_id, stu.class_id, stu.session_id, stu.section_id,
                COALESCE(info.name, info.data->>'name', stu.registration_no) AS name,
                COALESCE(info.number, info.phone, info.data->>'number') AS number,
                COALESCE(info.gender, info.data->>'gender') AS gender,
                dept.name AS department_name,
                cls.name AS class_name,
                ses.name AS session_name
         FROM website_students stu
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_departments dept ON dept.id = stu.department_id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id
         LEFT JOIN website_sessions ses ON ses.id = stu.session_id
         WHERE stu.website_id = $1
           AND COALESCE(info.is_active, TRUE) = TRUE
           AND NOT EXISTS (
             SELECT 1 FROM website_student_exits wse
             WHERE wse.student_id = stu.id AND wse.website_id = stu.website_id
           )
           AND NOT EXISTS (
             SELECT 1 FROM website_hall_seat_allocations a
             WHERE a.website_id = stu.website_id AND a.student_id = stu.id AND a.status = 'active'
           )
           ${
             search
               ? `AND (
                    stu.registration_no ILIKE $2
                    OR COALESCE(stu.roll_no, '') ILIKE $2
                    OR COALESCE(info.name, info.data->>'name', '') ILIKE $2
                  )`
               : ''
           }
         ORDER BY name ASC
         LIMIT 150`,
        search ? [website.id, `%${search}%`] : [website.id]
      ),
    ]);

    return NextResponse.json({
      success: true,
      isProvost: true,
      currency,
      academicConfig,
      teacher,
      halls,
      rooms: roomsRes.rows,
      seats: seatsRes.rows,
      allocations: allocRes.rows,
      applications: appsRes.rows,
      eligibleStudents: studentsRes.rows,
    });
  } catch (error: any) {
    console.error('Error loading teacher provost residence workspace:', error);
    return NextResponse.json({ success: false, error: 'Failed to load residence data.' }, { status: 500 });
  }
}
