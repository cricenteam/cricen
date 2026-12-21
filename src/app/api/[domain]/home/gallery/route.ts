import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchWithCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const pageParam = parseInt(searchParams.get('page') || '0', 10);
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 12,
      offset:
        searchParams.get('offset') !== null
          ? searchParams.get('offset')
          : pageParam > 0
            ? (pageParam - 1) * Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '12', 10) || 12))
            : 0,
      sort: searchParams.get('sort') ?? 'desc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';
    const page = Math.floor(offset / limit) + 1;

    const filterTable = searchParams.get('table') || searchParams.get('category');
    const cleanFilter = filterTable ? filterTable.toLowerCase().trim() : 'all';

    const fragments: string[] = [];
    if (cleanFilter === 'all' || cleanFilter === 'events') {
      fragments.push(`
        SELECT e.image AS image, 'events' AS table_name, 'events' AS "tableName",
               e.slug AS slug, e.title AS title, e.created_at AS created_at
        FROM website_events e
        WHERE e.website_id = $1 AND e.is_active = TRUE AND e.image IS NOT NULL AND TRIM(e.image) != ''
      `);
    }
    if (cleanFilter === 'all' || cleanFilter === 'news') {
      fragments.push(`
        SELECT img.image_url AS image, 'news' AS table_name, 'news' AS "tableName",
               n.slug AS slug, n.title AS title, n.created_at AS created_at
        FROM website_news n
        JOIN website_news_images img ON img.news_id = n.id AND img.website_id = n.website_id
        WHERE n.website_id = $1 AND n.is_published = TRUE AND img.image_url IS NOT NULL AND TRIM(img.image_url) != ''
      `);
    }
    if (cleanFilter === 'all' || cleanFilter === 'awards' || cleanFilter === 'recognitions') {
      fragments.push(`
        SELECT ai.image_url AS image, 'awards' AS table_name, 'awards' AS "tableName",
               a.slug AS slug, a.title AS title, a.created_at AS created_at
        FROM website_awards a
        JOIN website_award_images ai ON ai.award_id = a.id AND ai.website_id = a.website_id
        WHERE a.website_id = $1 AND a.is_active = TRUE AND ai.image_url IS NOT NULL AND TRIM(ai.image_url) != ''
      `);
    }
    if (cleanFilter === 'all' || cleanFilter === 'club-news' || cleanFilter === 'club_news' || cleanFilter === 'clubs') {
      fragments.push(`
        SELECT cn.image_url AS image, 'club-news' AS table_name, 'club-news' AS "tableName",
               cn.slug AS slug, cn.title AS title, cn.created_at AS created_at
        FROM website_club_news cn
        WHERE cn.website_id = $1 AND cn.is_published = TRUE AND cn.image_url IS NOT NULL AND TRIM(cn.image_url) != ''
      `);
    }

    if (fragments.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        meta: { total: 0, limit, offset, hasMore: false },
        items: [],
        gallery: [],
        pagination: { total: 0, page: 1, limit, totalPages: 0, hasMore: false },
      });
    }

    const cached = await fetchWithCache(
      `website:${website.id}:gallery:f=${cleanFilter}:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const unionSql = fragments.join(' UNION ALL ');
        const params: any[] = [website.id];
        let searchClause = '';
        if (search) {
          params.push(`%${search}%`);
          searchClause = ` WHERE title ILIKE $${params.length}`;
        }

        const countRes = await queryDb(
          `WITH combined_gallery AS (${unionSql}) SELECT COUNT(*)::int AS total FROM combined_gallery${searchClause}`,
          params
        );
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const dataRes = await queryDb(
          `WITH combined_gallery AS (${unionSql})
           SELECT image, table_name, "tableName", slug, title, created_at
           FROM combined_gallery${searchClause}
           ORDER BY created_at ${orderDir} NULLS LAST
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const items = (dataRes.rows || []).map((r: any) => ({
          ...r,
          image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
        }));
        return { items, total };
      },
      120
    );

    const items = cached.items || [];
    const total = Number(cached.total ?? items.length);
    const totalPages = Math.ceil(total / limit);
    const pagination = { total, page, limit, totalPages, hasMore: offset + items.length < total };

    return NextResponse.json({
      success: true,
      data: items,
      meta: { total, limit, offset, hasMore: offset + items.length < total },
      items,
      gallery: items,
      payload: { items, gallery: items, pagination },
      pagination,
    });
  } catch (err) {
    console.error('Error fetching aggregated home/gallery images:', err);
    return NextResponse.json({ success: false, error: 'Failed to load gallery.' }, { status: 500 });
  }
}
