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
    const classroomId = searchParams.get('classroom_id') ? Number(searchParams.get('classroom_id')) : null;
    const search = (searchParams.get('search') || '').trim();

    if (classroomId && Number.isFinite(classroomId) && classroomId > 0) {
      const clsRes = await queryDb(
        `SELECT wc.*,
                subj.name AS subject_name,
                subj.code AS subject_code,
                dept.name AS department_name,
                ses.name AS session_name,
                cls.name AS class_name,
                sec.name AS section_name,
                sem.name AS semester_name
         FROM website_classrooms wc
         LEFT JOIN website_subjects subj ON subj.id = wc.subject_id AND subj.website_id = wc.website_id
         LEFT JOIN website_departments dept ON dept.id = wc.department_id AND dept.website_id = wc.website_id
         LEFT JOIN website_sessions ses ON ses.id = wc.session_id AND ses.website_id = wc.website_id
         LEFT JOIN website_classes cls ON cls.id = wc.class_id AND cls.website_id = wc.website_id
         LEFT JOIN website_sections sec ON sec.id = wc.section_id AND sec.website_id = wc.website_id
         LEFT JOIN website_semesters sem ON sem.id = wc.semester_id AND sem.website_id = wc.website_id
         WHERE wc.id = $1 AND wc.website_id = $2
         LIMIT 1`,
        [classroomId, website.id]
      );
      if (clsRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Classroom not found.' }, { status: 404 });
      }
      const clsRow = clsRes.rows[0];
      const clsPrimaryId = Number(clsRow[scopeCol] || 0);
      if (!scope.primaryScopeIds.includes(clsPrimaryId)) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Classroom belongs to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }

      const [topicsRes, lecturesRes, notesRes, assignmentsRes] = await Promise.all([
        queryDb(
          `SELECT id, title, topic_order, content, links, pdf_url, created_at
           FROM website_classroom_topics
           WHERE website_id = $1 AND classroom_id = $2
           ORDER BY topic_order ASC, id ASC`,
          [website.id, classroomId]
        ).catch(() => ({ rows: [] })),
        queryDb(
          `SELECT id, title, description, pdf_url, links, created_at
           FROM website_classroom_lectures
           WHERE website_id = $1 AND classroom_id = $2
           ORDER BY id DESC`,
          [website.id, classroomId]
        ).catch(() => ({ rows: [] })),
        queryDb(
          `SELECT id, title, description, pdf_url AS file_url, links, created_at
           FROM website_classroom_notes
           WHERE website_id = $1 AND classroom_id = $2
           ORDER BY id DESC`,
          [website.id, classroomId]
        ).catch(() => ({ rows: [] })),
        queryDb(
          `SELECT id, topic_name AS title, description, submission_date AS due_date, pdf_url, links, created_at
           FROM website_classroom_assignments
           WHERE website_id = $1 AND classroom_id = $2
           ORDER BY id DESC`,
          [website.id, classroomId]
        ).catch(() => ({ rows: [] })),
      ]);

      return NextResponse.json({
        success: true,
        scope,
        classroom: clsRow,
        topics: topicsRes.rows || [],
        lectures: lecturesRes.rows || [],
        notes: notesRes.rows || [],
        assignments: assignmentsRes.rows || [],
      });
    }

    const params: any[] = [website.id, resolved.scopeIds];
    let sql = `
      SELECT wc.id,
             wc.name,
             wc.room_number,
             wc.description,
             wc.is_active,
             wc.academic_subject_id,
             wc.subject_id,
             wc.department_id,
             wc.session_id,
             wc.class_id,
             wc.section_id,
             wc.semester_id,
             wc.created_at,
             subj.name AS subject_name,
             subj.code AS subject_code,
             dept.name AS department_name,
             ses.name AS session_name,
             cls.name AS class_name,
             sec.name AS section_name,
             sem.name AS semester_name,
             (SELECT COUNT(*)::int FROM website_classroom_topics t WHERE t.classroom_id = wc.id AND t.website_id = wc.website_id) AS topics_count,
             (SELECT COUNT(*)::int FROM website_classroom_lectures l WHERE l.classroom_id = wc.id AND l.website_id = wc.website_id) AS lectures_count,
             (SELECT COUNT(*)::int FROM website_classroom_notes n WHERE n.classroom_id = wc.id AND n.website_id = wc.website_id) AS notes_count,
             (SELECT COUNT(*)::int FROM website_classroom_assignments a WHERE a.classroom_id = wc.id AND a.website_id = wc.website_id) AS assignments_count
      FROM website_classrooms wc
      LEFT JOIN website_subjects subj ON subj.id = wc.subject_id AND subj.website_id = wc.website_id
      LEFT JOIN website_departments dept ON dept.id = wc.department_id AND dept.website_id = wc.website_id
      LEFT JOIN website_sessions ses ON ses.id = wc.session_id AND ses.website_id = wc.website_id
      LEFT JOIN website_classes cls ON cls.id = wc.class_id AND cls.website_id = wc.website_id
      LEFT JOIN website_sections sec ON sec.id = wc.section_id AND sec.website_id = wc.website_id
      LEFT JOIN website_semesters sem ON sem.id = wc.semester_id AND sem.website_id = wc.website_id
      WHERE wc.website_id = $1
        AND wc.${scopeCol} = ANY($2::bigint[])
    `;

    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (
        wc.name ILIKE $${params.length}
        OR COALESCE(subj.name, '') ILIKE $${params.length}
        OR COALESCE(wc.room_number, '') ILIKE $${params.length}
      )`;
    }

    sql += ` ORDER BY wc.id DESC`;
    const listRes = await queryDb(sql, params);

    return NextResponse.json({
      success: true,
      scope,
      classrooms: listRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head classrooms.' },
      { status: 500 }
    );
  }
}
