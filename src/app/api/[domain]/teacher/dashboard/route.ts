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

        const [routineRowsRes, examRowsRes, liveRowsRes, periodRowsRes] = await Promise.all([
            queryDb(
                `SELECT wr.id, d.name AS day_name, p.start_time, p.end_time,
                        sub.name AS subject_name, c.name AS class_name, sec.name AS section_name,
                        COALESCE(wr.room_number, 'Room ' || p.id) AS room_number
                 FROM website_routines wr
                 JOIN website_periods p ON p.id = wr.period_id
                 JOIN website_days d ON d.id = wr.day_id
                 JOIN website_academic_subject was ON was.id = wr.academic_subject_id
                 JOIN website_subjects sub ON sub.id = was.subject_id
                 LEFT JOIN website_classes c ON c.id = was.class_id
                 LEFT JOIN website_sections sec ON sec.id = was.section_id
                 WHERE wr.website_id = $1 AND (
                   wr.teacher_id = $2 OR (
                     wr.teacher_id IS NULL AND EXISTS (
                       SELECT 1 FROM website_teacher_academics wta
                       WHERE wta.website_id = wr.website_id AND wta.teacher_id = $2 AND wta.academic_subject_id = was.id
                     )
                   )
                 )
                 ORDER BY p.start_time ASC`,
                [website.id, teacherId]
            ).catch(() => ({ rows: [] })),
            queryDb(
                `SELECT e.id, e.name, e.term, e.start_date, e.end_date, c.name AS class_name
                 FROM website_exams e
                 LEFT JOIN website_classes c ON c.id = e.class_id
                 WHERE e.website_id = $1 AND e.start_date >= CURRENT_DATE - INTERVAL '1 day'
                 ORDER BY e.start_date ASC LIMIT 15`,
                [website.id]
            ).catch(() => ({ rows: [] })),
            queryDb(
                `SELECT lc.id, lc.title, lc.start_time, lc.status, crs.title AS course_title
                 FROM website_live_classes lc
                 LEFT JOIN website_courses crs ON crs.id = lc.course_id
                 WHERE lc.website_id = $1 AND lc.teacher_id = $2 AND lc.status IN ('scheduled', 'live')
                 ORDER BY lc.start_time ASC LIMIT 15`,
                [website.id, teacherId]
            ).catch(() => ({ rows: [] })),
            queryDb(
                `SELECT cp.id, cp.title, cp.start_time, cp.status, crs.title AS course_title
                 FROM website_course_periods cp
                 LEFT JOIN website_courses crs ON crs.id = cp.course_id
                 WHERE cp.website_id = $1 AND cp.created_by_teacher_id = $2 AND cp.status IN ('scheduled', 'live')
                 ORDER BY cp.start_time ASC LIMIT 15`,
                [website.id, teacherId]
            ).catch(() => ({ rows: [] })),
        ]);

        const dayMap = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const now = new Date();
        const todayName = dayMap[now.getDay()];
        const todayDateIso = now.toISOString().slice(0, 10);
        const nowTimeStr = now.toTimeString().slice(0, 5);

        const todaySlots = (routineRowsRes.rows || []).filter(
            (r: any) => String(r.day_name || '').toLowerCase() === todayName
        );
        const nextClass =
            todaySlots.find((r: any) => String(r.start_time || '') >= nowTimeStr) ||
            todaySlots[0] ||
            routineRowsRes.rows[0] ||
            null;
        const nextExam = examRowsRes.rows[0] || null;

        const calendarEvents: any[] = [];
        for (const r of routineRowsRes.rows || []) {
            const targetDow = dayMap.indexOf(String(r.day_name || '').toLowerCase());
            let eventDate = todayDateIso;
            if (targetDow >= 0) {
                const diff = (targetDow - now.getDay() + 7) % 7;
                const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
                eventDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            }
            calendarEvents.push({
                id: `routine-${r.id}`,
                title: r.subject_name || 'Class Session',
                date: eventDate,
                category: 'class',
                badge: 'Class',
                timeLabel: r.start_time && r.end_time ? `${r.start_time} - ${r.end_time}` : null,
                meta: [r.class_name, r.section_name, r.room_number].filter(Boolean).join(' • '),
                href: '/teacher/schedule',
            });
        }
        for (const ex of examRowsRes.rows || []) {
            if (ex.start_date) {
                calendarEvents.push({
                    id: `exam-${ex.id}`,
                    title: ex.name,
                    date: ex.start_date,
                    category: 'exam',
                    badge: ex.term || 'Exam',
                    meta: ex.class_name || null,
                    href: '/teacher/marks',
                });
            }
        }
        for (const lc of [...(liveRowsRes.rows || []), ...(periodRowsRes.rows || [])]) {
            if (lc.start_time) {
                calendarEvents.push({
                    id: `live-${lc.title}-${lc.id}`,
                    title: lc.title,
                    date: lc.start_time,
                    category: 'live_class',
                    badge: lc.status === 'live' ? 'Live Now' : 'Zoom',
                    meta: lc.course_title || null,
                    href: '/teacher/live-classes',
                });
            }
        }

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
            nextClass,
            nextExam,
            calendarEvents,
            isAcademicHead: Boolean(headScope?.isAcademicHead),
            academicHeadScope: headScope,
            payload: {
                stats,
                nextClass,
                nextExam,
                calendarEvents,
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
