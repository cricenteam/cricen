import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchOfficersCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const department = (searchParams.get('department') || '').trim().slice(0, 80);
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 50,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort') ?? 'asc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'desc' ? 'DESC' : 'ASC';

    const cached = await fetchOfficersCache(
      website.id,
      `public:dept=${department.toLowerCase()}:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `FROM website_officers WHERE website_id = $1 AND is_active = TRUE`;
        if (department && department.toLowerCase() !== 'all') {
          params.push(department);
          whereSql += ` AND LOWER(department) = LOWER($${params.length})`;
        }
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (name ILIKE $${params.length} OR designation ILIKE $${params.length} OR department ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const rowsRes = await queryDb(
          `SELECT id,
                  website_id,
                  name,
                  email,
                  phone,
                  department,
                  designation,
                  bio,
                  photo_url,
                  photo_url AS image,
                  joining_date,
                  COALESCE(NULLIF(username, ''), NULLIF(split_part(email, '@', 1), ''), id::text) AS username
           ${whereSql}
           ORDER BY name ${orderDir}, id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (rowsRes.rows || []).map((r: any) => ({
          ...r,
          photo_url: r.photo_url ? sanitizeSafeUrl(r.photo_url, '', { allowDataImage: true }) : null,
          image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
        }));
        return { rows, total };
      },
      120
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      officers: data,
      payload: { officers: data },
    });
  } catch (err) {
    console.error('GET /api/[domain]/home/officers error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load officers.' }, { status: 500 });
  }
}
