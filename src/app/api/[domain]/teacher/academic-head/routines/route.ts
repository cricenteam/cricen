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

    const dayId = searchParams.get('day_id') ? Number(searchParams.get('day_id')) : null;
    const search = (searchParams.get('search') || '').trim();
    const scopeCol = scope.scopeColumn;

    const params: any[] = [website.id, resolved.scopeIds];
    let sql = `
      SELECT wr.id,
             wr.academic_subject_id,
             wr.day_id,
             wr.period_id,
             wr.teacher_id,
             wr.room_number,
             wd.name AS day_name,
             wd.day_order,
             wp.name AS period_name,
             wp.start_time,
             wp.end_time,
             wp.is_break,
             was.subject_id,
             was.department_id,
             was.session_id,
             was.class_id,
             was.section_id,
             was.semester_id,
             subj.name AS subject_name,
             subj.code AS subject_code,
             t.name AS teacher_name,
             t.email AS teacher_email,
             dept.name AS department_name,
             ses.name AS session_name,
             cls.name AS class_name,
             sec.name AS section_name,
             sem.name AS semester_name
      FROM website_routines wr
      JOIN website_academic_subject was
        ON was.id = wr.academic_subject_id AND was.website_id = wr.website_id
      LEFT JOIN website_days wd ON wd.id = wr.day_id AND wd.website_id = wr.website_id
      LEFT JOIN website_periods wp ON wp.id = wr.period_id AND wp.website_id = wr.website_id
      LEFT JOIN website_subjects subj ON subj.id = was.subject_id AND subj.website_id = was.website_id
      LEFT JOIN website_teachers t ON t.id = wr.teacher_id AND t.website_id = wr.website_id
      LEFT JOIN website_departments dept ON dept.id = was.department_id AND dept.website_id = was.website_id
      LEFT JOIN website_sessions ses ON ses.id = was.session_id AND ses.website_id = was.website_id
      LEFT JOIN website_classes cls ON cls.id = was.class_id AND cls.website_id = was.website_id
      LEFT JOIN website_sections sec ON sec.id = was.section_id AND sec.website_id = was.website_id
      LEFT JOIN website_semesters sem ON sem.id = was.semester_id AND sem.website_id = was.website_id
      WHERE wr.website_id = $1
        AND was.${scopeCol} = ANY($2::bigint[])
    `;

    if (dayId && Number.isFinite(dayId) && dayId > 0) {
      params.push(dayId);
      sql += ` AND wr.day_id = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (
        COALESCE(subj.name, '') ILIKE $${params.length}
        OR COALESCE(t.name, '') ILIKE $${params.length}
        OR COALESCE(wr.room_number, '') ILIKE $${params.length}
      )`;
    }

    sql += ` ORDER BY wd.day_order ASC NULLS LAST, wp.start_time ASC NULLS LAST, wr.id ASC`;

    const [routinesRes, daysRes] = await Promise.all([
      queryDb(sql, params),
      queryDb(
        `SELECT id, name, day_order FROM website_days WHERE website_id = $1 ORDER BY day_order ASC, id ASC`,
        [website.id]
      ).catch(() => ({ rows: [] })),
    ]);

    return NextResponse.json({
      success: true,
      scope,
      routines: routinesRes.rows || [],
      days: daysRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head class routines.' },
      { status: 500 }
    );
  }
}
