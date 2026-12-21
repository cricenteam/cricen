import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { fetchNoticesCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 1,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort') ?? 'desc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const hasAllowance = await hasTenantModuleAllowance(website, 'notices');
    if (!hasAllowance) {
      return NextResponse.json({
        success: true,
        data: [],
        meta: { total: 0, limit, offset, hasMore: false },
        announcement: null,
        payload: { announcement: null },
      });
    }

    const cached = await fetchNoticesCache(
      website.id,
      `public-announcement:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_notices
          WHERE website_id = $1
            AND is_active = TRUE
            AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
            AND LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')
        `;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const rowsRes = await queryDb(
          `SELECT id, title AS name, description AS content, slug, drive_url, pdf_url, published_date, created_at
           ${whereSql}
           ORDER BY is_pinned DESC, published_date ${orderDir}, id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        return { rows: rowsRes.rows || [], total };
      },
      90
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      announcement: data[0] || null,
      payload: { announcement: data[0] || null },
    });
  } catch (err) {
    console.error('Error fetching announcement:', err);
    return NextResponse.json({ success: false, error: 'Failed to load announcements.' }, { status: 500 });
  }
}
