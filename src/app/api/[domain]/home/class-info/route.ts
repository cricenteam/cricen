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
        id: 'ci.id',
        class_id: 'ci.class_id',
        expected_cost: 'ci.expected_cost',
        name: 'c.name',
        created_at: 'ci.created_at',
      },
      defaultOrderByKey: 'name',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const academicConfig = await getWebsiteAcademicConfig(website);
    if (getResolvedPrimaryCol(academicConfig) !== 'class') {
      return NextResponse.json({
        success: true,
        enabled: false,
        data: [],
        meta: { total: 0, limit: f.limit, offset: f.offset, hasMore: false },
        class_info: [],
        academic_expenses: [],
      });
    }

    const cached = await fetchWithCache(
      `website:${website.id}:class-info:${f.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        const conds: string[] = ['ci.website_id = $1'];

        if (f.id) {
          params.push(f.id);
          conds.push(`(ci.id = $${params.length} OR ci.class_id = $${params.length})`);
        }
        if (f.slug) {
          params.push(f.slug);
          conds.push(`(LOWER(COALESCE(c.slug, '')) = $${params.length} OR LOWER(COALESCE(c.short_name, '')) = $${params.length} OR LOWER(COALESCE(c.code, '')) = $${params.length})`);
        }
        if (f.search) {
          params.push(`%${f.search}%`);
          conds.push(`(c.name ILIKE $${params.length} OR COALESCE(ci.motto, '') ILIKE $${params.length} OR COALESCE(ci.summary, '') ILIKE $${params.length} OR COALESCE(ci.description, '') ILIKE $${params.length})`);
        }
        if (f.fromDate) {
          params.push(f.fromDate);
          conds.push(`ci.created_at >= $${params.length}::timestamptz`);
        }
        if (f.toDate) {
          params.push(f.toDate);
          conds.push(`ci.created_at <= $${params.length}::timestamptz`);
        }

        const whereSql = `FROM website_class_information ci JOIN website_classes c ON c.id = ci.class_id AND c.website_id = ci.website_id WHERE ${conds.join(' AND ')}`;
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, f.limit, f.offset];
        const rowsRes = await queryDb(
          `SELECT ci.id, ci.website_id, ci.class_id,
                  c.name AS class_name,
                  COALESCE(NULLIF(c.slug, ''), NULLIF(c.short_name, ''), NULLIF(c.code, ''), c.id::text) AS slug,
                  COALESCE(NULLIF(c.short_name, ''), c.code) AS short_name,
                  c.code AS class_code,
                  ci.motto, ci.summary, di_info.description,
                  COALESCE(ci.expected_cost, 0.00) AS expected_cost,
                  ci.created_at, ci.updated_at
           FROM (
             SELECT ci2.* FROM website_class_information ci2
             JOIN website_classes c ON c.id = ci2.class_id AND c.website_id = ci2.website_id
             WHERE ${conds.map((c) => c.replace(/\bci\./g, 'ci2.')).join(' AND ')}
           ) di_info
           JOIN website_class_information ci ON ci.id = di_info.id
           JOIN website_classes c ON c.id = ci.class_id AND c.website_id = ci.website_id
           ORDER BY ${f.orderColSql} ${f.orderDir}, ci.id ${f.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const expRes = await queryDb(
          `SELECT e.id, e.class_id, e.title, e.expense_type, e.frequency, e.amount, e.currency, e.description, e.is_featured, e.display_order
           FROM website_academic_expenses e
           WHERE e.website_id = $1 AND e.status = 'active' AND e.class_id IS NOT NULL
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
        class_info: cached.rows || [],
        academic_expenses: cached.academic_expenses || [],
      })
    );
  } catch (err) {
    console.error('GET /api/[domain]/home/class-info error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load class information.' }, { status: 500 });
  }
}
