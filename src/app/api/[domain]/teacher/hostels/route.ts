import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { generateHostelRecurringBills } from 'src/lib/hostels/hostelEngine';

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
        hostels: auth.hostels,
        teacher: auth.teacher,
      });
    }

    const { website, teacher, hostels, provostHostelIds } = auth;
    const requestedHostelId = searchParams.get('hostel_id');
    const targetHostelIds =
      requestedHostelId && provostHostelIds.includes(Number(requestedHostelId))
        ? [Number(requestedHostelId)]
        : provostHostelIds;

    if (searchParams.get('sync_auto') === '1') {
      await generateHostelRecurringBills({
        websiteId: Number(website.id),
        actorName: `Provost ${teacher.name}`,
      }).catch(() => {});
    }

    const currency = website.currency || 'BDT';
    const academicConfig = await getWebsiteAcademicConfig(website.id);

    const [
      roomsRes,
      seatsRes,
      allocRes,
      appsRes,
      studentsRes,
      admFeesRes,
      recurringFeesRes,
      feePaymentsRes,
      triggerRes,
    ] = await Promise.all([
      queryDb(
        `SELECT r.*,
                h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee,
                COUNT(s.id)::int AS total_seats,
                COUNT(CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
                COUNT(CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
                COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                COUNT(CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
         FROM website_hostel_rooms r
         JOIN website_hostels h ON h.id = r.hostel_id
         LEFT JOIN website_hostel_seats s ON s.room_id = r.id
         WHERE r.website_id = $1 AND r.hostel_id = ANY($2::bigint[])
         GROUP BY r.id, h.name, h.code, h.gender, h.monthly_fee
         ORDER BY h.name ASC, r.floor_number ASC, r.room_number ASC`,
        [website.id, targetHostelIds]
      ),
      queryDb(
        `SELECT s.*,
                r.room_number, r.floor_number, r.room_type, r.rent_monthly, r.is_active AS room_is_active,
                h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender, h.monthly_fee AS hostel_monthly_fee,
                a.id AS allocation_id, a.student_id, a.allocated_date, a.fee_monthly,
                a.status AS allocation_status, a.admission_fee_paid,
                stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name') AS student_name,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                COALESCE(info.gender, info.data->>'gender') AS student_gender
         FROM website_hostel_seats s
         JOIN website_hostel_rooms r ON r.id = s.room_id
         JOIN website_hostels h ON h.id = s.hostel_id
         LEFT JOIN website_hostel_allocations a ON a.seat_id = s.id AND a.status IN ('pending', 'allocated')
         LEFT JOIN website_students stu ON stu.id = a.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         WHERE s.website_id = $1 AND s.hostel_id = ANY($2::bigint[])
         ORDER BY h.name ASC, r.room_number ASC, s.id ASC`,
        [website.id, targetHostelIds]
      ),
      queryDb(
        `SELECT a.*,
                h.name AS hostel_name, h.code AS hostel_code, h.gender AS hostel_gender,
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
                ses.name AS session_name,
                adm_pay.id AS admission_payment_id,
                adm_pay.invoice_no AS admission_invoice_no,
                adm_pay.amount AS admission_fee_amount,
                adm_pay.payment_status AS admission_payment_status
         FROM website_hostel_allocations a
         JOIN website_hostels h ON h.id = a.hostel_id
         JOIN website_hostel_rooms r ON r.id = a.room_id
         JOIN website_hostel_seats s ON s.id = a.seat_id
         JOIN website_students stu ON stu.id = a.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_departments dept ON dept.id = stu.department_id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id
         LEFT JOIN website_sections sec ON sec.id = stu.section_id
         LEFT JOIN website_sessions ses ON ses.id = stu.session_id
         LEFT JOIN website_hostel_fee_payments adm_pay
           ON adm_pay.allocation_id = a.id AND adm_pay.fee_category = 'admission_fee'
         WHERE a.website_id = $1 AND a.hostel_id = ANY($2::bigint[])
         ORDER BY CASE WHEN a.status = 'pending' THEN 0 WHEN a.status = 'allocated' THEN 1 ELSE 2 END, a.allocated_date DESC, a.id DESC`,
        [website.id, targetHostelIds]
      ),
      queryDb(
        `SELECT app.*,
                h.name AS preferred_hostel_name, h.gender AS preferred_hostel_gender,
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
                  SELECT 1 FROM website_hostel_allocations a
                  WHERE a.website_id = app.website_id AND a.student_id = app.student_id AND a.status IN ('pending', 'allocated')
                ) AS has_active_allocation
         FROM website_hostel_applications app
         JOIN website_students stu ON stu.id = app.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_departments dept ON dept.id = stu.department_id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id
         LEFT JOIN website_sections sec ON sec.id = stu.section_id
         LEFT JOIN website_sessions ses ON ses.id = stu.session_id
         LEFT JOIN website_hostels h ON h.id = app.preferred_hostel_id
         WHERE app.website_id = $1
           AND (app.preferred_hostel_id IS NULL OR app.preferred_hostel_id = ANY($2::bigint[]))
         ORDER BY CASE app.status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 WHEN 'allocated' THEN 3 ELSE 4 END, app.id DESC`,
        [website.id, targetHostelIds]
      ),
      queryDb(
        `SELECT stu.id, stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS name,
                COALESCE(info.number, info.phone, info.data->>'number') AS number,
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
         LIMIT 250`,
        [website.id]
      ),
      queryDb(
        `SELECT af.*, h.name AS hostel_name
         FROM website_hostel_admission_fees af
         JOIN website_hostels h ON h.id = af.hostel_id
         WHERE af.website_id = $1 AND af.hostel_id = ANY($2::bigint[])
         ORDER BY h.name ASC, af.room_type ASC`,
        [website.id, targetHostelIds]
      ),
      queryDb(
        `SELECT hf.*, h.name AS hostel_name
         FROM website_hostel_fees hf
         JOIN website_hostels h ON h.id = hf.hostel_id
         WHERE hf.website_id = $1 AND hf.hostel_id = ANY($2::bigint[])
         ORDER BY h.name ASC, hf.billing_cycle ASC, hf.id DESC`,
        [website.id, targetHostelIds]
      ),
      queryDb(
        `SELECT p.*, h.name AS hostel_name, r.room_number, s.seat_number,
                stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                GREATEST(p.amount + p.fine_amount - p.paid_amount, 0)::numeric(10,2) AS net_due
         FROM website_hostel_fee_payments p
         JOIN website_students stu ON stu.id = p.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_hostels h ON h.id = p.hostel_id
         LEFT JOIN website_hostel_rooms r ON r.id = p.room_id
         LEFT JOIN website_hostel_seats s ON s.id = p.seat_id
         WHERE p.website_id = $1 AND p.hostel_id = ANY($2::bigint[])
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT 250`,
        [website.id, targetHostelIds]
      ),
      queryDb(
        `SELECT * FROM website_fee_trigger_configs WHERE website_id = $1 AND fee_domain = 'hostel_fees' LIMIT 1`,
        [website.id]
      ),
    ]);

    return NextResponse.json({
      success: true,
      isProvost: true,
      currency,
      academicConfig,
      teacher,
      hostels,
      rooms: roomsRes.rows,
      seats: seatsRes.rows,
      allocations: allocRes.rows,
      applications: appsRes.rows,
      eligibleStudents: studentsRes.rows,
      admissionFees: admFeesRes.rows,
      recurringFees: recurringFeesRes.rows,
      feePayments: feePaymentsRes.rows,
      triggerConfig: triggerRes.rows[0] || {
        website_id: Number(website.id),
        fee_domain: 'hostel_fees',
        trigger_mode: 'manual',
        auto_notify_email: true,
        auto_notify_sms: true,
        default_due_day: 10,
      },
    });
  } catch (error: any) {
    console.error('Error in teacher/hostels GET:', error);
    return NextResponse.json({ success: false, error: 'Failed to load provost hostel dashboard.' }, { status: 500 });
  }
}
