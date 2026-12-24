import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { getResolvedPrimaryCol } from 'src/lib/modules/academicNavbarHelper';
import { fetchWithCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema } from 'src/lib/themes/validation';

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

    const academicConfig = await getWebsiteAcademicConfig(website);
    if (getResolvedPrimaryCol(academicConfig) !== 'class') {
      return NextResponse.json({
        success: true,
        enabled: false,
        data: [],
        meta: { total: 0, limit, offset, hasMore: false },
        classes: [],
        payload: { classes: [] },
        total: 0,
      });
    }

    const cached = await fetchWithCache(
      `website:${website.id}:classes:list:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `FROM website_classes c LEFT JOIN website_class_information ci ON ci.class_id = c.id AND ci.website_id = c.website_id WHERE c.website_id = $1`;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (c.name ILIKE $${params.length} OR COALESCE(c.code, '') ILIKE $${params.length} OR COALESCE(c.short_name, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const result = await queryDb(
          `SELECT c.id,
                  c.website_id,
                  c.name,
                  COALESCE(NULLIF(c.slug, ''), NULLIF(c.short_name, ''), NULLIF(c.code, ''), c.id::text) AS slug,
                  COALESCE(NULLIF(c.short_name, ''), c.code) AS short_name,
                  c.code,
                  c.max_seats,
                  c.description,
                  c.created_at,
                  c.updated_at,
                  ci.motto AS motto,
                  ci.summary AS summary,
                  COALESCE(ci.description, c.description) AS detailed_description,
                  COALESCE(ci.expected_cost, 0.00) AS expected_cost,
                  COALESCE((SELECT COUNT(*) FROM website_academic_subject was WHERE was.class_id = c.id AND was.website_id = c.website_id), 0)::int AS subject_count
           ${whereSql}
           ORDER BY c.name ${orderDir}, c.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        return { rows: result.rows || [], total };
      },
      120
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      classes: data,
      payload: { classes: data },
      total,
    });
  } catch (err) {
    console.error('Error fetching tenant classes in home/classes:', err);
    return NextResponse.json({ success: false, error: 'Failed to load academic classes.' }, { status: 500 });
  }
}
