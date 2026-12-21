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
    const admissionId = searchParams.get('admission_id') ? Number(searchParams.get('admission_id')) : null;
    const search = (searchParams.get('search') || '').trim();

    if (admissionId && Number.isFinite(admissionId) && admissionId > 0) {
      const admRes = await queryDb(
        `SELECT wa.*,
                dept.name AS department_name,
                ses.name AS session_name,
                cls.name AS class_name,
                sem.name AS semester_name
         FROM website_admissions wa
         LEFT JOIN website_departments dept ON dept.id = wa.department_id AND dept.website_id = wa.website_id
         LEFT JOIN website_sessions ses ON ses.id = wa.session_id AND ses.website_id = wa.website_id
         LEFT JOIN website_classes cls ON cls.id = wa.class_id AND cls.website_id = wa.website_id
         LEFT JOIN website_semesters sem ON sem.id = wa.semester_id AND sem.website_id = wa.website_id
         WHERE wa.id = $1 AND wa.website_id = $2
         LIMIT 1`,
        [admissionId, website.id]
      );
      if (admRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
      }
      const circular = admRes.rows[0];
      if (scopeCol !== 'section_id' && !scope.primaryScopeIds.includes(Number(circular[scopeCol] || 0))) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Admission circular belongs to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }

      const [applicantsRes, resultsRes] = await Promise.all([
        queryDb(
          `SELECT id, application_no, exam_roll, COALESCE(applicant_name, name) AS applicant_name,
                  email, phone, gender, status, score, merit_position, enrolled_student_id, created_at
           FROM website_admission_applicants
           WHERE website_id = $1 AND admission_id = $2
           ORDER BY merit_position ASC NULLS LAST, score DESC NULLS LAST, id DESC
           LIMIT 300`,
          [website.id, admissionId]
        ).catch(() => ({ rows: [] })),
        queryDb(
          `SELECT id, applicant_id, roll_no, applicant_name, merit_position, score, selection_status, is_published, published_at
           FROM website_admission_results
           WHERE website_id = $1 AND admission_id = $2
           ORDER BY merit_position ASC NULLS LAST, score DESC NULLS LAST, id ASC
           LIMIT 300`,
          [website.id, admissionId]
        ).catch(() => ({ rows: [] })),
      ]);

      return NextResponse.json({
        success: true,
        scope,
        circular,
        applicants: applicantsRes.rows || [],
        results: resultsRes.rows || [],
      });
    }

    // Notice website_admissions has department_id, session_id, class_id, semester_id (no section_id)
    const params: any[] = [website.id];
    let scopeFilterSql = '';
    if (scopeCol !== 'section_id') {
      params.push(resolved.scopeIds);
      scopeFilterSql = `AND wa.${scopeCol} = ANY($${params.length}::bigint[])`;
    } else {
      // Section-primary institutions match circulars linked to students or none if un-scoped
      params.push(resolved.scopeIds);
      scopeFilterSql = `AND EXISTS (
        SELECT 1 FROM website_admission_applicants waa
        JOIN website_students ws ON ws.id = waa.enrolled_student_id AND ws.website_id = waa.website_id
        WHERE waa.admission_id = wa.id AND ws.section_id = ANY($${params.length}::bigint[])
      )`;
    }

    let searchSql = '';
    if (search) {
      params.push(`%${search}%`);
      searchSql = `AND wa.title ILIKE $${params.length}`;
    }

    const circularsRes = await queryDb(
      `SELECT wa.id, wa.title, wa.status, wa.selection_method, wa.capacity,
              wa.start_date, wa.end_date, wa.exam_date, wa.result_date, wa.is_result_published,
              wa.department_id, wa.session_id, wa.class_id, wa.semester_id,
              dept.name AS department_name,
              ses.name AS session_name,
              cls.name AS class_name,
              sem.name AS semester_name,
              (SELECT COUNT(*)::int FROM website_admission_applicants waa WHERE waa.admission_id = wa.id AND waa.website_id = wa.website_id) AS applicants_count,
              (SELECT COUNT(*)::int FROM website_admission_applicants waa WHERE waa.admission_id = wa.id AND waa.website_id = wa.website_id AND waa.status IN ('selected', 'accepted', 'enrolled')) AS selected_count
       FROM website_admissions wa
       LEFT JOIN website_departments dept ON dept.id = wa.department_id AND dept.website_id = wa.website_id
       LEFT JOIN website_sessions ses ON ses.id = wa.session_id AND ses.website_id = wa.website_id
       LEFT JOIN website_classes cls ON cls.id = wa.class_id AND cls.website_id = wa.website_id
       LEFT JOIN website_semesters sem ON sem.id = wa.semester_id AND sem.website_id = wa.website_id
       WHERE wa.website_id = $1 ${scopeFilterSql} ${searchSql}
       ORDER BY wa.id DESC`,
      params
    );

    return NextResponse.json({
      success: true,
      scope,
      circulars: circularsRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head admissions.' },
      { status: 500 }
    );
  }
}
