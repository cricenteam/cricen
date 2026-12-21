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
    const examId = searchParams.get('exam_id') ? Number(searchParams.get('exam_id')) : null;
    const search = (searchParams.get('search') || '').trim();

    if (examId && Number.isFinite(examId) && examId > 0) {
      const checkExam = await queryDb(
        `SELECT id, ${scopeCol} FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [examId, website.id]
      );
      if (checkExam.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
      }
      if (!scope.primaryScopeIds.includes(Number(checkExam.rows[0][scopeCol] || 0))) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Exam results belong to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }
    }

    const params: any[] = [website.id, resolved.scopeIds];
    let examClause = '';
    if (examId && Number.isFinite(examId) && examId > 0) {
      params.push(examId);
      examClause = ` AND t.exam_id = $${params.length}`;
    }

    let searchClause = '';
    if (search) {
      params.push(`%${search}%`);
      searchClause = ` AND (
        ws.registration_no ILIKE $${params.length}
        OR COALESCE(ws.roll_no, '') ILIKE $${params.length}
        OR COALESCE(si.name, '') ILIKE $${params.length}
        OR COALESCE(we.name, '') ILIKE $${params.length}
      )`;
    }

    const [examsRes, resultsRes, markSheetsRes] = await Promise.all([
      queryDb(
        `SELECT id, name, term, status, start_date
         FROM website_exams
         WHERE website_id = $1 AND ${scopeCol} = ANY($2::bigint[])
         ORDER BY start_date DESC, id DESC`,
        [website.id, resolved.scopeIds]
      ),
      queryDb(
        `SELECT t.id, t.exam_id, t.student_id, t.total_subjects, t.total_marks, t.obtained_marks,
                t.average_marks, t.percentage, t.gpa, t.grade_name, t.merit_rank, t.result_status,
                t.is_published, t.published_at,
                we.name AS exam_name, we.term AS exam_term,
                ws.registration_no, ws.roll_no,
                COALESCE(si.name, ws.registration_no) AS student_name
         FROM website_student_exam_results t
         JOIN website_students ws ON ws.id = t.student_id AND ws.website_id = t.website_id
         LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
         LEFT JOIN website_exams we ON we.id = t.exam_id AND we.website_id = t.website_id
         WHERE t.website_id = $1
           AND COALESCE(t.${scopeCol}, ws.${scopeCol}) = ANY($2::bigint[])
           ${examClause} ${searchClause}
         ORDER BY t.exam_id DESC, t.merit_rank ASC NULLS LAST, t.gpa DESC
         LIMIT 250`,
        params
      ),
      queryDb(
        `SELECT t.id, t.exam_id, t.student_id, t.subjects_marks, t.total_subjects, t.total_full_marks,
                t.total_obtained_marks, t.percentage, t.total_gpa, t.total_grade, t.position,
                t.result_status, t.is_published, t.processed_at,
                we.name AS exam_name, we.term AS exam_term,
                ws.registration_no, ws.roll_no,
                COALESCE(si.name, ws.registration_no) AS student_name
         FROM website_exam_mark_sheet t
         JOIN website_students ws ON ws.id = t.student_id AND ws.website_id = t.website_id
         LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
         LEFT JOIN website_exams we ON we.id = t.exam_id AND we.website_id = t.website_id
         WHERE t.website_id = $1
           AND COALESCE(t.${scopeCol}, ws.${scopeCol}) = ANY($2::bigint[])
           ${examClause} ${searchClause}
         ORDER BY t.exam_id DESC, t.position ASC NULLS LAST, t.total_gpa DESC
         LIMIT 250`,
        params
      ),
    ]);

    return NextResponse.json({
      success: true,
      scope,
      exams: examsRes.rows || [],
      results: resultsRes.rows || [],
      markSheets: markSheetsRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head results and mark sheets.' },
      { status: 500 }
    );
  }
}
