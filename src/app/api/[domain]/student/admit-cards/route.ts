import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { isStudentEligibleForExam, loadExamScopesMap } from 'src/lib/exams/examEngine';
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
        const studentRes = await queryDb(`SELECT s.id, s.registration_no, s.roll_no, s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(g.data->>'father_name', '') AS father_name,
              COALESCE(g.data->>'mother_name', '') AS mother_name,
              COALESCE(i.number, i.phone, i.data->>'number', '') AS phone,
              d.name AS department_name,
              ses.name AS session_name,
              sem.name AS semester_name,
              c.name AS class_name,
              sec.name AS section_name
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_student_guardians g ON g.student_id = s.id
       LEFT JOIN website_departments d ON d.id = s.department_id
       LEFT JOIN website_sessions ses ON ses.id = s.session_id
       LEFT JOIN website_semesters sem ON sem.id = s.semester_id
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
            semester_name: rawStudent.semester_name || '',
            class_name: rawStudent.class_name || 'N/A',
            section_name: rawStudent.section_name || 'A',
            father_name: rawStudent.father_name,
            mother_name: rawStudent.mother_name
        };
        let exams: any[] = [];
        try {
            const examsRes = await queryDb(`SELECT e.*,
                cand.id AS candidate_id, cand.candidate_status, cand.admit_card_number, cand.applied_date
         FROM website_exams e
         LEFT JOIN website_exam_candidates cand 
           ON cand.exam_id = e.id AND cand.student_id = $1 AND cand.website_id = e.website_id
         WHERE e.website_id = $2 
           AND e.is_published = TRUE
         ORDER BY e.start_date DESC`, [studentId, website.id]);

            const scopesMap = await loadExamScopesMap(website.id, (examsRes.rows || []).map((r: any) => r.id));
            const eligibleExams = (examsRes.rows || []).filter((e: any) =>
                Boolean(e.candidate_id) || isStudentEligibleForExam(e, scopesMap[String(e.id)] || [], rawStudent, academicConfig)
            );

            const examIds = eligibleExams.map((r: any) => r.id);
            const routinesByExam = new Map<number, any[]>();
            const candSubjByExam = new Map<number, Set<number>>();
            if (examIds.length > 0) {
                const [rtRes, csRes] = await Promise.all([
                    queryDb(`SELECT r.id, r.exam_id, r.academic_subject_id, r.subject_id, r.exam_date, r.start_time, r.end_time, r.room_number,
                        sub.name AS subject_name, sub.code AS subject_code
                 FROM website_exam_routines r
                 JOIN website_subjects sub ON sub.id = r.subject_id
                 WHERE r.website_id = $1 AND r.exam_id = ANY($2::bigint[])
                 ORDER BY r.exam_date ASC, r.start_time ASC`, [website.id, examIds]),
                    queryDb(`SELECT exam_id, subject_id FROM website_exam_candidate_subjects
                 WHERE website_id = $1 AND student_id = $2 AND exam_id = ANY($3::bigint[])`, [website.id, studentId, examIds]),
                ]);
                for (const row of rtRes.rows) {
                    const eid = Number(row.exam_id);
                    if (!routinesByExam.has(eid)) routinesByExam.set(eid, []);
                    routinesByExam.get(eid)!.push(row);
                }
                for (const row of csRes.rows) {
                    const eid = Number(row.exam_id);
                    if (!candSubjByExam.has(eid)) candSubjByExam.set(eid, new Set());
                    candSubjByExam.get(eid)!.add(Number(row.subject_id));
                }
            }

            exams = eligibleExams.map((exam: any) => {
                const isProvided = exam.candidate_status === 'approved' ||
                    exam.candidate_status === 'admit_issued' ||
                    Boolean(exam.admit_card_number);
                const realRoutines = routinesByExam.get(Number(exam.id)) || [];
                const registeredSubjSet = candSubjByExam.get(Number(exam.id));
                const filteredRoutines = registeredSubjSet && registeredSubjSet.size > 0
                    ? realRoutines.filter((rt: any) => registeredSubjSet.has(Number(rt.subject_id)))
                    : realRoutines;
                const examStart = exam.start_date ? new Date(exam.start_date) : new Date();
                const schedules = filteredRoutines.map((rt: any) => ({
                    id: rt.id,
                    subject_name: rt.subject_name,
                    subject_code: rt.subject_code,
                    exam_date: rt.exam_date ? new Date(rt.exam_date).toISOString().split('T')[0] : examStart.toISOString().split('T')[0],
                    start_time: rt.start_time,
                    end_time: rt.end_time,
                    room_number: rt.room_number || 'Exam Hall'
                }));
                return {
                    id: exam.id,
                    name: exam.name,
                    term: exam.term,
                    exam_category: exam.exam_category || 'offline',
                    exam_type: exam.exam_type || 'regular',
                    start_date: exam.start_date,
                    end_date: exam.end_date,
                    candidate_status: exam.candidate_status || 'not_applied',
                    admit_card_number: exam.admit_card_number || null,
                    isProvided: Boolean(isProvided),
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
            payload
        });
    }
    catch (error: any) {
        console.error('Error fetching admit cards:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
