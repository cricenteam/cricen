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
      const examRes = await queryDb(
        `SELECT we.*,
                dept.name AS department_name,
                ses.name AS session_name,
                cls.name AS class_name,
                sec.name AS section_name,
                sem.name AS semester_name
         FROM website_exams we
         LEFT JOIN website_departments dept ON dept.id = we.department_id AND dept.website_id = we.website_id
         LEFT JOIN website_sessions ses ON ses.id = we.session_id AND ses.website_id = we.website_id
         LEFT JOIN website_classes cls ON cls.id = we.class_id AND cls.website_id = we.website_id
         LEFT JOIN website_sections sec ON sec.id = we.section_id AND sec.website_id = we.website_id
         LEFT JOIN website_semesters sem ON sem.id = we.semester_id AND sem.website_id = we.website_id
         WHERE we.id = $1 AND we.website_id = $2
         LIMIT 1`,
        [examId, website.id]
      );
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
      }
      const exam = examRes.rows[0];
      if (!scope.primaryScopeIds.includes(Number(exam[scopeCol] || 0))) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Exam belongs to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }

      const [subjectsRes, routinesRes] = await Promise.all([
        queryDb(
          `SELECT wes.id, wes.academic_subject_id, wes.subject_id, wes.full_marks, wes.pass_marks, wes.is_optional,
                  subj.name AS subject_name, subj.code AS subject_code
           FROM website_exam_subjects wes
           JOIN website_subjects subj ON subj.id = wes.subject_id AND subj.website_id = wes.website_id
           WHERE wes.website_id = $1 AND wes.exam_id = $2
           ORDER BY subj.name ASC`,
          [website.id, examId]
        ).catch(() => ({ rows: [] })),
        queryDb(
          `SELECT wer.id, wer.exam_date, wer.start_time, wer.end_time, wer.room_number, wer.full_marks, wer.pass_marks,
                  subj.name AS subject_name, subj.code AS subject_code
           FROM website_exam_routines wer
           JOIN website_subjects subj ON subj.id = wer.subject_id AND subj.website_id = wer.website_id
           WHERE wer.website_id = $1 AND wer.exam_id = $2
           ORDER BY wer.exam_date ASC, wer.start_time ASC`,
          [website.id, examId]
        ).catch(() => ({ rows: [] })),
      ]);

      return NextResponse.json({
        success: true,
        scope,
        exam,
        subjects: subjectsRes.rows || [],
        routines: routinesRes.rows || [],
      });
    }

    const params: any[] = [website.id, resolved.scopeIds];
    let sql = `
      SELECT we.id, we.name, we.term, we.exam_category, we.exam_type,
             we.start_date, we.end_date, we.status, we.is_published,
             we.department_id, we.session_id, we.class_id, we.section_id, we.semester_id,
             dept.name AS department_name,
             ses.name AS session_name,
             cls.name AS class_name,
             sec.name AS section_name,
             sem.name AS semester_name,
             (SELECT COUNT(*)::int FROM website_exam_subjects wes WHERE wes.exam_id = we.id AND wes.website_id = we.website_id) AS subjects_count,
             (SELECT COUNT(*)::int FROM website_exam_candidates wec WHERE wec.exam_id = we.id AND wec.website_id = we.website_id) AS candidates_count
      FROM website_exams we
      LEFT JOIN website_departments dept ON dept.id = we.department_id AND dept.website_id = we.website_id
      LEFT JOIN website_sessions ses ON ses.id = we.session_id AND ses.website_id = we.website_id
      LEFT JOIN website_classes cls ON cls.id = we.class_id AND cls.website_id = we.website_id
      LEFT JOIN website_sections sec ON sec.id = we.section_id AND sec.website_id = we.website_id
      LEFT JOIN website_semesters sem ON sem.id = we.semester_id AND sem.website_id = we.website_id
      WHERE we.website_id = $1
        AND we.${scopeCol} = ANY($2::bigint[])
    `;
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (we.name ILIKE $${params.length} OR we.term ILIKE $${params.length})`;
    }
    sql += ` ORDER BY we.start_date DESC, we.id DESC`;

    const examsRes = await queryDb(sql, params);
    return NextResponse.json({
      success: true,
      scope,
      exams: examsRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head exams.' },
      { status: 500 }
    );
  }
}
