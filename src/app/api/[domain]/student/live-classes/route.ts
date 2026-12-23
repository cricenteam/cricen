import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/database/db';
import { verifyStudentClassroomAccess } from '@/lib/middleware/classroom_auth';
import { isStudentMatchingAcademicScope } from '@/lib/exams/examHelpers';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyStudentClassroomAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }

    const { student, website, academicConfig } = auth;

    const [classroomLiveRes, courseLiveRes, coursePeriodsRes] = await Promise.all([
      queryDb(
        `SELECT lc.id, lc.target_type, lc.classroom_id, lc.course_id, lc.title, lc.provider,
                lc.meeting_id, lc.meeting_password, lc.join_url, lc.start_time, lc.duration_minutes, lc.status,
                cr.name AS classroom_name,
                COALESCE(cr.department_id, was.department_id, lc.department_id) AS effective_department_id,
                COALESCE(cr.session_id, was.session_id, lc.session_id) AS effective_session_id,
                COALESCE(cr.semester_id, was.semester_id, lc.semester_id) AS effective_semester_id,
                COALESCE(cr.class_id, was.class_id, lc.class_id) AS effective_class_id,
                COALESCE(cr.section_id, was.section_id) AS effective_section_id,
                ws.name AS subject_name, ws.code AS subject_code,
                t.name AS teacher_name
         FROM website_live_classes lc
         JOIN website_classrooms cr ON cr.id = lc.classroom_id AND cr.website_id = lc.website_id
         LEFT JOIN website_academic_subject was ON was.id = cr.academic_subject_id
         LEFT JOIN website_subjects ws ON ws.id = COALESCE(cr.subject_id, was.subject_id)
         LEFT JOIN website_teachers t ON t.id = lc.teacher_id
         WHERE lc.website_id = $1
           AND cr.is_active = TRUE
           AND lc.status IN ('scheduled', 'live', 'ended')
         ORDER BY CASE WHEN lc.status = 'live' THEN 0 WHEN lc.status = 'scheduled' THEN 1 ELSE 2 END,
                  lc.start_time ASC NULLS LAST`,
        [website.id]
      ),
      queryDb(
        `SELECT DISTINCT lc.id, lc.target_type, lc.classroom_id, lc.course_id, lc.title, lc.provider,
                lc.meeting_id, lc.meeting_password, lc.join_url, lc.start_time, lc.duration_minutes, lc.status,
                c.title AS course_title, c.slug AS course_slug,
                ws.name AS subject_name, ws.code AS subject_code,
                t.name AS teacher_name
         FROM website_live_classes lc
         JOIN website_courses c ON c.id = lc.course_id AND c.website_id = lc.website_id
         JOIN website_course_enrollments e ON e.course_id = c.id AND e.website_id = c.website_id
         LEFT JOIN website_course_learners l ON l.id = e.learner_id
         LEFT JOIN website_subjects ws ON ws.id = c.subject_id
         LEFT JOIN website_teachers t ON t.id = lc.teacher_id
         WHERE lc.website_id = $1
           AND e.status IN ('active', 'completed')
           AND (e.student_id = $2 OR l.student_id = $2)
           AND lc.status IN ('scheduled', 'live', 'ended')
         ORDER BY CASE WHEN lc.status = 'live' THEN 0 WHEN lc.status = 'scheduled' THEN 1 ELSE 2 END,
                  lc.start_time ASC NULLS LAST`,
        [website.id, student.id]
      ),
      queryDb(
        `SELECT DISTINCT ('period-' || cp.id::text) AS id, 'course' AS target_type, NULL::bigint AS classroom_id,
                cp.course_id, cp.topic_id, cp.title, 'zoom' AS provider,
                cp.zoom_meeting_id AS meeting_id, cp.zoom_join_url AS join_url,
                cp.start_time, cp.end_time, cp.status,
                c.title AS course_title, c.slug AS course_slug,
                ws.name AS subject_name, ws.code AS subject_code,
                t.name AS teacher_name
         FROM website_course_periods cp
         JOIN website_courses c ON c.id = cp.course_id AND c.website_id = cp.website_id
         JOIN website_course_enrollments e ON e.course_id = c.id AND e.website_id = cp.website_id
         LEFT JOIN website_course_learners l ON l.id = e.learner_id
         LEFT JOIN website_subjects ws ON ws.id = c.subject_id
         LEFT JOIN website_teachers t ON t.id = cp.created_by_teacher_id
         WHERE cp.website_id = $1
           AND e.status IN ('active', 'completed')
           AND (e.student_id = $2 OR l.student_id = $2)
           AND cp.status IN ('scheduled', 'live', 'ended')
         ORDER BY CASE WHEN cp.status = 'live' THEN 0 WHEN cp.status = 'scheduled' THEN 1 ELSE 2 END,
                  cp.start_time ASC NULLS LAST`,
        [website.id, student.id]
      ).catch(() => ({ rows: [] as any[] })),
    ]);

    const matchedClassroomLive = (classroomLiveRes.rows || []).filter((row: any) =>
      isStudentMatchingAcademicScope(
        {
          department_id: row.effective_department_id,
          session_id: row.effective_session_id,
          semester_id: row.effective_semester_id,
          class_id: row.effective_class_id,
          section_id: row.effective_section_id,
        },
        student,
        academicConfig
      )
    );

    const seen = new Set<string>();
    const combined: any[] = [];
    for (const item of [...matchedClassroomLive, ...(courseLiveRes.rows || []), ...(coursePeriodsRes.rows || [])]) {
      const k = String(item.id);
      if (!seen.has(k)) {
        seen.add(k);
        combined.push(item);
      }
    }

    return NextResponse.json({
      success: true,
      live_classes: combined,
    });
  } catch (err: any) {
    console.error('Student live-classes GET error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load live classes.' }, { status: 500 });
  }
}
