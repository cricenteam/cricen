import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const [departmentsRes, sessionsRes, classesRes, sectionsRes, subjectsRes, examsRes, gradesRes] = await Promise.all([
            queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY name ASC, id ASC`, [auth.website.id]),
            queryDb(`SELECT id, name, (status = 'active') AS is_current FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [auth.website.id]),
            queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC, id ASC`, [auth.website.id]),
            queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC, id ASC`, [auth.website.id]),
            queryDb(`SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC, id ASC`, [auth.website.id]),
            queryDb(`SELECT e.id, e.name, e.term, e.exam_category, e.department_id, e.session_id, e.class_id, e.section_id,
                            e.start_date, e.end_date, e.status, e.is_published,
                            d.name AS department_name, ses.name AS session_name, c.name AS class_name, sec.name AS section_name
                     FROM website_exams e
                     LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
                     LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
                     LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
                     LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
                     WHERE e.website_id = $1
                     ORDER BY e.id DESC`, [auth.website.id]),
            queryDb(`SELECT id, grade_name, point_numeric, mark_from, mark_to, comment, status FROM website_exam_grades WHERE website_id = $1 AND status = 'active' ORDER BY point_numeric DESC, mark_from DESC`, [auth.website.id]),
        ]);
        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            departments: departmentsRes.rows,
            sessions: sessionsRes.rows,
            classes: classesRes.rows,
            sections: sectionsRes.rows,
            subjects: subjectsRes.rows,
            exams: examsRes.rows,
            grades: gradesRes.rows,
        });
    }
    catch (error: any) {
        console.error('Error fetching exam metadata:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch examination metadata.' }, { status: 500 });
    }
}
