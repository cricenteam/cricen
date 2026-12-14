import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStudentClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { isStudentMatchingAcademicScope } from 'src/lib/exams/examHelpers';
import { fetchClassroomsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyStudentClassroomAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { student, website, academicConfig } = auth;
    const cacheKey = `student:d=${student.department_id || '0'}:s=${student.session_id || '0'}:sem=${student.semester_id || '0'}:c=${student.class_id || '0'}:sec=${student.section_id || '0'}`;

    const classrooms = await fetchClassroomsCache(website.id, cacheKey, async () => {
      const res = await queryDb(
        `SELECT cr.*,
                COALESCE(cr.subject_id, was.subject_id) AS effective_subject_id,
                COALESCE(cr.department_id, was.department_id) AS effective_department_id,
                COALESCE(cr.session_id, was.session_id) AS effective_session_id,
                COALESCE(cr.semester_id, was.semester_id) AS effective_semester_id,
                COALESCE(cr.class_id, was.class_id) AS effective_class_id,
                COALESCE(cr.section_id, was.section_id) AS effective_section_id,
                ws.name AS subject_name,
                ws.code AS subject_code,
                ws.type AS subject_type,
                wd.name AS department_name,
                wses.name AS session_name,
                wsem.name AS semester_name,
                wc.name AS class_name,
                wc.code AS class_code,
                wsec.name AS section_name,
                COALESCE((SELECT COUNT(*) FROM website_classroom_topics tp WHERE tp.classroom_id = cr.id AND tp.website_id = cr.website_id AND tp.is_published = TRUE), 0)::int AS topics_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_syllabus sy WHERE sy.classroom_id = cr.id AND sy.website_id = cr.website_id), 0)::int AS syllabus_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_assignments asg WHERE asg.classroom_id = cr.id AND asg.website_id = cr.website_id), 0)::int AS assignments_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_lectures lec WHERE lec.classroom_id = cr.id AND lec.website_id = cr.website_id), 0)::int AS lectures_count,
                COALESCE((SELECT COUNT(*) FROM website_classroom_notes nt WHERE nt.classroom_id = cr.id AND nt.website_id = cr.website_id), 0)::int AS notes_count,
                (
                  SELECT wt.name
                  FROM website_teacher_academics wta
                  JOIN website_teachers wt ON wt.id = wta.teacher_id
                  WHERE wta.website_id = cr.website_id
                    AND (
                      (cr.academic_subject_id IS NOT NULL AND wta.academic_subject_id = cr.academic_subject_id)
                      OR (
                        wta.academic_subject_id IS NULL
                        AND (COALESCE(cr.subject_id, was.subject_id) IS NULL OR wta.subject_id = COALESCE(cr.subject_id, was.subject_id))
                        AND (wta.department_id IS NULL OR COALESCE(cr.department_id, was.department_id) IS NULL OR wta.department_id = COALESCE(cr.department_id, was.department_id))
                        AND (wta.session_id IS NULL OR COALESCE(cr.session_id, was.session_id) IS NULL OR wta.session_id = COALESCE(cr.session_id, was.session_id))
                        AND (wta.semester_id IS NULL OR COALESCE(cr.semester_id, was.semester_id) IS NULL OR wta.semester_id = COALESCE(cr.semester_id, was.semester_id))
                        AND (wta.class_id IS NULL OR COALESCE(cr.class_id, was.class_id) IS NULL OR wta.class_id = COALESCE(cr.class_id, was.class_id))
                        AND (wta.section_id IS NULL OR COALESCE(cr.section_id, was.section_id) IS NULL OR wta.section_id = COALESCE(cr.section_id, was.section_id))
                      )
                    )
                  ORDER BY (wta.academic_subject_id = cr.academic_subject_id) DESC NULLS LAST, wta.is_primary DESC, wta.id ASC
                  LIMIT 1
                ) AS teacher_name
         FROM website_classrooms cr
         LEFT JOIN website_academic_subject was ON was.id = cr.academic_subject_id
         LEFT JOIN website_subjects ws ON ws.id = COALESCE(cr.subject_id, was.subject_id)
         LEFT JOIN website_departments wd ON wd.id = COALESCE(cr.department_id, was.department_id)
         LEFT JOIN website_sessions wses ON wses.id = COALESCE(cr.session_id, was.session_id)
         LEFT JOIN website_semesters wsem ON wsem.id = COALESCE(cr.semester_id, was.semester_id)
         LEFT JOIN website_classes wc ON wc.id = COALESCE(cr.class_id, was.class_id)
         LEFT JOIN website_sections wsec ON wsec.id = COALESCE(cr.section_id, was.section_id)
         WHERE cr.website_id = $1 AND cr.is_active = TRUE
         ORDER BY ws.name ASC NULLS LAST, cr.created_at DESC`,
        [website.id]
      );

      return res.rows.filter((row: any) =>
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
    });

    return NextResponse.json({
      success: true,
      student,
      academicConfig,
      classrooms,
    });
  } catch (error: any) {
    console.error('Error fetching student classrooms:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
