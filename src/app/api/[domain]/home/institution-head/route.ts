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
    const includeInactive = searchParams.get('history') === 'true';
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 10,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort') ?? 'desc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const cached = await fetchInstitutionCache(
      website.id,
      `public:institution-head:hist=${includeInactive ? 1 : 0}:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_institution_heads h
          JOIN website_teachers t ON t.id = h.teacher_id AND t.website_id = h.website_id
          LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
          WHERE h.website_id = $1 AND t.is_active = TRUE
        `;
        if (!includeInactive) {
          whereSql += ` AND h.is_active = TRUE`;
        }
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (t.name ILIKE $${params.length} OR h.title ILIKE $${params.length} OR COALESCE(h.message, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const rowsRes = await queryDb(
          `SELECT h.id,
                  h.website_id,
                  h.teacher_id,
                  h.title,
                  h.message,
                  h.start_date,
                  h.end_date,
                  h.is_active,
                  h.created_at,
                  h.updated_at,
                  t.name,
                  t.name AS full_name,
                  t.email,
                  COALESCE(t.phone, t.number) AS phone,
                  COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username,
                  COALESCE(des.title, 'Faculty') AS designation,
                  COALESCE(NULLIF(h.photo_url, ''), t.photo_url) AS photo_url,
                  COALESCE(NULLIF(h.photo_url, ''), t.photo_url) AS image
           ${whereSql}
           ORDER BY h.is_active DESC, h.start_date ${orderDir} NULLS LAST, h.id ${orderDir}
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
      head: data[0] || null,
      heads: data,
      payload: { head: data[0] || null, heads: data },
    });
  } catch (err) {
    console.error('GET /api/[domain]/home/institution-head error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load institution head.' }, { status: 500 });
  }
}
