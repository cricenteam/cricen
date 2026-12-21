import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchInstitutionCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 20,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort') ?? 'asc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'desc' ? 'DESC' : 'ASC';

    const cached = await fetchInstitutionCache(
      website.id,
      `public:about:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `FROM website_abouts WHERE website_id = $1 AND is_active = TRUE`;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(subtitle, '') ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
        }
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const rowsRes = await queryDb(
          `SELECT id, title, subtitle, description, image, image_id, order_no, created_at, updated_at
           ${whereSql}
           ORDER BY order_no ${orderDir}, id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (rowsRes.rows || []).map((r: any) => ({
          ...r,
          image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
        }));
        return { rows, total };
      },
      180
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      about: data[0] || null,
      abouts: data,
      payload: { about: data[0] || null, abouts: data },
    });
  } catch (err) {
    console.error('GET /api/[domain]/home/about error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load about information.' }, { status: 500 });
  }
}
