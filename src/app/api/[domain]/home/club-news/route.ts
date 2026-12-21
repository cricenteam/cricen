import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { fetchClubsCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const clubId = (searchParams.get('club_id') || '').trim();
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

    const hasAllowance = (await hasTenantModuleAllowance(website, 'clubs')) || (await hasTenantModuleAllowance(website, 'club'));
    if (!hasAllowance) {
      return NextResponse.json({
        success: true,
        data: [],
        meta: { total: 0, limit, offset, hasMore: false },
        clubNews: [],
        payload: { clubNews: [] },
        total: 0,
      });
    }

    const cached = await fetchClubsCache(
      website.id,
      `public-news:c=${clubId || 'all'}:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_club_news cn
          JOIN website_clubs c ON c.id = cn.club_id AND c.website_id = cn.website_id
          WHERE cn.website_id = $1
            AND cn.is_published = TRUE
            AND c.is_active = TRUE
        `;
        if (clubId && /^\d+$/.test(clubId)) {
          params.push(Number(clubId));
          whereSql += ` AND cn.club_id = $${params.length}`;
        }
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (cn.title ILIKE $${params.length} OR COALESCE(cn.summary, '') ILIKE $${params.length} OR c.name ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const res = await queryDb(
          `SELECT cn.id, cn.club_id, cn.title, cn.slug, cn.summary, cn.content, cn.image_url,
                  cn.image_url AS image, cn.published_date, cn.is_published, cn.created_at,
                  c.name AS club_name,
                  COALESCE(NULLIF(c.slug, ''), LOWER(REGEXP_REPLACE(c.name, '[^a-zA-Z0-9]+', '-', 'g'))) AS club_slug,
                  c.category AS category
           ${whereSql}
           ORDER BY cn.published_date ${orderDir}, cn.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (res.rows || []).map((r: any) => ({
          ...r,
          image_url: r.image_url ? sanitizeSafeUrl(r.image_url, '', { allowDataImage: true }) : null,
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
      clubNews: data,
      payload: { clubNews: data },
      total,
    });
  } catch (err) {
    console.error('Error fetching club news:', err);
    return NextResponse.json({ success: false, error: 'Failed to load club news.' }, { status: 500 });
  }
}
