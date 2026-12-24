import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { getResolvedPrimaryCol } from 'src/lib/modules/academicNavbarHelper';
import { fetchWithCache } from 'src/lib/redis/redisClient';
import { buildHomeListResponse, parseHomeFilters } from 'src/lib/themes/homeApiUtils';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const parsed = parseHomeFilters(request, {
      defaultLimit: 50,
      defaultSort: 'asc',
      allowedOrderBy: {
        id: 'di.id',
        department_id: 'di.department_id',
        expected_cost: 'di.expected_cost',
        name: 'd.name',
        created_at: 'di.created_at',
      },
      defaultOrderByKey: 'name',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const academicConfig = await getWebsiteAcademicConfig(website);
    const deptEnabled = getResolvedPrimaryCol(academicConfig) === 'department';
    if (!deptEnabled) {
      return NextResponse.json({
        success: true,
        enabled: false,
        data: [],
        meta: { total: 0, limit: f.limit, offset: f.offset, hasMore: false },
        department_info: [],
        academic_expenses: [],
      });
    }

    const cached = await fetchWithCache(
      `website:${website.id}:department-info:${f.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        const conds: string[] = ['di.website_id = $1', 'COALESCE(d.is_active, TRUE) = TRUE'];

        if (f.id) {
          params.push(f.id);
          conds.push(`(di.id = $${params.length} OR di.department_id = $${params.length})`);
        }
        if (f.slug) {
          params.push(f.slug);
          conds.push(`(LOWER(COALESCE(d.slug, '')) = $${params.length} OR LOWER(COALESCE(d.short_name, '')) = $${params.length} OR LOWER(COALESCE(d.code, '')) = $${params.length})`);
        }
        if (f.search) {
          params.push(`%${f.search}%`);
          conds.push(`(d.name ILIKE $${params.length} OR COALESCE(di.motto, '') ILIKE $${params.length} OR COALESCE(di.summary, '') ILIKE $${params.length} OR COALESCE(di.description, '') ILIKE $${params.length})`);
        }
        if (f.fromDate) {
          params.push(f.fromDate);
          conds.push(`di.created_at >= $${params.length}::timestamptz`);
        }
        if (f.toDate) {
          params.push(f.toDate);
          conds.push(`di.created_at <= $${params.length}::timestamptz`);
        }

        const whereSql = `FROM website_department_information di JOIN website_departments d ON d.id = di.department_id AND d.website_id = di.website_id WHERE ${conds.join(' AND ')}`;
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, f.limit, f.offset];
        const rowsRes = await queryDb(
          `SELECT di.id, di.website_id, di.department_id,
                  d.name AS department_name,
                  COALESCE(NULLIF(d.slug, ''), NULLIF(d.short_name, ''), NULLIF(d.code, ''), d.id::text) AS slug,
                  COALESCE(NULLIF(d.short_name, ''), d.code) AS short_name,
                  d.code AS department_code,
                  di.motto, di.summary, di.description,
                  COALESCE(di.expected_cost, 0.00) AS expected_cost,
                  di.created_at, di.updated_at
           ${whereSql}
           ORDER BY ${f.orderColSql} ${f.orderDir}, di.id ${f.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const expRes = await queryDb(
          `SELECT e.id, e.department_id, e.title, e.expense_type, e.frequency, e.amount, e.currency, e.description, e.is_featured, e.display_order
           FROM website_academic_expenses e
           WHERE e.website_id = $1 AND e.status = 'active' AND e.department_id IS NOT NULL
           ORDER BY e.is_featured DESC, e.display_order ASC, e.id ASC
           LIMIT 200`,
          [website.id]
        ).catch(() => ({ rows: [] }));
        return { rows: rowsRes.rows || [], total, academic_expenses: expRes.rows || [] };
      },
      120
    );

    return NextResponse.json(
      buildHomeListResponse(cached.rows || [], Number(cached.total || 0), f, {
        enabled: true,
        department_info: cached.rows || [],
        academic_expenses: cached.academic_expenses || [],
      })
    );
  } catch (err) {
    console.error('GET /api/[domain]/home/department-info error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load department information.' }, { status: 500 });
  }
}
