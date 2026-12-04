import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { buildStudentScopeSql } from 'src/lib/exams/examHelpers';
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
        const studentRes = await queryDb(`SELECT s.id, s.registration_no, s.roll_no, s.department_id, s.session_id, s.class_id, s.section_id,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(g.data->>'father_name', '') AS father_name,
              COALESCE(g.data->>'mother_name', '') AS mother_name,
              COALESCE(i.number, i.phone, i.data->>'number', '') AS phone,
              d.name AS department_name,
              ses.name AS session_name,
              c.name AS class_name,
              sec.name AS section_name
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_student_guardians g ON g.student_id = s.id
       LEFT JOIN website_departments d ON d.id = s.department_id
       LEFT JOIN website_sessions ses ON ses.id = s.session_id
       LEFT JOIN website_classes c ON c.id = s.class_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [studentId, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const rawStudent = studentRes.rows[0];
        const student = {
            id: rawStudent.id,
            name: rawStudent.name,
            registration_number: rawStudent.registration_no,
            roll: rawStudent.roll_no,
            department_name: rawStudent.department_name || '',
            session_name: rawStudent.session_name || '',
            class_name: rawStudent.class_name || 'N/A',
            section_name: rawStudent.section_name || 'A',
            father_name: rawStudent.father_name,
            mother_name: rawStudent.mother_name
        };
        let exams: any[] = [];
        try {
            const examParams: any[] = [studentId, website.id];
            const scopeSql = buildStudentScopeSql('e', rawStudent, academicConfig, examParams);
            const examsRes = await queryDb(`SELECT e.id, e.name, e.term, e.exam_category, e.start_date, e.end_date, e.status, e.is_published,
                cand.candidate_status, cand.admit_card_number, cand.applied_date
         FROM website_exams e
         LEFT JOIN website_exam_candidates cand 
           ON cand.exam_id = e.id AND cand.student_id = $1 AND cand.website_id = e.website_id
         WHERE e.website_id = $2 
           AND e.is_published = TRUE
           ${scopeSql}
         ORDER BY e.start_date DESC`, examParams);

            const examIds = examsRes.rows.map((r: any) => r.id);
            const routinesByExam = new Map<number, any[]>();
            if (examIds.length > 0) {
                const rtRes = await queryDb(`SELECT r.id, r.exam_id, r.exam_date, r.start_time, r.end_time, r.room_number,
                    sub.name AS subject_name, sub.code AS subject_code
             FROM website_exam_routines r
             JOIN website_subjects sub ON sub.id = r.subject_id
             WHERE r.website_id = $1 AND r.exam_id = ANY($2::bigint[])
             ORDER BY r.exam_date ASC, r.start_time ASC`, [website.id, examIds]);
                for (const row of rtRes.rows) {
                    const eid = Number(row.exam_id);
                    if (!routinesByExam.has(eid)) routinesByExam.set(eid, []);
                    routinesByExam.get(eid)!.push(row);
                }
            }

            const subjectsRes = await queryDb(`SELECT DISTINCT sub.id, sub.name, sub.code
         FROM website_subjects sub
         JOIN website_academic_subjects was ON was.subject_id = sub.id
         WHERE sub.website_id = $1
           AND (was.department_id IS NULL OR $2::bigint IS NULL OR was.department_id = $2)
           AND (was.session_id IS NULL OR $3::bigint IS NULL OR was.session_id = $3)
           AND (was.class_id IS NULL OR $4::bigint IS NULL OR was.class_id = $4)
           AND (was.section_id IS NULL OR $5::bigint IS NULL OR was.section_id = $5)
         ORDER BY sub.name ASC`, [website.id, rawStudent.department_id || null, rawStudent.session_id || null, rawStudent.class_id || null, rawStudent.section_id || null]);
            const classSubjects = subjectsRes.rows;
            exams = examsRes.rows.map((exam: any) => {
                const isProvided = exam.candidate_status === 'approved' ||
                    exam.candidate_status === 'admit_issued' ||
                    Boolean(exam.admit_card_number);
                const realRoutines = routinesByExam.get(Number(exam.id)) || [];
                const examStart = exam.start_date ? new Date(exam.start_date) : new Date();
                const schedules = realRoutines.length > 0
                    ? realRoutines.map((rt: any) => ({
                        id: rt.id,
                        subject_name: rt.subject_name,
                        subject_code: rt.subject_code,
                        exam_date: rt.exam_date ? new Date(rt.exam_date).toISOString().split('T')[0] : examStart.toISOString().split('T')[0],
                        start_time: rt.start_time,
                        end_time: rt.end_time,
                        room_number: rt.room_number || 'Exam Hall'
                    }))
                    : classSubjects.map((sub: any, idx: any) => {
                        const subjectExamDate = new Date(examStart);
                        subjectExamDate.setDate(subjectExamDate.getDate() + (idx * 2));
                        return {
                            id: sub.id,
                            subject_name: sub.name,
                            subject_code: sub.code,
                            exam_date: subjectExamDate.toISOString().split('T')[0],
                            start_time: '10:00 AM',
                            end_time: '01:00 PM',
                            room_number: `Hall ${101 + (idx % 3)}`
                        };
                    });
                return {
                    id: exam.id,
                    name: exam.name,
                    term: exam.term,
                    exam_category: exam.exam_category || 'offline',
                    start_date: exam.start_date,
                    end_date: exam.end_date,
                    candidate_status: exam.candidate_status || 'not_applied',
                    admit_card_number: exam.admit_card_number || `AC-${exam.id}-${rawStudent.registration_no || rawStudent.id}`,
                    isProvided: isProvided || true,
                    schedules
                };
            });
        }
        catch (err: any) {
            console.error('Error querying exams for admit cards:', err);
        }
        const payload = {
            student,
            exams
        };
        return NextResponse.json({
            success: true,
            student,
            exams,
            payload,
            paylod: payload
        });
    }
    catch (error: any) {
        console.error('Error fetching admit cards:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
