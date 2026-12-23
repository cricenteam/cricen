import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchInstitutionCache } from 'src/lib/redis/redisClient';
import { buildHomeListResponse, parseHomeFilters, sanitizeRowMediaUrls } from 'src/lib/themes/homeApiUtils';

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
        order_no: 'order_no',
        date: "COALESCE(date, '1900-01-01'::date)",
        year: 'year',
        id: 'id',
        title: 'title',
        created_at: 'created_at',
      },
      defaultOrderByKey: 'order_no',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const filters = parsed.data;

    const cached = await fetchInstitutionCache(
      website.id,
      `public:histories:${filters.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `FROM website_histories WHERE website_id = $1 AND is_active = true`;

        if (filters.id) {
          params.push(filters.id);
          whereSql += ` AND id = $${params.length}`;
        }
        if (filters.search) {
          params.push(`%${filters.search}%`);
          whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length} OR COALESCE(infor, '') ILIKE $${params.length})`;
        }
        if (filters.fromDate) {
          params.push(filters.fromDate);
          whereSql += ` AND COALESCE(date, created_at::date) >= $${params.length}::date`;
        }
        if (filters.toDate) {
          params.push(filters.toDate);
          whereSql += ` AND COALESCE(date, created_at::date) <= $${params.length}::date`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, filters.limit, filters.offset];
        const result = await queryDb(
          `SELECT id, title, date, year, description, infor, image, image_id, order_no, created_at, updated_at
           ${whereSql}
           ORDER BY ${filters.orderColSql} ${filters.orderDir}, id ${filters.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (result.rows || []).map((r: any) => sanitizeRowMediaUrls(r, ['image']));
        return { rows, total };
      },
      180
    );

    const rows = Array.isArray(cached.rows) ? cached.rows : [];
    const total = Number(cached.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, filters, {
        histories: rows,
        payload: { histories: rows },
      })
    );
  } catch (error) {
    console.error('Error fetching public histories:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch histories.' }, { status: 500 });
  }
}
