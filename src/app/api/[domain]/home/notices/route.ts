import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchNoticesCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema } from 'src/lib/themes/validation';

const PUBLIC_ALLOWED_AUDIENCES = `LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')`;

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json(
        { success: false, error: 'Educational institution portal not found.' },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const isHome = searchParams.get('home') === 'true';
    const rawLimit = searchParams.get('limit');
    const audience = (searchParams.get('audience') || '').trim().slice(0, 60);

    const parsed = PaginatedQuerySchema.safeParse({
      limit: rawLimit !== null ? rawLimit : isHome ? 6 : 10,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort'),
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const cacheKey = `public:h=${isHome ? 1 : 0}:lim=${limit}:off=${offset}:sort=${sort}:aud=${audience.toLowerCase() || 'all'}:q=${search.toLowerCase()}`;
    const resultData = await fetchNoticesCache(website.id, cacheKey, async () => {
      const params: any[] = [website.id];
      let whereSql = `
        FROM website_notices
        WHERE website_id = $1
          AND is_active = TRUE
          AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
          AND ${PUBLIC_ALLOWED_AUDIENCES}
      `;

      if (audience && audience.toLowerCase() !== 'all') {
        params.push(audience);
        whereSql += ` AND LOWER(COALESCE(target_audience, 'all')) = LOWER($${params.length})`;
      }
      if (search) {
        params.push(`%${search}%`);
        whereSql += ` AND (title ILIKE $${params.length} OR slug ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
      }

      const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
      const total = Number(countRes.rows[0]?.total || 0);

      const listParams = [...params, limit, offset];
      const sql = `
        SELECT id, website_id, title, slug, pdf_url, pdf_id, file_name, file_size, drive_url,
               COALESCE(pdf_url, drive_url) AS file_url,
               description, target_audience, is_pinned, published_date, expiry_date, views_count,
               is_active, created_at, updated_at
        ${whereSql}
        ORDER BY is_pinned DESC, published_date ${orderDir}, id ${orderDir}
        LIMIT $${listParams.length - 1} OFFSET $${listParams.length}
      `;
      const rowsRes = await queryDb(sql, listParams);
      const rows = Array.isArray(rowsRes.rows) ? rowsRes.rows : [];
      return {
        notices: rows,
        total,
      };
    });

    const data = Array.isArray(resultData.notices) ? resultData.notices : [];
    const total = Number(resultData.total ?? data.length);
    const hasMore = offset + data.length < total;

    return NextResponse.json({
      success: true,
      data,
      meta: {
        total,
        limit,
        offset,
        hasMore,
      },
      notices: data,
      payload: { notices: data },
      total,
    });
  } catch (error: any) {
    console.error('Error fetching public notices:', error);
    return NextResponse.json({ success: false, error: 'Failed to load notices.' }, { status: 500 });
  }
}
