import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  requireAcademicHeadScope,
  resolveAuthorizedScopeIds,
} from 'src/lib/academic/academicHeadScope';

export async function GET(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const { searchParams } = new URL(request.url);
    const reqScopeId = searchParams.get(scope.scopeColumn) || searchParams.get('scope_id');
    const resolved = resolveAuthorizedScopeIds(scope, reqScopeId);
    if (!resolved.ok) {
      return NextResponse.json({ success: false, error: resolved.error }, { status: resolved.status });
    }

    const scopeCol = scope.scopeColumn;
    const studentId = searchParams.get('student_id') ? Number(searchParams.get('student_id')) : null;
    const search = (searchParams.get('search') || '').trim();
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '100', 10)));

    if (studentId && Number.isFinite(studentId) && studentId > 0) {
      const stuRes = await queryDb(
        `SELECT ws.*,
                si.student_unique_id,
                COALESCE(si.name, si.data->>'name') AS name,
                COALESCE(si.email, si.data->>'email') AS email,
                COALESCE(si.phone, si.number, si.data->>'phone') AS phone,
                si.gender,
                si.blood_group,
                si.date_of_birth,
                si.religion,
                si.admission_date,
                COALESCE(si.is_active, FALSE) AS is_active,
                COALESCE(si.is_registered, FALSE) AS is_registered,
                si.verification_status,
                si.data AS info_data,
                sg.data AS guardian_data,
                sa.data AS address_data,
                dept.name AS department_name,
                ses.name AS session_name,
                cls.name AS class_name,
                sec.name AS section_name,
                sem.name AS semester_name
         FROM website_students ws
         LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
         LEFT JOIN website_student_guardians sg ON sg.student_id = ws.id AND sg.website_id = ws.website_id
         LEFT JOIN website_student_addresses sa ON sa.student_id = ws.id AND sa.website_id = ws.website_id
         LEFT JOIN website_departments dept ON dept.id = ws.department_id AND dept.website_id = ws.website_id
         LEFT JOIN website_sessions ses ON ses.id = ws.session_id AND ses.website_id = ws.website_id
         LEFT JOIN website_classes cls ON cls.id = ws.class_id AND cls.website_id = ws.website_id
         LEFT JOIN website_sections sec ON sec.id = ws.section_id AND sec.website_id = ws.website_id
         LEFT JOIN website_semesters sem ON sem.id = ws.semester_id AND sem.website_id = ws.website_id
         WHERE ws.id = $1 AND ws.website_id = $2
         LIMIT 1`,
        [studentId, website.id]
      );
      if (stuRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
      }
      const student = stuRes.rows[0];
      if (!scope.primaryScopeIds.includes(Number(student[scopeCol] || 0))) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Student belongs to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }
      return NextResponse.json({ success: true, scope, student });
    }

    const params: any[] = [website.id, resolved.scopeIds];
    let sql = `
      SELECT ws.id,
             ws.registration_no,
             ws.roll_no,
             ws.student_type,
             ws.is_completed,
             ws.admission_fee_required,
             ws.admission_fee_amount,
             ws.admission_fee_paid,
             ws.department_id,
             ws.session_id,
             ws.class_id,
             ws.section_id,
             ws.semester_id,
             ws.created_at,
             si.student_unique_id,
             COALESCE(si.name, si.data->>'name', ws.registration_no) AS name,
             COALESCE(si.email, si.data->>'email') AS email,
             COALESCE(si.phone, si.number, si.data->>'phone') AS phone,
             si.gender,
             si.blood_group,
             COALESCE(si.is_active, FALSE) AS is_active,
             COALESCE(si.is_registered, FALSE) AS is_registered,
             si.verification_status,
             dept.name AS department_name,
             ses.name AS session_name,
             cls.name AS class_name,
             sec.name AS section_name,
             sem.name AS semester_name
      FROM website_students ws
      LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
      LEFT JOIN website_departments dept ON dept.id = ws.department_id AND dept.website_id = ws.website_id
      LEFT JOIN website_sessions ses ON ses.id = ws.session_id AND ses.website_id = ws.website_id
      LEFT JOIN website_classes cls ON cls.id = ws.class_id AND cls.website_id = ws.website_id
      LEFT JOIN website_sections sec ON sec.id = ws.section_id AND sec.website_id = ws.website_id
      LEFT JOIN website_semesters sem ON sem.id = ws.semester_id AND sem.website_id = ws.website_id
      WHERE ws.website_id = $1
        AND ws.${scopeCol} = ANY($2::bigint[])
    `;

    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (
        ws.registration_no ILIKE $${params.length}
        OR COALESCE(ws.roll_no, '') ILIKE $${params.length}
        OR COALESCE(si.name, '') ILIKE $${params.length}
        OR COALESCE(si.email, '') ILIKE $${params.length}
        OR COALESCE(si.phone, si.number, '') ILIKE $${params.length}
      )`;
    }

    params.push(limit);
    sql += ` ORDER BY ws.id DESC LIMIT $${params.length}`;

    const studentsRes = await queryDb(sql, params);

    return NextResponse.json({
      success: true,
      scope,
      students: studentsRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head students.' },
      { status: 500 }
    );
  }
}
