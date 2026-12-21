import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchNoticesCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 5,
      offset: searchParams.get('offset') ?? 0,
      sort: searchParams.get('sort') ?? 'desc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const cached = await fetchNoticesCache(
      website.id,
      `public-announcements-v2:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_announcements
          WHERE website_id = $1
            AND is_active = TRUE
            AND (expire_date IS NULL OR expire_date > CURRENT_TIMESTAMP)
        `;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
        }

        const [countRes, listRes, themeCardRes] = await Promise.all([
          queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params),
          queryDb(
            `SELECT id, title, description, expire_date, image, image_id,
                    style_config, show_title, show_description,
                    created_by_role, scope_column, scope_id,
                    is_active, created_at, updated_at
             ${whereSql}
             ORDER BY created_at ${orderDir}, id ${orderDir}
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limit, offset]
          ),
          queryDb(
            `SELECT COALESCE(
                (SELECT announcement_card FROM website_theme_announcement_cards WHERE website_id = $1 LIMIT 1),
                (SELECT announcement_card FROM custom_themes WHERE website_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1),
                (SELECT wt.announcement_card FROM websites w JOIN website_themes wt ON wt.id = w.theme_id WHERE w.id = $1 LIMIT 1),
                '{}'::jsonb
              ) AS theme_announcement_card`,
            [website.id]
          ).catch(() => ({ rows: [{ theme_announcement_card: {} }] })),
        ]);

        const themeCard = themeCardRes.rows[0]?.theme_announcement_card || {};
        const sanitizedRows = (listRes.rows || []).map((row: any) => {
          const mergedStyle = {
            ...(typeof themeCard === 'object' && themeCard ? themeCard : {}),
            ...(typeof row.style_config === 'object' && row.style_config ? row.style_config : {}),
          };
          if (mergedStyle.buttonUrl) {
            mergedStyle.buttonUrl = sanitizeSafeUrl(String(mergedStyle.buttonUrl), '#');
          }
          return {
            ...row,
            name: row.title,
            content: row.description,
            image: row.image ? sanitizeSafeUrl(String(row.image), '') : null,
            show_title: row.show_title !== false,
            show_description: row.show_description !== false,
            style_config: mergedStyle,
          };
        });

        return {
          rows: sanitizedRows,
          total: Number(countRes.rows[0]?.total || 0),
          theme_announcement_card: themeCard,
        };
      },
      60
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      announcement: data[0] || null,
      theme_announcement_card: cached.theme_announcement_card || {},
      payload: { announcement: data[0] || null },
    });
  } catch (err) {
    console.error('Error fetching announcement:', err);
    return NextResponse.json({ success: false, error: 'Failed to load announcements.' }, { status: 500 });
  }
}
