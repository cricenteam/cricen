import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions } from 'src/lib/middleware/staff';
import {
  CLASSROOM_SECTION_MODULES,
  verifyStaffClassroomAccess,
} from 'src/lib/middleware/classroom_auth';
import {
  ensureAllAcademicSubjectClassrooms,
  ensureClassroomForAcademicSubject,
} from 'src/lib/classrooms/classroomHelpers';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import { fetchClassroomsCache, invalidateClassroomsCache } from 'src/lib/redis/redisClient';

function parseNullableId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'all' || val === 'none' || val === 'null') {
    return null;
  }
  const parsed = parseInt(String(val), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyStaffClassroomAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get('department_id') || '';
    const sessionId = searchParams.get('session_id') || '';
    const semesterId = searchParams.get('semester_id') || '';
    const classId = searchParams.get('class_id') || '';
    const sectionId = searchParams.get('section_id') || '';
    const subjectId = searchParams.get('subject_id') || '';
    const search = (searchParams.get('search') || '').trim();

    const academicConfig = await getWebsiteAcademicConfig(websiteId);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
    const permissions = getStaffModuleActionPermissions(auth, CLASSROOM_SECTION_MODULES);

    const cacheKey = `staff:d=${departmentId || 'all'}:s=${sessionId || 'all'}:sem=${semesterId || 'all'}:c=${classId || 'all'}:sec=${sectionId || 'all'}:sub=${subjectId || 'all'}:q=${search.toLowerCase()}`;
    const data = await fetchClassroomsCache(websiteId, cacheKey, async () => {
      const conditions = ['cr.website_id = $1'];
      const params: any[] = [websiteId];

      if (departmentId && departmentId !== 'all') {
        params.push(departmentId);
        conditions.push(`COALESCE(cr.department_id, was.department_id) = $${params.length}`);
      }
      if (sessionId && sessionId !== 'all') {
        params.push(sessionId);
        conditions.push(`COALESCE(cr.session_id, was.session_id) = $${params.length}`);
      }
      if (semesterId && semesterId !== 'all') {
        params.push(semesterId);
        conditions.push(`COALESCE(cr.semester_id, was.semester_id) = $${params.length}`);
      }
      if (classId && classId !== 'all') {
        params.push(classId);
        conditions.push(`COALESCE(cr.class_id, was.class_id) = $${params.length}`);
      }
      if (sectionId && sectionId !== 'all') {
        params.push(sectionId);
        conditions.push(`COALESCE(cr.section_id, was.section_id) = $${params.length}`);
      }
      if (subjectId && subjectId !== 'all') {
        params.push(subjectId);
        conditions.push(`COALESCE(cr.subject_id, was.subject_id) = $${params.length}`);
      }
      if (search) {
        params.push(`%${search}%`);
        conditions.push(`(
          cr.name ILIKE $${params.length}
          OR COALESCE(cr.room_number, '') ILIKE $${params.length}
          OR COALESCE(ws.name, '') ILIKE $${params.length}
          OR COALESCE(ws.code, '') ILIKE $${params.length}
          OR COALESCE(wc.name, '') ILIKE $${params.length}
          OR COALESCE(wd.name, '') ILIKE $${params.length}
        )`);
      }

      const [crRes, missingRes] = await Promise.all([
        queryDb(
          `SELECT cr.*,
                  COALESCE(cr.subject_id, was.subject_id) AS effective_subject_id,
                  COALESCE(cr.department_id, was.department_id) AS effective_department_id,
                  COALESCE(cr.session_id, was.session_id) AS effective_session_id,
                  COALESCE(cr.semester_id, was.semester_id) AS effective_semester_id,
                  COALESCE(cr.class_id, was.class_id) AS effective_class_id,
                  COALESCE(cr.section_id, was.section_id) AS effective_section_id,
                  ws.name AS subject_name,
                  ws.code AS subject_code,
                  wd.name AS department_name,
                  wd.code AS department_code,
                  wses.name AS session_name,
                  wsem.name AS semester_name,
                  wc.name AS class_name,
                  wc.code AS class_code,
                  wsec.name AS section_name,
                  st.name AS created_by_staff_name,
                  COALESCE((SELECT COUNT(*) FROM website_classroom_topics tp WHERE tp.classroom_id = cr.id AND tp.website_id = cr.website_id), 0)::int AS topics_count,
                  COALESCE((SELECT COUNT(*) FROM website_classroom_syllabus sy WHERE sy.classroom_id = cr.id AND sy.website_id = cr.website_id), 0)::int AS syllabus_count,
                  COALESCE((SELECT COUNT(*) FROM website_classroom_assignments asg WHERE asg.classroom_id = cr.id AND asg.website_id = cr.website_id), 0)::int AS assignments_count,
                  COALESCE((SELECT COUNT(*) FROM website_classroom_lectures lec WHERE lec.classroom_id = cr.id AND lec.website_id = cr.website_id), 0)::int AS lectures_count,
                  COALESCE((SELECT COUNT(*) FROM website_classroom_notes nt WHERE nt.classroom_id = cr.id AND nt.website_id = cr.website_id), 0)::int AS notes_count,
                  COALESCE((
                    SELECT COUNT(*) FROM website_students stu
                    LEFT JOIN website_student_info si ON si.student_id = stu.id
                    WHERE stu.website_id = cr.website_id
                      AND COALESCE(si.is_active, TRUE) = TRUE
                      AND COALESCE(si.verification_status, 'verified') <> 'rejected'
                      AND (COALESCE(cr.department_id, was.department_id) IS NULL OR stu.department_id = COALESCE(cr.department_id, was.department_id))
                      AND (COALESCE(cr.session_id, was.session_id) IS NULL OR stu.session_id = COALESCE(cr.session_id, was.session_id))
                      AND (COALESCE(cr.semester_id, was.semester_id) IS NULL OR stu.semester_id = COALESCE(cr.semester_id, was.semester_id))
                      AND (COALESCE(cr.class_id, was.class_id) IS NULL OR stu.class_id = COALESCE(cr.class_id, was.class_id))
                      AND (COALESCE(cr.section_id, was.section_id) IS NULL OR stu.section_id = COALESCE(cr.section_id, was.section_id))
                  ), 0)::int AS student_count,
                  COALESCE((
                    SELECT json_agg(
                      json_build_object(
                        'teacher_id', t_rows.teacher_id,
                        'teacher_name', t_rows.teacher_name,
                        'role', t_rows.role,
                        'is_primary', t_rows.is_primary
                      )
                      ORDER BY t_rows.is_primary DESC, t_rows.teacher_name ASC
                    )
                    FROM (
                      SELECT DISTINCT ON (wta.teacher_id)
                             wt.id AS teacher_id,
                             wt.name AS teacher_name,
                             wta.role,
                             wta.is_primary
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
                      ORDER BY wta.teacher_id, wta.is_primary DESC, wta.id ASC
                    ) t_rows
                  ), '[]'::json) AS assigned_teachers
           FROM website_classrooms cr
           LEFT JOIN website_academic_subject was ON was.id = cr.academic_subject_id
           LEFT JOIN website_subjects ws ON ws.id = COALESCE(cr.subject_id, was.subject_id)
           LEFT JOIN website_departments wd ON wd.id = COALESCE(cr.department_id, was.department_id)
           LEFT JOIN website_sessions wses ON wses.id = COALESCE(cr.session_id, was.session_id)
           LEFT JOIN website_semesters wsem ON wsem.id = COALESCE(cr.semester_id, was.semester_id)
           LEFT JOIN website_classes wc ON wc.id = COALESCE(cr.class_id, was.class_id)
           LEFT JOIN website_sections wsec ON wsec.id = COALESCE(cr.section_id, was.section_id)
           LEFT JOIN website_staffs st ON st.id = cr.created_by_staff_id
           WHERE ${conditions.join(' AND ')}
           ORDER BY cr.created_at DESC, cr.id DESC`,
          params
        ),
        queryDb(
          `SELECT COUNT(*)::int AS missing_count
           FROM website_academic_subject was
           WHERE was.website_id = $1
             AND NOT EXISTS (
               SELECT 1 FROM website_classrooms cr
               WHERE cr.website_id = was.website_id AND cr.academic_subject_id = was.id
             )`,
          [websiteId]
        ),
      ]);

      return {
        classrooms: crRes.rows,
        missingAcademicSubjectClassrooms: missingRes.rows[0]?.missing_count || 0,
      };
    });

    return NextResponse.json({
      success: true,
      locked: false,
      academicConfig,
      enabledDimensions,
      permissions,
      ...data,
    });
  } catch (error: any) {
    console.error('Error fetching staff classrooms:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyStaffClassroomAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const staffId = auth.staff?.id || auth.actor?.id || null;
    const body = await request.json().catch(() => ({}));

    if (body.action === 'sync_academic_subjects') {
      const createdCount = await ensureAllAcademicSubjectClassrooms(websiteId, staffId);
      return NextResponse.json({
        success: true,
        createdCount,
        message:
          createdCount > 0
            ? `Successfully created ${createdCount} classroom(s) for academic subjects.`
            : 'All academic subjects already have dedicated classrooms.',
      });
    }

    const academicSubjectId = parseNullableId(body.academic_subject_id);
    const { name, room_number, description, is_active = true } = body;

    if (academicSubjectId) {
      const existing = await queryDb(
        `SELECT id FROM website_classrooms WHERE website_id = $1 AND academic_subject_id = $2 LIMIT 1`,
        [websiteId, academicSubjectId]
      );
      if (existing.rows.length > 0) {
        return NextResponse.json(
          { success: false, error: 'A classroom already exists for this academic subject.' },
          { status: 409 }
        );
      }

      const provisioned = await ensureClassroomForAcademicSubject(websiteId, academicSubjectId, staffId);
      if (!provisioned) {
        return NextResponse.json({ success: false, error: 'Selected academic subject was not found.' }, { status: 404 });
      }

      const finalName = name?.trim() || provisioned.name;
      const upd = await queryDb(
        `UPDATE website_classrooms
         SET name = $1,
             room_number = $2,
             description = COALESCE($3, description),
             is_active = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND website_id = $6
         RETURNING *`,
        [
          finalName,
          room_number?.trim() || null,
          description !== undefined ? description : null,
          Boolean(is_active),
          provisioned.id,
          websiteId,
        ]
      );

      await invalidateClassroomsCache(websiteId);
      return NextResponse.json({
        success: true,
        classroom: upd.rows[0],
        message: 'Academic subject classroom created successfully.',
      }, { status: 201 });
    }

    const config = await getWebsiteAcademicConfig(websiteId);
    const subjectId = parseNullableId(body.subject_id);
    const departmentId = config.use_department ? parseNullableId(body.department_id) : null;
    const sessionId = config.use_session ? parseNullableId(body.session_id) : null;
    const semesterId = config.use_semester ? parseNullableId(body.semester_id) : null;
    const classId = config.use_class ? parseNullableId(body.class_id) : null;
    const sectionId = config.use_section ? parseNullableId(body.section_id) : null;

    if (!name?.trim()) {
      return NextResponse.json({ success: false, error: 'Classroom title is required.' }, { status: 400 });
    }
    if (!subjectId && !departmentId && !sessionId && !semesterId && !classId && !sectionId) {
      return NextResponse.json(
        { success: false, error: 'Please select an Academic Subject or at least one academic scope.' },
        { status: 400 }
      );
    }

    const insertRes = await queryDb(
      `INSERT INTO website_classrooms (
         website_id, subject_id, department_id, session_id, semester_id, class_id, section_id,
         name, room_number, description, is_active, created_by_staff_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        websiteId,
        subjectId,
        departmentId,
        sessionId,
        semesterId,
        classId,
        sectionId,
        name.trim(),
        room_number?.trim() || null,
        description || null,
        Boolean(is_active),
        staffId,
      ]
    );

    await invalidateClassroomsCache(websiteId);
    return NextResponse.json({
      success: true,
      classroom: insertRes.rows[0],
      message: 'Classroom created successfully.',
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating classroom:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyStaffClassroomAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const body = await request.json().catch(() => ({}));
    const { id, name, room_number, description, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Classroom ID is required.' }, { status: 400 });
    }

    const updateRes = await queryDb(
      `UPDATE website_classrooms
       SET name = COALESCE($1, name),
           room_number = $2,
           description = $3,
           is_active = COALESCE($4, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 AND website_id = $6
       RETURNING *`,
      [
        name !== undefined && name.trim() ? name.trim() : null,
        room_number !== undefined ? room_number?.trim() || null : null,
        description !== undefined ? description : null,
        is_active !== undefined ? Boolean(is_active) : null,
        id,
        websiteId,
      ]
    );

    if (updateRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Classroom not found.' }, { status: 404 });
    }

    await invalidateClassroomsCache(websiteId);
    return NextResponse.json({
      success: true,
      classroom: updateRes.rows[0],
      message: 'Classroom updated successfully.',
    });
  } catch (error: any) {
    console.error('Error updating classroom:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyStaffClassroomAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const id = parseNullableId(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ success: false, error: 'Classroom ID is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_classrooms WHERE id = $1 AND website_id = $2 RETURNING id`,
      [id, auth.website.id]
    );
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Classroom not found.' }, { status: 404 });
    }

    await invalidateClassroomsCache(auth.website.id);
    return NextResponse.json({
      success: true,
      message: 'Classroom deleted successfully.',
    });
  } catch (error: any) {
    console.error('Error deleting classroom:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
