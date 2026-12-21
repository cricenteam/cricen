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

    const hasAllowance = (await hasTenantModuleAllowance(website, 'clubs')) || (await hasTenantModuleAllowance(website, 'club'));
    if (!hasAllowance) {
      return NextResponse.json({
        success: true,
        data: [],
        meta: { total: 0, limit, offset, hasMore: false },
        clubs: [],
        payload: { clubs: [] },
        total: 0,
      });
    }

    const cached = await fetchClubsCache(
      website.id,
      `public:list:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_clubs c
          LEFT JOIN website_teachers t ON t.id = c.moderator_teacher_id
          WHERE c.website_id = $1 AND c.is_active = TRUE
        `;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (c.name ILIKE $${params.length} OR COALESCE(c.category, '') ILIKE $${params.length} OR COALESCE(c.description, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const result = await queryDb(
          `SELECT c.id,
                  c.website_id,
                  c.name,
                  COALESCE(NULLIF(c.slug, ''), LOWER(REGEXP_REPLACE(c.name, '[^a-zA-Z0-9]+', '-', 'g'))) AS slug,
                  c.motto,
                  c.category,
                  c.description,
                  c.logo_url,
                  c.logo_url AS image,
                  c.moderator_teacher_id,
                  c.is_active,
                  c.created_at,
                  c.updated_at,
                  t.name AS moderator_teacher_name,
                  t.email AS moderator_teacher_email,
                  t.photo_url AS moderator_photo_url,
                  COALESCE((SELECT COUNT(*) FROM website_student_club_members scm WHERE scm.club_id = c.id AND scm.status = 'active'), 0)::int AS member_count,
                  COALESCE((SELECT COUNT(*) FROM website_club_news cn WHERE cn.club_id = c.id AND cn.is_published = TRUE), 0)::int AS news_count,
                  COALESCE((SELECT COUNT(*) FROM website_club_notices cno WHERE cno.club_id = c.id AND cno.is_active = TRUE), 0)::int AS notices_count
           ${whereSql}
           ORDER BY c.name ${orderDir}, c.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (result.rows || []).map((r: any) => ({
          ...r,
          logo_url: r.logo_url ? sanitizeSafeUrl(r.logo_url, '', { allowDataImage: true }) : null,
          image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
        }));
        return { clubs: rows, total };
      },
      120
    );

    const data = cached.clubs || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      clubs: data,
      payload: { clubs: data },
      total,
    });
  } catch (err) {
    console.error('Error fetching public clubs:', err);
    return NextResponse.json({ success: false, error: 'Failed to load clubs.' }, { status: 500 });
  }
}
