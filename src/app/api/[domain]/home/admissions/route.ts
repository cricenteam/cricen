import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAdmissionsListCache } from 'src/lib/redis/redisClient';
import { buildHomeListResponse, parseHomeFilters } from 'src/lib/themes/homeApiUtils';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const parsed = parseHomeFilters(request, {
      defaultLimit: 12,
      defaultSort: 'desc',
      allowedOrderBy: {
        end_date: 'a.end_date',
        start_date: 'a.start_date',
        created_at: 'a.created_at',
        title: 'a.title',
        id: 'a.id',
      },
      defaultOrderByKey: 'created_at',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const cached = await fetchAdmissionsListCache(
      website.id,
      `public:admissions:${f.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        const conds: string[] = ['a.website_id = $1', 'a.is_published = TRUE'];

        if (f.id) {
          params.push(f.id);
          conds.push(`a.id = $${params.length}`);
        }
        if (f.status) {
          params.push(f.status);
          conds.push(`LOWER(a.status) = $${params.length}`);
        } else {
          conds.push(`a.status IN ('open', 'upcoming')`);
        }
        if (f.category) {
          params.push(f.category);
          conds.push(`LOWER(COALESCE(a.selection_method, '')) = LOWER($${params.length})`);
        }
        if (f.search) {
          params.push(`%${f.search}%`);
          conds.push(`(a.title ILIKE $${params.length} OR COALESCE(a.description, '') ILIKE $${params.length})`);
        }
        if (f.fromDate) {
          params.push(f.fromDate);
          conds.push(`a.start_date >= $${params.length}::date`);
        }
        if (f.toDate) {
          params.push(f.toDate);
          conds.push(`a.end_date <= $${params.length}::date`);
        }

        const whereSql = `
          FROM website_admissions a
          LEFT JOIN website_classes c ON c.id = a.class_id
          LEFT JOIN website_departments d ON d.id = a.department_id
          LEFT JOIN website_sessions s ON s.id = a.session_id
          LEFT JOIN website_semesters sem ON sem.id = a.semester_id
          LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
          LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
          WHERE ${conds.join(' AND ')}
        `;

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, f.limit, f.offset];
        const res = await queryDb(
          `SELECT a.id, a.website_id, a.title, a.description, a.start_date, a.end_date,
                  a.exam_date, a.result_date, a.capacity, a.status, a.selection_method,
                  a.is_result_published, a.created_at, a.updated_at,
                  c.name AS class_name, d.name AS department_name,
                  s.name AS session_name, sem.name AS semester_name,
                  af.fee_title, COALESCE(af.amount, 0) AS fee_amount,
                  COALESCE(af.late_fee, 0) AS late_fee, COALESCE(af.currency, 'BDT') AS fee_currency,
                  ex.exam_date AS admission_exam_date, ex.venue AS exam_venue
           ${whereSql}
           ORDER BY (a.status = 'open') DESC, ${f.orderColSql} ${f.orderDir} NULLS LAST, a.id ${f.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );

        return { rows: res.rows || [], total };
      },
      60
    );

    const rows = cached.rows || [];
    const total = Number(cached.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, f, {
        admissions: rows,
        circulars: rows,
        payload: { admissions: rows, circulars: rows },
      })
    );
  } catch (err) {
    console.error('GET /api/[domain]/home/admissions error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load admission circulars.' }, { status: 500 });
  }
}
