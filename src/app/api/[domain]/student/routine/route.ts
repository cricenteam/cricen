import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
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
        const studentId = session.id;
        const studentRes = await queryDb(`SELECT department_id, session_id, semester_id, class_id, section_id FROM website_students WHERE id = $1 AND website_id = $2 LIMIT 1`, [studentId, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: true, routine: [], payload: { routine: [] }, paylod: { routine: [] } });
        }
        const st = studentRes.rows[0];
        if (!st.department_id && !st.session_id && !st.semester_id && !st.class_id && !st.section_id) {
            return NextResponse.json({ success: true, routine: [], payload: { routine: [] }, paylod: { routine: [] } });
        }
        const routineRes = await queryDb(`SELECT wr.id,
              d.name AS day_of_week,
              d.name AS day_name,
              p.name AS period_name,
              p.start_time,
              p.end_time,
              s.name AS subject_name,
              s.code AS subject_code,
              t.name AS teacher_name,
              COALESCE(sec.name, wsec.name) AS section_name,
              cls.name AS class_name,
              dept.name AS department_name,
              ses.name AS session_name,
              sem.name AS semester_name,
              COALESCE(wr.room_number, 'Campus Room ' || p.id) AS room_number
       FROM website_routines wr
       JOIN website_periods p ON p.id = wr.period_id
       JOIN website_days d ON d.id = wr.day_id
       JOIN website_academic_subject was ON was.id = wr.academic_subject_id
       JOIN website_subjects s ON s.id = was.subject_id
       LEFT JOIN website_departments dept ON dept.id = was.department_id
       LEFT JOIN website_sessions ses ON ses.id = was.session_id
       LEFT JOIN website_semesters sem ON sem.id = was.semester_id
       LEFT JOIN website_classes cls ON cls.id = was.class_id
       LEFT JOIN website_sections sec ON sec.id = was.section_id
       LEFT JOIN website_sections wsec ON wsec.id = $6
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
                     AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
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
             OR ($4::bigint IS NOT NULL AND was.semester_id = $4)
             OR ($5::bigint IS NOT NULL AND was.class_id = $5)
             OR ($6::bigint IS NOT NULL AND was.section_id = $6)
         )
         AND (was.department_id IS NULL OR $2::bigint IS NULL OR was.department_id = $2)
         AND (was.session_id IS NULL OR $3::bigint IS NULL OR was.session_id = $3)
         AND (was.semester_id IS NULL OR $4::bigint IS NULL OR was.semester_id = $4)
         AND (was.class_id IS NULL OR $5::bigint IS NULL OR was.class_id = $5)
         AND (was.section_id IS NULL OR $6::bigint IS NULL OR was.section_id = $6)
       ORDER BY d.day_order ASC, p.start_time ASC`, [website.id, st.department_id || null, st.session_id || null, st.semester_id || null, st.class_id || null, st.section_id || null]);
        const routine = routineRes.rows;
        return NextResponse.json({
            success: true,
            routine,
            payload: { routine },
            paylod: { routine }
        });
    }
    catch (error: any) {
        console.error('Error fetching student routine:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
