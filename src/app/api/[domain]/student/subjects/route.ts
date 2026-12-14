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
            return NextResponse.json({ success: true, subjects: [], payload: { subjects: [] }, paylod: { subjects: [] } });
        }
        const st = studentRes.rows[0];
        if (!st.department_id && !st.session_id && !st.semester_id && !st.class_id && !st.section_id) {
            return NextResponse.json({ success: true, subjects: [], payload: { subjects: [] }, paylod: { subjects: [] } });
        }
        const subjectsRes = await queryDb(`SELECT was.id AS academic_subject_id,
              was.id AS class_subject_id,
              s.id AS subject_id,
              s.name AS subject_name,
              s.code AS subject_code,
              wsem.name AS semester_name,
              COALESCE(was.full_marks, 100)::numeric AS full_marks,
              COALESCE(was.pass_marks, 33)::numeric AS pass_marks,
              t.name AS teacher_name,
              t.email AS teacher_email,
              COALESCE((
                SELECT COUNT(*) FROM website_classroom_syllabus syl 
                WHERE syl.website_id = $1 AND syl.subject_id = s.id
              ), 0)::int AS syllabus_count,
              COALESCE((
                SELECT COUNT(*) FROM website_classroom_assignments ca 
                WHERE ca.website_id = $1 AND ca.subject_id = s.id
              ), 0)::int AS assignments_count,
              COALESCE((
                SELECT COUNT(*) FROM website_classroom_lectures cl 
                WHERE cl.website_id = $1 AND cl.subject_id = s.id
              ), 0)::int AS lectures_count
       FROM website_academic_subject was
       JOIN website_subjects s ON s.id = was.subject_id
       LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
       LEFT JOIN LATERAL (
           SELECT wt.name, wt.email
           FROM website_teacher_academics wta
           JOIN website_teachers wt ON wt.id = wta.teacher_id
           WHERE wta.website_id = was.website_id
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
       ) t ON TRUE
       WHERE was.website_id = $1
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
       ORDER BY s.name ASC`, [website.id, st.department_id || null, st.session_id || null, st.semester_id || null, st.class_id || null, st.section_id || null]);
        const subjects = subjectsRes.rows;
        return NextResponse.json({
            success: true,
            subjects,
            payload: { subjects },
            paylod: { subjects }
        });
    }
    catch (error: any) {
        console.error('Error fetching student subjects:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
