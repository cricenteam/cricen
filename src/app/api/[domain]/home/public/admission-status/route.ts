import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAdmissionsListCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json(
        { success: false, error: 'Educational institution portal not found.' },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 10,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort'),
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const cacheKey = `public:admission-status:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`;
    const payload = await fetchAdmissionsListCache(
      website.id,
      cacheKey,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_admissions a
          LEFT JOIN website_departments d ON d.id = a.department_id
          LEFT JOIN website_classes c ON c.id = a.class_id
          LEFT JOIN website_sessions s ON s.id = a.session_id
          WHERE a.website_id = $1
            AND a.is_published = TRUE
            AND a.status IN ('open', 'upcoming')
            AND (a.end_date IS NULL OR a.end_date >= CURRENT_DATE)
        `;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (a.title ILIKE $${params.length} OR COALESCE(a.description, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const rowsRes = await queryDb(
          `SELECT a.id, a.website_id, a.title, a.description, a.start_date, a.end_date,
                  a.exam_date, a.result_date, a.capacity, a.status, a.selection_method,
                  a.is_result_published,
                  d.name AS department_name,
                  c.name AS class_name,
                  s.name AS session_name
           ${whereSql}
           ORDER BY (a.status = 'open') DESC, a.end_date ${orderDir}, a.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = rowsRes.rows || [];
        const hasOpen = rows.some((r: any) => r.status === 'open');
        const hasUpcoming = rows.some((r: any) => r.status === 'upcoming');
        return {
          circulars: rows,
          total,
          hasOpen,
          hasUpcoming,
          admissionStatus: hasOpen ? 'open' : hasUpcoming ? 'upcoming' : 'closed',
        };
      },
      60
    );

    const data = Array.isArray(payload.circulars) ? payload.circulars : [];
    const total = Number(payload.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: {
        total,
        limit,
        offset,
        hasMore: offset + data.length < total,
      },
      status: payload.admissionStatus || 'closed',
      hasOpen: Boolean(payload.hasOpen),
      hasUpcoming: Boolean(payload.hasUpcoming),
      activeWindow: data[0] || null,
      circulars: data,
    });
  } catch (error: any) {
    console.error('Error fetching public admission status:', error);
    return NextResponse.json({ success: false, error: 'Failed to load admission status.' }, { status: 500 });
  }
}
