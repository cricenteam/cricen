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
            `SELECT wr.id,
                    wr.day_id,
                    wr.period_id,
                    wr.room_number,
                    wd.name AS day_name,
                    wd.name AS day_of_week,
                    wd.day_order,
                    wp.name AS period_name,
                    wp.start_time,
                    wp.end_time,
                    wp.is_break,
                    ws.name AS subject_name,
                    ws.code AS subject_code,
                    wdp.name AS department_name,
                    wses.name AS session_name,
                    wsem.name AS semester_name,
                    wc.name AS class_name,
                    wc.code AS class_code,
                    wsec.name AS section_name
             FROM website_routines wr
             JOIN website_academic_subject was ON was.id = wr.academic_subject_id
             JOIN website_subjects ws ON ws.id = was.subject_id
             JOIN website_days wd ON wd.id = wr.day_id
             JOIN website_periods wp ON wp.id = wr.period_id
             LEFT JOIN website_departments wdp ON wdp.id = was.department_id
             LEFT JOIN website_sessions wses ON wses.id = was.session_id
             LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
             LEFT JOIN website_classes wc ON wc.id = was.class_id
             LEFT JOIN website_sections wsec ON wsec.id = was.section_id
             WHERE wr.website_id = $1 AND (
               wr.teacher_id = $2 OR (
                 wr.teacher_id IS NULL AND EXISTS (
                   SELECT 1 FROM website_teacher_academics wta
                   WHERE wta.website_id = wr.website_id
                     AND wta.teacher_id = $2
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
                 )
               )
             )
             ORDER BY wd.day_order ASC, wp.start_time ASC`,
            [website.id, session.id]
        );

        return NextResponse.json({
            success: true,
            academicConfig,
            routine: res.rows,
            payload: { routine: res.rows, academicConfig },
            paylod: { routine: res.rows, academicConfig },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch teacher routine.' }, { status: 500 });
    }
}
