import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const session = await getTeacherSession(request);
        if (!session || !session.id) {
            return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
        }

        const academicConfig = await getWebsiteAcademicConfig(website);
        const res = await queryDb(
            `SELECT wta.id,
                    wta.department_id,
                    wta.session_id,
                    wta.semester_id,
                    wta.class_id,
                    wta.section_id,
                    wta.subject_id,
                    wta.academic_subject_id,
                    wta.role,
                    wta.is_primary,
                    wta.remarks,
                    COALESCE(ws.name, wta.role, 'Academic Scope') AS subject_name,
                    ws.code AS subject_code,
                    ws.type AS subject_type,
                    wd.name AS department_name,
                    wses.name AS session_name,
                    wsem.name AS semester_name,
                    wc.name AS class_name,
                    wc.code AS class_code,
                    wsec.name AS section_name
             FROM website_teacher_academics wta
             LEFT JOIN website_subjects ws ON ws.id = wta.subject_id
             LEFT JOIN website_departments wd ON wd.id = wta.department_id
             LEFT JOIN website_sessions wses ON wses.id = wta.session_id
             LEFT JOIN website_semesters wsem ON wsem.id = wta.semester_id
             LEFT JOIN website_classes wc ON wc.id = wta.class_id
             LEFT JOIN website_sections wsec ON wsec.id = wta.section_id
             WHERE wta.website_id = $1 AND wta.teacher_id = $2
             ORDER BY wta.is_primary DESC, ws.name ASC NULLS LAST, wc.name ASC NULLS FIRST, wd.name ASC NULLS FIRST`,
            [website.id, session.id]
        );

        return NextResponse.json({
            success: true,
            academicConfig,
            subjects: res.rows,
            academics: res.rows,
            payload: { subjects: res.rows, academics: res.rows, academicConfig },
            paylod: { subjects: res.rows, academics: res.rows, academicConfig },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch teacher assignments.' }, { status: 500 });
    }
}
