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
        const studentRes = await queryDb(`SELECT s.id, s.class_id, s.section_id, s.session_id, s.roll_no, s.registration_no,
              COALESCE(i.name, i.data->>'name') AS student_name,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(g.data->>'father_name', '') AS father_name,
              COALESCE(g.data->>'mother_name', '') AS mother_name,
              c.name AS class_name, ses.name AS session_name, sec.name AS section_name
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_student_guardians g ON g.student_id = s.id
       LEFT JOIN website_classes c ON c.id = s.class_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id
       LEFT JOIN website_sessions ses ON ses.id = s.session_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [studentId, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
        }
        const student: any = {
            ...studentRes.rows[0],
            roll: studentRes.rows[0].roll_no,
            registration_number: studentRes.rows[0].registration_no
        };
        let results: any[] = [];
        let marks: any[] = [];
        try {
            const sheetRes = await queryDb(`SELECT ms.id, ms.exam_id, ms.subjects_marks, ms.total_subjects,
                ms.total_full_marks AS total_marks,
                ms.total_obtained_marks AS obtained_marks,
                ms.percentage,
                ms.total_gpa AS gpa,
                ms.total_grade AS grade_name,
                ms.total_grade AS grade,
                ms.position AS merit_rank,
                ms.position,
                ms.result_status, ms.published_at, ms.remarks,
                e.name AS exam_name, e.term AS exam_term, e.exam_category,
                d.name AS department_name, c.name AS class_name, ses.name AS session_name, sec.name AS section_name
         FROM website_exam_mark_sheet ms
         JOIN website_exams e ON e.id = ms.exam_id
         LEFT JOIN website_departments d ON d.id = COALESCE(ms.department_id, e.department_id)
         LEFT JOIN website_classes c ON c.id = COALESCE(ms.class_id, e.class_id)
         LEFT JOIN website_sessions ses ON ses.id = COALESCE(ms.session_id, e.session_id)
         LEFT JOIN website_sections sec ON sec.id = COALESCE(ms.section_id, e.section_id)
         WHERE ms.website_id = $1 AND ms.student_id = $2 AND ms.is_published = TRUE
         ORDER BY e.start_date DESC, ms.id DESC`, [website.id, studentId]);
            if (sheetRes.rows.length > 0) {
                results = sheetRes.rows;
                for (const row of sheetRes.rows) {
                    if (Array.isArray(row.subjects_marks)) {
                        for (const sm of row.subjects_marks) {
                            marks.push({ ...sm, exam_id: row.exam_id });
                        }
                    }
                }
            }
        }
        catch { }
        if (results.length === 0) {
            try {
                const resultsRes = await queryDb(`SELECT r.id, r.exam_id, r.total_marks, r.obtained_marks, r.gpa, r.grade_name,
                    r.grade_name AS grade,
                    r.merit_rank, r.result_status, r.published_at, r.remarks,
                    e.name AS exam_name, e.term AS exam_term,
                    c.name AS class_name, ses.name AS session_name
             FROM website_student_exam_results r
             JOIN website_exams e ON e.id = r.exam_id
             LEFT JOIN website_classes c ON c.id = r.class_id
             LEFT JOIN website_sessions ses ON ses.id = r.session_id
             WHERE r.website_id = $1 AND r.student_id = $2 AND r.is_published = TRUE
             ORDER BY e.start_date DESC`, [website.id, studentId]);
                results = resultsRes.rows;
            }
            catch { }
            try {
                const marksRes = await queryDb(`SELECT m.id, m.exam_id, m.subject_id, m.marks_obtained, m.full_marks, m.pass_marks,
                    m.full_marks AS total_marks,
                    m.grade_name, m.grade_name AS grade, m.grade_name AS letter_grade,
                    m.grade_point, m.is_absent, m.remarks,
                    sub.name AS subject_name, sub.code AS subject_code
             FROM website_student_exam_marks m
             JOIN website_subjects sub ON sub.id = m.subject_id
             WHERE m.website_id = $1 AND m.student_id = $2
             ORDER BY sub.name ASC`, [website.id, studentId]);
                marks = marksRes.rows;
            }
            catch { }
        }
        if (results.length === 0) {
            const fallbackExamsRes = await queryDb(`SELECT e.id AS exam_id, e.name AS exam_name, e.term AS exam_term, e.exam_category,
                c.name AS class_name, ses.name AS session_name,
                0.00 AS total_marks, 0.00 AS obtained_marks, 0.00 AS gpa,
                'Pending' AS grade_name, NULL AS merit_rank, 'published' AS result_status
         FROM website_exams e
         LEFT JOIN website_classes c ON c.id = e.class_id
         LEFT JOIN website_sessions ses ON ses.id = e.session_id
         WHERE e.website_id = $1
           AND (e.class_id IS NULL OR e.class_id = $2)
           AND e.is_published = TRUE
         ORDER BY e.start_date DESC
         LIMIT 5`, [website.id, student.class_id || 0]);
            results = fallbackExamsRes.rows;
        }
        const payload = {
            student,
            results,
            marks
        };
        return NextResponse.json({
            success: true,
            student,
            results,
            marks,
            payload,
            paylod: payload
        });
    }
    catch (error: any) {
        console.error('Error fetching student results:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
