import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getAdminModuleActionPermissions, verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

const CLASS_TEACHER_MODULES = ['class-teacher', 'routine', 'class-setup'];
async function verifyAdminAccess(request: any, context: any, action: any = 'view') {
  return verifyAdminModuleAccess(request, context, CLASS_TEACHER_MODULES, action);
}

function parseNullableId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'null' || val === 'none' || val === 'all') {
    return null;
  }
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const academicConfig = await getWebsiteAcademicConfig(auth.website);
    const { searchParams } = new URL(request.url);
    const departmentId = academicConfig.use_department ? searchParams.get('department_id') : null;
    const classId = academicConfig.use_class ? searchParams.get('class_id') : null;
    const teacherId = searchParams.get('teacher_id');
    const sessionId = academicConfig.use_session ? searchParams.get('session_id') : null;
    const semesterId = academicConfig.use_semester ? searchParams.get('semester_id') : null;
    const sectionId = academicConfig.use_section ? searchParams.get('section_id') : null;

    let sql = `
      SELECT wta.*,
             t.name AS teacher_name,
             t.email AS teacher_email,
             COALESCE(t.phone, t.number) AS teacher_phone,
             t.photo_url AS teacher_photo,
             des.title AS designation_title,
             d.name AS department_name,
             c.name AS class_name,
             c.code AS class_code,
             sec.name AS section_name,
             ses.name AS session_name,
             sem.name AS semester_name,
             sem.code AS semester_code
      FROM website_teacher_academics wta
      JOIN website_teachers t ON t.id = wta.teacher_id AND t.website_id = wta.website_id
      LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
      LEFT JOIN website_departments d ON d.id = wta.department_id AND d.website_id = wta.website_id
      LEFT JOIN website_classes c ON c.id = wta.class_id AND c.website_id = wta.website_id
      LEFT JOIN website_sections sec ON sec.id = wta.section_id AND sec.website_id = wta.website_id
      LEFT JOIN website_sessions ses ON ses.id = wta.session_id AND ses.website_id = wta.website_id
      LEFT JOIN website_semesters sem ON sem.id = wta.semester_id AND sem.website_id = wta.website_id
      WHERE wta.website_id = $1 AND wta.subject_id IS NULL
    `;
    const params: any[] = [websiteId];
    if (departmentId && departmentId !== 'all') {
      params.push(departmentId);
      sql += ` AND wta.department_id = $${params.length}`;
    }
    if (classId && classId !== 'all') {
      params.push(classId);
      sql += ` AND wta.class_id = $${params.length}`;
    }
    if (teacherId && teacherId !== 'all') {
      params.push(teacherId);
      sql += ` AND wta.teacher_id = $${params.length}`;
    }
    if (sessionId && sessionId !== 'all') {
      params.push(sessionId);
      sql += ` AND wta.session_id = $${params.length}`;
    }
    if (semesterId && semesterId !== 'all') {
      params.push(semesterId);
      sql += ` AND wta.semester_id = $${params.length}`;
    }
    if (sectionId && sectionId !== 'all') {
      params.push(sectionId);
      sql += ` AND wta.section_id = $${params.length}`;
    }
    sql += ` ORDER BY wta.is_primary DESC, d.name ASC NULLS LAST, c.name ASC NULLS LAST, t.name ASC, wta.id DESC`;

    const [assignRes, teachersRes, departmentsRes, classesRes, sectionsRes, sessionsRes, semestersRes] = await Promise.all([
      queryDb(sql, params),
      queryDb(`
        SELECT t.id, t.name, t.email, COALESCE(t.phone, t.number) AS number, t.is_active, des.title AS designation_title
        FROM website_teachers t
        LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
        WHERE t.website_id = $1 AND t.is_active = TRUE
        ORDER BY t.name ASC
      `, [websiteId]),
      academicConfig.use_department
        ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      academicConfig.use_class
        ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      academicConfig.use_section
        ? queryDb(`SELECT id, name, capacity, room_number FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      academicConfig.use_session
        ? queryDb(`SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      academicConfig.use_semester
        ? queryDb(`SELECT id, name, code, order_no, status FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [websiteId])
        : Promise.resolve({ rows: [] }),
    ]);

    return NextResponse.json({
      success: true,
      assignments: assignRes.rows,
      available_teachers: teachersRes.rows,
      available_departments: departmentsRes.rows,
      available_classes: classesRes.rows,
      available_sections: sectionsRes.rows,
      available_sessions: sessionsRes.rows,
      available_semesters: semestersRes.rows,
      academicConfig,
      permissions: getAdminModuleActionPermissions(auth, CLASS_TEACHER_MODULES),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const config = await getWebsiteAcademicConfig(auth.website);
    const body = await request.json().catch(() => ({}));
    const teacherId = parseNullableId(body.teacher_id);
    const departmentId = config.use_department ? parseNullableId(body.department_id) : null;
    const classId = config.use_class ? parseNullableId(body.class_id) : null;
    const sectionId = config.use_section ? parseNullableId(body.section_id) : null;
    const sessionId = config.use_session ? parseNullableId(body.session_id) : null;
    const semesterId = config.use_semester ? parseNullableId(body.semester_id) : null;
    const role = String(body.role || 'Class Teacher').trim();
    const isPrimary = body.is_primary === undefined ? true : Boolean(body.is_primary);
    const remarks = body.remarks ? String(body.remarks).trim() : null;

    if (!teacherId) {
      return NextResponse.json({ success: false, error: 'Please select a teacher.' }, { status: 400 });
    }
    if (config.use_department && config.require_department && !departmentId) {
      return NextResponse.json({ success: false, error: `${config.labels?.department || 'Department'} is required.` }, { status: 400 });
    }
    if (config.use_class && config.require_class && !classId) {
      return NextResponse.json({ success: false, error: `${config.labels?.class || 'Class'} is required.` }, { status: 400 });
    }
    if (config.use_section && config.require_section && !sectionId) {
      return NextResponse.json({ success: false, error: `${config.labels?.section || 'Section'} is required.` }, { status: 400 });
    }
    if (config.use_session && config.require_session && !sessionId) {
      return NextResponse.json({ success: false, error: `${config.labels?.session || 'Academic Year'} is required.` }, { status: 400 });
    }
    if (config.use_semester && config.require_semester && !semesterId) {
      return NextResponse.json({ success: false, error: `${config.labels?.semester || 'Semester'} is required.` }, { status: 400 });
    }
    if (!departmentId && !classId && !sectionId && !sessionId && !semesterId) {
      return NextResponse.json({ success: false, error: 'Please select at least one academic scope.' }, { status: 400 });
    }

    const [teacherRes, deptRes, classRes, secRes, sessRes, semRes] = await Promise.all([
      queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [teacherId, websiteId]),
      departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rows: [1] }),
      classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rows: [1] }),
      sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rows: [1] }),
      sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [sessionId, websiteId]) : Promise.resolve({ rows: [1] }),
      semesterId ? queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2`, [semesterId, websiteId]) : Promise.resolve({ rows: [1] }),
    ]);
    if (teacherRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Selected teacher does not exist.' }, { status: 404 });
    }
    if (deptRes.rows.length === 0 || classRes.rows.length === 0 || secRes.rows.length === 0 || sessRes.rows.length === 0 || semRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'One or more selected academic scopes were not found in this institution.' }, { status: 400 });
    }

    const dupCheck = await queryDb(`
      SELECT id FROM website_teacher_academics
      WHERE website_id = $1
        AND teacher_id = $2
        AND COALESCE(department_id, 0) = $3
        AND COALESCE(session_id, 0) = $4
        AND COALESCE(semester_id, 0) = $5
        AND COALESCE(class_id, 0) = $6
        AND COALESCE(section_id, 0) = $7
        AND subject_id IS NULL
      LIMIT 1
    `, [websiteId, teacherId, departmentId || 0, sessionId || 0, semesterId || 0, classId || 0, sectionId || 0]);

    let savedId: any;
    if (dupCheck.rows.length > 0) {
      const upd = await queryDb(`
        UPDATE website_teacher_academics
        SET role = $1, is_primary = $2, remarks = $3, updated_at = CURRENT_TIMESTAMP
        WHERE id = $4 AND website_id = $5
        RETURNING id
      `, [role, isPrimary, remarks, dupCheck.rows[0].id, websiteId]);
      savedId = upd.rows[0].id;
    } else {
      const ins = await queryDb(`
        INSERT INTO website_teacher_academics (website_id, department_id, session_id, semester_id, class_id, section_id, teacher_id, role, is_primary, remarks)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id
      `, [websiteId, departmentId, sessionId, semesterId, classId, sectionId, teacherId, role, isPrimary, remarks]);
      savedId = ins.rows[0].id;
    }

    const enriched = await queryDb(`
      SELECT wta.*,
             t.name AS teacher_name,
             t.email AS teacher_email,
             t.number AS teacher_phone,
             des.title AS designation_title,
             d.name AS department_name,
             c.name AS class_name,
             c.code AS class_code,
             sec.name AS section_name,
             ses.name AS session_name,
             sem.name AS semester_name
      FROM website_teacher_academics wta
      JOIN website_teachers t ON t.id = wta.teacher_id AND t.website_id = wta.website_id
      LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
      LEFT JOIN website_departments d ON d.id = wta.department_id AND d.website_id = wta.website_id
      LEFT JOIN website_classes c ON c.id = wta.class_id AND c.website_id = wta.website_id
      LEFT JOIN website_sections sec ON sec.id = wta.section_id AND sec.website_id = wta.website_id
      LEFT JOIN website_sessions ses ON ses.id = wta.session_id AND ses.website_id = wta.website_id
      LEFT JOIN website_semesters sem ON sem.id = wta.semester_id AND sem.website_id = wta.website_id
      WHERE wta.id = $1 AND wta.website_id = $2
    `, [savedId, websiteId]);

    return NextResponse.json({
      success: true,
      assignment: enriched.rows[0],
      message: 'Class teacher assigned successfully.',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const config = await getWebsiteAcademicConfig(auth.website);
    const body = await request.json().catch(() => ({}));
    const id = parseNullableId(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Assignment ID is required.' }, { status: 400 });
    }
    const existingRes = await queryDb(`SELECT * FROM website_teacher_academics WHERE id = $1 AND website_id = $2`, [id, websiteId]);
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Assignment not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];
    const nextTeacherId = body.teacher_id !== undefined ? parseNullableId(body.teacher_id) : existing.teacher_id;
    const nextDeptId = config.use_department ? (body.department_id !== undefined ? parseNullableId(body.department_id) : existing.department_id) : null;
    const nextClassId = config.use_class ? (body.class_id !== undefined ? parseNullableId(body.class_id) : existing.class_id) : null;
    const nextSectionId = config.use_section ? (body.section_id !== undefined ? parseNullableId(body.section_id) : existing.section_id) : null;
    const nextSessionId = config.use_session ? (body.session_id !== undefined ? parseNullableId(body.session_id) : existing.session_id) : null;
    const nextSemesterId = config.use_semester ? (body.semester_id !== undefined ? parseNullableId(body.semester_id) : existing.semester_id) : null;

    if (!nextTeacherId) {
      return NextResponse.json({ success: false, error: 'Teacher is required.' }, { status: 400 });
    }
    if (config.use_department && config.require_department && !nextDeptId) {
      return NextResponse.json({ success: false, error: `${config.labels?.department || 'Department'} is required.` }, { status: 400 });
    }
    if (config.use_class && config.require_class && !nextClassId) {
      return NextResponse.json({ success: false, error: `${config.labels?.class || 'Class'} is required.` }, { status: 400 });
    }
    if (config.use_section && config.require_section && !nextSectionId) {
      return NextResponse.json({ success: false, error: `${config.labels?.section || 'Section'} is required.` }, { status: 400 });
    }
    if (config.use_session && config.require_session && !nextSessionId) {
      return NextResponse.json({ success: false, error: `${config.labels?.session || 'Academic Year'} is required.` }, { status: 400 });
    }
    if (config.use_semester && config.require_semester && !nextSemesterId) {
      return NextResponse.json({ success: false, error: `${config.labels?.semester || 'Semester'} is required.` }, { status: 400 });
    }
    if (!nextDeptId && !nextClassId && !nextSectionId && !nextSessionId && !nextSemesterId && !existing.subject_id) {
      return NextResponse.json({ success: false, error: 'At least one academic scope must remain selected.' }, { status: 400 });
    }

    const [teacherRes, deptRes, classRes, secRes, sessRes, semRes] = await Promise.all([
      queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [nextTeacherId, websiteId]),
      nextDeptId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [nextDeptId, websiteId]) : Promise.resolve({ rows: [1] }),
      nextClassId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [nextClassId, websiteId]) : Promise.resolve({ rows: [1] }),
      nextSectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [nextSectionId, websiteId]) : Promise.resolve({ rows: [1] }),
      nextSessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [nextSessionId, websiteId]) : Promise.resolve({ rows: [1] }),
      nextSemesterId ? queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2`, [nextSemesterId, websiteId]) : Promise.resolve({ rows: [1] }),
    ]);
    if (teacherRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Selected teacher does not exist.' }, { status: 404 });
    }
    if (deptRes.rows.length === 0 || classRes.rows.length === 0 || secRes.rows.length === 0 || sessRes.rows.length === 0 || semRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'One or more selected academic scopes were not found in this institution.' }, { status: 400 });
    }

    await queryDb(`
      UPDATE website_teacher_academics
      SET teacher_id = $1,
          department_id = $2,
          class_id = $3,
          section_id = $4,
          session_id = $5,
          semester_id = $6,
          role = $7,
          is_primary = $8,
          remarks = $9,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $10 AND website_id = $11
    `, [
      nextTeacherId,
      nextDeptId,
      nextClassId,
      nextSectionId,
      nextSessionId,
      nextSemesterId,
      body.role !== undefined ? String(body.role || 'Class Teacher').trim() : existing.role,
      body.is_primary !== undefined ? Boolean(body.is_primary) : existing.is_primary,
      body.remarks !== undefined ? (body.remarks ? String(body.remarks).trim() : null) : existing.remarks,
      id,
      websiteId,
    ]);

    return NextResponse.json({
      success: true,
      message: 'Class teacher assignment updated successfully.',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyAdminAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { searchParams } = new URL(request.url);
    const id = parseNullableId(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ success: false, error: 'Assignment ID is required.' }, { status: 400 });
    }
    const delRes = await queryDb(`DELETE FROM website_teacher_academics WHERE id = $1 AND website_id = $2 RETURNING id`, [id, auth.website.id]);
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Assignment not found.' }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      message: 'Class teacher assignment removed successfully.',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
