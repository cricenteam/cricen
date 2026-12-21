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
    const scopeIds = resolved.scopeIds;

    const [
      routinesRes,
      classroomsRes,
      studentsRes,
      admissionsRes,
      examsRes,
      resultsRes,
      paymentsRes,
    ] = await Promise.all([
      queryDb(
        `SELECT COUNT(*)::int AS cnt
         FROM website_routines wr
         JOIN website_academic_subject was ON was.id = wr.academic_subject_id AND was.website_id = wr.website_id
         WHERE wr.website_id = $1 AND was.${scopeCol} = ANY($2::bigint[])`,
        [website.id, scopeIds]
      ).catch(() => ({ rows: [{ cnt: 0 }] })),
      queryDb(
        `SELECT COUNT(*)::int AS cnt
         FROM website_classrooms
         WHERE website_id = $1 AND ${scopeCol} = ANY($2::bigint[])`,
        [website.id, scopeIds]
      ).catch(() => ({ rows: [{ cnt: 0 }] })),
      queryDb(
        `SELECT COUNT(*)::int AS cnt
         FROM website_students
         WHERE website_id = $1 AND ${scopeCol} = ANY($2::bigint[])`,
        [website.id, scopeIds]
      ).catch(() => ({ rows: [{ cnt: 0 }] })),
      queryDb(
        `SELECT COUNT(*)::int AS cnt
         FROM website_admissions
         WHERE website_id = $1 AND ${scopeCol} = ANY($2::bigint[])`,
        [website.id, scopeIds]
      ).catch(() => ({ rows: [{ cnt: 0 }] })),
      queryDb(
        `SELECT COUNT(*)::int AS cnt
         FROM website_exams
         WHERE website_id = $1 AND ${scopeCol} = ANY($2::bigint[])`,
        [website.id, scopeIds]
      ).catch(() => ({ rows: [{ cnt: 0 }] })),
      queryDb(
        `SELECT COUNT(*)::int AS cnt
         FROM website_exam_mark_sheet
         WHERE website_id = $1 AND ${scopeCol} = ANY($2::bigint[])`,
        [website.id, scopeIds]
      ).catch(() => ({ rows: [{ cnt: 0 }] })),
      queryDb(
        `SELECT COALESCE(SUM(efp.paid_amount), 0)::numeric AS paid_total,
                COUNT(*)::int AS cnt
         FROM website_education_fee_payments efp
         LEFT JOIN website_students ws ON ws.id = efp.student_id AND ws.website_id = efp.website_id
         WHERE efp.website_id = $1
           AND COALESCE(efp.${scopeCol}, ws.${scopeCol}) = ANY($2::bigint[])`,
        [website.id, scopeIds]
      ).catch(() => ({ rows: [{ paid_total: 0, cnt: 0 }] })),
    ]);

    return NextResponse.json({
      success: true,
      scope,
      counts: {
        routines: routinesRes.rows[0]?.cnt || 0,
        classrooms: classroomsRes.rows[0]?.cnt || 0,
        students: studentsRes.rows[0]?.cnt || 0,
        admissions: admissionsRes.rows[0]?.cnt || 0,
        exams: examsRes.rows[0]?.cnt || 0,
        results: resultsRes.rows[0]?.cnt || 0,
        feePayments: paymentsRes.rows[0]?.cnt || 0,
        paidEducationTotal: Number(paymentsRes.rows[0]?.paid_total || 0),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head overview.' },
      { status: 500 }
    );
  }
}
