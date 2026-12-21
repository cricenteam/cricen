import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { getAcademicHeadScope } from 'src/lib/academic/academicHeadScope';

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

        const teacherId = session.id;
        const [acadCountRes, periodsCountRes, studentsCountRes, salaryRes, headScope] = await Promise.all([
            queryDb(
                `SELECT
                   COUNT(*) FILTER (WHERE subject_id IS NOT NULL)::int AS subjects_count,
                   COUNT(*)::int AS academics_count
                 FROM website_teacher_academics
                 WHERE website_id = $1 AND teacher_id = $2`,
                [website.id, teacherId]
            ),
            queryDb(
                `SELECT COUNT(*)::int AS periods_count
                 FROM website_routines wr
                 JOIN website_academic_subject was ON was.id = wr.academic_subject_id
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
                             AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                             AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                           )
                         )
                     )
                   )
                 )`,
                [website.id, teacherId]
            ),
            queryDb(
                `SELECT COUNT(DISTINCT s.id)::int AS students_count
                 FROM website_students s
                 WHERE s.website_id = $1
                   AND EXISTS (
                     SELECT 1 FROM website_teacher_academics wta
                     WHERE wta.website_id = s.website_id
                       AND wta.teacher_id = $2
                       AND (wta.department_id IS NULL OR wta.department_id = s.department_id)
                       AND (wta.session_id IS NULL OR wta.session_id = s.session_id)
                       AND (wta.class_id IS NULL OR wta.class_id = s.class_id)
                       AND (wta.section_id IS NULL OR wta.section_id = s.section_id)
                       AND (wta.department_id IS NOT NULL OR wta.session_id IS NOT NULL OR wta.class_id IS NOT NULL OR wta.section_id IS NOT NULL)
                   )`,
                [website.id, teacherId]
            ).catch(() => ({ rows: [{ students_count: 0 }] })),
            queryDb(
                `SELECT COALESCE(SUM(amount_paid), 0)::numeric AS salary_received
                 FROM website_teacher_salary_payments
                 WHERE website_id = $1 AND teacher_id = $2 AND payment_status IN ('Paid', 'Partially Paid')`,
                [website.id, teacherId]
            ).catch(() => ({ rows: [{ salary_received: 0 }] })),
            getAcademicHeadScope(website.id, teacherId).catch(() => null),
        ]);

        const stats = {
            subjectsCount: acadCountRes.rows[0]?.subjects_count || 0,
            academicsCount: acadCountRes.rows[0]?.academics_count || 0,
            periodsCount: periodsCountRes.rows[0]?.periods_count || 0,
            studentsCount: studentsCountRes.rows[0]?.students_count || 0,
            pendingLeavesCount: 0,
            salaryReceived: Number(salaryRes.rows[0]?.salary_received || 0),
        };

        return NextResponse.json({
            success: true,
            stats,
            isAcademicHead: Boolean(headScope?.isAcademicHead),
            academicHeadScope: headScope,
            payload: {
                stats,
                isAcademicHead: Boolean(headScope?.isAcademicHead),
                academicHeadScope: headScope,
            },
            paylod: {
                stats,
                isAcademicHead: Boolean(headScope?.isAcademicHead),
                academicHeadScope: headScope,
            },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to load dashboard stats.' }, { status: 500 });
    }
}
