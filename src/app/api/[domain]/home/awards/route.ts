import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAwardsCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const year = (searchParams.get('year') || '').trim();
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 50,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort') ?? 'desc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const cached = await fetchAwardsCache(
      website.id,
      `public:list:yr=${year}:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_awards a
          LEFT JOIN website_award_images ai ON ai.award_id = a.id AND ai.website_id = a.website_id
          WHERE a.website_id = $1 AND a.is_active = TRUE
        `;
        if (year && year !== 'all') {
          const yearInt = parseInt(year, 10);
          if (!isNaN(yearInt)) {
            params.push(yearInt);
            whereSql += ` AND a.year = $${params.length}`;
          }
        }
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (a.title ILIKE $${params.length} OR COALESCE(a.issuer, '') ILIKE $${params.length} OR COALESCE(a.description, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const result = await queryDb(
          `SELECT a.id, a.title, a.slug, a.description, a.year, a.issuer,
                  a.is_active, a.created_at, a.updated_at,
                  COALESCE(ai.image_url, null) AS image,
                  COALESCE(ai.image_url, null) AS image_url,
                  ai.caption
           ${whereSql}
           ORDER BY a.year ${orderDir} NULLS LAST, a.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (result.rows || []).map((r: any) => ({
          ...r,
          image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
          image_url: r.image_url ? sanitizeSafeUrl(r.image_url, '', { allowDataImage: true }) : null,
        }));
        return { awards: rows, total };
      },
      120
    );

    const data = Array.isArray(cached.awards) ? cached.awards : [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      awards: data,
      recognitions: data,
      payload: { awards: data, recognitions: data },
      total,
    });
  } catch (err) {
    console.error('Error fetching public awards:', err);
    return NextResponse.json({ success: false, error: 'Failed to load awards.' }, { status: 500 });
  }
}
