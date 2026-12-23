import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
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
      defaultSort: 'desc',
      allowedOrderBy: {
        point_numeric: 'point_numeric',
        mark_from: 'mark_from',
        id: 'id',
      },
      defaultOrderByKey: 'point_numeric',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const filters = parsed.data;

    const cached = await fetchWithCache(
      `website:${website.id}:grades:${filters.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `FROM website_exam_grades WHERE website_id = $1 AND status = 'active'`;
        if (filters.search) {
          params.push(`%${filters.search}%`);
          whereSql += ` AND (grade_name ILIKE $${params.length} OR COALESCE(comment, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, filters.limit, filters.offset];
        const res = await queryDb(
          `SELECT id, grade_name,
                  point_numeric AS grade_point,
                  point_numeric AS point,
                  mark_from AS min_mark,
                  mark_to AS max_mark,
                  comment,
                  comment AS remarks,
                  status
           ${whereSql}
           ORDER BY ${filters.orderColSql} ${filters.orderDir}, mark_from ${filters.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        return { rows: res.rows || [], total };
      },
      180
    );

    const rows = Array.isArray(cached.rows) ? cached.rows : [];
    const total = Number(cached.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, filters, {
        grades: rows,
        payload: { grades: rows },
      })
    );
  } catch (error) {
    console.error('Error in GET /api/[domain]/home/grades:', error);
    return NextResponse.json({ success: false, error: 'Failed to load grading scale.' }, { status: 500 });
  }
}
