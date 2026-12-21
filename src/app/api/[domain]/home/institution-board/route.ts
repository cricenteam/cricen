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

    const cached = await fetchInstitutionCache(
      website.id,
      `public:institution-board:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_institution_board b
          LEFT JOIN website_teachers t ON t.id = b.teacher_id AND t.website_id = b.website_id AND t.is_active = TRUE
          LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
          WHERE b.website_id = $1 AND b.is_active = TRUE
        `;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (COALESCE(NULLIF(b.full_name, ''), t.name, '') ILIKE $${params.length} OR b.designation ILIKE $${params.length} OR COALESCE(b.organization, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const rowsRes = await queryDb(
          `SELECT b.id,
                  b.website_id,
                  b.teacher_id,
                  COALESCE(NULLIF(b.full_name, ''), t.name) AS full_name,
                  COALESCE(NULLIF(b.full_name, ''), t.name) AS name,
                  b.designation,
                  b.organization,
                  COALESCE(NULLIF(b.email, ''), t.email) AS email,
                  COALESCE(NULLIF(b.phone, ''), t.phone, t.number) AS phone,
                  b.bio,
                  COALESCE(NULLIF(b.photo_url, ''), t.photo_url) AS photo_url,
                  COALESCE(NULLIF(b.photo_url, ''), t.photo_url) AS image,
                  b.sort_order,
                  b.is_active,
                  b.created_at,
                  b.updated_at,
                  CASE WHEN t.id IS NOT NULL THEN COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) ELSE NULL END AS teacher_username,
                  des.title AS teacher_designation
           ${whereSql}
           ORDER BY b.sort_order ${orderDir}, b.id ${orderDir}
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
      board_members: data,
      payload: { board_members: data },
    });
  } catch (err) {
    console.error('GET /api/[domain]/home/institution-board error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load institution board.' }, { status: 500 });
  }
}
