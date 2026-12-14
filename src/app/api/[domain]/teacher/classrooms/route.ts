import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { verifyTeacherAcademicPermission } from 'src/lib/exams/examHelpers';
import { ensureClassroomForAcademicSubject } from 'src/lib/classrooms/classroomHelpers';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchClassroomsCache, invalidateClassroomsCache } from 'src/lib/redis/redisClient';

function parseNullableId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
    return null;
  }
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyTeacherClassroomAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { teacher, website } = auth;
    const academicConfig = await getWebsiteAcademicConfig(website.id);

    const [classrooms, assignedRes] = await Promise.all([
      fetchClassroomsCache(website.id, `teacher:${teacher.id}`, async () => {
        const res = await queryDb(
          `SELECT cr.*,
                  ws.name AS subject_name,
                  ws.code AS subject_code,
                  ws.type AS subject_type,
                  wd.name AS department_name,
                  wses.name AS session_name,
                  wsem.name AS semester_name,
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
                          AND (wta.semester_id IS NULL OR COALESCE(cr.semester_id, was.semester_id) IS NULL OR wta.semester_id = COALESCE(cr.semester_id, was.semester_id))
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
           LEFT JOIN website_semesters wsem ON wsem.id = COALESCE(cr.semester_id, was.semester_id)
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
                     AND (wta.semester_id IS NULL OR COALESCE(cr.semester_id, was.semester_id) IS NULL OR wta.semester_id = COALESCE(cr.semester_id, was.semester_id))
                     AND (wta.class_id IS NULL OR COALESCE(cr.class_id, was.class_id) IS NULL OR wta.class_id = COALESCE(cr.class_id, was.class_id))
                     AND (wta.section_id IS NULL OR COALESCE(cr.section_id, was.section_id) IS NULL OR wta.section_id = COALESCE(cr.section_id, was.section_id))
                   )
                 )
             )
           ORDER BY cr.created_at DESC, cr.id DESC`,
          [website.id, teacher.id]
        );
        return res.rows;
      }),
      queryDb(
        `SELECT was.id AS academic_subject_id,
                was.subject_id,
                was.department_id,
                was.session_id,
                was.semester_id,
                was.class_id,
                was.section_id,
                ws.name AS subject_name,
                ws.code AS subject_code,
                wd.name AS department_name,
                wses.name AS session_name,
                wsem.name AS semester_name,
                wc.name AS class_name,
                wsec.name AS section_name,
                EXISTS (
                  SELECT 1 FROM website_classrooms cr
                  WHERE cr.website_id = was.website_id AND cr.academic_subject_id = was.id
                ) AS has_classroom
         FROM website_academic_subject was
         JOIN website_subjects ws ON ws.id = was.subject_id
         LEFT JOIN website_departments wd ON wd.id = was.department_id
         LEFT JOIN website_sessions wses ON wses.id = was.session_id
         LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
         LEFT JOIN website_classes wc ON wc.id = was.class_id
         LEFT JOIN website_sections wsec ON wsec.id = was.section_id
         WHERE was.website_id = $1
           AND EXISTS (
             SELECT 1 FROM website_teacher_academics wta
             WHERE wta.website_id = was.website_id
               AND wta.teacher_id = $2
               AND (
                 wta.academic_subject_id = was.id
                 OR (
                   wta.academic_subject_id IS NULL
                   AND (wta.subject_id IS NULL OR wta.subject_id = was.subject_id)
                   AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                   AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                   AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
                   AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                   AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                 )
               )
           )
         ORDER BY ws.name ASC, wc.name ASC NULLS LAST, wsem.name ASC NULLS LAST`,
        [website.id, teacher.id]
      ),
    ]);

    return NextResponse.json({
      success: true,
      teacher,
      academicConfig,
      classrooms,
      assignedSubjects: assignedRes.rows,
    });
  } catch (error: any) {
    console.error('Error fetching teacher classrooms:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyTeacherClassroomAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { teacher, website } = auth;
    const body = await request.json().catch(() => ({}));
    const academicSubjectId = parseNullableId(body.academic_subject_id);
    const subjectIdInput = parseNullableId(body.subject_id);
    const customName = body.name ? String(body.name).trim() : '';
    const roomNumber = body.room_number ? String(body.room_number).trim() : null;
    const description = body.description ? String(body.description).trim() : null;

    if (academicSubjectId) {
      const wasRes = await queryDb(
        `SELECT id, subject_id, department_id, session_id, semester_id, class_id, section_id
         FROM website_academic_subject
         WHERE id = $1 AND website_id = $2
         LIMIT 1`,
        [academicSubjectId, website.id]
      );
      if (wasRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Academic subject mapping not found.' }, { status: 404 });
      }
      const wasRow = wasRes.rows[0];
      const allowed = await verifyTeacherAcademicPermission(website.id, teacher.id, {
        academic_subject_id: wasRow.id,
        subject_id: wasRow.subject_id,
        department_id: wasRow.department_id,
        session_id: wasRow.session_id,
        semester_id: wasRow.semester_id,
        class_id: wasRow.class_id,
        section_id: wasRow.section_id,
      });
      if (!allowed) {
        return NextResponse.json({ success: false, error: 'You are not assigned to this academic subject.' }, { status: 403 });
      }

      const existing = await queryDb(
        `SELECT id FROM website_classrooms WHERE website_id = $1 AND academic_subject_id = $2 LIMIT 1`,
        [website.id, academicSubjectId]
      );
      if (existing.rows.length > 0) {
        return NextResponse.json({ success: false, error: 'A classroom already exists for this academic subject.' }, { status: 409 });
      }

      const classroom = await ensureClassroomForAcademicSubject(website.id, academicSubjectId, null);
      if (classroom && (customName || roomNumber || description)) {
        const upd = await queryDb(
          `UPDATE website_classrooms
           SET name = COALESCE(NULLIF($1, ''), name),
               room_number = COALESCE($2, room_number),
               description = COALESCE($3, description),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $4 AND website_id = $5
           RETURNING *`,
          [customName, roomNumber, description, classroom.id, website.id]
        );
        await invalidateClassroomsCache(website.id);
        return NextResponse.json({ success: true, classroom: upd.rows[0], message: 'Classroom created successfully.' }, { status: 201 });
      }
      return NextResponse.json({ success: true, classroom, message: 'Classroom created successfully.' }, { status: 201 });
    }

    const config = await getWebsiteAcademicConfig(website.id);
    const departmentId = config.use_department ? parseNullableId(body.department_id) : null;
    const sessionId = config.use_session ? parseNullableId(body.session_id) : null;
    const semesterId = config.use_semester ? parseNullableId(body.semester_id) : null;
    const classId = config.use_class ? parseNullableId(body.class_id) : null;
    const sectionId = config.use_section ? parseNullableId(body.section_id) : null;

    if (!subjectIdInput) {
      return NextResponse.json({ success: false, error: 'Please select an assigned Academic Subject or Subject.' }, { status: 400 });
    }

    const allowed = await verifyTeacherAcademicPermission(website.id, teacher.id, {
      subject_id: subjectIdInput,
      department_id: departmentId,
      session_id: sessionId,
      semester_id: semesterId,
      class_id: classId,
      section_id: sectionId,
    });
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'You are not assigned to teach this subject for the selected scope.' }, { status: 403 });
    }

    const subCheck = await queryDb(`SELECT name FROM website_subjects WHERE id = $1 AND website_id = $2 LIMIT 1`, [subjectIdInput, website.id]);
    if (subCheck.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Subject not found.' }, { status: 404 });
    }

    const finalName = customName || `${subCheck.rows[0].name} Classroom`;
    const ins = await queryDb(
      `INSERT INTO website_classrooms (
         website_id, subject_id, department_id, session_id, semester_id, class_id, section_id,
         name, room_number, description, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE)
       RETURNING *`,
      [
        website.id,
        subjectIdInput,
        departmentId,
        sessionId,
        semesterId,
        classId,
        sectionId,
        finalName,
        roomNumber,
        description || 'Subject classroom workspace for topics, learning materials, and assignments.',
      ]
    );

    await invalidateClassroomsCache(website.id);
    return NextResponse.json({ success: true, classroom: ins.rows[0], message: 'Subject classroom created successfully.' }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating teacher classroom:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to create classroom.' }, { status: 500 });
  }
}
