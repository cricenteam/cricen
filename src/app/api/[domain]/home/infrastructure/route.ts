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
      `public:infrastructure:${filters.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `FROM website_insfrastructure WHERE website_id = $1 AND is_active = true`;

        if (filters.id) {
          params.push(filters.id);
          whereSql += ` AND id = $${params.length}`;
        }
        if (filters.category && filters.category.toLowerCase() !== 'all') {
          params.push(filters.category);
          whereSql += ` AND LOWER(COALESCE(facility_type, '')) = LOWER($${params.length})`;
        }
        if (filters.search) {
          params.push(`%${filters.search}%`);
          whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(subtitle, '') ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length} OR COALESCE(facility_type, '') ILIKE $${params.length})`;
        }
        if (filters.fromDate) {
          params.push(filters.fromDate);
          whereSql += ` AND created_at >= $${params.length}::timestamptz`;
        }
        if (filters.toDate) {
          params.push(filters.toDate);
          whereSql += ` AND created_at <= $${params.length}::timestamptz`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, filters.limit, filters.offset];
        const result = await queryDb(
          `SELECT id, title, subtitle, description, facility_type, image, image_id, order_no, created_at, updated_at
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
        infrastructure: rows,
        payload: { infrastructure: rows },
      })
    );
  } catch (error) {
    console.error('Error in home/infrastructure API:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch infrastructure.' }, { status: 500 });
  }
}
