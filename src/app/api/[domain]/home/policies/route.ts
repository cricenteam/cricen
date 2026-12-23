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
      defaultSort: 'asc',
      allowedOrderBy: {
        id: 'id',
        title: 'title',
        created_at: 'created_at',
      },
      defaultOrderByKey: 'id',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const filters = parsed.data;

    const cached = await fetchWithCache(
      `website:${website.id}:policies:${filters.cacheKeySuffix}`,
      async () => {
        try {
          const params: any[] = [];
          let whereSql = `FROM policies WHERE is_active = true`;

          if (filters.id) {
            params.push(filters.id);
            whereSql += ` AND id = $${params.length}`;
          }
          if (filters.slug) {
            params.push(filters.slug);
            whereSql += ` AND LOWER(slug) = LOWER($${params.length})`;
          }
          if (filters.search) {
            params.push(`%${filters.search}%`);
            whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
          }

          const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
          const total = Number(countRes.rows[0]?.total || 0);

          const listParams = [...params, filters.limit, filters.offset];
          const res = await queryDb(
            `SELECT id, title, slug, description, is_active, created_at, updated_at
             ${whereSql}
             ORDER BY ${filters.orderColSql} ${filters.orderDir}
             LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
            listParams
          );
          return { rows: res.rows || [], total };
        } catch {
          return { rows: [], total: 0 };
        }
      },
      180
    );

    const rows = Array.isArray(cached.rows) ? cached.rows : [];
    const total = Number(cached.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, filters, {
        policies: rows,
        payload: { policies: rows },
      })
    );
  } catch (error) {
    console.error('Error in home/policies API:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch policies.' }, { status: 500 });
  }
}
