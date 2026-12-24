import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchExamsCache } from 'src/lib/redis/redisClient';

export async function GET(request: Request, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const websiteId = auth.website.id;
        const academicConfig = await getWebsiteAcademicConfig(auth.website);

        const payload = await fetchExamsCache(websiteId, 'meta', async () => {
            const [
                departmentsRes,
                sessionsRes,
                semestersRes,
                classesRes,
                sectionsRes,
                subjectsRes,
                academicSubjectsRes,
                examSubjectsRes,
                examsRes,
                gradesRes,
            ] = await Promise.all([
                academicConfig.use_department
                    ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY order_no ASC, name ASC, id ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_session
                    ? queryDb(`SELECT id, name, (status = 'active') AS is_current, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, id DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_semester
                    ? queryDb(`SELECT id, name, code, order_no, status FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC, id DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_class
                    ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC, id ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_section
                    ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC, id ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                queryDb(`SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC, id ASC`, [websiteId]),
                queryDb(
                    `SELECT was.id,
                            was.subject_id,
                            was.department_id,
                            was.session_id,
                            was.semester_id,
                            was.class_id,
                            was.section_id,
                            was.full_marks,
                            was.pass_marks,
                            was.is_optional,
                            ws.name AS subject_name,
                            ws.code AS subject_code,
                            ws.type AS subject_type,
                            wd.name AS department_name,
                            wses.name AS session_name,
                            wsem.name AS semester_name,
                            wc.name AS class_name,
                            wsec.name AS section_name,
                            (
                                SELECT wt.name
                                FROM website_teacher_academics wta
                                JOIN website_teachers wt ON wt.id = wta.teacher_id
                                WHERE wta.website_id = was.website_id
                                  AND (
                                    wta.academic_subject_id = was.id
                                    OR (
                                      wta.academic_subject_id IS NULL
                                      AND wta.subject_id = was.subject_id
                                      AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                                      AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                                      AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                                      AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                                    )
                                  )
                                ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                                LIMIT 1
                            ) AS primary_teacher_name
                     FROM website_academic_subject was
                     JOIN website_subjects ws ON ws.id = was.subject_id AND ws.website_id = was.website_id
                     LEFT JOIN website_departments wd ON wd.id = was.department_id
                     LEFT JOIN website_sessions wses ON wses.id = was.session_id
                     LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
                     LEFT JOIN website_classes wc ON wc.id = was.class_id
                     LEFT JOIN website_sections wsec ON wsec.id = was.section_id
                     WHERE was.website_id = $1
                     ORDER BY wc.name ASC NULLS FIRST, wd.name ASC NULLS FIRST, ws.name ASC`,
                    [websiteId]
                ),
                queryDb(
                    `SELECT wes.*,
                            ws.name AS subject_name,
                            ws.code AS subject_code,
                            was.department_id,
                            was.session_id,
                            was.semester_id,
                            was.class_id,
                            was.section_id,
                            wd.name AS department_name,
                            wses.name AS session_name,
                            wsem.name AS semester_name,
                            wc.name AS class_name,
                            wsec.name AS section_name
                     FROM website_exam_subjects wes
                     JOIN website_academic_subject was ON was.id = wes.academic_subject_id AND was.website_id = wes.website_id
                     JOIN website_subjects ws ON ws.id = wes.subject_id AND ws.website_id = wes.website_id
                     LEFT JOIN website_departments wd ON wd.id = was.department_id
                     LEFT JOIN website_sessions wses ON wses.id = was.session_id
                     LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
                     LEFT JOIN website_classes wc ON wc.id = was.class_id
                     LEFT JOIN website_sections wsec ON wsec.id = was.section_id
                     WHERE wes.website_id = $1
                     ORDER BY wes.exam_id DESC, ws.name ASC`,
                    [websiteId]
                ),
                queryDb(
                    `SELECT e.id, e.name, e.term, e.exam_category, e.exam_type, e.allow_irregular, e.department_id, e.session_id, e.semester_id, e.class_id, e.section_id,
                            e.base_fee, e.per_subject_fee, e.registration_mode,
                            e.start_date, e.end_date, e.status, e.is_published,
                            d.name AS department_name, ses.name AS session_name, sem.name AS semester_name, c.name AS class_name, sec.name AS section_name
                     FROM website_exams e
                     LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
                     LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
                     LEFT JOIN website_semesters sem ON sem.id = e.semester_id AND sem.website_id = e.website_id
                     LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
                     LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
                     WHERE e.website_id = $1
                     ORDER BY e.id DESC`,
                    [websiteId]
                ),
                queryDb(
                    `SELECT id, grade_name, point_numeric, mark_from, mark_to, comment, status
                     FROM website_exam_grades
                     WHERE website_id = $1 AND status = 'active'
                     ORDER BY point_numeric DESC, mark_from DESC`,
                    [websiteId]
                ),
            ]);

            return {
                departments: departmentsRes.rows,
                sessions: sessionsRes.rows,
                semesters: semestersRes.rows,
                classes: classesRes.rows,
                sections: sectionsRes.rows,
                subjects: subjectsRes.rows,
                academic_subjects: academicSubjectsRes.rows,
                exam_subjects: examSubjectsRes.rows,
                exams: examsRes.rows,
                grades: gradesRes.rows,
            };
        });

        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            ...payload,
        });
    } catch (error: any) {
        console.error('Error fetching exam metadata:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch examination metadata.' }, { status: 500 });
    }
}
