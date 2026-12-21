import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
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
      limit: searchParams.get('limit') ?? 20,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort') ?? 'desc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const cacheKey = `website:${website.id}:admission:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`;
    const cached = await fetchWithCache(
      cacheKey,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_admissions a
          LEFT JOIN website_classes c ON c.id = a.class_id AND c.website_id = a.website_id
          LEFT JOIN website_departments d ON d.id = a.department_id AND d.website_id = a.website_id
          LEFT JOIN website_sessions s ON s.id = a.session_id AND s.website_id = a.website_id
          LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
          LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
          WHERE a.website_id = $1 AND a.is_published = TRUE AND a.status IN ('open', 'upcoming')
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
                  a.is_published, a.is_result_published, a.created_at,
                  c.name AS class_name, d.name AS department_name, s.name AS session_name,
                  af.fee_title, COALESCE(af.amount, 0) AS fee_amount, COALESCE(af.currency, 'BDT') AS fee_currency,
                  ex.venue AS exam_venue, ex.instructions AS exam_instructions
           ${whereSql}
           ORDER BY (a.status = 'open') DESC, a.created_at ${orderDir}, a.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        return { rows: rowsRes.rows || [], total };
      },
      45
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      admissions: data,
      circulars: data,
      payload: { admissions: data, circulars: data },
    });
  } catch (err) {
    console.error('GET /api/[domain]/home/admission error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load admission notices.' }, { status: 500 });
  }
}
