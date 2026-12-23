import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStudentAdminAccess } from 'src/lib/middleware/student-auth';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const departmentId = searchParams.get('department_id');
        const sessionId = searchParams.get('session_id');
        const semesterId = searchParams.get('semester_id');
        const classId = searchParams.get('class_id');
        const sectionId = searchParams.get('section_id');
        const date = searchParams.get('date');
        const month = searchParams.get('month');
        const year = searchParams.get('year');
        const conditions = ['s.website_id = $1'];
        const values = [website.id];
        let pIdx = 2;
        if (departmentId) {
            conditions.push(`s.department_id = $${pIdx++}`);
            values.push(departmentId);
        }
        if (sessionId) {
            conditions.push(`s.session_id = $${pIdx++}`);
            values.push(sessionId);
        }
        if (semesterId) {
            conditions.push(`s.semester_id = $${pIdx++}`);
            values.push(semesterId);
        }
        if (classId) {
            conditions.push(`s.class_id = $${pIdx++}`);
            values.push(classId);
        }
        if (sectionId) {
            conditions.push(`s.section_id = $${pIdx++}`);
            values.push(sectionId);
        }
        const whereStudents = conditions.join(' AND ');
        if (date) {
            const attDate = date.trim();
            const rosterQuery = `
        SELECT s.id AS student_id, s.registration_no, s.roll_no, COALESCE(i.name, i.data->>'name') AS name,
               s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id,
               dept.name AS department_name, c.name AS class_name, sec.name AS section_name, ses.name AS session_name, sem.name AS semester_name,
               a.id AS attendance_id,
               COALESCE(a.status, 'present') AS status,
               a.in_time, a.out_time, a.remark, a.date AS attendance_date
        FROM website_students s
        LEFT JOIN website_student_info i ON i.student_id = s.id
        LEFT JOIN website_departments dept ON s.department_id = dept.id
        LEFT JOIN website_classes c ON s.class_id = c.id
        LEFT JOIN website_sections sec ON s.section_id = sec.id
        LEFT JOIN website_sessions ses ON s.session_id = ses.id
        LEFT JOIN website_semesters sem ON s.semester_id = sem.id
        LEFT JOIN website_student_attendances a ON a.student_id = s.id AND a.website_id = s.website_id AND a.date = $${pIdx++} AND a.period_id IS NULL
        WHERE ${whereStudents} AND COALESCE(i.is_active, FALSE) = TRUE
        ORDER BY s.roll_no ASC NULLS LAST, s.id ASC
      `;
            const rosterRes = await queryDb(rosterQuery, [...values, attDate]);
            return NextResponse.json({
                success: true,
                payload: {
                    date: attDate,
                    attendance: rosterRes.rows,
                },
            });
        }
        const attConditions = ['a.website_id = $1'];
        const attValues = [website.id];
        let aIdx = 2;
        if (departmentId) {
            attConditions.push(`COALESCE(a.department_id, s_att.department_id) = $${aIdx++}`);
            attValues.push(departmentId);
        }
        if (sessionId) {
            attConditions.push(`COALESCE(a.session_id, s_att.session_id) = $${aIdx++}`);
            attValues.push(sessionId);
        }
        if (semesterId) {
            attConditions.push(`COALESCE(a.semester_id, s_att.semester_id) = $${aIdx++}`);
            attValues.push(semesterId);
        }
        if (classId) {
            attConditions.push(`COALESCE(a.class_id, s_att.class_id) = $${aIdx++}`);
            attValues.push(classId);
        }
        if (sectionId) {
            attConditions.push(`COALESCE(a.section_id, s_att.section_id) = $${aIdx++}`);
            attValues.push(sectionId);
        }
        if (month) {
            attConditions.push(`TO_CHAR(a.date, 'YYYY-MM') = $${aIdx++}`);
            attValues.push(month);
        }
        else if (year) {
            attConditions.push(`TO_CHAR(a.date, 'YYYY') = $${aIdx++}`);
            attValues.push(year);
        }
        const summaryQuery = `
      SELECT a.date, a.status, COUNT(*)::int AS count
      FROM website_student_attendances a
      LEFT JOIN website_students s_att ON s_att.id = a.student_id
      WHERE ${attConditions.join(' AND ')}
      GROUP BY a.date, a.status
      ORDER BY a.date DESC
    `;
        const summaryRes = await queryDb(summaryQuery, attValues);
        let studentSummaries: any[] = [];
        if (year) {
            try {
                const stuSummaryQuery = `
          SELECT a.student_id,
                 COUNT(*) FILTER (WHERE a.status = 'present')::int AS present_count,
                 COUNT(*) FILTER (WHERE a.status = 'absent')::int AS absent_count,
                 COUNT(*) FILTER (WHERE a.status = 'late')::int AS late_count,
                 COUNT(*) FILTER (WHERE a.status = 'leave')::int AS leave_count,
                 COUNT(*)::int AS total_days
          FROM website_student_attendances a
          LEFT JOIN website_students s_att ON s_att.id = a.student_id
          WHERE ${attConditions.join(' AND ')}
          GROUP BY a.student_id
        `;
                const stuRes = await queryDb(stuSummaryQuery, attValues);
                studentSummaries = stuRes.rows;
            }
            catch (err: any) {
                console.error('Error fetching student yearly summaries:', err);
            }
        }
        return NextResponse.json({
            success: true,
            payload: {
                summary: summaryRes.rows,
                student_summaries: studentSummaries,
            },
        });
    }
    catch (error: any) {
        console.error('Error fetching student attendance:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch attendance.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const { date, records, department_id, class_id, section_id, session_id, semester_id } = body;
        if (!date) {
            return NextResponse.json({ success: false, error: 'Attendance date is required.' }, { status: 400 });
        }
        if (!Array.isArray(records) || records.length === 0) {
            return NextResponse.json({ success: false, error: 'Attendance records are required.' }, { status: 400 });
        }
        let savedCount = 0;
        for (const rec of records) {
            if (!rec.student_id)
                continue;
            await queryDb(`INSERT INTO website_student_attendances (
            website_id, student_id, department_id, class_id, section_id, session_id, semester_id,
            date, status, remark, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
         ON CONFLICT (website_id, student_id, date, COALESCE(period_id, 0))
         DO UPDATE SET
            status = EXCLUDED.status,
            remark = EXCLUDED.remark,
            department_id = COALESCE(EXCLUDED.department_id, website_student_attendances.department_id),
            class_id = COALESCE(EXCLUDED.class_id, website_student_attendances.class_id),
            section_id = COALESCE(EXCLUDED.section_id, website_student_attendances.section_id),
            session_id = COALESCE(EXCLUDED.session_id, website_student_attendances.session_id),
            semester_id = COALESCE(EXCLUDED.semester_id, website_student_attendances.semester_id),
            updated_at = CURRENT_TIMESTAMP`, [
                website.id,
                rec.student_id,
                department_id || null,
                class_id || null,
                section_id || null,
                session_id || null,
                semester_id || null,
                date,
                rec.status || 'present',
                rec.remark || null,
            ]);
            savedCount++;
        }
        const stuIds = Array.from(new Set(records.map((r: any) => Number(r.student_id)).filter((id: number) => Number.isFinite(id) && id > 0)));
        if (stuIds.length > 0) {
            queryDb(
                `SELECT s.id, COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                        COALESCE(i.email, i.data->>'email') AS email,
                        COALESCE(i.phone, i.number, i.data->>'phone') AS phone
                 FROM website_students s
                 LEFT JOIN website_student_info i ON i.student_id = s.id
                 WHERE s.website_id = $1 AND s.id = ANY($2::bigint[])`,
                [website.id, stuIds]
            )
                .then((stuRes) => {
                    const byId = new Map((stuRes.rows || []).map((row: any) => [Number(row.id), row]));
                    return Promise.all(
                        records.map((rec: any) => {
                            const stu = byId.get(Number(rec.student_id));
                            if (!stu) return Promise.resolve();
                            const stStatus = String(rec.status || 'present').toLowerCase();
                            const purpose = stStatus === 'absent' ? 'absent_report' : 'attendance_report';
                            return dispatchCommunicationByPurpose({
                                websiteId: Number(website.id),
                                purpose,
                                recipientType: 'student',
                                recipientId: Number(stu.id),
                                recipientName: stu.name || 'Student',
                                email: stu.email || null,
                                phone: stu.phone || null,
                                subject: stStatus === 'absent' ? `Absence Alert (${date})` : `Attendance Report (${date})`,
                                message: `Attendance recorded on ${date}: ${stStatus.toUpperCase()}${rec.remark ? ` (${rec.remark})` : ''}.`,
                            }).catch(() => {});
                        })
                    );
                })
                .catch(() => {});
        }
        return NextResponse.json({
            success: true,
            message: `Attendance saved successfully for ${savedCount} student(s) on ${date}.`,
        });
    }
    catch (error: any) {
        console.error('Error saving student attendance:', error);
        return NextResponse.json({ success: false, error: 'Failed to record attendance.' }, { status: 500 });
    }
}
