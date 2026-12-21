import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchNewsCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const isHome = searchParams.get('home') === 'true';
        const rawLimit = searchParams.get('limit');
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

        const cached = await fetchNewsCache(
            website.id,
            `public:list:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
            async () => {
                const params: any[] = [website.id];
                let whereSql = `FROM website_news n WHERE n.website_id = $1 AND n.is_published = true`;
                if (search) {
                    params.push(`%${search}%`);
                    whereSql += ` AND (n.title ILIKE $${params.length} OR COALESCE(n.summary, '') ILIKE $${params.length} OR COALESCE(n.category, '') ILIKE $${params.length})`;
                }
                const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
                const total = Number(countRes.rows[0]?.total || 0);

                const listParams = [...params, limit, offset];
                const result = await queryDb(
                    `SELECT n.id, n.title, n.slug, n.summary, n.content, n.category,
                            n.published_date, n.is_published, n.created_at, n.updated_at,
                            COALESCE(
                              (SELECT img.image_url FROM website_news_images img
                               WHERE img.news_id = n.id AND img.website_id = n.website_id
                               ORDER BY img.is_cover DESC, img.display_order ASC, img.id ASC LIMIT 1),
                              null
                            ) AS image,
                            COALESCE(
                              (SELECT json_agg(json_build_object('id', img.id, 'image_url', img.image_url, 'caption', img.caption, 'is_cover', img.is_cover) ORDER BY img.display_order ASC)
                               FROM website_news_images img WHERE img.news_id = n.id AND img.website_id = n.website_id),
                              '[]'::json
                            ) AS images
                     ${whereSql}
                     ORDER BY n.published_date ${orderDir}, n.id ${orderDir}
                     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
                    listParams
                );
                return {
                    news: result.rows || [],
                    total,
                };
            },
            120
        );

        const data = Array.isArray(cached.news) ? cached.news : [];
        const total = Number(cached.total ?? data.length);
        return NextResponse.json({
            success: true,
            data,
            meta: {
                total,
                limit,
                offset,
                hasMore: offset + data.length < total,
            },
            news: data,
            payload: { news: data },
            total,
        });
    } catch (error: any) {
        console.error('Error fetching public news in home/news:', error);
        return NextResponse.json({ success: false, error: 'Failed to load news.' }, { status: 500 });
    }
}
