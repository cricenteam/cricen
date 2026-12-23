import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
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
        const academicConfig = await getWebsiteAcademicConfig(website);
        const studentId = session.id;
        const studentRes = await queryDb(`SELECT s.id, s.website_id,
              COALESCE(s.registration_no, i.student_unique_id, i.data->>'registration_no', i.data->>'registration_number') AS registration_no,
              s.roll_no, i.student_unique_id, s.department_id, s.class_id, s.section_id, s.session_id,
              COALESCE(i.name, i.data->>'name', 'Student') AS name,
              COALESCE(i.email, i.data->>'email') AS email,
              COALESCE(i.number, i.phone, i.data->>'number') AS number,
              d.name AS department_name,
              COALESCE(c.name, i.data->>'class_name', 'General Enrollment') AS class_name,
              sec.name AS section_name,
              ses.name AS session_name,
              p.image_url AS photo_url,
              wse.id AS exit_id, wse.exit_type, wse.exit_date, wse.graduation_year,
              COALESCE(wse.is_login_allowed, TRUE) AS is_login_allowed,
              wse.login_allowed_until, wse.login_limit_label
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_departments d ON d.id = s.department_id AND d.website_id = s.website_id
       LEFT JOIN website_classes c ON c.id = s.class_id AND c.website_id = s.website_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id AND sec.website_id = s.website_id
       LEFT JOIN website_sessions ses ON ses.id = s.session_id AND ses.website_id = s.website_id
       LEFT JOIN website_student_pictures p ON p.student_id = s.id AND p.is_primary = TRUE
       LEFT JOIN website_student_exits wse ON wse.student_id = s.id AND wse.website_id = s.website_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [studentId, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
        }
        const studentRow = studentRes.rows[0];
        const student: any = {
            ...studentRow,
            registration_number: studentRow.registration_no,
            roll: studentRow.roll_no,
        };
        let subjectsCount = 0;
        try {
            const subjectsCountRes = await queryDb(`SELECT COUNT(*)::int AS count 
         FROM website_academic_subject was
         WHERE was.website_id = $1
           AND (
               ($2::bigint IS NOT NULL AND was.department_id = $2)
               OR ($3::bigint IS NOT NULL AND was.session_id = $3)
               OR ($4::bigint IS NOT NULL AND was.class_id = $4)
               OR ($5::bigint IS NOT NULL AND was.section_id = $5)
           )
           AND (was.department_id IS NULL OR $2::bigint IS NULL OR was.department_id = $2)
           AND (was.session_id IS NULL OR $3::bigint IS NULL OR was.session_id = $3)
           AND (was.class_id IS NULL OR $4::bigint IS NULL OR was.class_id = $4)
           AND (was.section_id IS NULL OR $5::bigint IS NULL OR was.section_id = $5)`, [website.id, student.department_id || null, student.session_id || null, student.class_id || null, student.section_id || null]);
            subjectsCount = subjectsCountRes.rows[0]?.count || 0;
        }
        catch (e: any) {
            console.warn('Error fetching subjects count:', e.message);
        }
        let totalDays = 0;
        let presentDays = 0;
        let attendanceRate = 100;
        try {
            const attRes = await queryDb(`SELECT 
           COUNT(*)::int AS total_days,
           COUNT(CASE WHEN status IN ('present', 'late') THEN 1 END)::int AS present_days,
           COUNT(CASE WHEN status = 'absent' THEN 1 END)::int AS absent_days
         FROM website_student_attendances
         WHERE website_id = $1 AND student_id = $2`, [website.id, studentId]);
            totalDays = attRes.rows[0]?.total_days || 0;
            presentDays = attRes.rows[0]?.present_days || 0;
            attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100;
        }
        catch (e: any) {
            console.warn('Error fetching attendance stats:', e.message);
        }
        let unpaidFeesCount = 0;
        let unpaidFinesCount = 0;
        try {
            const [eduRes, examFeeRes, hallFeeRes] = await Promise.all([
                queryDb(`SELECT 
               COUNT(CASE WHEN LOWER(payment_status) NOT IN ('paid', 'waived') THEN 1 END)::int AS unpaid_fees,
               COALESCE(SUM(CASE WHEN LOWER(payment_status) NOT IN ('paid', 'waived') AND fine_amount > 0 THEN 1 ELSE 0 END), 0)::int AS unpaid_fines
             FROM website_education_fee_payments
             WHERE website_id = $1 AND student_id = $2`, [website.id, studentId]),
                queryDb(`SELECT COUNT(CASE WHEN LOWER(payment_status) NOT IN ('paid', 'waived') THEN 1 END)::int AS unpaid_fees
             FROM website_exam_fee_payments
             WHERE website_id = $1 AND student_id = $2`, [website.id, studentId]).catch(() => ({ rows: [{ unpaid_fees: 0 }] })),
                queryDb(`SELECT COUNT(CASE WHEN LOWER(payment_status) NOT IN ('paid', 'waived') THEN 1 END)::int AS unpaid_fees
             FROM website_hostel_fee_payments
             WHERE website_id = $1 AND student_id = $2`, [website.id, studentId]).catch(() => ({ rows: [{ unpaid_fees: 0 }] })),
            ]);
            unpaidFeesCount =
                (eduRes.rows[0]?.unpaid_fees || 0) +
                (examFeeRes.rows[0]?.unpaid_fees || 0) +
                (hallFeeRes.rows[0]?.unpaid_fees || 0);
            unpaidFinesCount = eduRes.rows[0]?.unpaid_fines || 0;
        }
        catch (e: any) {
            console.warn('Error fetching fees stats:', e.message);
        }
        let clubsCount = 0;
        try {
            const clubsRes = await queryDb(`SELECT COUNT(*)::int AS count 
         FROM website_student_club_members 
         WHERE website_id = $1 AND student_id = $2 AND status = 'active'`, [website.id, studentId]);
            clubsCount = clubsRes.rows[0]?.count || 0;
        }
        catch (e: any) {
            console.warn('Error fetching clubs count:', e.message);
        }
        let upcomingExams: any[] = [];
        try {
            const upcomingExamsRes = await queryDb(`SELECT e.id, e.name, e.term, e.exam_category, e.start_date, e.end_date, e.status
         FROM website_exams e
         WHERE e.website_id = $1
           AND (e.department_id IS NULL OR $2::bigint IS NULL OR e.department_id = $2)
           AND (e.session_id IS NULL OR $3::bigint IS NULL OR e.session_id = $3)
           AND (e.class_id IS NULL OR $4::bigint IS NULL OR e.class_id = $4)
           AND (e.section_id IS NULL OR $5::bigint IS NULL OR e.section_id = $5)
           AND e.is_published = TRUE AND e.start_date >= CURRENT_DATE - INTERVAL '1 day'
         ORDER BY e.start_date ASC
         LIMIT 5`, [
                website.id,
                student.department_id || null,
                student.session_id || null,
                student.class_id || null,
                student.section_id || null,
            ]);
            upcomingExams = upcomingExamsRes.rows || [];
        }
        catch (e: any) {
            console.warn('Error fetching upcoming exams:', e.message);
        }
        let todayRoutine: any[] = [];
        try {
            const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const currentDay = daysOfWeek[new Date().getDay()];
            const routineRes = await queryDb(`SELECT wr.id,
                d.name AS day_name,
                d.name AS day_of_week,
                p.name AS period_name, p.start_time, p.end_time,
                sub.name AS subject_name, sub.code AS subject_code,
                t.name AS teacher_name,
                sec.name AS section_name,
                COALESCE(wr.room_number, 'Room ' || p.id) AS room_number
         FROM website_routines wr
         JOIN website_periods p ON p.id = wr.period_id
         JOIN website_days d ON d.id = wr.day_id
         JOIN website_academic_subject was ON was.id = wr.academic_subject_id
         JOIN website_subjects sub ON sub.id = was.subject_id
         LEFT JOIN website_sections sec ON sec.id = was.section_id
         LEFT JOIN website_teachers t ON t.id = COALESCE(
             wr.teacher_id,
             (
                 SELECT wta.teacher_id
                 FROM website_teacher_academics wta
                 WHERE wta.website_id = wr.website_id
                   AND (
                     wta.academic_subject_id = was.id
                     OR (
                       wta.subject_id = was.subject_id
                       AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                       AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                       AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                       AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                     )
                   )
                 ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                 LIMIT 1
             )
         )
         WHERE wr.website_id = $1
           AND (
               ($2::bigint IS NOT NULL AND was.department_id = $2)
               OR ($3::bigint IS NOT NULL AND was.session_id = $3)
               OR ($4::bigint IS NOT NULL AND was.class_id = $4)
               OR ($5::bigint IS NOT NULL AND was.section_id = $5)
           )
           AND (was.department_id IS NULL OR $2::bigint IS NULL OR was.department_id = $2)
           AND (was.session_id IS NULL OR $3::bigint IS NULL OR was.session_id = $3)
           AND (was.class_id IS NULL OR $4::bigint IS NULL OR was.class_id = $4)
           AND (was.section_id IS NULL OR $5::bigint IS NULL OR was.section_id = $5)
           AND LOWER(d.name) = LOWER($6)
         ORDER BY p.start_time ASC`, [website.id, student.department_id || null, student.session_id || null, student.class_id || null, student.section_id || null, currentDay]);
            todayRoutine = routineRes.rows || [];
        }
        catch (e: any) {
            console.warn('Error fetching today routine:', e.message);
        }
        let upcomingEvents: any[] = [];
        try {
            const evRes = await queryDb(
                `SELECT id, title, slug, location, event_date, end_date
                 FROM website_events
                 WHERE website_id = $1 AND is_active = TRUE AND event_date >= CURRENT_DATE - INTERVAL '1 day'
                 ORDER BY event_date ASC
                 LIMIT 8`,
                [website.id]
            );
            upcomingEvents = evRes.rows || [];
        } catch {}

        const todayIso = new Date().toISOString().slice(0, 10);
        const calendarEvents: any[] = [
            ...(todayRoutine || []).map((r: any, idx: number) => ({
                id: `routine-${r.id || idx}`,
                title: r.subject_name || 'Class',
                date: todayIso,
                category: 'class',
                badge: 'Routine',
                timeLabel: r.start_time && r.end_time ? `${r.start_time} - ${r.end_time}` : null,
                meta: [r.teacher_name, r.room_number].filter(Boolean).join(' • '),
                href: '/student/routine',
            })),
            ...(upcomingExams || []).filter((ex: any) => ex.start_date).map((ex: any) => ({
                id: `exam-${ex.id}`,
                title: ex.name,
                date: ex.start_date,
                category: 'exam',
                badge: ex.term || 'Exam',
                href: '/student/exams',
            })),
            ...(upcomingEvents || []).filter((ev: any) => ev.event_date).map((ev: any) => ({
                id: `event-${ev.id}`,
                title: ev.title,
                date: ev.event_date,
                category: 'event',
                badge: 'Event',
                meta: ev.location || null,
                href: '/student',
            })),
        ];

        const stats = {
            subjectsCount,
            attendanceRate,
            presentAttendanceDays: presentDays,
            totalAttendanceDays: totalDays,
            unpaidFeesCount,
            unpaidFinesCount,
            clubsCount,
            upcomingExamsCount: upcomingExams.length
        };
        return NextResponse.json({
            success: true,
            stats,
            student,
            academicConfig,
            todayRoutine,
            upcomingExams,
            upcomingEvents,
            calendarEvents,
            payload: {
                stats,
                student,
                academicConfig,
                todayRoutine,
                upcomingExams,
                upcomingEvents,
                calendarEvents
            }
        });
    }
    catch (error: any) {
        console.error('Error fetching student dashboard:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
