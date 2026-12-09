import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchClassroomsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyTeacherClassroomAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { teacher, website } = auth;
    const academicConfig = await getWebsiteAcademicConfig(website.id);

    const classrooms = await fetchClassroomsCache(website.id, `teacher:${teacher.id}`, async () => {
      const res = await queryDb(
        `SELECT cr.*,
                ws.name AS subject_name,
                ws.code AS subject_code,
                ws.type AS subject_type,
                wd.name AS department_name,
                wses.name AS session_name,
                wc.name AS class_name,
                wc.code AS class_code,
                wsec.name AS section_name,
                COALESCE((SELECT COUNT(*) FROM website_classroom_topics tp WHERE tp.classroom_id = cr.id AND tp.website_id = cr.website_id), 0)::int AS topics_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_syllabus sy WHERE sy.classroom_id = cr.id AND sy.website_id = cr.website_id), 0)::int AS syllabus_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_assignments asg WHERE asg.classroom_id = cr.id AND asg.website_id = cr.website_id), 0)::int AS assignments_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_lectures lec WHERE lec.classroom_id = cr.id AND lec.website_id = cr.website_id), 0)::int AS lectures_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_notes nt WHERE nt.classroom_id = cr.id AND nt.website_id = cr.website_id), 0)::int AS notes_count,
                COALESCE((
                  SELECT json_agg(DISTINCT COALESCE(NULLIF(wta.role, ''), 'Subject Teacher'))
                  FROM website_teacher_academics wta
                  WHERE wta.website_id = cr.website_id
                    AND wta.teacher_id = $2
                    AND (
                      (cr.academic_subject_id IS NOT NULL AND wta.academic_subject_id = cr.academic_subject_id)
                      OR (
                        wta.academic_subject_id IS NULL
                        AND (COALESCE(cr.subject_id, was.subject_id) IS NULL OR wta.subject_id = COALESCE(cr.subject_id, was.subject_id))
                        AND (wta.department_id IS NULL OR COALESCE(cr.department_id, was.department_id) IS NULL OR wta.department_id = COALESCE(cr.department_id, was.department_id))
                        AND (wta.session_id IS NULL OR COALESCE(cr.session_id, was.session_id) IS NULL OR wta.session_id = COALESCE(cr.session_id, was.session_id))
                        AND (wta.class_id IS NULL OR COALESCE(cr.class_id, was.class_id) IS NULL OR wta.class_id = COALESCE(cr.class_id, was.class_id))
                        AND (wta.section_id IS NULL OR COALESCE(cr.section_id, was.section_id) IS NULL OR wta.section_id = COALESCE(cr.section_id, was.section_id))
                      )
                    )
                ), '[]'::json) AS assigned_roles
         FROM website_classrooms cr
         LEFT JOIN website_academic_subject was ON was.id = cr.academic_subject_id
         LEFT JOIN website_subjects ws ON ws.id = COALESCE(cr.subject_id, was.subject_id)
         LEFT JOIN website_departments wd ON wd.id = COALESCE(cr.department_id, was.department_id)
         LEFT JOIN website_sessions wses ON wses.id = COALESCE(cr.session_id, was.session_id)
         LEFT JOIN website_classes wc ON wc.id = COALESCE(cr.class_id, was.class_id)
         LEFT JOIN website_sections wsec ON wsec.id = COALESCE(cr.section_id, was.section_id)
         WHERE cr.website_id = $1
           AND cr.is_active = TRUE
           AND EXISTS (
             SELECT 1
             FROM website_teacher_academics wta
             WHERE wta.website_id = cr.website_id
               AND wta.teacher_id = $2
               AND (
                 (cr.academic_subject_id IS NOT NULL AND wta.academic_subject_id = cr.academic_subject_id)
                 OR (
                   wta.academic_subject_id IS NULL
                   AND (
                     (COALESCE(cr.subject_id, was.subject_id) IS NOT NULL AND wta.subject_id = COALESCE(cr.subject_id, was.subject_id))
                     OR (COALESCE(cr.subject_id, was.subject_id) IS NULL)
                   )
                   AND (wta.department_id IS NULL OR COALESCE(cr.department_id, was.department_id) IS NULL OR wta.department_id = COALESCE(cr.department_id, was.department_id))
                   AND (wta.session_id IS NULL OR COALESCE(cr.session_id, was.session_id) IS NULL OR wta.session_id = COALESCE(cr.session_id, was.session_id))
                   AND (wta.class_id IS NULL OR COALESCE(cr.class_id, was.class_id) IS NULL OR wta.class_id = COALESCE(cr.class_id, was.class_id))
                   AND (wta.section_id IS NULL OR COALESCE(cr.section_id, was.section_id) IS NULL OR wta.section_id = COALESCE(cr.section_id, was.section_id))
                 )
               )
           )
         ORDER BY cr.created_at DESC, cr.id DESC`,
        [website.id, teacher.id]
      );
      return res.rows;
    });

    return NextResponse.json({
      success: true,
      teacher,
      academicConfig,
      classrooms,
    });
  } catch (error: any) {
    console.error('Error fetching teacher classrooms:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
